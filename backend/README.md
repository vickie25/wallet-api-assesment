# Wallet & Payments API

A NestJS + TypeORM + SQLite backend for managing customers, wallets, deposits, and atomic money transfers.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Setup & Running](#setup--running)
3. [Running Tests](#running-tests)
4. [Using Postman](#using-postman)
5. [Architecture Overview](#architecture-overview)
6. [Database Schema](#database-schema)
7. [Database Choice](#database-choice)
8. [Money Representation](#money-representation)
9. [Error Handling](#error-handling)
10. [API Reference](#api-reference)
11. [Trade-offs & Assumptions](#trade-offs--assumptions)
12. [What I Would Do Next](#what-i-would-do-next)

---

## Prerequisites

- **Node.js** v18 or higher — [nodejs.org](https://nodejs.org)
- **npm** v9 or higher (comes with Node.js)

No database server required. SQLite is file-based and ships automatically.

---

## Setup & Running

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment (optional)

The app works out of the box with no `.env` file. To override defaults, create `.env` in this folder:

```bash
PORT=3000                   # Server port (default: 3000)
DATABASE_FILE=wallet.sqlite # SQLite file name (default: wallet.sqlite)
NODE_ENV=development        # Environment (default: development)
```

### 3. Start the development server

```bash
npm run start:dev
```

The API will be available at **http://localhost:3000**

You should see:
```
[Nest] LOG [NestApplication] Nest application successfully started
```

### 4. Verify it is running

```bash
curl http://localhost:3000/health
# Expected: { "status": "ok" }
```

### Other scripts

| Command | What it does |
|---------|-------------|
| `npm run start:dev` | Start dev server with hot-reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start:prod` | Run production build (requires `build` first) |
| `npm run lint` | Run ESLint |
| `npm run format` | Format with Prettier |

---

## Running Tests

This project has two separate test suites. Run them both after setting up.

### Unit & Service Tests (fast, no server needed)

These tests spin up an in-memory SQLite database — no running server required.

```bash
npm run test
```

**What is tested:**
- `src/app.controller.spec.ts` — health endpoint
- `src/modules/transfers/transfers.service.spec.ts` — core transfer logic

**Expected output:**
```
PASS  src/app.controller.spec.ts
PASS  src/modules/transfers/transfers.service.spec.ts

Tests:  4 passed, 4 total
```

---

### End-to-End & Integration Tests (all test/ folder tests)

These tests cover all four service layers (customers, wallets, transfers, transactions) plus full HTTP end-to-end tests.

```bash
npm run test:e2e
```

**What is tested:**

| File | Tests | Description |
|------|-------|-------------|
| `test/customers.service.spec.ts` | 6 tests | Customer creation, wallet auto-creation, lookup |
| `test/wallets.service.spec.ts` | 6 tests | Deposits, balance checks, error cases |
| `test/transfers.service.spec.ts` | 10 tests | Atomic transfers, rollback, insufficient funds |
| `test/transactions.service.spec.ts` | 6 tests | Pagination, transaction types, ordering |
| `test/app.e2e-spec.ts` | 10 tests | Full HTTP flow through the real NestJS app |

**Expected output:**
```
PASS  test/customers.service.spec.ts
PASS  test/wallets.service.spec.ts
PASS  test/transfers.service.spec.ts
PASS  test/transactions.service.spec.ts
PASS  test/app.e2e-spec.ts

Tests:  38 passed, 38 total
```

---

### Test Coverage Report

```bash
npm run test:cov
```

Generates an HTML coverage report in the `coverage/` folder. Open `coverage/lcov-report/index.html` in a browser to view it.

---

### Watch Mode (for development)

```bash
npm run test:watch
```

Re-runs affected tests every time you save a file. Useful while writing code.

---

### What Each Test Suite Validates

#### `customers.service.spec.ts`
- Creates a customer and wallet together in one atomic operation
- Customer without email stores `null` cleanly
- Multiple customers get unique wallet IDs
- `findOneById` returns customer with wallet details
- `findOneById` throws `NOT_FOUND` for missing IDs
- Wallet balance reflects updates correctly

#### `wallets.service.spec.ts`
- `getBalance` returns correct wallet info
- `getBalance` throws `NOT_FOUND` for missing wallet
- Deposit adds funds and creates a `DEPOSIT` transaction
- Multiple deposits accumulate correctly
- `balanceAfterMinorUnits` snapshot is recorded correctly
- Throws `NOT_FOUND` when depositing to missing wallet

#### `transfers.service.spec.ts`
- Successful transfer debits source and credits destination atomically
- Both wallets saved, transfer record created, two ledger entries written
- Insufficient funds → error thrown, zero balance changes, zero DB records
- Self-transfer → error thrown, balance unchanged
- Missing source wallet → `NOT_FOUND`
- Missing destination wallet → `NOT_FOUND`
- **Rollback test**: if ledger write throws mid-transaction, both wallet balances are fully restored and no transfer or transaction rows exist
- Two transaction entries per transfer: `TRANSFER_OUT` on source, `TRANSFER_IN` on destination
- `findOneById` retrieves correct transfer
- `findOneById` throws `NOT_FOUND` for missing ID

#### `transactions.service.spec.ts`
- Empty wallet returns empty list
- Pagination works correctly (page 1/2, hasNextPage, hasPreviousPage)
- Transactions ordered by `createdAt` descending
- Transfer-related transactions include `transferId`
- Deposit transactions have `transferId: null`
- Throws `NOT_FOUND` for missing wallet
- Default page and limit values applied

#### `app.e2e-spec.ts` (HTTP level)
- Health check returns 200
- `POST /customers` creates customer + wallet, returns 201
- `GET /customers/:id` returns correct customer
- `GET /customers/:id` returns 404 for unknown ID
- `POST /wallets/:id/deposits` deposits funds, returns 201
- `GET /wallets/:id/balance` returns correct balance
- `POST /transfers` completes successfully, returns 201
- `POST /transfers` returns `INSUFFICIENT_FUNDS` error
- `POST /transfers` returns `SELF_TRANSFER_NOT_ALLOWED` error
- `GET /transfers/:id` returns transfer
- `GET /wallets/:walletId/transactions` returns paginated list

---

## Using Postman

### Step 1 — Import the collection

1. Open Postman
2. Click **Import** (top-left)
3. Select the file `postman_collection.json` from this folder
4. Click **Import**

The collection "Wallet & Payments API" will appear in your sidebar.

### Step 2 — Make sure the server is running

```bash
npm run start:dev
```

The collection is pre-configured to use `http://localhost:3000`.

### Step 3 — Run requests in order

The requests are numbered. Run them **top to bottom** because later requests depend on IDs saved by earlier ones.

```
1.  Health Check                     → confirms server is up
2.  Create Customer A (Alice)        → saves walletAId automatically
3.  Create Customer B (Bob)          → saves walletBId automatically
4.  Deposit $100 to Wallet A         → Wallet A balance = 10000
5.  Deposit $50 to Wallet B          → Wallet B balance = 5000
6.  Transfer $25 - Success           → A=7500, B=7500, saves transferId
7.  Transfer - Insufficient Funds    → 400 INSUFFICIENT_FUNDS (expected)
8.  Transfer - Self Transfer         → 400 SELF_TRANSFER_NOT_ALLOWED (expected)
9.  Get Transfer by ID               → shows completed transfer
10. Get Customer A                   → shows customer + wallet
11. Get Wallet Balance               → shows current balance
12. List Wallet Transactions         → shows paginated history
```

### Step 4 — How variables work

When you run requests 2 and 3, Postman automatically saves:
- `walletAId` — Alice's wallet ID
- `walletBId` — Bob's wallet ID
- `customerAId` — Alice's customer ID
- `customerBId` — Bob's customer ID
- `transferId` — saved after request 6

All subsequent requests use these automatically. You do not need to copy-paste IDs.

To check saved values: click the collection → **Variables** tab.

### Step 5 — Run the full flow with Collection Runner

1. Click on the collection name **"Wallet & Payments API"**
2. Click **Run collection**
3. Keep the default order
4. Click **Run Wallet & Payments API**

This executes all 12 requests sequentially with automatic test assertions.

---

## Architecture Overview

The codebase follows **feature-based modular architecture**. Each domain (customers, wallets, transfers, transactions) owns its own controller, service, DTOs, entities, and module wiring. Nothing bleeds between modules except through explicit imports.

### Project Structure

```
src/
├── main.ts                        # Entry point — boots NestJS, registers globals
├── app.module.ts                  # Root module — imports all feature modules
├── app.controller.ts              # Health check endpoint
│
├── config/
│   ├── app.config.ts              # PORT, NODE_ENV, DATABASE_FILE
│   └── database.config.ts        # TypeORM connection factory
│
├── common/                        # Shared cross-cutting concerns
│   ├── constants/error-codes.ts   # All error code strings
│   ├── exceptions/
│   │   ├── business.exception.ts  # Base class for business rule errors
│   │   └── not-found.exception.ts # 404 helper
│   ├── filters/
│   │   └── http-exception.filter.ts  # Catches all errors, returns unified shape
│   ├── pipes/
│   │   └── validation.pipe.ts     # Global DTO validation
│   └── utils/
│       └── money.util.ts          # formatMinorUnits(1050) → "10.50"
│
├── shared/
│   ├── enums/
│   │   ├── transaction-type.enum.ts   # DEPOSIT | TRANSFER_IN | TRANSFER_OUT
│   │   └── transfer-status.enum.ts    # COMPLETED
│   └── interfaces/
│       └── paginated-result.interface.ts
│
├── database/
│   └── database.module.ts         # Wires TypeORM async with config
│
└── modules/
    ├── customers/
    │   ├── customers.controller.ts  # POST /customers, GET /customers/:id
    │   ├── customers.service.ts     # create(), findOneById()
    │   ├── customers.module.ts
    │   ├── dto/create-customer.dto.ts
    │   └── entities/customer.entity.ts
    │
    ├── wallets/
    │   ├── wallets.controller.ts    # GET /wallets/:id/balance, POST /wallets/:id/deposits
    │   ├── wallets.service.ts       # getBalance(), deposit()
    │   ├── wallets.module.ts
    │   ├── dto/deposit-funds.dto.ts
    │   └── entities/wallet.entity.ts
    │
    ├── transfers/
    │   ├── transfers.controller.ts  # POST /transfers, GET /transfers/:id
    │   ├── transfers.service.ts     # transfer(), findOneById()
    │   ├── transfers.service.spec.ts
    │   ├── transfers.module.ts
    │   ├── dto/create-transfer.dto.ts
    │   └── entities/transfer.entity.ts
    │
    └── transactions/
        ├── transactions.controller.ts  # GET /wallets/:walletId/transactions
        ├── transactions.service.ts     # listWalletTransactions()
        ├── transactions.module.ts
        ├── dto/list-wallet-transactions.query.dto.ts
        └── entities/transaction.entity.ts
```

### Request Flow

```
HTTP Request
    │
    ▼
ValidationPipe           ← class-validator checks all DTOs
    │
    ▼
Controller               ← routes request to correct service method
    │
    ▼
Service                  ← business logic, wrapped in DB transaction
    │
    ▼
TypeORM Repository       ← executes SQL against SQLite
    │
    ▼
HTTP Response
    │
    (on error)
    ▼
HttpExceptionFilter      ← formats ALL errors into the unified shape
```

---

## Database Schema

### Entity Relationship Diagram

```
┌──────────────────┐        1:1        ┌──────────────────┐
│    customers     │───────────────────│     wallets      │
├──────────────────┤                   ├──────────────────┤
│ id  (UUID PK)    │                   │ id  (UUID PK)    │
│ name  (text)     │                   │ customerId (FK)  │
│ email (text?)    │                   │ balanceMinorUnits│
│ createdAt        │                   │ createdAt        │
│ updatedAt        │                   │ updatedAt        │
└──────────────────┘                   └────────┬─────────┘
                                                │
                          ┌─────────────────────┤ 1:N
                          │                     │
                          ▼                     │
               ┌──────────────────┐             │
               │   transactions   │             │
               ├──────────────────┤             │
               │ id  (UUID PK)    │             │
               │ walletId  (FK)───┼─────────────┘
               │ transferId (FK?) │──────┐
               │ type             │      │ N:1
               │ amountMinorUnits │      │
               │ balanceAfter...  │      ▼
               │ memo (text?)     │  ┌──────────────────┐
               │ createdAt        │  │    transfers     │
               └──────────────────┘  ├──────────────────┤
                                     │ id  (UUID PK)    │
                                     │ sourceWalletId   │──► wallets
                                     │ destWalletId     │──► wallets
                                     │ amountMinorUnits │
                                     │ memo (text?)     │
                                     │ status           │
                                     │ createdAt        │
                                     └──────────────────┘
```

### Entity Field Reference

#### `customers`
| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | No | Primary key, auto-generated |
| `name` | text | No | 2–120 characters |
| `email` | text | Yes | Unique index |
| `createdAt` | datetime | No | Auto-set on insert |
| `updatedAt` | datetime | No | Auto-updated on save |

#### `wallets`
| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | No | Primary key |
| `customerId` | UUID | No | FK → customers, unique (1:1) |
| `balanceMinorUnits` | integer | No | Default 0, always >= 0 |
| `createdAt` | datetime | No | Auto-set |
| `updatedAt` | datetime | No | Auto-updated |

#### `transfers`
| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | No | Primary key |
| `sourceWalletId` | UUID | No | FK → wallets (RESTRICT delete) |
| `destinationWalletId` | UUID | No | FK → wallets (RESTRICT delete) |
| `amountMinorUnits` | integer | No | Always >= 1 |
| `memo` | text | Yes | Max 250 chars |
| `status` | text | No | Default `COMPLETED` |
| `createdAt` | datetime | No | Auto-set |

#### `transactions`
| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | UUID | No | Primary key |
| `walletId` | UUID | No | FK → wallets (CASCADE delete) |
| `transferId` | UUID | Yes | FK → transfers (SET NULL on delete) |
| `type` | text | No | `DEPOSIT`, `TRANSFER_IN`, or `TRANSFER_OUT` |
| `amountMinorUnits` | integer | No | Always >= 1 |
| `balanceAfterMinorUnits` | integer | No | Balance snapshot after this event |
| `memo` | text | Yes | Max 250 chars |
| `createdAt` | datetime | No | Auto-set |

### Design Decisions

- **Balance lives on the wallet row** — fast balance reads without aggregating the ledger
- **Separate transfers and transactions tables** — `transfers` is a business record (A → B), `transactions` is the per-wallet immutable ledger entry (each transfer creates two)
- **`balanceAfterMinorUnits` on every transaction** — full audit trail, balance can be reconstructed at any point in time
- **UUID primary keys** — non-guessable, safe to expose in URLs, globally unique

---

## Database Choice

### ORM: TypeORM

TypeORM was chosen because:
- **TypeScript-native** — decorators map cleanly to NestJS patterns
- **`DataSource.transaction()`** — composable atomic operations, the core requirement
- **SQLite driver included** — no extra setup, works immediately
- **Migration support** — `synchronize: true` for dev, migrations for production

Prisma is a strong alternative but adds schema-file overhead. Knex is lighter but requires more boilerplate for TypeScript.

### Database: SQLite

SQLite was chosen because:
- **Zero-config** — file-based, no server process, clone-and-run
- **ACID compliant** — full transaction support for atomic transfers
- **Portable** — the `.sqlite` file is the entire database

For production: swap to **PostgreSQL** via the `DATABASE_URL` env var and update `database.config.ts`. No service code changes needed.

---

## Money Representation

All amounts are stored and transmitted as **integer minor units** (cents, pence, etc.).

| Human value | Stored as |
|-------------|-----------|
| $1.00 | `100` |
| $10.50 | `1050` |
| $100.00 | `10000` |

**Why not floats?**

```js
0.1 + 0.2  // 0.30000000000000004 — wrong
```

Float arithmetic is not exact. Financial calculations on floats silently accumulate errors.

**Why not DECIMAL(10,2)?**

SQLite stores `DECIMAL` internally as floating-point anyway. Integer math is exact on every platform.

**Rule:** never pass floats through this API. Always multiply by 100 before sending, divide by 100 for display.

---

## Error Handling

Every error response, no matter the source, has the same shape:

```json
{
  "statusCode": 400,
  "error": "INSUFFICIENT_FUNDS",
  "message": "Wallet balance is not enough",
  "timestamp": "2026-07-07T10:00:00.000Z",
  "path": "/transfers"
}
```

Validation errors add a `details` array:

```json
{
  "statusCode": 400,
  "error": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [
    { "field": "name", "constraints": ["name must be longer than or equal to 2 characters"] }
  ]
}
```

### Error Code Table

| Code | HTTP Status | When it fires |
|------|-------------|---------------|
| `VALIDATION_ERROR` | 400 | DTO field fails validation |
| `NOT_FOUND` | 404 | Customer, wallet, or transfer not found |
| `INSUFFICIENT_FUNDS` | 400 | Transfer amount > source balance |
| `SELF_TRANSFER_NOT_ALLOWED` | 400 | Source and destination wallet are the same |
| `INTERNAL_SERVER_ERROR` | 500 | Unhandled exception — stack trace never leaked |

The `HttpExceptionFilter` (`src/common/filters/http-exception.filter.ts`) catches every thrown exception and formats it. Unknown errors return a safe 500 with no internal details.

---

## API Reference

**Base URL:** `http://localhost:3000`

---

### GET /health

Health check.

**Response 200:**
```json
{ "status": "ok" }
```

---

### POST /customers

Create a customer. Automatically creates a wallet with balance 0.

**Body:**
```json
{
  "name": "Alice Smith",
  "email": "alice@example.com"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `name` | string | Yes | 2–120 characters |
| `email` | string | No | Valid email, max 200 chars, unique |

**Response 201:**
```json
{
  "id": "uuid",
  "name": "Alice Smith",
  "email": "alice@example.com",
  "createdAt": "...",
  "updatedAt": "...",
  "wallet": {
    "id": "uuid",
    "balanceMinorUnits": 0,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

---

### GET /customers/:id

Fetch a customer by UUID with their current wallet balance.

**Response 200:**
```json
{
  "id": "uuid",
  "name": "Alice Smith",
  "email": "alice@example.com",
  "createdAt": "...",
  "updatedAt": "...",
  "wallet": {
    "id": "uuid",
    "balanceMinorUnits": 7500,
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

---

### GET /wallets/:id/balance

Fetch wallet balance by wallet UUID.

**Response 200:**
```json
{
  "id": "uuid",
  "customerId": "uuid",
  "balanceMinorUnits": 7500,
  "createdAt": "...",
  "updatedAt": "..."
}
```

---

### POST /wallets/:id/deposits

Add funds to a wallet. Atomically updates balance and records a `DEPOSIT` transaction.

**Body:**
```json
{
  "amountMinorUnits": 10000,
  "memo": "Salary"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `amountMinorUnits` | integer | Yes | Minimum 1 |
| `memo` | string | No | Max 250 characters |

**Response 201:**
```json
{
  "wallet": {
    "id": "uuid",
    "customerId": "uuid",
    "balanceMinorUnits": 10000,
    "createdAt": "...",
    "updatedAt": "..."
  },
  "transaction": {
    "id": "uuid",
    "walletId": "uuid",
    "transferId": null,
    "type": "DEPOSIT",
    "amountMinorUnits": 10000,
    "balanceAfterMinorUnits": 10000,
    "memo": "Salary",
    "createdAt": "..."
  }
}
```

---

### POST /transfers

Transfer funds between two wallets. Fully atomic — all of these happen together or none:
- Debit source wallet
- Credit destination wallet
- Create transfer record
- Create two transaction ledger entries

**Body:**
```json
{
  "sourceWalletId": "uuid",
  "destinationWalletId": "uuid",
  "amountMinorUnits": 2500,
  "memo": "Rent split"
}
```

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| `sourceWalletId` | UUID | Yes | Must exist |
| `destinationWalletId` | UUID | Yes | Must exist, must differ from source |
| `amountMinorUnits` | integer | Yes | Minimum 1, must not exceed source balance |
| `memo` | string | No | Max 250 characters |

**Response 201:**
```json
{
  "id": "uuid",
  "amountMinorUnits": 2500,
  "memo": "Rent split",
  "status": "COMPLETED",
  "createdAt": "...",
  "sourceWalletId": "uuid",
  "destinationWalletId": "uuid"
}
```

---

### GET /transfers/:id

Fetch a transfer record by UUID.

**Response 200:**
```json
{
  "id": "uuid",
  "amountMinorUnits": 2500,
  "memo": "Rent split",
  "status": "COMPLETED",
  "createdAt": "...",
  "sourceWalletId": "uuid",
  "destinationWalletId": "uuid"
}
```

---

### GET /wallets/:walletId/transactions

Paginated list of transactions for a wallet, ordered newest first.

**Query Parameters:**

| Param | Type | Default | Max | Description |
|-------|------|---------|-----|-------------|
| `page` | integer | 1 | — | Page number |
| `limit` | integer | 20 | 100 | Items per page |

**Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "walletId": "uuid",
      "transferId": "uuid or null",
      "type": "TRANSFER_OUT",
      "amountMinorUnits": 2500,
      "balanceAfterMinorUnits": 7500,
      "memo": "Rent split",
      "createdAt": "..."
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 3,
  "hasNextPage": false,
  "hasPreviousPage": false
}
```

---

## Trade-offs & Assumptions

| Decision | Chosen approach | Alternative | Reason |
|----------|----------------|-------------|--------|
| Database | SQLite | PostgreSQL | Zero-config, meets take-home scope |
| Schema sync | `synchronize: true` in dev | Migrations | Faster iteration; migrations needed for prod |
| Auth | None | JWT / API keys | Out of scope per brief |
| Idempotency | None | Idempotency-Key header | Scope; critical to add before production |
| Transfer status | `COMPLETED` only | PENDING → COMPLETED | No async processing needed at this scale |
| Balance storage | Denormalised on wallet row | Aggregate from transactions | Fast O(1) reads; transactions are the source of truth |

**Assumptions:**
- Single currency throughout — no multi-currency support
- Wallets can never go below zero
- Transfers are synchronous and instant
- No fees are applied
- No soft deletes — customers and wallets are permanent

---

## What I Would Do Next

Given another day:

1. **Database migrations** — replace `synchronize: true` with TypeORM migration files so schema changes are tracked and reversible
2. **Idempotency keys** — `POST /transfers` and `POST /wallets/:id/deposits` should accept an `Idempotency-Key` header to safely retry on network failure
3. **OpenAPI/Swagger** — add `@nestjs/swagger` for auto-generated, browsable API docs
4. **Structured logging** — Pino or Winston with request IDs so individual requests can be traced
5. **Request ID propagation** — `X-Request-ID` header echoed on every response
6. **Rate limiting** — `@nestjs/throttler` on deposit/transfer endpoints
7. **PostgreSQL support** — update `database.config.ts` to read `DATABASE_URL` and use `pg` driver
8. **Audit log** — immutable append-only table recording every write operation with actor and timestamp
9. **Webhook notifications** — emit events when transfers complete
10. **E2E test isolation** — spin up a fresh in-memory database per e2e test run instead of sharing the dev `.sqlite` file
