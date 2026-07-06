import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TransferStatus } from '../../../shared/enums/transfer-status.enum';
import { WalletEntity } from '../../wallets/entities/wallet.entity';

@Entity({ name: 'transfers' })
export class TransferEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'integer' })
  amountMinorUnits: number;

  @Column({ type: 'text', nullable: true })
  memo: string | null;

  @Column({ type: 'text', default: TransferStatus.COMPLETED })
  status: TransferStatus;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @ManyToOne(() => WalletEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'sourceWalletId' })
  sourceWallet: WalletEntity;

  @ManyToOne(() => WalletEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'destinationWalletId' })
  destinationWallet: WalletEntity;
}
