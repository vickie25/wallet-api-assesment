import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { CustomerEntity } from '../modules/customers/entities/customer.entity';
import { TransactionEntity } from '../modules/transactions/entities/transaction.entity';
import { TransferEntity } from '../modules/transfers/entities/transfer.entity';
import { WalletEntity } from '../modules/wallets/entities/wallet.entity';

export const createTypeOrmOptions = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const databaseFile = configService.get<string>('DATABASE_FILE', 'wallet.sqlite');
  const databasePath = join(process.cwd(), databaseFile);

  return {
    type: 'sqlite',
    database: databasePath,
    entities: [CustomerEntity, WalletEntity, TransferEntity, TransactionEntity],
    synchronize: nodeEnv !== 'production',
    logging: nodeEnv === 'development',
    autoLoadEntities: false,
  };
};
