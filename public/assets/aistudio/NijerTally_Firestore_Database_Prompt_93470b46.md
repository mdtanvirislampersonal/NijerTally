# NijerTally -- Complete Firebase Firestore Database Architecture & Implementation

Act as a Senior Firebase Architect, Database Engineer, Backend
Developer, and Security Engineer.

I am building a professional Bangladeshi business management and digital
ledger application named **NijerTally (নিজের ট্যালি)**.

Your task is to design and implement a complete, scalable, secure,
production-ready Firebase backend using Firebase Cloud Firestore.

Do not create a basic demo database. Build a proper multi-business
accounting and shop management database architecture.

All application interfaces will be in Bengali, but all database
collection names, document fields, variables, and API names must use
English.

------------------------------------------------------------------------

# 1. Technology Stack

Use the following technologies:

-   Firebase Authentication
-   Firebase Cloud Firestore
-   Firebase Cloud Functions (2nd Generation)
-   Firebase Storage
-   Firebase Security Rules
-   Firebase App Check
-   Firebase Emulator Suite
-   Firebase Admin SDK
-   TypeScript for Cloud Functions

Use modular Firebase SDK (v9+) on the frontend.

Use Cloud Functions for sensitive financial operations.

Never expose Firebase Admin SDK credentials or secrets in frontend code.

# 2. Multi-Business Architecture

One user account must be able to manage multiple businesses.

Example:

User A: - My Grocery Shop - My Electronics Shop - My Clothing Shop

Every business must have completely separate:

-   Customers
-   Suppliers
-   Transactions
-   Sales
-   Purchases
-   Expenses
-   Inventory
-   Cash balance
-   Reports
-   Business settings

Requirements:

1.  Each business must have a unique businessId.
2.  Each business must have an owner.
3.  Users can create multiple businesses.
4.  Users can switch between businesses.
5.  Users can select a primary business.
6.  Users can invite other users to a business.
7.  Business data must never leak between different businesses.
8.  Support business-level permissions and roles.
9.  Business deletion must use a safe archival process.
10. Never delete financial records permanently through ordinary client
    actions.

# 3. Firestore Database Structure

Design the following collection hierarchy.

## A. Global Users

Collection: users

Document ID: Firebase Authentication UID.

Fields:

-   uid
-   fullName
-   phoneNumber
-   email
-   photoURL
-   primaryBusinessId
-   preferredLanguage
-   accountStatus
-   createdAt
-   updatedAt
-   lastLoginAt

Subcollection:

users/{uid}/businessRefs/{businessId}

Fields:

-   businessId
-   businessName
-   role
-   isPrimary
-   joinedAt

## B. Businesses

Collection: businesses

Document ID: Auto-generated businessId.

Fields:

-   businessId
-   businessName
-   businessType
-   ownerId
-   ownerName
-   ownerPhone
-   logoURL
-   address
-   district
-   upazila
-   currencyCode (BDT)
-   currencySymbol (৳)
-   isActive
-   subscriptionPlan
-   subscriptionStatus
-   trialStartAt
-   trialEndAt
-   createdAt
-   updatedAt
-   archivedAt

Subcollection:

businesses/{businessId}/members/{uid}

Fields:

-   uid
-   fullName
-   email
-   phoneNumber
-   role
-   permissions
-   memberStatus
-   invitedBy
-   joinedAt

Supported roles:

-   owner
-   admin
-   manager
-   accountant
-   staff
-   viewer

## C. Customers

Collection:

businesses/{businessId}/customers/{customerId}

Fields:

-   customerId
-   name
-   phoneNumber
-   alternatePhone
-   address
-   customerType
-   openingBalancePaisa
-   currentBalancePaisa
-   totalCreditPaisa
-   totalPaidPaisa
-   notes
-   profileImageURL
-   isActive
-   createdBy
-   createdAt
-   updatedAt

Support:

-   Add customer
-   Edit customer
-   Search customer
-   Customer details
-   Customer transaction history
-   Customer due tracking
-   Customer payment history
-   Customer statement
-   Customer archive

## D. Suppliers

Collection:

businesses/{businessId}/suppliers/{supplierId}

Fields:

-   supplierId
-   name
-   phoneNumber
-   alternatePhone
-   address
-   companyName
-   openingBalancePaisa
-   currentBalancePaisa
-   totalPurchasePaisa
-   totalPaidPaisa
-   notes
-   isActive
-   createdAt
-   updatedAt

Support supplier payable tracking and payment history.

## E. Products & Inventory

Collection:

businesses/{businessId}/products/{productId}

Fields:

-   productId
-   productName
-   productCode
-   barcode
-   categoryId
-   unit
-   purchasePricePaisa
-   sellingPricePaisa
-   currentStock
-   minimumStock
-   stockValuePaisa
-   description
-   imageURL
-   isActive
-   createdAt
-   updatedAt

Supported units:

-   Piece
-   KG
-   Gram
-   Liter
-   Milliliter
-   Dozen
-   Box
-   Packet
-   Meter

Subcollection:

businesses/{businessId}/products/{productId}/stockMovements/{movementId}

Fields:

-   movementId
-   movementType
-   quantity
-   previousStock
-   newStock
-   unitCostPaisa
-   referenceType
-   referenceId
-   note
-   createdBy
-   createdAt

Movement types:

-   stock_in
-   stock_out
-   sale
-   purchase
-   adjustment
-   return

Support stock alerts, stock adjustments, stock history and stock
valuation.

## F. Sales

Collection:

businesses/{businessId}/sales/{saleId}

Fields:

-   saleId
-   invoiceNumber
-   customerId
-   customerName
-   saleDate
-   subtotalPaisa
-   discountPaisa
-   taxPaisa
-   totalAmountPaisa
-   paidAmountPaisa
-   dueAmountPaisa
-   paymentStatus
-   paymentMethod
-   note
-   createdBy
-   createdAt
-   updatedAt
-   isReversed

Subcollection:

sales/{saleId}/items/{itemId}

Fields:

-   productId
-   productName
-   quantity
-   unit
-   unitPricePaisa
-   purchaseCostPaisa
-   discountPaisa
-   totalPaisa

Support:

-   Cash sale
-   Credit sale
-   Partial payment
-   Full payment
-   Invoice generation
-   Sales history
-   Sales returns
-   Invoice search

## G. Purchases

Collection:

businesses/{businessId}/purchases/{purchaseId}

Fields:

-   purchaseId
-   invoiceNumber
-   supplierId
-   supplierName
-   purchaseDate
-   subtotalPaisa
-   discountPaisa
-   totalAmountPaisa
-   paidAmountPaisa
-   dueAmountPaisa
-   paymentStatus
-   paymentMethod
-   note
-   createdBy
-   createdAt
-   updatedAt
-   isReversed

Subcollection:

purchases/{purchaseId}/items/{itemId}

Fields:

-   productId
-   productName
-   quantity
-   unit
-   unitCostPaisa
-   totalPaisa

Support:

-   Cash purchase
-   Credit purchase
-   Partial payment
-   Full payment
-   Purchase returns
-   Purchase history

## H. Ledger Transactions

Collection:

businesses/{businessId}/ledgerEntries/{entryId}

This is the main accounting ledger.

Fields:

-   entryId
-   partyType (customer/supplier)
-   partyId
-   partyName
-   transactionType
-   referenceType
-   referenceId
-   debitPaisa
-   creditPaisa
-   balanceEffectPaisa
-   description
-   transactionDate
-   createdBy
-   createdAt
-   isReversed
-   reversalOfEntryId

Requirements:

1.  Every customer and supplier transaction must create a ledger entry.
2.  Customer credit sales increase receivables.
3.  Customer payments decrease receivables.
4.  Supplier credit purchases increase payables.
5.  Supplier payments decrease payables.
6.  Maintain correct running balances.
7.  Prevent duplicate ledger entries.
8.  Never allow ordinary users to modify posted financial records
    directly.
9.  Corrections must use reversal entries.
10. Generate party-wise statements.

## I. Cash Box

Collection:

businesses/{businessId}/cashTransactions/{transactionId}

Fields:

-   transactionId
-   transactionType
-   category
-   amountPaisa
-   direction (in/out)
-   paymentMethod
-   referenceType
-   referenceId
-   description
-   transactionDate
-   createdBy
-   createdAt
-   isReversed

Transaction categories:

-   cash_sale
-   cash_purchase
-   customer_payment
-   supplier_payment
-   expense
-   owner_capital_in
-   owner_withdrawal
-   other_income
-   other_expense
-   opening_balance
-   adjustment

Cash balance calculation:

Opening Cash + Total Cash In - Total Cash Out = Current Cash

Support:

-   Current cash
-   Today's cash received
-   Today's cash paid
-   Cash history
-   Cash reconciliation
-   Daily cash report
-   Cash adjustment
-   Cash transaction details

## J. Expenses

Collection:

businesses/{businessId}/expenses/{expenseId}

Fields:

-   expenseId
-   categoryId
-   categoryName
-   title
-   amountPaisa
-   paymentMethod
-   expenseDate
-   description
-   attachmentURL
-   createdBy
-   createdAt
-   updatedAt
-   isReversed

Default expense categories:

-   Rent
-   Electricity
-   Transport
-   Salary
-   Food
-   Maintenance
-   Internet
-   Other

Support custom expense categories.

## K. Business Notes

Collection:

businesses/{businessId}/notes/{noteId}

Fields:

-   noteId
-   title
-   content
-   category
-   isPinned
-   createdBy
-   createdAt
-   updatedAt

Support creating, editing, pinning, archiving and sharing business
notes.

## L. Group Reminders

Collection:

businesses/{businessId}/reminders/{reminderId}

Fields:

-   reminderId
-   title
-   message
-   targetCustomerIds
-   totalRecipients
-   sentCount
-   failedCount
-   status
-   scheduledAt
-   sentAt
-   createdBy
-   createdAt

Support customer due reminders and group reminder campaigns.

Do not send SMS automatically without explicit user action and
configured SMS provider.

## M. Notifications

Collection:

users/{uid}/notifications/{notificationId}

Fields:

-   notificationId
-   title
-   body
-   type
-   businessId
-   referenceId
-   isRead
-   createdAt

Support business notifications, payment reminders, low-stock alerts and
system announcements.

## N. Reports & Daily Summaries

Collection:

businesses/{businessId}/dailySummaries/{YYYYMMDD}

Fields:

-   date
-   totalSalesPaisa
-   totalPurchasesPaisa
-   totalExpensePaisa
-   totalReceivedPaisa
-   totalPaidPaisa
-   cashInPaisa
-   cashOutPaisa
-   openingCashPaisa
-   closingCashPaisa
-   totalReceivablePaisa
-   totalPayablePaisa
-   grossProfitPaisa
-   netProfitPaisa
-   generatedAt

Reports required:

-   Daily report
-   Weekly report
-   Monthly report
-   Yearly report
-   Sales report
-   Purchase report
-   Expense report
-   Customer due report
-   Supplier payable report
-   Cash report
-   Profit and loss report
-   Owner report

Reports must be calculated from actual financial transactions, not fake
or hardcoded values.

## O. Application Settings

Collection:

businesses/{businessId}/settings/general

Fields:

-   decimalEnabled
-   notificationSoundEnabled
-   voiceNotificationEnabled
-   currencyCode
-   currencySymbol
-   dateFormat
-   timezone
-   lowStockAlertEnabled
-   autoBackupEnabled
-   updatedAt

Collection:

users/{uid}/settings/security

Fields:

-   pinEnabled
-   biometricEnabled
-   updatedAt

Never store a PIN in plaintext. Use a secure authentication mechanism
for PIN verification.

## P. Audit Logs

Collection:

businesses/{businessId}/auditLogs/{logId}

Fields:

-   logId
-   actorUid
-   actorName
-   action
-   entityType
-   entityId
-   oldValues
-   newValues
-   timestamp
-   deviceInfo

Log important activities:

-   Customer created
-   Customer updated
-   Sale created
-   Purchase created
-   Payment received
-   Payment paid
-   Expense created
-   Stock adjusted
-   Member invited
-   Permission changed
-   Financial reversal

Audit logs must be append-only.

# 4. Financial Calculation Rules

Use integer Poisha instead of floating-point currency values.

Example:

৳100.50 = 10050 Paisa.

Never use JavaScript floating-point calculations for financial totals
without proper integer-safe handling.

Implement these formulas:

Customer Receivable:

Opening Receivable + Credit Sales - Customer Payments - Sales Returns

Supplier Payable:

Opening Payable + Credit Purchases - Supplier Payments - Purchase
Returns

Cash Balance:

Opening Cash + Cash In - Cash Out

Gross Profit:

Net Sales - Cost of Goods Sold

Net Profit:

Gross Profit - Operating Expenses

Important:

-   Avoid counting customer payments twice.
-   Avoid counting supplier payments twice.
-   Credit sales must not automatically increase cash.
-   Credit purchases must not automatically decrease cash.
-   Only actual cash transactions affect cash balance.
-   Partial payments must be handled correctly.
-   Returns and reversals must restore the appropriate balances and
    inventory.

# 5. Cloud Functions

Implement secure Firebase Cloud Functions (TypeScript).

Required functions:

1.  createBusiness
2.  updateBusiness
3.  archiveBusiness
4.  addBusinessMember
5.  updateMemberRole
6.  createCustomer
7.  updateCustomer
8.  createSupplier
9.  createProduct
10. updateProduct
11. createSale
12. createPurchase
13. receiveCustomerPayment
14. makeSupplierPayment
15. createExpense
16. adjustStock
17. reverseTransaction
18. reconcileCash
19. generateDailySummary
20. generateMonthlyReport
21. sendDueReminder
22. createNotification
23. exportBusinessData
24. restoreBusinessData

For every financial function:

-   Validate authenticated user.
-   Validate business membership.
-   Validate permissions.
-   Validate all monetary values.
-   Use Firestore transactions or atomic write batches where
    appropriate.
-   Use idempotency keys to prevent duplicate submissions.
-   Update all related records consistently.
-   Write audit logs.
-   Return structured success/error responses.
-   Never trust financial totals submitted by the frontend.

For operations involving more writes than Firestore transaction limits,
implement a safe staged workflow.

# 6. Firebase Security Rules

Create complete production-ready Firestore Security Rules.

Security requirements:

1.  Unauthenticated users cannot access private business data.
2.  Users can only access businesses where they are active members.
3.  Users cannot access another business by changing businessId.
4.  Only owners can transfer ownership or delete/archive a business.
5.  Admins cannot change owner permissions.
6.  Staff cannot access restricted financial settings.
7.  Viewers have read-only permissions.
8.  Financial records cannot be directly created or modified by
    unauthorized clients.
9.  Audit logs cannot be modified or deleted by clients.
10. User profile data must have restricted write permissions.
11. Prevent privilege escalation.
12. Validate document fields and data types.
13. Protect all nested collections.
14. Deny access by default.

Use membership checks against:

businesses/{businessId}/members/{uid}

Make sure rules also protect every subcollection, not just the business
root document.

Create separate Storage Security Rules for business files, profile
images and invoice attachments.

Important: Firebase Admin SDK bypasses Firestore Security Rules.
Therefore, all Cloud Functions must implement their own authorization
and validation.

# 7. Firestore Indexes

Generate firestore.indexes.json.

Create composite indexes for:

-   Customers by name
-   Customers by current balance
-   Suppliers by name
-   Products by product name
-   Products by low stock
-   Sales by saleDate
-   Sales by customerId and saleDate
-   Purchases by purchaseDate
-   Purchases by supplierId and purchaseDate
-   Ledger entries by partyId and transactionDate
-   Cash transactions by transactionDate
-   Expenses by categoryId and expenseDate
-   Notifications by isRead and createdAt

Use pagination for large datasets.

Never download an entire collection to perform filtering.

# 8. Data Consistency & Performance

Implement:

-   Firestore transactions
-   Atomic writes
-   Pagination
-   Server timestamps
-   Soft deletion
-   Idempotency
-   Duplicate prevention
-   Offline persistence
-   Error handling
-   Data validation
-   Optimistic UI updates
-   Real-time listeners only where necessary

Avoid excessive real-time listeners and unnecessary document reads.

Do not store unlimited arrays inside a single document.

Use subcollections for transaction items and large histories.

Use batched or scheduled processing for large reports and backups.

# 9. Backup & Data Export

Implement:

-   Automatic backup scheduling
-   Manual backup
-   Business-wise data export
-   JSON export
-   CSV export
-   Backup history
-   Last backup timestamp
-   Restore functionality

Use a trusted server-side backup process. Do not treat ordinary
client-side exports as secure database backups.

Ensure restored financial data does not create duplicate transactions.

# 10. Subscription System

Support these subscription plans:

-   Free
-   Gold Trial
-   Gold Monthly
-   Gold Yearly

Store subscription data separately from accounting data.

Fields:

-   planId
-   planName
-   status
-   startedAt
-   expiresAt
-   trialDays
-   autoRenew
-   updatedAt

Do not rely on frontend values to authorize paid features.

Validate subscription status on the backend.

# 11. Database Architecture Documentation

Generate the following documentation:

1.  Complete Firestore collection tree.
2.  Every collection and document schema.
3.  Field types and validation rules.
4.  Relationships between collections.
5.  Customer and supplier accounting flow.
6.  Sales and purchase accounting flow.
7.  Cash flow architecture.
8.  Inventory movement architecture.
9.  Security permission matrix.
10. Cloud Functions documentation.
11. Firestore indexes.
12. Database backup strategy.
13. Deployment instructions.

# 12. Required Project Files

Create a clean backend structure:

firebase.json firestore.rules firestore.indexes.json storage.rules

functions/ package.json tsconfig.json src/ index.ts config/ types/
utils/ middleware/ services/ validators/ accounting/ customers/
suppliers/ products/ sales/ purchases/ cash/ expenses/ reports/
notifications/ reminders/ backups/ businesses/ audit/

src/ firebase/ firebaseConfig.ts auth.ts firestore.ts storage.ts

services/ businessService.ts customerService.ts supplierService.ts
productService.ts salesService.ts purchaseService.ts cashService.ts
expenseService.ts reportService.ts notificationService.ts

# 13. Testing Requirements

Use Firebase Emulator Suite.

Create tests for:

-   User registration and authentication
-   Multiple business creation
-   Business switching
-   Customer creation
-   Supplier creation
-   Credit sales
-   Cash sales
-   Partial payments
-   Supplier payments
-   Purchase transactions
-   Stock updates
-   Cash balance calculations
-   Profit and loss calculations
-   Transaction reversals
-   Duplicate request prevention
-   Role-based permissions
-   Cross-business access prevention
-   Unauthorized access prevention
-   Backup and restore

Test both successful and failed operations.

# 14. Development Instructions

Follow these instructions carefully:

1.  First analyze the existing NijerTally frontend and its current
    technology stack.
2.  Do not unnecessarily change existing UI designs.
3.  Use the previously established Navy, Mint Green and White theme.
4.  Keep all user-facing text in Bengali.
5.  Keep database fields and source code in English.
6.  Do not use fake data in production.
7.  Do not hardcode balances or reports.
8.  Use real Firestore data.
9.  Do not put privileged operations in frontend code.
10. Do not create duplicate collections for the same purpose.
11. Do not introduce unnecessary third-party services.
12. Keep the architecture modular and maintainable.

# 15. Final Deliverables

I expect a fully working Firebase backend, not just a written database
plan.

Deliver:

-   Complete Firestore database schema
-   Complete Firebase Security Rules
-   Complete Storage Security Rules
-   All required Cloud Functions
-   Firestore indexes
-   Frontend Firebase integration
-   Accounting calculation engine
-   Multi-business architecture
-   Testing suite
-   Setup documentation
-   Deployment instructions

Before implementation, show me the complete database architecture and
explain the relationships.

Then implement the backend module by module.

After implementation, run the Firebase Emulator tests and fix all
errors.

Never claim that a feature is complete unless it has actually been
implemented and tested.

**Project Name: NijerTally (নিজের ট্যালি)**

**Project Goal: A secure, scalable, Bengali-first digital ledger and
business management platform for Bangladeshi small and medium
businesses.**
