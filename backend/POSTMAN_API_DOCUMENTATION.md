# Wallet API - Postman Testing Guide

**Base URL:** `http://localhost:3000`

**Note:** All IDs are UUIDs (e.g., `550e8400-e29b-41d4-a716-446655440000`)

---

## 1. Customers Module

### 1.1 Create Customer
Creates a new customer and automatically creates a wallet with 0 balance.

**Endpoint:** `POST /customers`

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john.doe@example.com"
}
```

**Validation Rules:**
- `name`: Required, string, 2-120 characters
- `email`: Optional, valid email format, max 200 characters

**Success Response (201):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "John Doe",
  "email": "john.doe@example.com",
  "createdAt": "2026-07-07T10:00:00.000Z",
  "updatedAt": "2026-07-07T10:00:00.000Z",
  "wallet": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "balanceMinorUnits": 0,
    "createdAt": "2026-07-07T10:00:00.000Z",
    "updatedAt": "2026-07-07T10:00:00.000Z"
  }
}
```

**Error Response (400 - Validation Error):**
```json
{
  "statusCode": 400,
  "error": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [
    {
      "field": "name",
      "constraints": ["name must be longer than or equal to 2 characters"]
    }
  ]
}
```

---

### 1.2 Get Customer
Fetch a customer by ID with their wallet details.

**Endpoint:** `GET /customers/:id`

**URL Parameters:**
- `id`: Customer UUID

**Success Response (200):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "John Doe",
  "email": "john.doe@example.com",
  "createdAt": "2026-07-07T10:00:00.000Z",
  "updatedAt": "2026-07-07T10:00:00.000Z",
  "wallet": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "balanceMinorUnits": 5000,
    "createdAt": "2026-07-07T10:00:00.000Z",
    "updatedAt": "2026-07-07T10:30:00.000Z"
  }
}
```

**Error Response (404 - Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Customer 550e8400-e29b-41d4-a716-446655440000 was not found",
  "timestamp": "2026-07-07T10:00:00.000Z",
  "path": "/customers/550e8400-e29b-41d4-a716-446655440000"
}
```

---

## 2. Wallets Module

### 2.1 Get Wallet Balance
Fetch the balance of a specific wallet.

**Endpoint:** `GET /wallets/:id/balance`

**URL Parameters:**
- `id`: Wallet UUID

**Success Response (200):**
```json
{
  "id": "660e8400-e29b-41d4-a716-446655440001",
  "customerId": "550e8400-e29b-41d4-a716-446655440000",
  "balanceMinorUnits": 5000,
  "createdAt": "2026-07-07T10:00:00.000Z",
  "updatedAt": "2026-07-07T10:30:00.000Z"
}
```

**Error Response (404 - Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Wallet 660e8400-e29b-41d4-a716-446655440001 was not found",
  "timestamp": "2026-07-07T10:00:00.000Z",
  "path": "/wallets/660e8400-e29b-41d4-a716-446655440001/balance"
}
```

---

### 2.2 Deposit Funds
Add funds to a wallet.

**Endpoint:** `POST /wallets/:id/deposits`

**URL Parameters:**
- `id`: Wallet UUID

**Request Body:**
```json
{
  "amountMinorUnits": 10000,
  "memo": "Salary deposit"
}
```

**Validation Rules:**
- `amountMinorUnits`: Required, integer, minimum 1 (e.g., 10000 = $100.00)
- `memo`: Optional, string, max 250 characters

**Success Response (200):**
```json
{
  "wallet": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "customerId": "550e8400-e29b-41d4-a716-446655440000",
    "balanceMinorUnits": 15000,
    "createdAt": "2026-07-07T10:00:00.000Z",
    "updatedAt": "2026-07-07T10:35:00.000Z"
  },
  "transaction": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "walletId": "660e8400-e29b-41d4-a716-446655440001",
    "transferId": null,
    "type": "DEPOSIT",
    "amountMinorUnits": 10000,
    "balanceAfterMinorUnits": 15000,
    "memo": "Salary deposit",
    "createdAt": "2026-07-07T10:35:00.000Z"
  }
}
```

**Error Response (400 - Invalid Amount):**
```json
{
  "statusCode": 400,
  "error": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [
    {
      "field": "amountMinorUnits",
      "constraints": ["amountMinorUnits must not be less than 1"]
    }
  ]
}
```

**Error Response (404 - Wallet Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Wallet 660e8400-e29b-41d4-a716-446655440001 was not found",
  "timestamp": "2026-07-07T10:00:00.000Z",
  "path": "/wallets/660e8400-e29b-41d4-a716-446655440001/deposits"
}
```

---

## 3. Transfers Module

### 3.1 Create Transfer
Transfer funds from one wallet to another (ATOMIC transaction).

**Endpoint:** `POST /transfers`

**Request Body:**
```json
{
  "sourceWalletId": "660e8400-e29b-41d4-a716-446655440001",
  "destinationWalletId": "880e8400-e29b-41d4-a716-446655440003",
  "amountMinorUnits": 2500,
  "memo": "Rent payment"
}
```

**Validation Rules:**
- `sourceWalletId`: Required, valid UUID
- `destinationWalletId`: Required, valid UUID (must be different from source)
- `amountMinorUnits`: Required, integer, minimum 1
- `memo`: Optional, string, max 250 characters

**Success Response (200):**
```json
{
  "id": "990e8400-e29b-41d4-a716-446655440004",
  "amountMinorUnits": 2500,
  "memo": "Rent payment",
  "status": "COMPLETED",
  "createdAt": "2026-07-07T10:40:00.000Z",
  "sourceWalletId": "660e8400-e29b-41d4-a716-446655440001",
  "destinationWalletId": "880e8400-e29b-41d4-a716-446655440003"
}
```

**Error Response (400 - Insufficient Funds):**
```json
{
  "statusCode": 400,
  "error": "INSUFFICIENT_FUNDS",
  "message": "Wallet balance is not enough",
  "timestamp": "2026-07-07T10:45:00.000Z",
  "path": "/transfers"
}
```

**Error Response (400 - Self Transfer):**
```json
{
  "statusCode": 400,
  "error": "SELF_TRANSFER_NOT_ALLOWED",
  "message": "Source and destination wallets must be different",
  "timestamp": "2026-07-07T10:45:00.000Z",
  "path": "/transfers"
}
```

**Error Response (404 - Wallet Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Source wallet 660e8400-e29b-41d4-a716-446655440001 was not found",
  "timestamp": "2026-07-07T10:45:00.000Z",
  "path": "/transfers"
}
```

---

### 3.2 Get Transfer
Fetch a transfer by ID.

**Endpoint:** `GET /transfers/:id`

**URL Parameters:**
- `id`: Transfer UUID

**Success Response (200):**
```json
{
  "id": "990e8400-e29b-41d4-a716-446655440004",
  "amountMinorUnits": 2500,
  "memo": "Rent payment",
  "status": "COMPLETED",
  "createdAt": "2026-07-07T10:40:00.000Z",
  "sourceWalletId": "660e8400-e29b-41d4-a716-446655440001",
  "destinationWalletId": "880e8400-e29b-41d4-a716-446655440003"
}
```

**Error Response (404 - Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Transfer 990e8400-e29b-41d4-a716-446655440004 was not found",
  "timestamp": "2026-07-07T10:50:00.000Z",
  "path": "/transfers/990e8400-e29b-41d4-a716-446655440004"
}
```

---

## 4. Transactions Module

### 4.1 List Wallet Transactions
Get paginated transaction history for a wallet.

**Endpoint:** `GET /wallets/:walletId/transactions`

**URL Parameters:**
- `walletId`: Wallet UUID

**Query Parameters:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 100)

**Success Response (200):**
```json
{
  "items": [
    {
      "id": "aa0e8400-e29b-41d4-a716-446655440005",
      "walletId": "660e8400-e29b-41d4-a716-446655440001",
      "transferId": "990e8400-e29b-41d4-a716-446655440004",
      "type": "TRANSFER_OUT",
      "amountMinorUnits": 2500,
      "balanceAfterMinorUnits": 12500,
      "memo": "Rent payment",
      "createdAt": "2026-07-07T10:40:00.000Z"
    },
    {
      "id": "bb0e8400-e29b-41d4-a716-446655440006",
      "walletId": "660e8400-e29b-41d4-a716-446655440001",
      "transferId": null,
      "type": "DEPOSIT",
      "amountMinorUnits": 10000,
      "balanceAfterMinorUnits": 15000,
      "memo": "Salary deposit",
      "createdAt": "2026-07-07T10:35:00.000Z"
    },
    {
      "id": "cc0e8400-e29b-41d4-a716-446655440007",
      "walletId": "660e8400-e29b-41d4-a716-446655440001",
      "transferId": null,
      "type": "DEPOSIT",
      "amountMinorUnits": 5000,
      "balanceAfterMinorUnits": 5000,
      "memo": "Initial deposit",
      "createdAt": "2026-07-07T10:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 3,
  "hasNextPage": false,
  "hasPreviousPage": false
}
```

**Error Response (404 - Wallet Not Found):**
```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Wallet 660e8400-e29b-41d4-a716-446655440001 was not found",
  "timestamp": "2026-07-07T11:00:00.000Z",
  "path": "/wallets/660e8400-e29b-41d4-a716-446655440001/transactions"
}
```

---

## Complete Testing Workflow

### Step 1: Create Customer A
```bash
curl -X POST http://localhost:3000/customers \
  -H "Content-Type: application/json" \
  -d '{"name": "Alice Smith", "email": "alice@example.com"}'
```
**Save the returned `wallet.id` as `WALLET_A_ID`**

---

### Step 2: Create Customer B
```bash
curl -X POST http://localhost:3000/customers \
  -H "Content-Type: application/json" \
  -d '{"name": "Bob Johnson", "email": "bob@example.com"}'
```
**Save the returned `wallet.id` as `WALLET_B_ID`**

---

### Step 3: Deposit to Wallet A
```bash
curl -X POST http://localhost:3000/wallets/{WALLET_A_ID}/deposits \
  -H "Content-Type: application/json" \
  -d '{"amountMinorUnits": 10000, "memo": "Initial deposit"}'
```
**Response should show balance: 10000 ($100.00)**

---

### Step 4: Check Balance
```bash
curl http://localhost:3000/wallets/{WALLET_A_ID}/balance
```

---

### Step 5: Successful Transfer
```bash
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{
    "sourceWalletId": "{WALLET_A_ID}",
    "destinationWalletId": "{WALLET_B_ID}",
    "amountMinorUnits": 2500,
    "memo": "Payment for services"
  }'
```
**Expected:**
- Source wallet balance: 7500 ($75.00)
- Destination wallet balance: 2500 ($25.00)

---

### Step 6: Failed Transfer (Insufficient Funds)
```bash
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{
    "sourceWalletId": "{WALLET_B_ID}",
    "destinationWalletId": "{WALLET_A_ID}",
    "amountMinorUnits": 100000,
    "memo": "Attempt to transfer more than balance"
  }'
```
**Response:** `INSUFFICIENT_FUNDS` error, no changes made

---

### Step 7: Get Transfer Details
```bash
curl http://localhost:3000/transfers/{TRANSFER_ID}
```

---

### Step 8: List Transactions
```bash
curl "http://localhost:3000/wallets/{WALLET_A_ID}/transactions?page=1&limit=10"
```

---

### Step 9: Get Customer Details
```bash
curl http://localhost:3000/customers/{CUSTOMER_A_ID}
```

---

## Error Codes Summary

| Error Code | Status | Scenario |
|------------|--------|----------|
| `VALIDATION_ERROR` | 400 | Invalid request body or parameters |
| `NOT_FOUND` | 404 | Customer, wallet, or transfer doesn't exist |
| `INSUFFICIENT_FUNDS` | 400 | Transfer amount exceeds wallet balance |
| `SELF_TRANSFER_NOT_ALLOWED` | 400 | Source and destination wallets are the same |
| `INTERNAL_SERVER_ERROR` | 500 | Unexpected server error |

---

## Money Conversion Guide

**All amounts are in minor units (like cents):**

| Minor Units | Dollars |
|-------------|---------|
| 100 | $1.00 |
| 1000 | $10.00 |
| 1050 | $10.50 |
| 10000 | $100.00 |

To convert from dollars to minor units: `amount * 100`
To convert from minor units to dollars: `amount / 100`