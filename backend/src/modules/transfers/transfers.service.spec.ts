import { DataSource } from 'typeorm';
import { CustomerEntity } from '../customers/entities/customer.entity';
import { CustomersService } from '../customers/customers.service';
import { TransactionEntity } from '../transactions/entities/transaction.entity';
import { TransferEntity } from './entities/transfer.entity';
import { TransfersService } from './transfers.service';
import { WalletEntity } from '../wallets/entities/wallet.entity';
import { WalletsService } from '../wallets/wallets.service';

describe('TransfersService', () => {
  let dataSource: DataSource;
  let customersService: CustomersService;
  let walletsService: WalletsService;
  let transfersService: TransfersService;
  let sourceWalletId: string;
  let destinationWalletId: string;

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

    const sourceCustomer = await customersService.create({ name: 'Source Wallet Holder' });
    const destinationCustomer = await customersService.create({ name: 'Destination Wallet Holder' });
    sourceWalletId = sourceCustomer.wallet.id;
    destinationWalletId = destinationCustomer.wallet.id;
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  beforeEach(async () => {
    await dataSource.getRepository(TransactionEntity).clear();
    await dataSource.getRepository(TransferEntity).clear();
    await dataSource.getRepository(WalletEntity).update({ id: sourceWalletId }, { balanceMinorUnits: 0 });
    await dataSource.getRepository(WalletEntity).update({ id: destinationWalletId }, { balanceMinorUnits: 0 });
    await walletsService.deposit(sourceWalletId, { amountMinorUnits: 10_000 });
  });

  it('transfers funds atomically and records the ledger', async () => {
    const result = await transfersService.transfer({
      sourceWalletId,
      destinationWalletId,
      amountMinorUnits: 2_500,
      memo: 'rent split',
    });

    expect(result).toMatchObject({
      amountMinorUnits: 2_500,
      status: 'COMPLETED',
      sourceWalletId,
      destinationWalletId,
    });

    const sourceWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: sourceWalletId });
    const destinationWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: destinationWalletId });
    const transferCount = await dataSource.getRepository(TransferEntity).count();
    const transactionCount = await dataSource.getRepository(TransactionEntity).count();

    expect(sourceWallet.balanceMinorUnits).toBe(7_500);
    expect(destinationWallet.balanceMinorUnits).toBe(2_500);
    expect(transferCount).toBe(1);
    expect(transactionCount).toBe(3);
  });

  it('rejects transfers when the source balance is too low', async () => {
    await expect(
      transfersService.transfer({
        sourceWalletId,
        destinationWalletId,
        amountMinorUnits: 25_000,
      }),
    ).rejects.toMatchObject({ status: 400 });

    const sourceWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: sourceWalletId });
    const destinationWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: destinationWalletId });
    const transferCount = await dataSource.getRepository(TransferEntity).count();
    const transactionCount = await dataSource.getRepository(TransactionEntity).count();

    expect(sourceWallet.balanceMinorUnits).toBe(10_000);
    expect(destinationWallet.balanceMinorUnits).toBe(0);
    expect(transferCount).toBe(0);
    expect(transactionCount).toBe(1);
  });

  it('rolls back the entire transaction if ledger persistence throws', async () => {
    const persistSpy = jest
      .spyOn(transfersService as any, 'persistAtomicTransfer')
      .mockRejectedValueOnce(new Error('boom'));

    await expect(
      transfersService.transfer({
        sourceWalletId,
        destinationWalletId,
        amountMinorUnits: 1_000,
      }),
    ).rejects.toThrow('boom');

    const sourceWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: sourceWalletId });
    const destinationWallet = await dataSource.getRepository(WalletEntity).findOneByOrFail({ id: destinationWalletId });
    const transferCount = await dataSource.getRepository(TransferEntity).count();
    const transactionCount = await dataSource.getRepository(TransactionEntity).count();

    expect(sourceWallet.balanceMinorUnits).toBe(10_000);
    expect(destinationWallet.balanceMinorUnits).toBe(0);
    expect(transferCount).toBe(0);
    expect(transactionCount).toBe(1);
    expect(persistSpy).toHaveBeenCalledTimes(1);
  });
});
