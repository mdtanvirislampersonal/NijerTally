import {
  BusinessWorkspaceData,
  CashPaymentMethod,
  CashTransaction,
  Customer,
  Expense,
  LedgerEntry,
  PaymentMethod,
  Product,
  Purchase,
  Sale,
  StockMovement,
  Supplier,
} from '../types/ledger';

/**
 * Integer-safe Taka to Paisa conversion (1 Taka = 100 Paisa).
 */
export function toPaisa(takaAmount: number | string): number {
  const num = typeof takaAmount === 'string' ? Number(takaAmount.replace(/,/g, '').trim()) : takaAmount;
  if (!Number.isFinite(num)) {
    throw new Error('অবৈধ টাকার পরিমাণ');
  }
  return Math.round(num * 100);
}

/**
 * Format Paisa integer to Bangladeshi Taka string with South Asian comma grouping (1,24,500).
 */
export function formatBDT(paisa: number, showDecimal = false): string {
  const safePaisa = Number.isFinite(paisa) ? Math.round(paisa) : 0;
  const sign = safePaisa < 0 ? '-' : '';
  const absPaisa = Math.abs(safePaisa);
  const wholeTaka = Math.floor(absPaisa / 100);
  const remainderPaisa = absPaisa % 100;

  const formattedWhole = formatSouthAsianInteger(wholeTaka);
  if (showDecimal || remainderPaisa !== 0) {
    const decimalPart = showDecimal
      ? `.${String(remainderPaisa).padStart(2, '0')}`
      : `.${String(remainderPaisa).padStart(2, '0')}`;
    return `${sign}৳ ${formattedWhole}${decimalPart}`;
  }
  return `${sign}৳ ${formattedWhole}`;
}

export function formatSouthAsianInteger(n: number): string {
  const str = String(Math.abs(Math.trunc(n)));
  if (str.length <= 3) return str;
  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

export function calculateCustomerReceivable(
  openingReceivablePaisa: number,
  creditSalesPaisa: number,
  customerPaymentsPaisa: number,
  salesReturnsPaisa = 0
): number {
  return Math.trunc(openingReceivablePaisa) + Math.trunc(creditSalesPaisa) - Math.trunc(customerPaymentsPaisa) - Math.trunc(salesReturnsPaisa);
}

export function calculateSupplierPayable(
  openingPayablePaisa: number,
  creditPurchasesPaisa: number,
  supplierPaymentsPaisa: number,
  purchaseReturnsPaisa = 0
): number {
  return Math.trunc(openingPayablePaisa) + Math.trunc(creditPurchasesPaisa) - Math.trunc(supplierPaymentsPaisa) - Math.trunc(purchaseReturnsPaisa);
}

/**
 * Converts a non-negative opening amount and user-selected direction ('pabo' | 'dibo')
 * into a signed Taka balance compatible with customer (+ receivable, - payable)
 * and supplier (+ payable, - receivable) ledgers.
 */
export function resolvePartyOpeningBalanceTaka(
  partyType: 'customer' | 'supplier',
  direction: 'pabo' | 'dibo' | 'no_due',
  amountTaka: number
): number {
  if (direction === 'no_due') return 0;
  if (!Number.isFinite(amountTaka) || amountTaka < 0) {
    throw new Error('টাকার পরিমাণ ০ বা তার বেশি হতে হবে');
  }
  if (amountTaka === 0) return 0;
  if (partyType === 'customer') {
    return direction === 'pabo' ? amountTaka : -amountTaka;
  }
  return direction === 'dibo' ? amountTaka : -amountTaka;
}

/**
 * Formats a mandatory description (`বিবরণ`) and optional Transaction ID (`ট্রানজেকশন আইডি`)
 * into a single canonical string safe for Firestore text limits (<= maxLen, default 300).
 * Preserves `[TrxID: ...]` at the end so `parseDescriptionAndTxId` extracts it reliably.
 */
export function formatDescriptionWithTxId(
  note: string,
  transactionId?: string,
  maxLen = 300
): string {
  const cleanNote = note.trim();
  if (!cleanNote) {
    throw new Error('বিবরণ লেখা আবশ্যক');
  }
  const cleanTxId = (transactionId ?? '').replace(/[[\]]/g, '').trim();
  if (!cleanTxId) {
    return cleanNote.slice(0, maxLen);
  }
  const suffix = ` [TrxID: ${cleanTxId}]`;
  if (suffix.length >= maxLen) {
    return cleanNote.slice(0, maxLen);
  }
  const availableNoteLen = maxLen - suffix.length;
  const trimmedNote = cleanNote.slice(0, availableNoteLen).trimEnd();
  return `${trimmedNote}${suffix}`;
}

export function isPartyOpeningDescriptionRequired(
  balanceType: 'pabo' | 'dibo' | 'no_due',
  openingAmountTaka: number
): boolean {
  return balanceType !== 'no_due' && Number.isFinite(openingAmountTaka) && openingAmountTaka > 0;
}

export function formatOptionalDescriptionWithTxId(
  note?: string,
  transactionId?: string,
  maxLen = 300
): string | undefined {
  const cleanNote = (note ?? '').trim();
  const cleanTxId = (transactionId ?? '').replace(/[[\]]/g, '').trim();
  if (!cleanNote && !cleanTxId) return undefined;
  if (cleanNote) {
    return formatDescriptionWithTxId(cleanNote, cleanTxId, maxLen);
  }
  return `[TrxID: ${cleanTxId}]`.slice(0, maxLen);
}

export function parseDescriptionAndTxId(raw?: string): {
  description: string;
  transactionId?: string;
} {
  const text = (raw ?? '').trim();
  if (!text) return { description: '' };
  const match = text.match(/^(.*?)\s*\[TrxID:\s*([^\]]+)\]\s*$/);
  if (!match) {
    return { description: text };
  }
  const description = match[1].trim();
  const transactionId = match[2].trim();
  return transactionId ? { description, transactionId } : { description: text };
}

function buildLedgerDescriptionWithInvoice(
  note: string | undefined,
  fallbackPrefix: string,
  invoiceNumber: string,
  maxLen = 300
): string {
  const parsed = parseDescriptionAndTxId(note);
  const baseText = parsed.description
    ? `${parsed.description} (#${invoiceNumber})`
    : `${fallbackPrefix} #${invoiceNumber}`;
  return parsed.transactionId
    ? formatDescriptionWithTxId(baseText, parsed.transactionId, maxLen)
    : baseText.slice(0, maxLen);
}

function buildCashDescriptionFromNote(
  note: string | undefined,
  defaultLabel: string,
  partyName?: string,
  maxLen = 300
): string {
  const parsed = parseDescriptionAndTxId(note);
  const baseText = parsed.description
    ? partyName
      ? `${parsed.description} — ${partyName}`
      : parsed.description
    : partyName
    ? `${defaultLabel} (${partyName})`
    : defaultLabel;
  return parsed.transactionId
    ? formatDescriptionWithTxId(baseText, parsed.transactionId, maxLen)
    : baseText.slice(0, maxLen);
}

/**
 * Builds an initial rule-compliant LedgerEntry when a customer or supplier
 * is added with a non-zero opening balance, ensuring description & TrxID appear
 * immediately in the party statement ledger.
 */
export function createOpeningPartyLedgerEntry(params: {
  partyType: 'customer' | 'supplier';
  partyId: string;
  partyName: string;
  openingBalancePaisa: number;
  description: string;
  date: string;
  actorUid: string;
}): LedgerEntry | null {
  const amountPaisa = Math.trunc(params.openingBalancePaisa);
  if (amountPaisa === 0) return null;
  const absPaisa = Math.abs(amountPaisa);
  const isPositive = amountPaisa > 0;
  const transactionType: LedgerEntry['transactionType'] =
    params.partyType === 'customer'
      ? isPositive
        ? 'credit_sale'
        : 'customer_payment'
      : isPositive
      ? 'credit_purchase'
      : 'supplier_payment';

  const debitPaisa =
    transactionType === 'credit_sale' || transactionType === 'supplier_payment' ? absPaisa : 0;
  const creditPaisa =
    transactionType === 'customer_payment' || transactionType === 'credit_purchase' ? absPaisa : 0;

  return {
    entryId: `led_open_${params.partyId}`,
    partyType: params.partyType,
    partyId: params.partyId,
    partyName: params.partyName,
    transactionType,
    referenceType: 'opening_balance',
    referenceId: params.partyId,
    debitPaisa,
    creditPaisa,
    balanceEffectPaisa: amountPaisa,
    description: params.description.slice(0, 300),
    transactionDate: params.date,
    idempotencyKey: `idem_open_${params.partyId}`,
    createdBy: params.actorUid,
    createdAt: params.date,
    isReversed: false,
  };
}

export function calculateCashBalance(
  openingCashPaisa: number,
  transactions: Pick<CashTransaction, 'amountPaisa' | 'direction' | 'isReversed'>[]
): number {
  let balance = Math.trunc(openingCashPaisa);
  for (const tx of transactions) {
    if (tx.isReversed) continue;
    balance += tx.direction === 'in' ? Math.trunc(tx.amountPaisa) : -Math.trunc(tx.amountPaisa);
  }
  return balance;
}

export function calculateGrossProfit(netSalesPaisa: number, costOfGoodsSoldPaisa: number): number {
  return Math.trunc(netSalesPaisa) - Math.trunc(costOfGoodsSoldPaisa);
}

export function calculateNetProfit(grossProfitPaisa: number, operatingExpensesPaisa: number): number {
  return Math.trunc(grossProfitPaisa) - Math.trunc(operatingExpensesPaisa);
}

export interface BusinessKPIs {
  totalReceivablePaisa: number;
  totalPayablePaisa: number;
  currentCashPaisa: number;
  todaySalesPaisa: number;
  todayCashInPaisa: number;
  todayCashOutPaisa: number;
  todayReceivedPaisa: number;
  todayProfitPaisa: number;
  periodSalesPaisa: number;
  periodPurchasesPaisa: number;
  periodExpensesPaisa: number;
  periodGrossProfitPaisa: number;
  periodNetProfitPaisa: number;
  lowStockCount: number;
  totalStockValuePaisa: number;
}

export function isSameLocalDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10);
}

export function computeBusinessKPIs(
  data: BusinessWorkspaceData,
  referenceDateIso = new Date().toISOString()
): BusinessKPIs {
  const totalReceivablePaisa =
    data.customers
      .filter((c) => c.isActive && c.currentBalancePaisa > 0)
      .reduce((sum, c) => sum + c.currentBalancePaisa, 0) +
    data.suppliers
      .filter((s) => s.isActive && s.currentBalancePaisa < 0)
      .reduce((sum, s) => sum + Math.abs(s.currentBalancePaisa), 0);

  const totalPayablePaisa =
    data.suppliers
      .filter((s) => s.isActive && s.currentBalancePaisa > 0)
      .reduce((sum, s) => sum + s.currentBalancePaisa, 0) +
    data.customers
      .filter((c) => c.isActive && c.currentBalancePaisa < 0)
      .reduce((sum, c) => sum + Math.abs(c.currentBalancePaisa), 0);

  const currentCashPaisa = calculateCashBalance(data.business.openingCashPaisa, data.cashTransactions);

  let todaySalesPaisa = 0;
  let todaySalesCogsPaisa = 0;
  let periodSalesPaisa = 0;
  let periodCogsPaisa = 0;

  for (const sale of data.sales) {
    if (sale.isReversed) continue;
    periodSalesPaisa += sale.totalAmountPaisa;
    const saleCogs = sale.items.reduce(
      (acc, item) => acc + Math.round(item.purchaseCostPaisa * item.quantity),
      0
    );
    periodCogsPaisa += saleCogs;
    if (isSameLocalDay(sale.saleDate, referenceDateIso)) {
      todaySalesPaisa += sale.totalAmountPaisa;
      todaySalesCogsPaisa += saleCogs;
    }
  }

  const periodPurchasesPaisa = data.purchases
    .filter((p) => !p.isReversed)
    .reduce((sum, p) => sum + p.totalAmountPaisa, 0);

  let todayExpensePaisa = 0;
  let periodExpensesPaisa = 0;
  for (const exp of data.expenses) {
    if (exp.isReversed) continue;
    periodExpensesPaisa += exp.amountPaisa;
    if (isSameLocalDay(exp.expenseDate, referenceDateIso)) {
      todayExpensePaisa += exp.amountPaisa;
    }
  }

  let todayCashInPaisa = 0;
  let todayCashOutPaisa = 0;
  let todayReceivedPaisa = 0;
  for (const tx of data.cashTransactions) {
    if (tx.isReversed) continue;
    if (isSameLocalDay(tx.transactionDate, referenceDateIso)) {
      if (tx.direction === 'in') {
        todayCashInPaisa += tx.amountPaisa;
        if (tx.category === 'customer_payment' || tx.category === 'cash_sale') {
          todayReceivedPaisa += tx.amountPaisa;
        }
      } else {
        todayCashOutPaisa += tx.amountPaisa;
      }
    }
  }

  const todayGrossProfit = calculateGrossProfit(todaySalesPaisa, todaySalesCogsPaisa);
  const todayProfitPaisa = calculateNetProfit(todayGrossProfit, todayExpensePaisa);

  const periodGrossProfitPaisa = calculateGrossProfit(periodSalesPaisa, periodCogsPaisa);
  const periodNetProfitPaisa = calculateNetProfit(periodGrossProfitPaisa, periodExpensesPaisa);

  const lowStockCount = data.products.filter(
    (p) => p.isActive && p.currentStock <= p.minimumStock
  ).length;
  const totalStockValuePaisa = data.products
    .filter((p) => p.isActive)
    .reduce((sum, p) => sum + p.stockValuePaisa, 0);

  return {
    totalReceivablePaisa,
    totalPayablePaisa,
    currentCashPaisa,
    todaySalesPaisa,
    todayCashInPaisa,
    todayCashOutPaisa,
    todayReceivedPaisa,
    todayProfitPaisa,
    periodSalesPaisa,
    periodPurchasesPaisa,
    periodExpensesPaisa,
    periodGrossProfitPaisa,
    periodNetProfitPaisa,
    lowStockCount,
    totalStockValuePaisa,
  };
}

export interface ChartPoint {
  label: string;
  salesTaka: number;
  purchasesTaka: number;
  expensesTaka: number;
  cashNetTaka: number;
}

export function computeReportSeries(
  data: BusinessWorkspaceData,
  bucketCount = 6,
  cumulative = false
): ChartPoint[] {
  const activeSales = data.sales.filter((s) => !s.isReversed);
  const activePurchases = data.purchases.filter((p) => !p.isReversed);
  const activeExpenses = data.expenses.filter((e) => !e.isReversed);
  const activeCash = data.cashTransactions.filter((c) => !c.isReversed);

  const datesSet = new Set<string>();
  activeSales.forEach((s) => datesSet.add(s.saleDate.slice(0, 10)));
  activePurchases.forEach((p) => datesSet.add(p.purchaseDate.slice(0, 10)));
  activeExpenses.forEach((e) => datesSet.add(e.expenseDate.slice(0, 10)));
  activeCash.forEach((c) => datesSet.add(c.transactionDate.slice(0, 10)));

  const sortedDates = Array.from(datesSet).sort().slice(-bucketCount);
  if (sortedDates.length === 0) {
    return [{ label: 'আজ', salesTaka: 0, purchasesTaka: 0, expensesTaka: 0, cashNetTaka: 0 }];
  }

  let runningSalesPaisa = 0;
  let runningPurchasesPaisa = 0;
  let runningExpensesPaisa = 0;
  let runningCashNetPaisa = 0;

  return sortedDates.map((isoDay) => {
    const [, m, d] = isoDay.split('-');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthName = months[Math.max(0, Number(m) - 1)] || m;
    const label = `${Number(d)} ${monthName}`;

    const salesPaisa = activeSales
      .filter((s) => s.saleDate.slice(0, 10) === isoDay)
      .reduce((sum, s) => sum + s.totalAmountPaisa, 0);
    const purchasesPaisa = activePurchases
      .filter((p) => p.purchaseDate.slice(0, 10) === isoDay)
      .reduce((sum, p) => sum + p.totalAmountPaisa, 0);
    const expensesPaisa = activeExpenses
      .filter((e) => e.expenseDate.slice(0, 10) === isoDay)
      .reduce((sum, e) => sum + e.amountPaisa, 0);
    const cashNetPaisa = activeCash
      .filter((c) => c.transactionDate.slice(0, 10) === isoDay)
      .reduce((sum, c) => sum + (c.direction === 'in' ? c.amountPaisa : -c.amountPaisa), 0);

    runningSalesPaisa += salesPaisa;
    runningPurchasesPaisa += purchasesPaisa;
    runningExpensesPaisa += expensesPaisa;
    runningCashNetPaisa += cashNetPaisa;

    return {
      label,
      salesTaka: Math.round((cumulative ? runningSalesPaisa : salesPaisa) / 100),
      purchasesTaka: Math.round((cumulative ? runningPurchasesPaisa : purchasesPaisa) / 100),
      expensesTaka: Math.round((cumulative ? runningExpensesPaisa : expensesPaisa) / 100),
      cashNetTaka: Math.round((cumulative ? runningCashNetPaisa : cashNetPaisa) / 100),
    };
  });
}

export interface CreateSaleInput {
  saleId: string;
  invoiceNumber: string;
  customerId?: string;
  items: { productId: string; quantity: number; unitPricePaisa?: number; discountPaisa?: number }[];
  quickAmountPaisa?: number; // For quick cash sale without line items
  quickCostPaisa?: number; // Optional COGS when selling without inventory item
  discountPaisa?: number;
  taxPaisa?: number;
  paidAmountPaisa: number;
  paymentMethod: PaymentMethod;
  note?: string;
  saleDate: string;
  actorUid: string;
  actorName: string;
  idempotencyKey: string;
}

export function applySaleToWorkspace(
  workspace: BusinessWorkspaceData,
  input: CreateSaleInput
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST: এই লেনদেনটি ইতিমধ্যে সম্পন্ন হয়েছে।');
  }

  let subtotalPaisa = 0;
  const resolvedItems: Sale['items'] = [];
  const nextProducts: Product[] = [...workspace.products];
  const newMovements: StockMovement[] = [];

  if (input.items.length > 0) {
    for (const reqItem of input.items) {
      if (reqItem.quantity <= 0) throw new Error('পণ্যের পরিমাণ শূন্যের বেশি হতে হবে');
      const idx = nextProducts.findIndex((p) => p.productId === reqItem.productId);
      if (idx === -1) throw new Error('পণ্য পাওয়া যায়নি');
      const prod = nextProducts[idx];
      if (prod.currentStock < reqItem.quantity) {
        throw new Error(`${prod.productName}-এর পর্যাপ্ত স্টক নেই (বর্তমান: ${prod.currentStock})`);
      }
      const unitPricePaisa = reqItem.unitPricePaisa ?? prod.sellingPricePaisa;
      const itemDiscount = Math.max(0, Math.trunc(reqItem.discountPaisa ?? 0));
      const lineTotal = Math.max(0, Math.round(unitPricePaisa * reqItem.quantity) - itemDiscount);
      subtotalPaisa += lineTotal;

      const newStock = Number((prod.currentStock - reqItem.quantity).toFixed(3));
      nextProducts[idx] = {
        ...prod,
        currentStock: newStock,
        stockValuePaisa: Math.round(newStock * prod.purchasePricePaisa),
        updatedAt: input.saleDate,
      };
      newMovements.push({
        movementId: `mov_${input.saleId}_${prod.productId}`,
        productId: prod.productId,
        movementType: 'sale',
        quantity: reqItem.quantity,
        previousStock: prod.currentStock,
        newStock,
        unitCostPaisa: prod.purchasePricePaisa,
        referenceType: 'sale',
        referenceId: input.saleId,
        note: `বিক্রি #${input.invoiceNumber}`,
        createdBy: input.actorUid,
        createdAt: input.saleDate,
      });
      resolvedItems.push({
        productId: prod.productId,
        productName: prod.productName,
        quantity: reqItem.quantity,
        unit: prod.unit,
        unitPricePaisa,
        purchaseCostPaisa: prod.purchasePricePaisa,
        discountPaisa: itemDiscount,
        totalPaisa: lineTotal,
      });
    }
  } else {
    if (!input.quickAmountPaisa || input.quickAmountPaisa <= 0) {
      throw new Error('বিক্রির পরিমাণ শূন্যের বেশি হতে হবে');
    }
    subtotalPaisa = Math.trunc(input.quickAmountPaisa);
    const resolvedQuickCostPaisa =
      input.quickCostPaisa !== undefined && Number.isFinite(input.quickCostPaisa)
        ? Math.max(0, Math.trunc(input.quickCostPaisa))
        : Math.round(subtotalPaisa * 0.8);
    resolvedItems.push({
      productId: 'quick_sale',
      productName: input.note?.trim() || 'ক্যাশ বেচা',
      quantity: 1,
      unit: 'Piece',
      unitPricePaisa: subtotalPaisa,
      purchaseCostPaisa: resolvedQuickCostPaisa,
      discountPaisa: 0,
      totalPaisa: subtotalPaisa,
    });
  }

  const discountPaisa = Math.max(0, Math.trunc(input.discountPaisa ?? 0));
  const taxPaisa = Math.max(0, Math.trunc(input.taxPaisa ?? 0));
  const totalAmountPaisa = Math.max(0, subtotalPaisa - discountPaisa + taxPaisa);
  const paidAmountPaisa = Math.min(totalAmountPaisa, Math.max(0, Math.trunc(input.paidAmountPaisa)));
  const dueAmountPaisa = totalAmountPaisa - paidAmountPaisa;

  if (dueAmountPaisa > 0 && !input.customerId) {
    throw new Error('বাকি বিক্রির জন্য কাস্টমার নির্বাচন করুন');
  }

  const paymentStatus: Sale['paymentStatus'] =
    dueAmountPaisa === 0 ? 'paid' : paidAmountPaisa === 0 ? 'unpaid' : 'partial';

  let customerName: string | undefined;
  const nextCustomers: Customer[] = [...workspace.customers];
  const newLedgerEntries: LedgerEntry[] = [];

  if (input.customerId) {
    const cIdx = nextCustomers.findIndex((c) => c.customerId === input.customerId);
    if (cIdx === -1) throw new Error('কাস্টমার পাওয়া যায়নি');
    const cust = nextCustomers[cIdx];
    customerName = cust.name;

    if (dueAmountPaisa > 0) {
      const updatedBalance = calculateCustomerReceivable(
        cust.currentBalancePaisa,
        dueAmountPaisa,
        0,
        0
      );
      nextCustomers[cIdx] = {
        ...cust,
        currentBalancePaisa: updatedBalance,
        totalCreditPaisa: cust.totalCreditPaisa + dueAmountPaisa,
        updatedAt: input.saleDate,
      };
      newLedgerEntries.push({
        entryId: `led_${input.saleId}`,
        partyType: 'customer',
        partyId: cust.customerId,
        partyName: cust.name,
        transactionType: 'credit_sale',
        referenceType: 'sale',
        referenceId: input.saleId,
        debitPaisa: dueAmountPaisa,
        creditPaisa: 0,
        balanceEffectPaisa: dueAmountPaisa,
        description: buildLedgerDescriptionWithInvoice(input.note, 'বাকি বিক্রি', input.invoiceNumber),
        transactionDate: input.saleDate,
        idempotencyKey: input.idempotencyKey,
        createdBy: input.actorUid,
        createdAt: input.saleDate,
        isReversed: false,
      });
    }
  }

  const newCashTransactions: CashTransaction[] = [];
  if (paidAmountPaisa > 0 && input.paymentMethod !== 'credit') {
    newCashTransactions.push({
      transactionId: `cash_${input.saleId}`,
      transactionType: 'cash_sale',
      category: 'cash_sale',
      amountPaisa: paidAmountPaisa,
      direction: 'in',
      paymentMethod: input.paymentMethod as CashPaymentMethod,
      referenceType: 'sale',
      referenceId: input.saleId,
      description: buildCashDescriptionFromNote(input.note, 'ক্যাশ বেচা', customerName),
      transactionDate: input.saleDate,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.actorUid,
      createdAt: input.saleDate,
      isReversed: false,
    });
  }

  const newSale: Sale = {
    saleId: input.saleId,
    invoiceNumber: input.invoiceNumber,
    customerId: input.customerId,
    customerName,
    saleDate: input.saleDate,
    subtotalPaisa,
    discountPaisa,
    taxPaisa,
    totalAmountPaisa,
    paidAmountPaisa,
    dueAmountPaisa,
    paymentStatus,
    paymentMethod: input.paymentMethod,
    note: input.note,
    idempotencyKey: input.idempotencyKey,
    items: resolvedItems,
    createdBy: input.actorUid,
    createdAt: input.saleDate,
    updatedAt: input.saleDate,
    isReversed: false,
  };

  const nextCashList = [...newCashTransactions, ...workspace.cashTransactions];
  const nextCashBalance = calculateCashBalance(workspace.business.openingCashPaisa, nextCashList);

  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: nextCashBalance,
      updatedAt: input.saleDate,
    },
    customers: nextCustomers,
    products: nextProducts,
    stockMovements: [...newMovements, ...workspace.stockMovements],
    sales: [newSale, ...workspace.sales],
    ledgerEntries: [...newLedgerEntries, ...workspace.ledgerEntries],
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${input.saleId}`,
        actorUid: input.actorUid,
        actorName: input.actorName,
        action: 'sale_created',
        entityType: 'sale',
        entityId: input.saleId,
        timestamp: input.saleDate,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, input.idempotencyKey],
  };
}

export interface ReceiveCustomerPaymentInput {
  paymentId: string;
  customerId: string;
  amountPaisa: number;
  paymentMethod: CashPaymentMethod;
  note?: string;
  date: string;
  actorUid: string;
  actorName: string;
  idempotencyKey: string;
}

export function applyCustomerPaymentToWorkspace(
  workspace: BusinessWorkspaceData,
  input: ReceiveCustomerPaymentInput
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST: এই পেমেন্টটি ইতিমধ্যে গৃহীত হয়েছে।');
  }
  if (input.amountPaisa <= 0) {
    throw new Error('পেমেন্টের পরিমাণ শূন্যের বেশি হতে হবে');
  }
  const cIdx = workspace.customers.findIndex((c) => c.customerId === input.customerId);
  if (cIdx === -1) throw new Error('কাস্টমার পাওয়া যায়নি');

  const cust = workspace.customers[cIdx];
  const amount = Math.trunc(input.amountPaisa);
  const nextBalance = calculateCustomerReceivable(cust.currentBalancePaisa, 0, amount, 0);

  const nextCustomers = [...workspace.customers];
  nextCustomers[cIdx] = {
    ...cust,
    currentBalancePaisa: nextBalance,
    totalPaidPaisa: cust.totalPaidPaisa + amount,
    updatedAt: input.date,
  };

  const entry: LedgerEntry = {
    entryId: `led_${input.paymentId}`,
    partyType: 'customer',
    partyId: cust.customerId,
    partyName: cust.name,
    transactionType: 'customer_payment',
    referenceType: 'payment',
    referenceId: input.paymentId,
    debitPaisa: 0,
    creditPaisa: amount,
    balanceEffectPaisa: -amount,
    description: (input.note?.trim() || 'বাকি আদায়').slice(0, 300),
    transactionDate: input.date,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.actorUid,
    createdAt: input.date,
    isReversed: false,
  };

  const cashTx: CashTransaction = {
    transactionId: `cash_${input.paymentId}`,
    transactionType: 'customer_payment',
    category: 'customer_payment',
    amountPaisa: amount,
    direction: 'in',
    paymentMethod: input.paymentMethod,
    referenceType: 'payment',
    referenceId: input.paymentId,
    description: buildCashDescriptionFromNote(input.note, 'বাকি আদায়', cust.name),
    transactionDate: input.date,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.actorUid,
    createdAt: input.date,
    isReversed: false,
  };

  const nextCashList = [cashTx, ...workspace.cashTransactions];
  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: input.date,
    },
    customers: nextCustomers,
    ledgerEntries: [entry, ...workspace.ledgerEntries],
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${input.paymentId}`,
        actorUid: input.actorUid,
        actorName: input.actorName,
        action: 'customer_payment_received',
        entityType: 'customer',
        entityId: cust.customerId,
        timestamp: input.date,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, input.idempotencyKey],
  };
}

export interface CreatePurchaseInput {
  purchaseId: string;
  invoiceNumber: string;
  supplierId?: string;
  items: { productId: string; quantity: number; unitCostPaisa?: number }[];
  quickAmountPaisa?: number;
  discountPaisa?: number;
  paidAmountPaisa: number;
  paymentMethod: PaymentMethod;
  note?: string;
  purchaseDate: string;
  actorUid: string;
  actorName: string;
  idempotencyKey: string;
}

export function applyPurchaseToWorkspace(
  workspace: BusinessWorkspaceData,
  input: CreatePurchaseInput
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST: এই ক্রয়টি ইতিমধ্যে সম্পন্ন হয়েছে।');
  }

  let subtotalPaisa = 0;
  const resolvedItems: Purchase['items'] = [];
  const nextProducts: Product[] = [...workspace.products];
  const newMovements: StockMovement[] = [];

  if (input.items.length > 0) {
    for (const reqItem of input.items) {
      if (reqItem.quantity <= 0) throw new Error('পণ্যের পরিমাণ শূন্যের বেশি হতে হবে');
      const idx = nextProducts.findIndex((p) => p.productId === reqItem.productId);
      if (idx === -1) throw new Error('পণ্য পাওয়া যায়নি');
      const prod = nextProducts[idx];
      const unitCostPaisa = reqItem.unitCostPaisa ?? prod.purchasePricePaisa;
      const lineTotal = Math.round(unitCostPaisa * reqItem.quantity);
      subtotalPaisa += lineTotal;

      const newStock = Number((prod.currentStock + reqItem.quantity).toFixed(3));
      nextProducts[idx] = {
        ...prod,
        purchasePricePaisa: unitCostPaisa,
        currentStock: newStock,
        stockValuePaisa: Math.round(newStock * unitCostPaisa),
        updatedAt: input.purchaseDate,
      };
      newMovements.push({
        movementId: `mov_${input.purchaseId}_${prod.productId}`,
        productId: prod.productId,
        movementType: 'purchase',
        quantity: reqItem.quantity,
        previousStock: prod.currentStock,
        newStock,
        unitCostPaisa,
        referenceType: 'purchase',
        referenceId: input.purchaseId,
        note: `ক্রয় #${input.invoiceNumber}`,
        createdBy: input.actorUid,
        createdAt: input.purchaseDate,
      });
      resolvedItems.push({
        productId: prod.productId,
        productName: prod.productName,
        quantity: reqItem.quantity,
        unit: prod.unit,
        unitCostPaisa,
        totalPaisa: lineTotal,
      });
    }
  } else {
    if (!input.quickAmountPaisa || input.quickAmountPaisa <= 0) {
      throw new Error('ক্রয়ের পরিমাণ শূন্যের বেশি হতে হবে');
    }
    subtotalPaisa = Math.trunc(input.quickAmountPaisa);
    resolvedItems.push({
      productId: 'quick_purchase',
      productName: input.note?.trim() || 'ক্যাশ কেনা',
      quantity: 1,
      unit: 'Piece',
      unitCostPaisa: subtotalPaisa,
      totalPaisa: subtotalPaisa,
    });
  }

  const discountPaisa = Math.max(0, Math.trunc(input.discountPaisa ?? 0));
  const totalAmountPaisa = Math.max(0, subtotalPaisa - discountPaisa);
  const paidAmountPaisa = Math.min(totalAmountPaisa, Math.max(0, Math.trunc(input.paidAmountPaisa)));
  const dueAmountPaisa = totalAmountPaisa - paidAmountPaisa;

  if (dueAmountPaisa > 0 && !input.supplierId) {
    throw new Error('বাকি ক্রয়ের জন্য সাপ্লায়ার নির্বাচন করুন');
  }

  const paymentStatus: Purchase['paymentStatus'] =
    dueAmountPaisa === 0 ? 'paid' : paidAmountPaisa === 0 ? 'unpaid' : 'partial';

  let supplierName: string | undefined;
  const nextSuppliers: Supplier[] = [...workspace.suppliers];
  const newLedgerEntries: LedgerEntry[] = [];

  if (input.supplierId) {
    const sIdx = nextSuppliers.findIndex((s) => s.supplierId === input.supplierId);
    if (sIdx === -1) throw new Error('সাপ্লায়ার পাওয়া যায়নি');
    const sup = nextSuppliers[sIdx];
    supplierName = sup.name;

    if (dueAmountPaisa > 0) {
      nextSuppliers[sIdx] = {
        ...sup,
        currentBalancePaisa: calculateSupplierPayable(sup.currentBalancePaisa, dueAmountPaisa, 0, 0),
        totalPurchasePaisa: sup.totalPurchasePaisa + dueAmountPaisa,
        updatedAt: input.purchaseDate,
      };
      newLedgerEntries.push({
        entryId: `led_${input.purchaseId}`,
        partyType: 'supplier',
        partyId: sup.supplierId,
        partyName: sup.name,
        transactionType: 'credit_purchase',
        referenceType: 'purchase',
        referenceId: input.purchaseId,
        debitPaisa: 0,
        creditPaisa: dueAmountPaisa,
        balanceEffectPaisa: dueAmountPaisa,
        description: buildLedgerDescriptionWithInvoice(input.note, 'বাকি ক্রয়', input.invoiceNumber),
        transactionDate: input.purchaseDate,
        idempotencyKey: input.idempotencyKey,
        createdBy: input.actorUid,
        createdAt: input.purchaseDate,
        isReversed: false,
      });
    }
  }

  const newCashTransactions: CashTransaction[] = [];
  if (paidAmountPaisa > 0 && input.paymentMethod !== 'credit') {
    newCashTransactions.push({
      transactionId: `cash_${input.purchaseId}`,
      transactionType: 'cash_purchase',
      category: 'cash_purchase',
      amountPaisa: paidAmountPaisa,
      direction: 'out',
      paymentMethod: input.paymentMethod as CashPaymentMethod,
      referenceType: 'purchase',
      referenceId: input.purchaseId,
      description: buildCashDescriptionFromNote(input.note, 'ক্যাশ কেনা', supplierName),
      transactionDate: input.purchaseDate,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.actorUid,
      createdAt: input.purchaseDate,
      isReversed: false,
    });
  }

  const newPurchase: Purchase = {
    purchaseId: input.purchaseId,
    invoiceNumber: input.invoiceNumber,
    supplierId: input.supplierId,
    supplierName,
    purchaseDate: input.purchaseDate,
    subtotalPaisa,
    discountPaisa,
    totalAmountPaisa,
    paidAmountPaisa,
    dueAmountPaisa,
    paymentStatus,
    paymentMethod: input.paymentMethod,
    note: input.note,
    idempotencyKey: input.idempotencyKey,
    items: resolvedItems,
    createdBy: input.actorUid,
    createdAt: input.purchaseDate,
    updatedAt: input.purchaseDate,
    isReversed: false,
  };

  const nextCashList = [...newCashTransactions, ...workspace.cashTransactions];

  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: input.purchaseDate,
    },
    suppliers: nextSuppliers,
    products: nextProducts,
    stockMovements: [...newMovements, ...workspace.stockMovements],
    purchases: [newPurchase, ...workspace.purchases],
    ledgerEntries: [...newLedgerEntries, ...workspace.ledgerEntries],
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${input.purchaseId}`,
        actorUid: input.actorUid,
        actorName: input.actorName,
        action: 'purchase_created',
        entityType: 'purchase',
        entityId: input.purchaseId,
        timestamp: input.purchaseDate,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, input.idempotencyKey],
  };
}

export interface MakeSupplierPaymentInput {
  paymentId: string;
  supplierId: string;
  amountPaisa: number;
  paymentMethod: CashPaymentMethod;
  note?: string;
  date: string;
  actorUid: string;
  actorName: string;
  idempotencyKey: string;
}

export function applySupplierPaymentToWorkspace(
  workspace: BusinessWorkspaceData,
  input: MakeSupplierPaymentInput
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST: এই পেমেন্টটি ইতিমধ্যে পরিশোধ করা হয়েছে।');
  }
  if (input.amountPaisa <= 0) throw new Error('পরিমাণ শূন্যের বেশি হতে হবে');
  const sIdx = workspace.suppliers.findIndex((s) => s.supplierId === input.supplierId);
  if (sIdx === -1) throw new Error('সাপ্লায়ার পাওয়া যায়নি');

  const sup = workspace.suppliers[sIdx];
  const amount = Math.trunc(input.amountPaisa);
  const nextSuppliers = [...workspace.suppliers];
  nextSuppliers[sIdx] = {
    ...sup,
    currentBalancePaisa: calculateSupplierPayable(sup.currentBalancePaisa, 0, amount, 0),
    totalPaidPaisa: sup.totalPaidPaisa + amount,
    updatedAt: input.date,
  };

  const entry: LedgerEntry = {
    entryId: `led_${input.paymentId}`,
    partyType: 'supplier',
    partyId: sup.supplierId,
    partyName: sup.name,
    transactionType: 'supplier_payment',
    referenceType: 'payment',
    referenceId: input.paymentId,
    debitPaisa: amount,
    creditPaisa: 0,
    balanceEffectPaisa: -amount,
    description: (input.note?.trim() || 'বাকি পরিশোধ').slice(0, 300),
    transactionDate: input.date,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.actorUid,
    createdAt: input.date,
    isReversed: false,
  };

  const cashTx: CashTransaction = {
    transactionId: `cash_${input.paymentId}`,
    transactionType: 'supplier_payment',
    category: 'supplier_payment',
    amountPaisa: amount,
    direction: 'out',
    paymentMethod: input.paymentMethod,
    referenceType: 'payment',
    referenceId: input.paymentId,
    description: buildCashDescriptionFromNote(input.note, 'বাকি পরিশোধ', sup.name),
    transactionDate: input.date,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.actorUid,
    createdAt: input.date,
    isReversed: false,
  };

  const nextCashList = [cashTx, ...workspace.cashTransactions];
  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: input.date,
    },
    suppliers: nextSuppliers,
    ledgerEntries: [entry, ...workspace.ledgerEntries],
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${input.paymentId}`,
        actorUid: input.actorUid,
        actorName: input.actorName,
        action: 'supplier_payment_made',
        entityType: 'supplier',
        entityId: sup.supplierId,
        timestamp: input.date,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, input.idempotencyKey],
  };
}

export interface CreateExpenseInput {
  expenseId: string;
  categoryId: string;
  categoryName: string;
  title: string;
  amountPaisa: number;
  paymentMethod: CashPaymentMethod;
  expenseDate: string;
  description?: string;
  actorUid: string;
  actorName: string;
  idempotencyKey: string;
}

export function applyExpenseToWorkspace(
  workspace: BusinessWorkspaceData,
  input: CreateExpenseInput
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(input.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST: এই খরচটি ইতিমধ্যে যুক্ত হয়েছে।');
  }
  if (input.amountPaisa <= 0) throw new Error('খরচের পরিমাণ শূন্যের বেশি হতে হবে');
  const amount = Math.trunc(input.amountPaisa);

  const parsedExp = parseDescriptionAndTxId(input.description || input.title);
  const cleanTitle = (parsedExp.description || input.title).trim().slice(0, 140);
  const resolvedDesc = parsedExp.transactionId
    ? formatDescriptionWithTxId(cleanTitle, parsedExp.transactionId, 300)
    : input.description?.trim().slice(0, 400);

  const expense: Expense = {
    expenseId: input.expenseId,
    categoryId: input.categoryId,
    categoryName: input.categoryName,
    title: cleanTitle,
    amountPaisa: amount,
    paymentMethod: input.paymentMethod,
    expenseDate: input.expenseDate,
    ...(resolvedDesc ? { description: resolvedDesc } : {}),
    createdBy: input.actorUid,
    createdAt: input.expenseDate,
    updatedAt: input.expenseDate,
    isReversed: false,
  };

  const cashTx: CashTransaction = {
    transactionId: `cash_${input.expenseId}`,
    transactionType: 'expense',
    category: 'expense',
    amountPaisa: amount,
    direction: 'out',
    paymentMethod: input.paymentMethod,
    referenceType: 'expense',
    referenceId: input.expenseId,
    description: parsedExp.transactionId
      ? formatDescriptionWithTxId(`${cleanTitle} (${input.categoryName})`, parsedExp.transactionId, 300)
      : `${cleanTitle} (${input.categoryName})`.slice(0, 300),
    transactionDate: input.expenseDate,
    idempotencyKey: input.idempotencyKey,
    createdBy: input.actorUid,
    createdAt: input.expenseDate,
    isReversed: false,
  };

  const nextCashList = [cashTx, ...workspace.cashTransactions];
  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: input.expenseDate,
    },
    expenses: [expense, ...workspace.expenses],
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${input.expenseId}`,
        actorUid: input.actorUid,
        actorName: input.actorName,
        action: 'expense_created',
        entityType: 'expense',
        entityId: input.expenseId,
        timestamp: input.expenseDate,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, input.idempotencyKey],
  };
}

export function applyOwnerOrAdjustmentCash(
  workspace: BusinessWorkspaceData,
  params: {
    transactionId: string;
    category: 'owner_capital_in' | 'owner_withdrawal' | 'adjustment';
    direction: 'in' | 'out';
    amountPaisa: number;
    paymentMethod: CashPaymentMethod;
    description: string;
    date: string;
    actorUid: string;
    actorName: string;
    idempotencyKey: string;
  }
): BusinessWorkspaceData {
  if (workspace.processedIdempotencyKeys.includes(params.idempotencyKey)) {
    throw new Error('DUPLICATE_REQUEST');
  }
  if (params.amountPaisa <= 0) throw new Error('পরিমাণ শূন্যের বেশি হতে হবে');

  const tx: CashTransaction = {
    transactionId: params.transactionId,
    transactionType: params.category,
    category: params.category,
    amountPaisa: Math.trunc(params.amountPaisa),
    direction: params.direction,
    paymentMethod: params.paymentMethod,
    description: params.description,
    transactionDate: params.date,
    idempotencyKey: params.idempotencyKey,
    createdBy: params.actorUid,
    createdAt: params.date,
    isReversed: false,
  };

  const nextCashList = [tx, ...workspace.cashTransactions];
  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: params.date,
    },
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_${params.transactionId}`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: params.category,
        entityType: 'cashTransaction',
        entityId: params.transactionId,
        timestamp: params.date,
      },
      ...workspace.auditLogs,
    ],
    processedIdempotencyKeys: [...workspace.processedIdempotencyKeys, params.idempotencyKey],
  };
}

export function reverseCashTransactionInWorkspace(
  workspace: BusinessWorkspaceData,
  transactionId: string,
  actorUid: string,
  actorName: string,
  nowIso: string
): BusinessWorkspaceData {
  const target = workspace.cashTransactions.find((c) => c.transactionId === transactionId);
  if (!target) throw new Error('লেনদেন পাওয়া যায়নি');
  if (target.isReversed) throw new Error('লেনদেনটি ইতিমধ্যে বাতিল (রিভার্স) করা হয়েছে');

  const nextCashList = workspace.cashTransactions.map((c) =>
    c.transactionId === transactionId ? { ...c, isReversed: true } : c
  );

  let nextSales = workspace.sales;
  let nextPurchases = workspace.purchases;
  let nextExpenses = workspace.expenses;

  if (target.referenceType === 'sale' && target.referenceId) {
    nextSales = workspace.sales.map((s) =>
      s.saleId === target.referenceId ? { ...s, isReversed: true, updatedAt: nowIso } : s
    );
  } else if (target.referenceType === 'purchase' && target.referenceId) {
    nextPurchases = workspace.purchases.map((p) =>
      p.purchaseId === target.referenceId ? { ...p, isReversed: true, updatedAt: nowIso } : p
    );
  } else if (target.referenceType === 'expense' && target.referenceId) {
    nextExpenses = workspace.expenses.map((e) =>
      e.expenseId === target.referenceId ? { ...e, isReversed: true, updatedAt: nowIso } : e
    );
  }

  return {
    ...workspace,
    business: {
      ...workspace.business,
      currentCashPaisa: calculateCashBalance(workspace.business.openingCashPaisa, nextCashList),
      updatedAt: nowIso,
    },
    sales: nextSales,
    purchases: nextPurchases,
    expenses: nextExpenses,
    cashTransactions: nextCashList,
    auditLogs: [
      {
        logId: `log_rev_${transactionId}_${Date.now()}`,
        actorUid,
        actorName,
        action: 'transaction_reversed',
        entityType: 'cashTransaction',
        entityId: transactionId,
        timestamp: nowIso,
      },
      ...workspace.auditLogs,
    ],
  };
}

export function adjustProductStockInWorkspace(
  workspace: BusinessWorkspaceData,
  params: {
    movementId: string;
    productId: string;
    movementType: 'stock_in' | 'stock_out' | 'adjustment';
    quantity: number; // for adjustment, absolute new stock; for stock_in/stock_out, delta
    note: string;
    date: string;
    actorUid: string;
    actorName: string;
  }
): BusinessWorkspaceData {
  const idx = workspace.products.findIndex((p) => p.productId === params.productId);
  if (idx === -1) throw new Error('পণ্য পাওয়া যায়নি');
  const prod = workspace.products[idx];

  let newStock = prod.currentStock;
  if (params.movementType === 'stock_in') {
    if (params.quantity <= 0) throw new Error('পরিমাণ শূন্যের বেশি হতে হবে');
    newStock = Number((prod.currentStock + params.quantity).toFixed(3));
  } else if (params.movementType === 'stock_out') {
    if (params.quantity <= 0) throw new Error('পরিমাণ শূন্যের বেশি হতে হবে');
    if (prod.currentStock < params.quantity) throw new Error('পর্যাপ্ত স্টক নেই');
    newStock = Number((prod.currentStock - params.quantity).toFixed(3));
  } else {
    if (params.quantity < 0) throw new Error('স্টক শূন্যের কম হতে পারবে না');
    newStock = Number(params.quantity.toFixed(3));
  }

  const nextProducts = [...workspace.products];
  nextProducts[idx] = {
    ...prod,
    currentStock: newStock,
    stockValuePaisa: Math.round(newStock * prod.purchasePricePaisa),
    updatedAt: params.date,
  };

  const movement: StockMovement = {
    movementId: params.movementId,
    productId: prod.productId,
    movementType: params.movementType,
    quantity: params.quantity,
    previousStock: prod.currentStock,
    newStock,
    unitCostPaisa: prod.purchasePricePaisa,
    referenceType: 'manual_adjustment',
    referenceId: params.movementId,
    note: params.note,
    createdBy: params.actorUid,
    createdAt: params.date,
  };

  return {
    ...workspace,
    products: nextProducts,
    stockMovements: [movement, ...workspace.stockMovements],
    auditLogs: [
      {
        logId: `log_${params.movementId}`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: 'stock_adjusted',
        entityType: 'product',
        entityId: prod.productId,
        timestamp: params.date,
      },
      ...workspace.auditLogs,
    ],
  };
}

export function restoreWorkspaceWithoutDuplicates(
  current: BusinessWorkspaceData,
  backup: BusinessWorkspaceData
): BusinessWorkspaceData {
  const mergeById = <T>(existing: T[], incoming: T[], getId: (item: T) => string): T[] => {
    const seen = new Set(existing.map(getId));
    const merged = [...existing];
    for (const item of incoming) {
      const id = getId(item);
      if (!seen.has(id)) {
        seen.add(id);
        merged.push(item);
      }
    }
    return merged;
  };

  const cashTransactions = mergeById(current.cashTransactions, backup.cashTransactions, (x) => x.transactionId);
  return {
    ...current,
    customers: mergeById(current.customers, backup.customers, (x) => x.customerId),
    suppliers: mergeById(current.suppliers, backup.suppliers, (x) => x.supplierId),
    products: mergeById(current.products, backup.products, (x) => x.productId),
    sales: mergeById(current.sales, backup.sales, (x) => x.saleId),
    purchases: mergeById(current.purchases, backup.purchases, (x) => x.purchaseId),
    ledgerEntries: mergeById(current.ledgerEntries, backup.ledgerEntries, (x) => x.entryId),
    cashTransactions,
    expenses: mergeById(current.expenses, backup.expenses, (x) => x.expenseId),
    notes: mergeById(current.notes, backup.notes, (x) => x.noteId),
    business: {
      ...current.business,
      currentCashPaisa: calculateCashBalance(current.business.openingCashPaisa, cashTransactions),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function generateReportCsv(workspace: BusinessWorkspaceData): string {
  const lines: string[] = [
    'Type,Date,Reference,Party/Description,Direction,Amount(BDT),Method,Status',
  ];
  for (const s of workspace.sales) {
    lines.push(
      `Sale,${s.saleDate.slice(0, 10)},${s.invoiceNumber},"${(s.customerName || 'Cash Customer').replace(/"/g, '""')}",IN,${(s.totalAmountPaisa / 100).toFixed(2)},${s.paymentMethod},${s.isReversed ? 'Reversed' : s.paymentStatus}`
    );
  }
  for (const p of workspace.purchases) {
    lines.push(
      `Purchase,${p.purchaseDate.slice(0, 10)},${p.invoiceNumber},"${(p.supplierName || 'Cash Supplier').replace(/"/g, '""')}",OUT,${(p.totalAmountPaisa / 100).toFixed(2)},${p.paymentMethod},${p.isReversed ? 'Reversed' : p.paymentStatus}`
    );
  }
  for (const e of workspace.expenses) {
    lines.push(
      `Expense,${e.expenseDate.slice(0, 10)},${e.expenseId},"${e.title.replace(/"/g, '""')}",OUT,${(e.amountPaisa / 100).toFixed(2)},${e.paymentMethod},${e.isReversed ? 'Reversed' : 'Active'}`
    );
  }
  return lines.join('\n');
}
