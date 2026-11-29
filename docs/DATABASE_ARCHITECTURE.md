# NijerTally (নিজের ট্যালি) — Firestore Database Architecture & Deployment Guide

## 1. Collection Hierarchy
- `users/{uid}` — Global user profile (PII isolated to `uid` owner).
  - `users/{uid}/businessRefs/{businessId}` — User's multi-business memberships & primary switch flag.
  - `users/{uid}/notifications/{notificationId}` — Payment reminders, low-stock alerts, system announcements.
  - `users/{uid}/settings/security` — Hashed PIN (`pinHash`, never plaintext) & biometric preference.
- `businesses/{businessId}` — Multi-business root entity (BDT `৳`, integer Paisa cash balance, subscription state).
  - `businesses/{businessId}/members/{uid}` — RBAC Master Gate (`owner`, `admin`, `manager`, `accountant`, `staff`, `viewer`).
  - `businesses/{businessId}/customers/{customerId}` — Customer receivables & profiles.
  - `businesses/{businessId}/suppliers/{supplierId}` — Supplier payables & profiles.
  - `businesses/{businessId}/products/{productId}` — Inventory items & low-stock thresholds.
    - `stockMovements/{movementId}` — Immutable stock movement ledger (`stock_in`, `stock_out`, `sale`, `purchase`, `adjustment`, `return`).
  - `businesses/{businessId}/sales/{saleId}` — Sales headers (`paid`, `partial`, `unpaid`) + `items/{itemId}`.
  - `businesses/{businessId}/purchases/{purchaseId}` — Purchase headers + `items/{itemId}`.
  - `businesses/{businessId}/ledgerEntries/{entryId}` — Append-only party accounting ledger; corrections use reversal entries.
  - `businesses/{businessId}/cashTransactions/{transactionId}` — Cash Box ledger (`in`/`out`, `cash`/`bkash`/`nagad`/`bank`).
  - `businesses/{businessId}/expenses/{expenseId}` — Categorized operating expenses.
  - `businesses/{businessId}/notes/{noteId}` — Shop notes & pinned reminders.
  - `businesses/{businessId}/reminders/{reminderId}` — Group due reminder campaigns.
  - `businesses/{businessId}/dailySummaries/{YYYYMMDD}` — Calculated daily P&L and cash summaries.
  - `businesses/{businessId}/settings/general` — Decimal, sound, voice, low-stock, and auto-backup toggles.
  - `businesses/{businessId}/auditLogs/{logId}` — Append-only audit trail.
  - `businesses/{businessId}/backups/{backupId}` — Backup metadata snapshots.
  - `businesses/{businessId}/subscriptions/current` — Subscription plan state separated from accounting.

## 2. Integer Paisa Financial Formulas
- **1 Taka = 100 Paisa** (stored strictly as integers, e.g., `৳100.50` = `10050`).
- **Customer Receivable**: `Opening Receivable + Credit Sales - Customer Payments - Sales Returns`
- **Supplier Payable**: `Opening Payable + Credit Purchases - Supplier Payments - Purchase Returns`
- **Cash Balance**: `Opening Cash + Cash In - Cash Out` (only actual cash movements affect cash; credit sales/purchases do not).
- **Gross Profit**: `Net Sales - COGS`
- **Net Profit**: `Gross Profit - Operating Expenses`

## 3. Deployment
1. Install root & function dependencies: `npm install && cd functions && npm install`
2. Lint security rules: `npx eslint firestore.rules`
3. Deploy rules, indexes, storage, and functions: `firebase deploy --only firestore:rules,firestore:indexes,storage,functions`
4. Run emulators locally: `firebase emulators:start`
