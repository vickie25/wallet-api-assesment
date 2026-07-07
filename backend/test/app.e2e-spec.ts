import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { createGlobalValidationPipe } from './../src/common/pipes/validation.pipe';
import { HttpExceptionFilter } from './../src/common/filters/http-exception.filter';

describe('Wallet API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(createGlobalValidationPipe());
    await app.init();
  });

  describe('Health Check', () => {
    it('/health (GET) - returns ok', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect({ status: 'ok' });
    });
  });

  describe('Customer Management', () => {
    let customerId: string;
    let walletId: string;

    it('POST /customers - creates customer with wallet', async () => {
      const response = await request(app.getHttpServer())
        .post('/customers')
        .send({ name: 'Test User', email: 'test@example.com' })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('Test User');
      expect(response.body.wallet).toBeDefined();
      expect(response.body.wallet.balanceMinorUnits).toBe(0);

      customerId = response.body.id;
      walletId = response.body.wallet.id;
    });

    it('GET /customers/:id - returns customer with wallet', async () => {
      const response = await request(app.getHttpServer())
        .get(`/customers/${customerId}`)
        .expect(200);

      expect(response.body.id).toBe(customerId);
      expect(response.body.wallet.id).toBe(walletId);
    });

    it('GET /customers/:id - returns 404 for non-existent', async () => {
      await request(app.getHttpServer())
        .get('/customers/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });
  });

  describe('Wallet Operations', () => {
    let walletId: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post('/customers')
        .send({ name: 'Wallet Test User' });
      walletId = response.body.wallet.id;
    });

    it('POST /wallets/:id/deposits - deposits funds', async () => {
      const response = await request(app.getHttpServer())
        .post(`/wallets/${walletId}/deposits`)
        .send({ amountMinorUnits: 10000, memo: 'Test deposit' })
        .expect(201);

      expect(response.body.wallet.balanceMinorUnits).toBe(10000);
      expect(response.body.transaction.type).toBe('DEPOSIT');
    });

    it('GET /wallets/:id/balance - returns balance', async () => {
      const response = await request(app.getHttpServer())
        .get(`/wallets/${walletId}/balance`)
        .expect(200);

      expect(response.body.balanceMinorUnits).toBe(10000);
    });
  });

  describe('Transfers', () => {
    let walletAId: string;
    let walletBId: string;
    let transferId: string;

    beforeAll(async () => {
      const customerA = await request(app.getHttpServer())
        .post('/customers')
        .send({ name: 'Transfer User A' });
      walletAId = customerA.body.wallet.id;

      const customerB = await request(app.getHttpServer())
        .post('/customers')
        .send({ name: 'Transfer User B' });
      walletBId = customerB.body.wallet.id;

      await request(app.getHttpServer())
        .post(`/wallets/${walletAId}/deposits`)
        .send({ amountMinorUnits: 10000 });
    });

    it('POST /transfers - successful transfer', async () => {
      const response = await request(app.getHttpServer())
        .post('/transfers')
        .send({
          sourceWalletId: walletAId,
          destinationWalletId: walletBId,
          amountMinorUnits: 2500,
          memo: 'Test transfer',
        })
        .expect(201);

      expect(response.body.status).toBe('COMPLETED');
      expect(response.body.amountMinorUnits).toBe(2500);
      transferId = response.body.id;
    });

    it('POST /transfers - insufficient funds', async () => {
      const response = await request(app.getHttpServer())
        .post('/transfers')
        .send({
          sourceWalletId: walletBId,
          destinationWalletId: walletAId,
          amountMinorUnits: 999999,
        })
        .expect(400);

      expect(response.body.error).toBe('INSUFFICIENT_FUNDS');
    });

    it('POST /transfers - self transfer rejected', async () => {
      const response = await request(app.getHttpServer())
        .post('/transfers')
        .send({
          sourceWalletId: walletAId,
          destinationWalletId: walletAId,
          amountMinorUnits: 1000,
        })
        .expect(400);

      expect(response.body.error).toBe('SELF_TRANSFER_NOT_ALLOWED');
    });

    it('GET /transfers/:id - returns transfer', async () => {
      const response = await request(app.getHttpServer())
        .get(`/transfers/${transferId}`)
        .expect(200);

      expect(response.body.id).toBe(transferId);
      expect(response.body.status).toBe('COMPLETED');
    });
  });

  describe('Transaction History', () => {
    let walletId: string;

    beforeAll(async () => {
      const customer = await request(app.getHttpServer())
        .post('/customers')
        .send({ name: 'Transaction History User' });
      walletId = customer.body.wallet.id;

      await request(app.getHttpServer())
        .post(`/wallets/${walletId}/deposits`)
        .send({ amountMinorUnits: 5000 });
    });

    it('GET /wallets/:walletId/transactions - returns paginated transactions', async () => {
      const response = await request(app.getHttpServer())
        .get(`/wallets/${walletId}/transactions?page=1&limit=10`)
        .expect(200);

      expect(response.body.items).toBeDefined();
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(10);
    });
  });

  afterAll(async () => {
    await app.close();
  });
});
