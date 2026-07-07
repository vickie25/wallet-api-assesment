import { DataSource } from 'typeorm';
import { CustomerEntity } from '../src/modules/customers/entities/customer.entity';
import { CustomersService } from '../src/modules/customers/customers.service';
import { WalletEntity } from '../src/modules/wallets/entities/wallet.entity';
import { ResourceNotFoundException } from '../src/common/exceptions/not-found.exception';

describe('CustomersService', () => {
  let dataSource: DataSource;
  let customersService: CustomersService;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'sqlite',
      database: ':memory:',
      dropSchema: true,
      entities: [CustomerEntity, WalletEntity],
      synchronize: true,
    });
    await dataSource.initialize();

    customersService = new CustomersService(
      dataSource,
      dataSource.getRepository(CustomerEntity),
      dataSource.getRepository(WalletEntity),
    );
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(WalletEntity).clear();
    await dataSource.getRepository(CustomerEntity).clear();
  });

  describe('create', () => {
    it('creates a customer with a wallet atomically', async () => {
      const result = await customersService.create({
        name: 'Alice Smith',
        email: 'alice@example.com',
      });

      expect(result).toMatchObject({
        name: 'Alice Smith',
        email: 'alice@example.com',
      });
      expect(result.id).toBeDefined();
      expect(result.wallet).toBeDefined();
      expect(result.wallet.id).toBeDefined();
      expect(result.wallet.balanceMinorUnits).toBe(0);

      const customer = await dataSource
        .getRepository(CustomerEntity)
        .findOneByOrFail({ id: result.id });
      expect(customer.name).toBe('Alice Smith');

      const wallet = await dataSource
        .getRepository(WalletEntity)
        .findOneByOrFail({ customer: { id: result.id } });
      expect(wallet.balanceMinorUnits).toBe(0);
    });

    it('creates a customer without email', async () => {
      const result = await customersService.create({
        name: 'Bob Johnson',
      });

      expect(result.name).toBe('Bob Johnson');
      expect(result.email).toBeNull();
      expect(result.wallet.balanceMinorUnits).toBe(0);
    });

    it('creates multiple customers with unique wallets', async () => {
      const customer1 = await customersService.create({ name: 'Customer 1' });
      const customer2 = await customersService.create({ name: 'Customer 2' });

      expect(customer1.id).not.toBe(customer2.id);
      expect(customer1.wallet.id).not.toBe(customer2.wallet.id);
    });
  });

  describe('findOneById', () => {
    it('returns customer with wallet details', async () => {
      const created = await customersService.create({
        name: 'Test User',
        email: 'test@example.com',
      });

      const result = await customersService.findOneById(created.id);

      expect(result).toMatchObject({
        id: created.id,
        name: 'Test User',
        email: 'test@example.com',
      });
      expect(result.wallet.balanceMinorUnits).toBe(0);
    });

    it('throws NOT_FOUND for non-existent customer', async () => {
      await expect(
        customersService.findOneById('00000000-0000-0000-0000-000000000000'),
      ).rejects.toThrow(ResourceNotFoundException);
    });

    it('reflects updated wallet balance', async () => {
      const created = await customersService.create({ name: 'Test User' });

      await dataSource.getRepository(WalletEntity).update(
        { id: created.wallet.id },
        { balanceMinorUnits: 5000 },
      );

      const result = await customersService.findOneById(created.id);
      expect(result.wallet.balanceMinorUnits).toBe(5000);
    });
  });
});
