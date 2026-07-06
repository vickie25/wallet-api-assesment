# Wallet & Payments API

A NestJS + TypeORM + SQLite backend for managing customers, wallets, deposits, and atomic transfers.

## Setup

```bash
npm install
npm run start:dev
```

The app reads these environment variables:

```bash
PORT=3000
DATABASE_FILE=wallet.sqlite
NODE_ENV=development
```

## Scripts

```bash
npm run start:dev
npm run test
npm run test:e2e
npm run build
```

## Architecture

The codebase is organized by feature, not by generic layers.

- `src/config/` centralizes runtime and database configuration.
- `src/common/` holds exceptions, filters, and shared utilities.
- `src/database/` wires TypeORM.
- `src/modules/customers/` handles customer creation and customer lookup.
- `src/modules/wallets/` handles balances and deposits.
- `src/modules/transfers/` handles atomic money movement and transfer lookup.
- `src/modules/transactions/` handles paginated wallet transaction history.

Each feature owns its controller, service, DTOs, entities, and module wiring.

## Database Schema

### `customers`
- `id` UUID primary key
- `name` required display name
- `email` optional unique email address
- timestamps

### `wallets`
- `id` UUID primary key
- `customerId` one-to-one foreign key
- `balanceMinorUnits` integer balance in minor units
- timestamps

### `transfers`
- `id` UUID primary key
- `sourceWalletId` foreign key
- `destinationWalletId` foreign key
- `amountMinorUnits` integer
- `memo` optional note
- `status` transfer lifecycle state
- timestamps

### `transactions`
- `id` UUID primary key
- `walletId` foreign key
- `transferId` nullable foreign key
- `type` deposit, transfer in, or transfer out
- `amountMinorUnits` integer
- `balanceAfterMinorUnits` integer snapshot
- `memo` optional note
- timestamps

### Why this shape
- Wallet balances stay on the wallet row for fast reads.
- Transfers are a dedicated business record, separate from wallet ledger rows.
- Transactions provide an immutable history per wallet.
- Minor units avoid floating-point rounding issues.

## Money Handling

Money is stored as integer minor units only.

- `10.50` becomes `1050`
- No floats or decimals are used for balance math
- Every transfer and deposit updates balances inside a database transaction

## Error Handling

All errors use the same response shape:

```json
{
  "statusCode": 400,
  "error": "INSUFFICIENT_FUNDS",
  "message": "Wallet balance is not enough",
  "timestamp": "2026-07-06T00:00:00.000Z",
  "path": "/transfers"
}
```

Validation failures include field-level details in `details`.

### Error codes
- `VALIDATION_ERROR`
- `NOT_FOUND`
- `INSUFFICIENT_FUNDS`
- `SELF_TRANSFER_NOT_ALLOWED`
- `INTERNAL_SERVER_ERROR`

## API Examples

### Create customer

```bash
curl -X POST http://localhost:3000/customers \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'
```

### Deposit funds

```bash
curl -X POST http://localhost:3000/wallets/<walletId>/deposits \
  -H "Content-Type: application/json" \
  -d '{"amountMinorUnits":1050,"memo":"Top up"}'
```

### Successful transfer

```bash
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"sourceWalletId":"<walletA>","destinationWalletId":"<walletB>","amountMinorUnits":2500,"memo":"Rent split"}'
```

### Failed transfer: insufficient funds

```bash
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"sourceWalletId":"<walletA>","destinationWalletId":"<walletB>","amountMinorUnits":999999}'
```

## Trade-offs

- SQLite keeps the take-home simple and portable, but it is not a production concurrency database.
- The repository uses TypeORM transactions to protect balance changes and ledger writes.
- I prioritized clarity and correctness over adding extra abstraction layers.
- Customer creation and wallet creation are handled together so the API always produces a usable wallet.

## Future Improvements

- Add migrations instead of `synchronize: true` outside development.
- Add a pagination metadata schema that is shared across endpoints.
- Introduce request IDs and structured logging.
- Add idempotency keys for deposits and transfers.
- Split the transaction ledger into a dedicated read model if traffic grows.
- Add OpenAPI/Swagger docs and more e2e coverage.
