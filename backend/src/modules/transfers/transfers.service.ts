import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ResourceNotFoundException } from '../../common/exceptions/not-found.exception';
import { TransactionType } from '../../shared/enums/transaction-type.enum';
import { TransferStatus } from '../../shared/enums/transfer-status.enum';
import { TransactionEntity } from '../transactions/entities/transaction.entity';
import { WalletEntity } from '../wallets/entities/wallet.entity';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { TransferEntity } from './entities/transfer.entity';

interface PersistAtomicTransferArgs {
  sourceWallet: WalletEntity;
  destinationWallet: WalletEntity;
  amountMinorUnits: number;
  memo?: string;
}

@Injectable()
export class TransfersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(TransferEntity)
    private readonly transferRepository: Repository<TransferEntity>,
  ) {}

  async transfer(createTransferDto: CreateTransferDto) {
    return this.dataSource.transaction(async (manager) => {
      const walletRepo = manager.getRepository(WalletEntity);

      const [sourceWallet, destinationWallet] = await Promise.all([
        walletRepo.findOne({ where: { id: createTransferDto.sourceWalletId } }),
        walletRepo.findOne({ where: { id: createTransferDto.destinationWalletId } }),
      ]);

      if (!sourceWallet) {
        throw new ResourceNotFoundException(
          'Source wallet',
          createTransferDto.sourceWalletId,
        );
      }

      if (!destinationWallet) {
        throw new ResourceNotFoundException(
          'Destination wallet',
          createTransferDto.destinationWalletId,
        );
      }

      if (sourceWallet.id === destinationWallet.id) {
        throw new BusinessException(
          'SELF_TRANSFER_NOT_ALLOWED',
          'Source and destination wallets must be different',
          HttpStatus.BAD_REQUEST,
        );
      }

      if (sourceWallet.balanceMinorUnits < createTransferDto.amountMinorUnits) {
        throw new BusinessException(
          'INSUFFICIENT_FUNDS',
          'Wallet balance is not enough',
          HttpStatus.BAD_REQUEST,
        );
      }

      sourceWallet.balanceMinorUnits -= createTransferDto.amountMinorUnits;
      destinationWallet.balanceMinorUnits += createTransferDto.amountMinorUnits;

      await walletRepo.save([sourceWallet, destinationWallet]);

      return this.persistAtomicTransfer(manager, {
        sourceWallet,
        destinationWallet,
        amountMinorUnits: createTransferDto.amountMinorUnits,
        memo: createTransferDto.memo,
      });
    });
  }

  async findOneById(id: string) {
    const transfer = await this.transferRepository.findOne({
      where: { id },
      relations: {
        sourceWallet: true,
        destinationWallet: true,
      },
    });

    if (!transfer) {
      throw new ResourceNotFoundException('Transfer', id);
    }

    return this.toTransferView(transfer);
  }

  private async persistAtomicTransfer(
    manager: EntityManager,
    args: PersistAtomicTransferArgs,
  ) {
    const transferRepo = manager.getRepository(TransferEntity);
    const transactionRepo = manager.getRepository(TransactionEntity);

    const transfer = transferRepo.create({
      amountMinorUnits: args.amountMinorUnits,
      memo: args.memo ?? null,
      status: TransferStatus.COMPLETED,
      sourceWallet: args.sourceWallet,
      destinationWallet: args.destinationWallet,
    });

    const savedTransfer = await transferRepo.save(transfer);

    const outgoingTransaction = transactionRepo.create({
      wallet: args.sourceWallet,
      transfer: savedTransfer,
      type: TransactionType.TRANSFER_OUT,
      amountMinorUnits: args.amountMinorUnits,
      balanceAfterMinorUnits: args.sourceWallet.balanceMinorUnits,
      memo: args.memo ?? null,
    });

    const incomingTransaction = transactionRepo.create({
      wallet: args.destinationWallet,
      transfer: savedTransfer,
      type: TransactionType.TRANSFER_IN,
      amountMinorUnits: args.amountMinorUnits,
      balanceAfterMinorUnits: args.destinationWallet.balanceMinorUnits,
      memo: args.memo ?? null,
    });

    await transactionRepo.save([outgoingTransaction, incomingTransaction]);

    return this.toTransferView(savedTransfer, args.sourceWallet, args.destinationWallet);
  }

  private toTransferView(
    transfer: TransferEntity,
    sourceWallet?: WalletEntity,
    destinationWallet?: WalletEntity,
  ) {
    return {
      id: transfer.id,
      amountMinorUnits: transfer.amountMinorUnits,
      memo: transfer.memo,
      status: transfer.status,
      createdAt: transfer.createdAt,
      sourceWalletId: sourceWallet?.id ?? transfer.sourceWallet?.id ?? null,
      destinationWalletId:
        destinationWallet?.id ?? transfer.destinationWallet?.id ?? null,
    };
  }
}
