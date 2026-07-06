import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResourceNotFoundException } from '../../common/exceptions/not-found.exception';
import { PaginatedResult } from '../../shared/interfaces/paginated-result.interface';
import { ListWalletTransactionsQueryDto } from './dto/list-wallet-transactions.query.dto';
import { TransactionEntity } from './entities/transaction.entity';
import { WalletEntity } from '../wallets/entities/wallet.entity';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(TransactionEntity)
    private readonly transactionRepository: Repository<TransactionEntity>,
    @InjectRepository(WalletEntity)
    private readonly walletRepository: Repository<WalletEntity>,
  ) {}

  async listWalletTransactions(
    walletId: string,
    query: ListWalletTransactionsQueryDto,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const wallet = await this.walletRepository.findOneBy({ id: walletId });

    if (!wallet) {
      throw new ResourceNotFoundException('Wallet', walletId);
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [transactions, total] = await this.transactionRepository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.transfer', 'transfer')
      .leftJoinAndSelect('transaction.wallet', 'wallet')
      .where('wallet.id = :walletId', { walletId })
      .orderBy('transaction.createdAt', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      items: transactions.map((transaction) => ({
        id: transaction.id,
        walletId: transaction.wallet?.id ?? walletId,
        transferId: transaction.transfer?.id ?? null,
        type: transaction.type,
        amountMinorUnits: transaction.amountMinorUnits,
        balanceAfterMinorUnits: transaction.balanceAfterMinorUnits,
        memo: transaction.memo,
        createdAt: transaction.createdAt,
      })),
      page,
      limit,
      total,
      hasNextPage: skip + transactions.length < total,
      hasPreviousPage: page > 1,
    };
  }
}
