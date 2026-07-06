import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ResourceNotFoundException } from '../../common/exceptions/not-found.exception';
import { TransactionType } from '../../shared/enums/transaction-type.enum';
import { TransactionEntity } from '../transactions/entities/transaction.entity';
import { DepositFundsDto } from './dto/deposit-funds.dto';
import { WalletEntity } from './entities/wallet.entity';

@Injectable()
export class WalletsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(WalletEntity)
    private readonly walletRepository: Repository<WalletEntity>,
  ) {}

  async getBalance(walletId: string) {
    const wallet = await this.walletRepository.findOne({
      where: { id: walletId },
      relations: { customer: true },
    });

    if (!wallet) {
      throw new ResourceNotFoundException('Wallet', walletId);
    }

    return this.toWalletView(wallet);
  }

  async deposit(walletId: string, depositFundsDto: DepositFundsDto) {
    return this.dataSource.transaction(async (manager) => {
      const walletRepo = manager.getRepository(WalletEntity);
      const transactionRepo = manager.getRepository(TransactionEntity);

      const wallet = await walletRepo.findOne({
        where: { id: walletId },
        relations: { customer: true },
      });

      if (!wallet) {
        throw new ResourceNotFoundException('Wallet', walletId);
      }

      wallet.balanceMinorUnits += depositFundsDto.amountMinorUnits;
      await walletRepo.save(wallet);

      const transaction = transactionRepo.create({
        wallet,
        type: TransactionType.DEPOSIT,
        amountMinorUnits: depositFundsDto.amountMinorUnits,
        balanceAfterMinorUnits: wallet.balanceMinorUnits,
        memo: depositFundsDto.memo ?? null,
      });
      const savedTransaction = await transactionRepo.save(transaction);

      return {
        wallet: this.toWalletView(wallet),
        transaction: this.toTransactionView(savedTransaction),
      };
    });
  }

  private toWalletView(wallet: WalletEntity) {
    return {
      id: wallet.id,
      customerId: wallet.customer?.id ?? null,
      balanceMinorUnits: wallet.balanceMinorUnits,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
    };
  }

  private toTransactionView(transaction: TransactionEntity) {
    return {
      id: transaction.id,
      walletId: transaction.wallet?.id ?? null,
      transferId: transaction.transfer?.id ?? null,
      type: transaction.type,
      amountMinorUnits: transaction.amountMinorUnits,
      balanceAfterMinorUnits: transaction.balanceAfterMinorUnits,
      memo: transaction.memo,
      createdAt: transaction.createdAt,
    };
  }
}
