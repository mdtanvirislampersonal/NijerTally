import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustProductStockInWorkspace,
  applyCustomerPaymentToWorkspace,
  applyExpenseToWorkspace,
  applyPurchaseToWorkspace,
  applySaleToWorkspace,
  applySupplierPaymentToWorkspace,
  calculateCashBalance,
  calculateCustomerReceivable,
  calculateGrossProfit,
  calculateNetProfit,
  calculateSupplierPayable,
  computeBusinessKPIs,
  computeReportSeries,
  createOpeningPartyLedgerEntry,
  formatBDT,
  formatDescriptionWithTxId,
  formatOptionalDescriptionWithTxId,
  isPartyOpeningDescriptionRequired,
  parseDescriptionAndTxId,
  resolvePartyOpeningBalanceTaka,
  restoreWorkspaceWithoutDuplicates,
  reverseCashTransactionInWorkspace,
  toPaisa,
} from './ledgerEngine';
import { BusinessWorkspaceData } from '../types/ledger';

function createBaseWorkspace(): BusinessWorkspaceData {
  const now = '2026-11-28T10:00:00.000Z';
  return {
    business: {
      businessId: 'biz_test',
      businessName: 'আমার দোকান',
      businessType: 'মুদি দোকান',
      ownerId: 'user_1',
      ownerName: 'Tanvir',
      ownerPhone: '+8801610032562',
      address: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Mirpur',
      currencyCode: 'BDT',
      currencySymbol: '৳',
      isActive: true,
      subscriptionPlan: 'gold_trial',
      subscriptionStatus: 'trialing',
      trialDaysRemaining: 29,
      openingCashPaisa: toPaisa(10000),
      currentCashPaisa: toPaisa(10000),
      createdAt: now,
      updatedAt: now,
    },
    members: [],
    customers: [
      {
        customerId: 'cust_1',
        name: 'রহিম উদ্দিন',
        phoneNumber: '+8801712345678',
        customerType: 'regular',
        openingBalancePaisa: toPaisa(2000),
        currentBalancePaisa: toPaisa(2000),
        totalCreditPaisa: 0,
        totalPaidPaisa: 0,
        isActive: true,
        createdBy: 'user_1',
        createdAt: now,
        updatedAt: now,
      },
    ],
    suppliers: [
      {
        supplierId: 'sup_1',
        name: 'করিম ট্রেডার্স',
        phoneNumber: '+8801812345678',
        openingBalancePaisa: toPaisa(1000),
        currentBalancePaisa: toPaisa(1000),
        totalPurchasePaisa: 0,
        totalPaidPaisa: 0,
        isActive: true,
        createdBy: 'user_1',
        createdAt: now,
        updatedAt: now,
      },
    ],
    products: [
      {
        productId: 'prod_1',
        productName: 'সয়াবিন তেল',
        unit: 'Liter',
        purchasePricePaisa: toPaisa(150),
        sellingPricePaisa: toPaisa(200),
        currentStock: 50,
        minimumStock: 10,
        stockValuePaisa: toPaisa(7500),
        isActive: true,
        createdBy: 'user_1',
        createdAt: now,
        updatedAt: now,
      },
    ],
    stockMovements: [],
    sales: [],
    purchases: [],
    ledgerEntries: [],
    cashTransactions: [],
    expenses: [],
    notes: [],
    reminders: [],
    auditLogs: [],
    backups: [],
    settings: {
      decimalEnabled: false,
      notificationSoundEnabled: true,
      voiceNotificationEnabled: false,
      currencyCode: 'BDT',
      currencySymbol: '৳',
      dateFormat: 'dd MMM yyyy',
      timezone: 'Asia/Dhaka',
      lowStockAlertEnabled: true,
      autoBackupEnabled: true,
      updatedAt: now,
    },
    processedIdempotencyKeys: [],
  };
}

test('integer Paisa conversion and South Asian BDT formatting', () => {
  assert.equal(toPaisa(100.5), 10050);
  assert.equal(formatBDT(12450000), '৳ 1,24,500');
  assert.equal(formatBDT(10050, true), '৳ 100.50');
});

test('financial formulas match accounting rules', () => {
  assert.equal(calculateCustomerReceivable(200000, 150000, 50000, 0), 300000);
  assert.equal(calculateSupplierPayable(100000, 200000, 80000, 20000), 200000);
  assert.equal(calculateGrossProfit(7500000, 4800000), 2700000);
  assert.equal(calculateNetProfit(2700000, 200000), 2500000);
  assert.equal(
    calculateCashBalance(1000000, [
      { amountPaisa: 250000, direction: 'in', isReversed: false },
      { amountPaisa: 50000, direction: 'out', isReversed: false },
      { amountPaisa: 999900, direction: 'in', isReversed: true },
    ]),
    1200000
  );
});

test('credit sale with partial payment updates receivable, stock, cash, and prevents duplicate submission', () => {
  let ws = createBaseWorkspace();
  const now = '2026-11-28T11:00:00.000Z';

  ws = applySaleToWorkspace(ws, {
    saleId: 'sale_1',
    invoiceNumber: 'INV-1001',
    customerId: 'cust_1',
    items: [{ productId: 'prod_1', quantity: 5 }], // 5 * 200 = 1000 BDT, COGS = 5 * 150 = 750 BDT
    paidAmountPaisa: toPaisa(400),
    paymentMethod: 'cash',
    saleDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_sale_1',
  });

  // Customer receivable: 2000 + 600 due = 2600
  assert.equal(ws.customers[0].currentBalancePaisa, toPaisa(2600));
  // Stock reduced from 50 to 45
  assert.equal(ws.products[0].currentStock, 45);
  // Cash increased only by paid 400 (10000 + 400 = 10400)
  assert.equal(ws.business.currentCashPaisa, toPaisa(10400));

  // Duplicate idempotency key must throw
  assert.throws(() =>
    applySaleToWorkspace(ws, {
      saleId: 'sale_1_dup',
      invoiceNumber: 'INV-1001',
      customerId: 'cust_1',
      items: [{ productId: 'prod_1', quantity: 1 }],
      paidAmountPaisa: toPaisa(200),
      paymentMethod: 'cash',
      saleDate: now,
      actorUid: 'user_1',
      actorName: 'Tanvir',
      idempotencyKey: 'idem_sale_1',
    })
  );

  // Receive customer payment 600 BDT
  ws = applyCustomerPaymentToWorkspace(ws, {
    paymentId: 'pay_1',
    customerId: 'cust_1',
    amountPaisa: toPaisa(600),
    paymentMethod: 'cash',
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_pay_1',
  });

  assert.equal(ws.customers[0].currentBalancePaisa, toPaisa(2000));
  assert.equal(ws.business.currentCashPaisa, toPaisa(11000));
});

test('purchase, supplier payment, expense, profit calculation, stock adjustment, and reversal', () => {
  let ws = createBaseWorkspace();
  const now = '2026-11-28T12:00:00.000Z';

  // Sale: 10 units @ 200 = 2000 BDT, COGS = 1500 BDT -> Gross Profit = 500 BDT
  ws = applySaleToWorkspace(ws, {
    saleId: 'sale_2',
    invoiceNumber: 'INV-1002',
    items: [{ productId: 'prod_1', quantity: 10 }],
    paidAmountPaisa: toPaisa(2000),
    paymentMethod: 'cash',
    saleDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_s2',
  });

  // Expense: 150 BDT -> Net Profit = 350 BDT
  ws = applyExpenseToWorkspace(ws, {
    expenseId: 'exp_1',
    categoryId: 'transport',
    categoryName: 'যাতায়াত',
    title: 'ভ্যান ভাড়া',
    amountPaisa: toPaisa(150),
    paymentMethod: 'cash',
    expenseDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_e1',
  });

  const kpis = computeBusinessKPIs(ws, now);
  assert.equal(kpis.todaySalesPaisa, toPaisa(2000));
  assert.equal(kpis.todayProfitPaisa, toPaisa(350));
  assert.equal(kpis.currentCashPaisa, toPaisa(11850));

  // Credit purchase from supplier: 10 units @ 150 = 1500 BDT, 500 paid, 1000 due
  ws = applyPurchaseToWorkspace(ws, {
    purchaseId: 'pur_1',
    invoiceNumber: 'PUR-1001',
    supplierId: 'sup_1',
    items: [{ productId: 'prod_1', quantity: 10, unitCostPaisa: toPaisa(150) }],
    paidAmountPaisa: toPaisa(500),
    paymentMethod: 'cash',
    purchaseDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_p1',
  });
  assert.equal(ws.suppliers[0].currentBalancePaisa, toPaisa(2000));
  assert.equal(ws.products[0].currentStock, 50);

  // Pay supplier 500 BDT
  ws = applySupplierPaymentToWorkspace(ws, {
    paymentId: 'spay_1',
    supplierId: 'sup_1',
    amountPaisa: toPaisa(500),
    paymentMethod: 'cash',
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_sp1',
  });
  assert.equal(ws.suppliers[0].currentBalancePaisa, toPaisa(1500));

  // Manual stock adjustment
  ws = adjustProductStockInWorkspace(ws, {
    movementId: 'adj_1',
    productId: 'prod_1',
    movementType: 'stock_in',
    quantity: 5,
    note: 'অতিরিক্ত স্টক',
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
  });
  assert.equal(ws.products[0].currentStock, 55);

  // Reverse expense restores cash
  const cashBeforeRev = ws.business.currentCashPaisa;
  ws = reverseCashTransactionInWorkspace(ws, 'cash_exp_1', 'user_1', 'Tanvir', now);
  assert.equal(ws.business.currentCashPaisa, cashBeforeRev + toPaisa(150));

  // Restore backup without duplicating records
  const restored = restoreWorkspaceWithoutDuplicates(ws, ws);
  assert.equal(restored.sales.length, ws.sales.length);
  assert.equal(restored.cashTransactions.length, ws.cashTransactions.length);

  // Cumulative report series climbs monotonically
  const cumSeries = computeReportSeries(ws, 6, true);
  assert.equal(cumSeries.length, 1);
  assert.equal(cumSeries[0].salesTaka, 2000);
  assert.equal(cumSeries[0].purchasesTaka, 1500);
});

test('dashboard totalReceivablePaisa and totalPayablePaisa reflect party mutations and negative advance balances', () => {
  let ws = createBaseWorkspace();
  const now = '2026-11-28T13:00:00.000Z';

  // Initial: customer owes 2000, supplier owed 1000
  let kpis = computeBusinessKPIs(ws, now);
  assert.equal(kpis.totalReceivablePaisa, toPaisa(2000));
  assert.equal(kpis.totalPayablePaisa, toPaisa(1000));

  // Customer pays 2500 -> balance becomes -500 (we owe customer 500 advance -> "দিবো")
  ws = applyCustomerPaymentToWorkspace(ws, {
    paymentId: 'pay_adv',
    customerId: 'cust_1',
    amountPaisa: toPaisa(2500),
    paymentMethod: 'cash',
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_pay_adv',
  });
  kpis = computeBusinessKPIs(ws, now);
  assert.equal(kpis.totalReceivablePaisa, 0);
  assert.equal(kpis.totalPayablePaisa, toPaisa(1500)); // 1000 supplier + 500 customer advance

  // Pay supplier 1300 -> supplier balance becomes -300 (supplier owes us 300 advance -> "পাবো")
  ws = applySupplierPaymentToWorkspace(ws, {
    paymentId: 'spay_adv',
    supplierId: 'sup_1',
    amountPaisa: toPaisa(1300),
    paymentMethod: 'cash',
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_spay_adv',
  });
  kpis = computeBusinessKPIs(ws, now);
  assert.equal(kpis.totalReceivablePaisa, toPaisa(300));
  assert.equal(kpis.totalPayablePaisa, toPaisa(500));
});

test('quick sale respects explicit quickCostPaisa for profit calculation', () => {
  let ws = createBaseWorkspace();
  const now = '2026-11-28T14:00:00.000Z';

  ws = applySaleToWorkspace(ws, {
    saleId: 'sale_q1',
    invoiceNumber: 'INV-Q1',
    items: [],
    quickAmountPaisa: toPaisa(1000),
    quickCostPaisa: toPaisa(700),
    paidAmountPaisa: toPaisa(1000),
    paymentMethod: 'cash',
    saleDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_q1',
  });

  const kpis = computeBusinessKPIs(ws, now);
  assert.equal(kpis.todaySalesPaisa, toPaisa(1000));
  assert.equal(kpis.todayProfitPaisa, toPaisa(300));
  assert.equal(kpis.periodNetProfitPaisa, toPaisa(300));
});

test('resolvePartyOpeningBalanceTaka supports pabo, dibo, and no_due options for customers and suppliers', () => {
  assert.equal(resolvePartyOpeningBalanceTaka('customer', 'pabo', 1500), 1500);
  assert.equal(resolvePartyOpeningBalanceTaka('customer', 'dibo', 600), -600);
  assert.equal(resolvePartyOpeningBalanceTaka('customer', 'no_due', 999), 0);
  assert.equal(resolvePartyOpeningBalanceTaka('supplier', 'dibo', 2200), 2200);
  assert.equal(resolvePartyOpeningBalanceTaka('supplier', 'pabo', 400), -400);
  assert.equal(resolvePartyOpeningBalanceTaka('supplier', 'no_due', 500), 0);
  assert.equal(resolvePartyOpeningBalanceTaka('customer', 'dibo', 0), 0);
  assert.throws(() => resolvePartyOpeningBalanceTaka('customer', 'pabo', -100));
});

test('formatDescriptionWithTxId enforces required description and formats optional TrxID within bounds', () => {
  assert.throws(() => formatDescriptionWithTxId('   '));
  assert.equal(formatDescriptionWithTxId('  চাল ২ বস্তা  '), 'চাল ২ বস্তা');
  const formatted = formatDescriptionWithTxId('বাকি পরিশোধ রসিদ', 'BKX9988');
  assert.equal(formatted, 'বাকি পরিশোধ রসিদ [TrxID: BKX9988]');
  assert.deepEqual(parseDescriptionAndTxId(formatted), {
    description: 'বাকি পরিশোধ রসিদ',
    transactionId: 'BKX9988',
  });
  const longText = 'ক'.repeat(350);
  const capped = formatDescriptionWithTxId(longText, 'TX123', 300);
  assert.ok(capped.length <= 300);
  assert.equal(parseDescriptionAndTxId(capped).transactionId, 'TX123');
});

test('opening party ledger entry and sale/payment propagate description and TrxID to customer ledger statements', () => {
  let ws = createBaseWorkspace();
  const now = '2026-11-29T10:00:00.000Z';

  const openNote = formatDescriptionWithTxId('পূর্বের খাতার বাকি', 'OPEN-101');
  const openEntry = createOpeningPartyLedgerEntry({
    partyType: 'customer',
    partyId: 'cust_new',
    partyName: 'নতুন কাস্টমার',
    openingBalancePaisa: toPaisa(1200),
    description: openNote,
    date: now,
    actorUid: 'user_1',
  });
  assert.ok(openEntry);
  assert.equal(openEntry.transactionType, 'credit_sale');
  assert.equal(openEntry.referenceType, 'opening_balance');
  assert.equal(openEntry.referenceId, 'cust_new');
  assert.equal(openEntry.description, 'পূর্বের খাতার বাকি [TrxID: OPEN-101]');

  const zeroEntry = createOpeningPartyLedgerEntry({
    partyType: 'customer',
    partyId: 'cust_zero',
    partyName: 'শূন্য কাস্টমার',
    openingBalancePaisa: 0,
    description: 'কোনো বাকি নেই',
    date: now,
    actorUid: 'user_1',
  });
  assert.equal(zeroEntry, null);

  const saleNote = formatDescriptionWithTxId('তেল ও চিনি বাকি', 'SL-555');
  ws = applySaleToWorkspace(ws, {
    saleId: 'sale_desc_1',
    invoiceNumber: 'INV-9001',
    customerId: 'cust_1',
    items: [],
    quickAmountPaisa: toPaisa(800),
    paidAmountPaisa: 0,
    paymentMethod: 'credit',
    note: saleNote,
    saleDate: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_sale_desc_1',
  });
  assert.equal(
    ws.ledgerEntries[0].description,
    'তেল ও চিনি বাকি (#INV-9001) [TrxID: SL-555]'
  );
  assert.deepEqual(parseDescriptionAndTxId(ws.ledgerEntries[0].description), {
    description: 'তেল ও চিনি বাকি (#INV-9001)',
    transactionId: 'SL-555',
  });

  const payNote = formatDescriptionWithTxId('বিকাশে বাকি জমা', '8K2P99');
  ws = applyCustomerPaymentToWorkspace(ws, {
    paymentId: 'pay_desc_1',
    customerId: 'cust_1',
    amountPaisa: toPaisa(500),
    paymentMethod: 'bkash',
    note: payNote,
    date: now,
    actorUid: 'user_1',
    actorName: 'Tanvir',
    idempotencyKey: 'idem_pay_desc_1',
  });
  assert.equal(ws.ledgerEntries[0].description, 'বিকাশে বাকি জমা [TrxID: 8K2P99]');
  assert.equal(
    ws.cashTransactions[0].description,
    'বিকাশে বাকি জমা — রহিম উদ্দিন [TrxID: 8K2P99]'
  );
});

test('conditional opening description is only required when new customer/supplier has non-zero opening transaction', () => {
  assert.equal(isPartyOpeningDescriptionRequired('no_due', 500), false);
  assert.equal(isPartyOpeningDescriptionRequired('pabo', 0), false);
  assert.equal(isPartyOpeningDescriptionRequired('dibo', 0), false);
  assert.equal(isPartyOpeningDescriptionRequired('pabo', 250), true);
  assert.equal(isPartyOpeningDescriptionRequired('dibo', 100), true);

  assert.equal(formatOptionalDescriptionWithTxId('', ''), undefined);
  assert.equal(formatOptionalDescriptionWithTxId('   ', '   '), undefined);
  assert.equal(formatOptionalDescriptionWithTxId('নতুন কাস্টমার', 'TX-1'), 'নতুন কাস্টমার [TrxID: TX-1]');
  assert.equal(formatOptionalDescriptionWithTxId('', 'TX-ONLY'), '[TrxID: TX-ONLY]');
});

