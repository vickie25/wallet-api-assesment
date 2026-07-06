import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionEntity } from '../transactions/entities/transaction.entity';
import { WalletEntity } from '../wallets/entities/wallet.entity';
import { TransfersController } from './transfers.controller';
import { TransferEntity } from './entities/transfer.entity';
import { TransfersService } from './transfers.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransferEntity, TransactionEntity, WalletEntity])],
  controllers: [TransfersController],
  providers: [TransfersService],
  exports: [TransfersService],
})
export class TransfersModule {}
