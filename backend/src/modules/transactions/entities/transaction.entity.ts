import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TransactionType } from '../../../shared/enums/transaction-type.enum';
import { TransferEntity } from '../../transfers/entities/transfer.entity';
import { WalletEntity } from '../../wallets/entities/wallet.entity';

@Entity({ name: 'transactions' })
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  type: TransactionType;

  @Column({ type: 'integer' })
  amountMinorUnits: number;

  @Column({ type: 'integer' })
  balanceAfterMinorUnits: number;

  @Column({ type: 'text', nullable: true })
  memo: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @ManyToOne(() => WalletEntity, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'walletId' })
  wallet: WalletEntity;

  @ManyToOne(() => TransferEntity, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'transferId' })
  transfer: TransferEntity | null;
}
