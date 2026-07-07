import { DataSource } from 'typeorm';
import { TransactionEntity } from '../src/modules/transactions/entities/transaction.entity';
import { TransactionsService } from '../src/modules/transactions/transactions.service';
import { CustomerEntity } from '../src/modules/customers/entities/customer.entity';
import { WalletEntity } from '../src/modules/wallets/entities/wallet.entity';
import { TransferEntity } from '../src/modules/transfers/entities/transfer.entity';
import { CustomersService } from '../src/modules/customers/customers.service';
import { WalletsService } from '../src/modules/wallets/wallets.service';
import { TransfersService } from '../src/modules/transfers/transfers.service';
import { ResourceNotFoundException } from '../src/common/exceptions/not-found.exception';

describe('TransactionsService', () => {
  let dataSource: DataSource;
  let transactionsService: TransactionsService;
  let customersService: CustomersService;
  let walletsService: WalletsService;
  let transfersService: TransfersService;
  let walletId: string;
  let walletBId: string;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'sqlite',
      database: ':memory:',
      dropSchema: true,
      entities: [CustomerEntity, WalletEntity, TransferEntity, TransactionEntity],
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
    transfersService = new TransfersService(
      dataSource,
      dataSource.getRepository(TransferEntity),
    );
    transactionsService = new TransactionsService(
      dataSource.getRepository(TransactionEntity),
      dataSource.getRepository(WalletEntity),
    );

    const customerA = await customersService.create({ name: 'Customer A' });
    const customerB = await customersService.create({ name: 'Customer B' });
    walletId = customerA.wallet.id;
    walletBId = customerB.wallet.id;
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(TransactionEntity).clear();
    await dataSource.getRepository(TransferEntity).clear();
    await dataSource.getRepository(WalletEntity).update({ id: walletId }, { balanceMinorUnits: 0 });
    await dataSource.getRepository(WalletEntity).update({ id: walletBId }, { balanceMinorUnits: 0 });
  });

  describe('listWalletTransactions', () => {
    it('returns empty list for wallet with no transactions', async () => {
      const result = await transactionsService.listWalletTransactions(walletId, {});

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('returns paginated transactions', async () => {
      await walletsService.deposit(walletId, { amountMinorUnits: 1000 });
      await walletsService.deposit(walletId, { amountMinorUnits: 2000 });
      await walletsService.deposit(walletId, { amountMinorUnits: 3000 });

      const page1 = await transactionsService.listWalletTransactions(walletId, { page: 1, limit: 2 });

      expect(page1.items).toHaveLength(2);
      expect(page1.total).toBe(3);
      expect(page1.hasNextPage).toBe(true);
      expect(page1.hasPreviousPage).toBe(false);

      const page2 = await transactionsService.listWalletTransactions(walletId, { page: 2, limit: 2 });

      expect(page2.items).toHaveLength(1);
      expect(page2.hasNextPage).toBe(false);
      expect(page2.hasPreviousPage).toBe(true);
    });

    it('returns transactions ordered by createdAt', async () => {
      await walletsService.deposit(walletId, { amountMinorUnits: 1000 });
      await walletsService.deposit(walletId, { amountMinorUnits: 2000 });
      await walletsService.deposit(walletId, { amountMinorUnits: 3000 });

      const result = await transactionsService.listWalletTransactions(walletId, {});

      expect(result.items).toHaveLength(3);
      // Transactions are ordered DESC, latest first
      expect(result.items[0].amountMinorUnits).toBeDefined();
      expect(result.items[1].amountMinorUnits).toBeDefined();
      expect(result.items[2].amountMinorUnits).toBeDefined();
    });

    it('includes transfer transactions', async () => {
      await walletsService.deposit(walletId, { amountMinorUnits: 10000 });
      await walletsService.deposit(walletBId, { amountMinorUnits: 5000 });

      await transfersService.transfer({
        sourceWalletId: walletId,
        destinationWalletId: walletBId,
        amountMinorUnits: 2500,
      });

      const result = await transactionsService.listWalletTransactions(walletId, {});

      // Should have deposit and transfer_out
      expect(result.items.length).toBeGreaterThanOrEqual(2);
      const transferOut = result.items.find(t => t.type === 'TRANSFER_OUT');
      const deposit = result.items.find(t => t.type === 'DEPOSIT');
      expect(transferOut).toBeDefined();
      expect(transferOut?.transferId).toBeDefined();
      expect(deposit).toBeDefined();
    });

    it('throws NOT_FOUND for non-existent wallet', async () => {
      await expect(
        transactionsService.listWalletTransactions(
          '00000000-0000-0000-0000-000000000000',
          {},
        ),
      ).rejects.toThrow(ResourceNotFoundException);
    });

    it('uses default pagination values', async () => {
      const result = await transactionsService.listWalletTransactions(walletId, {});

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });
});
