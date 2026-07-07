import { DataSource } from 'typeorm';
import { WalletEntity } from '../src/modules/wallets/entities/wallet.entity';
import { WalletsService } from '../src/modules/wallets/wallets.service';
import { CustomerEntity } from '../src/modules/customers/entities/customer.entity';
import { TransactionEntity } from '../src/modules/transactions/entities/transaction.entity';
import { TransferEntity } from '../src/modules/transfers/entities/transfer.entity';
import { CustomersService } from '../src/modules/customers/customers.service';
import { ResourceNotFoundException } from '../src/common/exceptions/not-found.exception';

describe('WalletsService', () => {
  let dataSource: DataSource;
  let walletsService: WalletsService;
  let customersService: CustomersService;
  let walletId: string;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'sqlite',
      database: ':memory:',
      dropSchema: true,
      entities: [CustomerEntity, WalletEntity, TransactionEntity, TransferEntity],
      synchronize: true,
    });
    await dataSource.initialize();

    customersService = new CustomersService(
      dataSource,
      dataSource.getRepository(CustomerEntity),
      dataSource.getRepository(WalletEntity),
    );
    walletsService = new WalletsService(
      dataSource,
      dataSource.getRepository(WalletEntity),
    );

    const customer = await customersService.create({ name: 'Test User' });
    walletId = customer.wallet.id;
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(TransactionEntity).clear();
    await dataSource.getRepository(WalletEntity).update(
      { id: walletId },
      { balanceMinorUnits: 0 },
    );
  });

  describe('getBalance', () => {
    it('returns wallet balance', async () => {
      const result = await walletsService.getBalance(walletId);

      expect(result).toMatchObject({
        id: walletId,
        balanceMinorUnits: 0,
      });
    });

    it('throws NOT_FOUND for non-existent wallet', async () => {
      await expect(
        walletsService.getBalance('00000000-0000-0000-0000-000000000000'),
      ).rejects.toThrow(ResourceNotFoundException);
    });
  });

  describe('deposit', () => {
    it('deposits funds and creates transaction', async () => {
      const result = await walletsService.deposit(walletId, {
        amountMinorUnits: 10000,
        memo: 'Test deposit',
      });

      expect(result.wallet.balanceMinorUnits).toBe(10000);
      expect(result.transaction).toMatchObject({
        type: 'DEPOSIT',
        amountMinorUnits: 10000,
        balanceAfterMinorUnits: 10000,
        memo: 'Test deposit',
      });

      const wallet = await dataSource
        .getRepository(WalletEntity)
        .findOneByOrFail({ id: walletId });
      expect(wallet.balanceMinorUnits).toBe(10000);

      const transactions = await dataSource
        .getRepository(TransactionEntity)
        .findBy({ wallet: { id: walletId } });
      expect(transactions).toHaveLength(1);
    });

    it('accumulates multiple deposits', async () => {
      await walletsService.deposit(walletId, { amountMinorUnits: 5000 });
      await walletsService.deposit(walletId, { amountMinorUnits: 3000 });

      const result = await walletsService.getBalance(walletId);
      expect(result.balanceMinorUnits).toBe(8000);
    });

    it('throws NOT_FOUND for non-existent wallet', async () => {
      await expect(
        walletsService.deposit('00000000-0000-0000-0000-000000000000', {
          amountMinorUnits: 1000,
        }),
      ).rejects.toThrow(ResourceNotFoundException);
    });

    it('records balanceAfterMinorUnits correctly', async () => {
      await walletsService.deposit(walletId, { amountMinorUnits: 5000 });
      const result = await walletsService.deposit(walletId, {
        amountMinorUnits: 3000,
      });

      expect(result.transaction.balanceAfterMinorUnits).toBe(8000);
    });
  });
});
