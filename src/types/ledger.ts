export type MemberRole = 'owner' | 'admin' | 'manager' | 'accountant' | 'staff' | 'viewer';
export type SubscriptionPlanId = 'free' | 'gold_trial' | 'gold_monthly' | 'gold_yearly';
export type SubscriptionStatus = 'active' | 'trialing' | 'expired' | 'cancelled';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank' | 'credit';
export type CashPaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank';
export type ProductUnit = 'Piece' | 'KG' | 'Gram' | 'Liter' | 'Milliliter' | 'Dozen' | 'Box' | 'Packet' | 'Meter';

export type CashCategory =
  | 'cash_sale'
  | 'cash_purchase'
  | 'customer_payment'
  | 'supplier_payment'
  | 'expense'
  | 'owner_capital_in'
  | 'owner_withdrawal'
  | 'other_income'
  | 'other_expense'
  | 'opening_balance'
  | 'adjustment';

export type LedgerTransactionType =
  | 'credit_sale'
  | 'customer_payment'
  | 'sales_return'
  | 'credit_purchase'
  | 'supplier_payment'
  | 'purchase_return'
  | 'reversal';

export interface UserProfile {
  uid: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  photoURL: string;
  primaryBusinessId: string;
  preferredLanguage: 'bn' | 'en';
  accountStatus: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface Business {
  businessId: string;
  businessName: string;
  businessType: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  address: string;
  district: string;
  upazila: string;
  currencyCode: 'BDT';
  currencySymbol: '৳';
  isActive: boolean;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionStatus: SubscriptionStatus;
  trialDaysRemaining: number;
  openingCashPaisa: number;
  currentCashPaisa: number;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessMember {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: MemberRole;
  permissions: string[];
  memberStatus: 'active' | 'invited' | 'suspended';
  invitedBy: string;
  inviteId?: string;
  joinedAt: string;
}

export interface BusinessInvite {
  inviteId: string;
  businessId: string;
  businessName: string;
  invitedEmail: string;
  invitedName: string;
  invitedPhone?: string;
  role: Exclude<MemberRole, 'owner'>;
  status: 'pending' | 'accepted' | 'revoked';
  invitedByUid: string;
  invitedByName: string;
  acceptedByUid?: string;
  createdAt: string;
  acceptedAt?: string;
}

export interface Customer {
  customerId: string;
  name: string;
  phoneNumber: string;
  alternatePhone?: string;
  address?: string;
  customerType: 'retail' | 'wholesale' | 'regular';
  openingBalancePaisa: number;
  currentBalancePaisa: number; // Positive = customer owes us (পাওনা), Negative = advance/we owe
  totalCreditPaisa: number;
  totalPaidPaisa: number;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  supplierId: string;
  name: string;
  phoneNumber: string;
  companyName?: string;
  address?: string;
  openingBalancePaisa: number;
  currentBalancePaisa: number; // Positive = we owe supplier (দেনা)
  totalPurchasePaisa: number;
  totalPaidPaisa: number;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  productId: string;
  productName: string;
  productCode?: string;
  barcode?: string;
  categoryId?: string;
  unit: ProductUnit;
  purchasePricePaisa: number;
  sellingPricePaisa: number;
  currentStock: number;
  minimumStock: number;
  stockValuePaisa: number;
  description?: string;
  imageURL?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  movementId: string;
  productId: string;
  movementType: 'stock_in' | 'stock_out' | 'sale' | 'purchase' | 'adjustment' | 'return';
  quantity: number;
  previousStock: number;
  newStock: number;
  unitCostPaisa: number;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  unitPricePaisa: number;
  purchaseCostPaisa: number;
  discountPaisa: number;
  totalPaisa: number;
}

export interface Sale {
  saleId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName?: string;
  saleDate: string;
  subtotalPaisa: number;
  discountPaisa: number;
  taxPaisa: number;
  totalAmountPaisa: number;
  paidAmountPaisa: number;
  dueAmountPaisa: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  paymentMethod: PaymentMethod;
  note?: string;
  idempotencyKey?: string;
  items: SaleItem[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isReversed: boolean;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  unitCostPaisa: number;
  totalPaisa: number;
}

export interface Purchase {
  purchaseId: string;
  invoiceNumber: string;
  supplierId?: string;
  supplierName?: string;
  purchaseDate: string;
  subtotalPaisa: number;
  discountPaisa: number;
  totalAmountPaisa: number;
  paidAmountPaisa: number;
  dueAmountPaisa: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  paymentMethod: PaymentMethod;
  note?: string;
  idempotencyKey?: string;
  items: PurchaseItem[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isReversed: boolean;
}

export interface LedgerEntry {
  entryId: string;
  partyType: 'customer' | 'supplier';
  partyId: string;
  partyName: string;
  transactionType: LedgerTransactionType;
  referenceType?: string;
  referenceId?: string;
  debitPaisa: number;
  creditPaisa: number;
  balanceEffectPaisa: number;
  description?: string;
  transactionDate: string;
  idempotencyKey?: string;
  createdBy: string;
  createdAt: string;
  isReversed: boolean;
  reversalOfEntryId?: string;
}

export interface CashTransaction {
  transactionId: string;
  transactionType: string;
  category: CashCategory;
  amountPaisa: number;
  direction: 'in' | 'out';
  paymentMethod: CashPaymentMethod;
  referenceType?: string;
  referenceId?: string;
  description?: string;
  transactionDate: string;
  idempotencyKey?: string;
  createdBy: string;
  createdAt: string;
  isReversed: boolean;
}

export interface Expense {
  expenseId: string;
  categoryId: string;
  categoryName: string;
  title: string;
  amountPaisa: number;
  paymentMethod: CashPaymentMethod;
  expenseDate: string;
  description?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isReversed: boolean;
}

export interface BusinessNote {
  noteId: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupReminder {
  reminderId: string;
  title: string;
  message: string;
  targetCustomerIds: string[];
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  status: 'draft' | 'scheduled' | 'sent' | 'cancelled';
  createdBy: string;
  createdAt: string;
}

export interface AppNotification {
  notificationId: string;
  title: string;
  body: string;
  type: 'payment_reminder' | 'low_stock' | 'system' | 'backup';
  businessId?: string;
  referenceId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface BusinessSettings {
  decimalEnabled: boolean;
  notificationSoundEnabled: boolean;
  voiceNotificationEnabled: boolean;
  currencyCode: 'BDT';
  currencySymbol: '৳';
  dateFormat: string;
  timezone: string;
  lowStockAlertEnabled: boolean;
  autoBackupEnabled: boolean;
  updatedAt: string;
}

export interface SecuritySettings {
  pinEnabled: boolean;
  pinHash?: string;
  biometricEnabled: boolean;
  updatedAt: string;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  deviceInfo?: string;
}

export interface BackupRecord {
  backupId: string;
  businessId: string;
  backupType: 'manual' | 'automatic';
  recordCount: number;
  createdBy: string;
  createdAt: string;
}

export interface BusinessWorkspaceData {
  business: Business;
  members: BusinessMember[];
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  stockMovements: StockMovement[];
  sales: Sale[];
  purchases: Purchase[];
  ledgerEntries: LedgerEntry[];
  cashTransactions: CashTransaction[];
  expenses: Expense[];
  notes: BusinessNote[];
  reminders: GroupReminder[];
  auditLogs: AuditLog[];
  backups: BackupRecord[];
  settings: BusinessSettings;
  processedIdempotencyKeys: string[];
}
