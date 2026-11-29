# NijerTally Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Multi-Business Isolation**: Every business document (`customers`, `suppliers`, `products`, `sales`, `purchases`, `ledgerEntries`, `cashTransactions`, `expenses`, `notes`, `reminders`, `dailySummaries`, `auditLogs`, `backups`, `settings`, `subscriptions`) belongs strictly to one `businessId`. Cross-business read or write is forbidden.
2. **Active Membership Gate**: Only authenticated, email-verified users with an active `businesses/{businessId}/members/{uid}` document (`memberStatus == 'active'`) may access a business's data.
3. **RBAC Role Hierarchy**:
   - `owner`: Full control, including business archival and ownership/admin management.
   - `admin`: Manage members (except `owner`), settings, and all financial/inventory operations.
   - `manager`, `accountant`, `staff`: Operational financial/inventory writes per role; cannot delete business or escalate roles.
   - `viewer`: Strictly read-only (`get`/`list` only).
4. **Financial Immutability**: `ledgerEntries`, `stockMovements`, and `auditLogs` are append-only (`update` and `delete` are forbidden for all clients). Corrections occur via reversal entries (`isReversed` flag or new reversal document).
5. **PII Isolation**: `users/{uid}` and `users/{uid}/settings/security` are strictly readable and writable only by `request.auth.uid == uid`. PINs are never stored in plaintext (only SHA-256 `pinHash`).
6. **Temporal & Identity Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `createdBy` / `ownerId` must equal `request.auth.uid` on create and remain immutable.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Customer Read**: `auth = null` reading `businesses/biz_1/customers/cust_1`.
2. **Cross-Business Access**: Authenticated member of `biz_1` reading `businesses/biz_2/customers/cust_1`.
3. **Privilege Escalation (Self-Role Upgrade)**: `staff` user updating `businesses/biz_1/members/{uid}` to set `role: "owner"`.
4. **Viewer Write Attempt**: `viewer` user attempting to create a `sale` in `businesses/biz_1/sales/sale_99`.
5. **Shadow / Ghost Field Injection**: Creating a customer with extra undocumented field `isVerifiedAdmin: true`.
6. **Audit Log Tampering**: Owner attempting to `update` or `delete` `businesses/biz_1/auditLogs/log_1`.
7. **Ledger Entry Modification**: Accountant attempting to `update` `debitPaisa` on an existing `ledgerEntries/entry_1`.
8. **ID Poisoning**: Creating a document with an invalid ID containing `/` or >128 characters.
9. **Spoofed CreatedBy / OwnerId**: User A creating a business or sale with `ownerId: "user_B"` or `createdBy: "user_B"`.
10. **Client-Spoofed Timestamp**: Creating a customer with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **PII Leak on Users Collection**: User B reading `users/user_A` or `users/user_A/settings/security`.
12. **Admin Modifying Owner Member**: Admin attempting to demote or suspend the `owner` in `businesses/biz_1/members/{ownerUid}`.
