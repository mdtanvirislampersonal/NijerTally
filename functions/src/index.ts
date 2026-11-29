import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { requireAuthenticatedUser, requireBusinessRole, writeAuditLogTx, MemberRole } from './middleware/rbac';
import { assertNonEmptyString, assertNonNegativeInt, assertPositiveInt } from './utils/accounting';

admin.initializeApp();
const db = admin.firestore();

// 1. createBusiness
export const createBusiness = onCall(async (request) => {
  const { uid, email } = await requireAuthenticatedUser(request);
  const businessName = assertNonEmptyString(request.data?.businessName, 'businessName', 120);
  const businessType = assertNonEmptyString(request.data?.businessType || 'মুদি দোকান', 'businessType', 60);
  const ownerName = assertNonEmptyString(request.data?.ownerName || 'Owner', 'ownerName', 120);
  const ownerPhone = String(request.data?.ownerPhone || '').slice(0, 24);
  const openingCashPaisa = assertNonNegativeInt(request.data?.openingCashPaisa ?? 0, 'openingCashPaisa');

  const bizRef = db.collection('businesses').doc();
  const businessId = bizRef.id;

  await db.runTransaction(async (tx) => {
    tx.set(bizRef, {
      businessId,
      businessName,
      businessType,
      ownerId: uid,
      ownerName,
      ownerPhone,
      currencyCode: 'BDT',
      currencySymbol: '৳',
      isActive: true,
      subscriptionPlan: 'gold_trial',
      subscriptionStatus: 'trialing',
      openingCashPaisa,
      currentCashPaisa: openingCashPaisa,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.set(db.doc(`businesses/${businessId}/members/${uid}`), {
      uid,
      fullName: ownerName,
      email,
      phoneNumber: ownerPhone,
      role: 'owner',
      permissions: ['all'],
      memberStatus: 'active',
      invitedBy: uid,
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.set(db.doc(`users/${uid}/businessRefs/${businessId}`), {
      businessId,
      businessName,
      role: 'owner',
      isPrimary: Boolean(request.data?.isPrimary),
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, { uid, fullName: ownerName }, 'business_created', 'business', businessId);
  });

  return { success: true, businessId };
});

// 2. updateBusiness
export const updateBusiness = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin']);
  const updates: Record<string, unknown> = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (request.data?.businessName) updates.businessName = assertNonEmptyString(request.data.businessName, 'businessName', 120);
  if (request.data?.address !== undefined) updates.address = String(request.data.address).slice(0, 300);
  await db.doc(`businesses/${businessId}`).update(updates);
  return { success: true, businessId, updatedBy: actor.uid };
});

// 3. archiveBusiness
export const archiveBusiness = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner']);
  await db.runTransaction(async (tx) => {
    tx.update(db.doc(`businesses/${businessId}`), {
      isActive: false,
      archivedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'business_archived', 'business', businessId);
  });
  return { success: true, businessId };
});

// 4. addBusinessMember
export const addBusinessMember = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin']);
  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const role = assertNonEmptyString(request.data?.role, 'role', 24) as MemberRole;
  if (role === 'owner') {
    throw new HttpsError('permission-denied', 'Cannot assign owner role via invite.');
  }
  const fullName = assertNonEmptyString(request.data?.fullName, 'fullName', 120);
  const bizSnap = await db.doc(`businesses/${businessId}`).get();
  if (!bizSnap.exists) throw new HttpsError('not-found', 'Business not found.');

  await db.runTransaction(async (tx) => {
    tx.set(db.doc(`businesses/${businessId}/members/${targetUid}`), {
      uid: targetUid,
      fullName,
      email: String(request.data?.email || '').slice(0, 160),
      phoneNumber: String(request.data?.phoneNumber || '').slice(0, 24),
      role,
      permissions: Array.isArray(request.data?.permissions) ? request.data.permissions.slice(0, 20) : [],
      memberStatus: 'active',
      invitedBy: actor.uid,
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.set(db.doc(`users/${targetUid}/businessRefs/${businessId}`), {
      businessId,
      businessName: String(bizSnap.data()!.businessName),
      role,
      isPrimary: false,
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'member_invited', 'member', targetUid, undefined, { role });
  });

  return { success: true, targetUid, role };
});

// 5. updateMemberRole
export const updateMemberRole = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin']);
  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const newRole = assertNonEmptyString(request.data?.role, 'role', 24) as MemberRole;
  if (newRole === 'owner') throw new HttpsError('permission-denied', 'Ownership transfer requires dedicated flow.');

  const memberRef = db.doc(`businesses/${businessId}/members/${targetUid}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(memberRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Member not found.');
    if (snap.data()!.role === 'owner') throw new HttpsError('permission-denied', 'Cannot modify owner role.');
    tx.update(memberRef, { role: newRole });
    await writeAuditLogTx(tx, db, businessId, actor, 'permission_changed', 'member', targetUid, { role: snap.data()!.role }, { role: newRole });
  });
  return { success: true };
});

// 6. createCustomer
export const createCustomer = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const name = assertNonEmptyString(request.data?.name, 'name', 120);
  const phoneNumber = assertNonEmptyString(request.data?.phoneNumber, 'phoneNumber', 24);
  const openingBalancePaisa = assertNonNegativeInt(request.data?.openingBalancePaisa ?? 0, 'openingBalancePaisa');

  const ref = db.collection(`businesses/${businessId}/customers`).doc();
  await db.runTransaction(async (tx) => {
    tx.set(ref, {
      customerId: ref.id,
      name,
      phoneNumber,
      customerType: request.data?.customerType || 'regular',
      openingBalancePaisa,
      currentBalancePaisa: openingBalancePaisa,
      totalCreditPaisa: openingBalancePaisa,
      totalPaidPaisa: 0,
      isActive: true,
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'customer_created', 'customer', ref.id);
  });
  return { success: true, customerId: ref.id };
});

// 7. updateCustomer
export const updateCustomer = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const customerId = assertNonEmptyString(request.data?.customerId, 'customerId', 128);
  const updates: Record<string, unknown> = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (request.data?.name) updates.name = assertNonEmptyString(request.data.name, 'name', 120);
  if (request.data?.phoneNumber) updates.phoneNumber = assertNonEmptyString(request.data.phoneNumber, 'phoneNumber', 24);
  if (typeof request.data?.isActive === 'boolean') updates.isActive = request.data.isActive;
  await db.doc(`businesses/${businessId}/customers/${customerId}`).update(updates);
  return { success: true, updatedBy: actor.uid };
});

// 8. createSupplier
export const createSupplier = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const name = assertNonEmptyString(request.data?.name, 'name', 120);
  const phoneNumber = assertNonEmptyString(request.data?.phoneNumber, 'phoneNumber', 24);
  const openingBalancePaisa = assertNonNegativeInt(request.data?.openingBalancePaisa ?? 0, 'openingBalancePaisa');

  const ref = db.collection(`businesses/${businessId}/suppliers`).doc();
  await ref.set({
    supplierId: ref.id,
    name,
    phoneNumber,
    openingBalancePaisa,
    currentBalancePaisa: openingBalancePaisa,
    totalPurchasePaisa: openingBalancePaisa,
    totalPaidPaisa: 0,
    isActive: true,
    createdBy: actor.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { success: true, supplierId: ref.id };
});

// 9. createProduct
export const createProduct = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const productName = assertNonEmptyString(request.data?.productName, 'productName', 140);
  const unit = assertNonEmptyString(request.data?.unit || 'Piece', 'unit', 24);
  const purchasePricePaisa = assertNonNegativeInt(request.data?.purchasePricePaisa ?? 0, 'purchasePricePaisa');
  const sellingPricePaisa = assertNonNegativeInt(request.data?.sellingPricePaisa ?? 0, 'sellingPricePaisa');
  const currentStock = Number(request.data?.currentStock ?? 0);
  const minimumStock = Number(request.data?.minimumStock ?? 0);
  const ref = db.collection(`businesses/${businessId}/products`).doc();

  await ref.set({
    productId: ref.id,
    productName,
    unit,
    purchasePricePaisa,
    sellingPricePaisa,
    currentStock,
    minimumStock,
    stockValuePaisa: Math.round(currentStock * purchasePricePaisa),
    isActive: true,
    createdBy: actor.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { success: true, productId: ref.id };
});

// 10. updateProduct
export const updateProduct = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const productId = assertNonEmptyString(request.data?.productId, 'productId', 128);
  const updates: Record<string, unknown> = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (request.data?.productName) updates.productName = assertNonEmptyString(request.data.productName, 'productName', 140);
  if (typeof request.data?.sellingPricePaisa === 'number') updates.sellingPricePaisa = assertNonNegativeInt(request.data.sellingPricePaisa, 'sellingPricePaisa');
  if (typeof request.data?.isActive === 'boolean') updates.isActive = request.data.isActive;
  await db.doc(`businesses/${businessId}/products/${productId}`).update(updates);
  return { success: true };
});

// 11. createSale (Transactional + Idempotent + Server-side calculation)
export const createSale = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const idempotencyKey = assertNonEmptyString(request.data?.idempotencyKey, 'idempotencyKey', 128);
  const items = Array.isArray(request.data?.items) ? request.data.items : [];
  if (items.length === 0) throw new HttpsError('invalid-argument', 'Sale must contain at least one item.');
  const discountPaisa = assertNonNegativeInt(request.data?.discountPaisa ?? 0, 'discountPaisa');
  const taxPaisa = assertNonNegativeInt(request.data?.taxPaisa ?? 0, 'taxPaisa');
  const paidAmountPaisa = assertNonNegativeInt(request.data?.paidAmountPaisa ?? 0, 'paidAmountPaisa');
  const paymentMethod = assertNonEmptyString(request.data?.paymentMethod || 'cash', 'paymentMethod', 20);
  const customerId = request.data?.customerId ? String(request.data.customerId) : undefined;

  const idemRef = db.doc(`businesses/${businessId}/idempotency/${idempotencyKey}`);
  const saleRef = db.collection(`businesses/${businessId}/sales`).doc();

  const result = await db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      return idemSnap.data()!;
    }

    let subtotalPaisa = 0;
    const itemDocs: Array<{ ref: admin.firestore.DocumentReference; data: Record<string, unknown> }> = [];

    for (const item of items) {
      const productId = assertNonEmptyString(item.productId, 'productId', 128);
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new HttpsError('invalid-argument', 'Item quantity must be positive.');
      }
      const prodRef = db.doc(`businesses/${businessId}/products/${productId}`);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists) throw new HttpsError('not-found', `Product ${productId} not found.`);
      const prod = prodSnap.data()!;
      if (prod.currentStock < quantity) {
        throw new HttpsError('failed-precondition', `Insufficient stock for ${prod.productName}.`);
      }

      const unitPricePaisa = Number(prod.sellingPricePaisa);
      const purchaseCostPaisa = Number(prod.purchasePricePaisa);
      const lineTotal = Math.round(unitPricePaisa * quantity);
      subtotalPaisa += lineTotal;

      const newStock = Number((prod.currentStock - quantity).toFixed(3));
      tx.update(prodRef, {
        currentStock: newStock,
        stockValuePaisa: Math.round(newStock * purchaseCostPaisa),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const movRef = prodRef.collection('stockMovements').doc();
      tx.set(movRef, {
        movementId: movRef.id,
        movementType: 'sale',
        quantity,
        previousStock: prod.currentStock,
        newStock,
        unitCostPaisa: purchaseCostPaisa,
        referenceType: 'sale',
        referenceId: saleRef.id,
        createdBy: actor.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const saleItemRef = saleRef.collection('items').doc();
      itemDocs.push({
        ref: saleItemRef,
        data: {
          productId,
          productName: prod.productName,
          quantity,
          unit: prod.unit,
          unitPricePaisa,
          purchaseCostPaisa,
          discountPaisa: 0,
          totalPaisa: lineTotal,
        },
      });
    }

    const totalAmountPaisa = Math.max(0, subtotalPaisa - discountPaisa + taxPaisa);
    if (paidAmountPaisa > totalAmountPaisa) {
      throw new HttpsError('invalid-argument', 'Paid amount cannot exceed total amount.');
    }
    const dueAmountPaisa = totalAmountPaisa - paidAmountPaisa;
    const paymentStatus = dueAmountPaisa === 0 ? 'paid' : paidAmountPaisa === 0 ? 'unpaid' : 'partial';

    let customerName = '';
    if (dueAmountPaisa > 0) {
      if (!customerId) throw new HttpsError('invalid-argument', 'customerId is required for credit sales.');
      const custRef = db.doc(`businesses/${businessId}/customers/${customerId}`);
      const custSnap = await tx.get(custRef);
      if (!custSnap.exists) throw new HttpsError('not-found', 'Customer not found.');
      const cust = custSnap.data()!;
      customerName = String(cust.name);

      tx.update(custRef, {
        currentBalancePaisa: Number(cust.currentBalancePaisa) + dueAmountPaisa,
        totalCreditPaisa: Number(cust.totalCreditPaisa) + dueAmountPaisa,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const ledRef = db.collection(`businesses/${businessId}/ledgerEntries`).doc();
      tx.set(ledRef, {
        entryId: ledRef.id,
        partyType: 'customer',
        partyId: customerId,
        partyName: customerName,
        transactionType: 'credit_sale',
        referenceType: 'sale',
        referenceId: saleRef.id,
        debitPaisa: dueAmountPaisa,
        creditPaisa: 0,
        balanceEffectPaisa: dueAmountPaisa,
        transactionDate: new Date().toISOString(),
        idempotencyKey,
        createdBy: actor.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        isReversed: false,
      });
    }

    if (paidAmountPaisa > 0 && paymentMethod !== 'credit') {
      const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
      tx.set(cashRef, {
        transactionId: cashRef.id,
        transactionType: 'cash_sale',
        category: 'cash_sale',
        amountPaisa: paidAmountPaisa,
        direction: 'in',
        paymentMethod,
        referenceType: 'sale',
        referenceId: saleRef.id,
        transactionDate: new Date().toISOString(),
        idempotencyKey,
        createdBy: actor.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        isReversed: false,
      });
      tx.update(db.doc(`businesses/${businessId}`), {
        currentCashPaisa: admin.firestore.FieldValue.increment(paidAmountPaisa),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    tx.set(saleRef, {
      saleId: saleRef.id,
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      customerId: customerId || '',
      customerName,
      saleDate: new Date().toISOString(),
      subtotalPaisa,
      discountPaisa,
      taxPaisa,
      totalAmountPaisa,
      paidAmountPaisa,
      dueAmountPaisa,
      paymentStatus,
      paymentMethod,
      idempotencyKey,
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    for (const d of itemDocs) tx.set(d.ref, d.data);

    const payload = { success: true, saleId: saleRef.id, totalAmountPaisa, paidAmountPaisa, dueAmountPaisa };
    tx.set(idemRef, payload);
    await writeAuditLogTx(tx, db, businessId, actor, 'sale_created', 'sale', saleRef.id, undefined, payload);
    return payload;
  });

  return result;
});

// 12. createPurchase
export const createPurchase = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const totalAmountPaisa = assertPositiveInt(request.data?.totalAmountPaisa, 'totalAmountPaisa');
  const paidAmountPaisa = assertNonNegativeInt(request.data?.paidAmountPaisa ?? 0, 'paidAmountPaisa');
  const dueAmountPaisa = totalAmountPaisa - paidAmountPaisa;
  if (dueAmountPaisa < 0) throw new HttpsError('invalid-argument', 'Paid cannot exceed total.');

  const purRef = db.collection(`businesses/${businessId}/purchases`).doc();
  await db.runTransaction(async (tx) => {
    tx.set(purRef, {
      purchaseId: purRef.id,
      invoiceNumber: `PUR-${Date.now().toString().slice(-6)}`,
      supplierId: String(request.data?.supplierId || ''),
      purchaseDate: new Date().toISOString(),
      subtotalPaisa: totalAmountPaisa,
      discountPaisa: 0,
      totalAmountPaisa,
      paidAmountPaisa,
      dueAmountPaisa,
      paymentStatus: dueAmountPaisa === 0 ? 'paid' : paidAmountPaisa === 0 ? 'unpaid' : 'partial',
      paymentMethod: String(request.data?.paymentMethod || 'cash'),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    if (paidAmountPaisa > 0) {
      const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
      tx.set(cashRef, {
        transactionId: cashRef.id,
        transactionType: 'cash_purchase',
        category: 'cash_purchase',
        amountPaisa: paidAmountPaisa,
        direction: 'out',
        paymentMethod: 'cash',
        referenceType: 'purchase',
        referenceId: purRef.id,
        transactionDate: new Date().toISOString(),
        createdBy: actor.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        isReversed: false,
      });
      tx.update(db.doc(`businesses/${businessId}`), {
        currentCashPaisa: admin.firestore.FieldValue.increment(-paidAmountPaisa),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    await writeAuditLogTx(tx, db, businessId, actor, 'purchase_created', 'purchase', purRef.id);
  });

  return { success: true, purchaseId: purRef.id };
});

// 13. receiveCustomerPayment
export const receiveCustomerPayment = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const customerId = assertNonEmptyString(request.data?.customerId, 'customerId', 128);
  const amountPaisa = assertPositiveInt(request.data?.amountPaisa, 'amountPaisa');
  const idempotencyKey = assertNonEmptyString(request.data?.idempotencyKey, 'idempotencyKey', 128);

  const idemRef = db.doc(`businesses/${businessId}/idempotency/${idempotencyKey}`);
  const custRef = db.doc(`businesses/${businessId}/customers/${customerId}`);

  return db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) return idemSnap.data()!;
    const custSnap = await tx.get(custRef);
    if (!custSnap.exists) throw new HttpsError('not-found', 'Customer not found.');
    const cust = custSnap.data()!;

    tx.update(custRef, {
      currentBalancePaisa: Number(cust.currentBalancePaisa) - amountPaisa,
      totalPaidPaisa: Number(cust.totalPaidPaisa) + amountPaisa,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    const ledRef = db.collection(`businesses/${businessId}/ledgerEntries`).doc();
    tx.set(ledRef, {
      entryId: ledRef.id,
      partyType: 'customer',
      partyId: customerId,
      partyName: cust.name,
      transactionType: 'customer_payment',
      debitPaisa: 0,
      creditPaisa: amountPaisa,
      balanceEffectPaisa: -amountPaisa,
      transactionDate: new Date().toISOString(),
      idempotencyKey,
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
    tx.set(cashRef, {
      transactionId: cashRef.id,
      transactionType: 'customer_payment',
      category: 'customer_payment',
      amountPaisa,
      direction: 'in',
      paymentMethod: String(request.data?.paymentMethod || 'cash'),
      referenceType: 'ledgerEntry',
      referenceId: ledRef.id,
      transactionDate: new Date().toISOString(),
      idempotencyKey,
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    tx.update(db.doc(`businesses/${businessId}`), {
      currentCashPaisa: admin.firestore.FieldValue.increment(amountPaisa),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    const res = { success: true, entryId: ledRef.id };
    tx.set(idemRef, res);
    await writeAuditLogTx(tx, db, businessId, actor, 'payment_received', 'customer', customerId);
    return res;
  });
});

// 14. makeSupplierPayment
export const makeSupplierPayment = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant']);
  const supplierId = assertNonEmptyString(request.data?.supplierId, 'supplierId', 128);
  const amountPaisa = assertPositiveInt(request.data?.amountPaisa, 'amountPaisa');
  const supRef = db.doc(`businesses/${businessId}/suppliers/${supplierId}`);

  await db.runTransaction(async (tx) => {
    const supSnap = await tx.get(supRef);
    if (!supSnap.exists) throw new HttpsError('not-found', 'Supplier not found.');
    const sup = supSnap.data()!;
    tx.update(supRef, {
      currentBalancePaisa: Number(sup.currentBalancePaisa) - amountPaisa,
      totalPaidPaisa: Number(sup.totalPaidPaisa) + amountPaisa,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    const ledRef = db.collection(`businesses/${businessId}/ledgerEntries`).doc();
    tx.set(ledRef, {
      entryId: ledRef.id,
      partyType: 'supplier',
      partyId: supplierId,
      partyName: sup.name,
      transactionType: 'supplier_payment',
      debitPaisa: amountPaisa,
      creditPaisa: 0,
      balanceEffectPaisa: -amountPaisa,
      transactionDate: new Date().toISOString(),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
    tx.set(cashRef, {
      transactionId: cashRef.id,
      transactionType: 'supplier_payment',
      category: 'supplier_payment',
      amountPaisa,
      direction: 'out',
      paymentMethod: String(request.data?.paymentMethod || 'cash'),
      transactionDate: new Date().toISOString(),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    tx.update(db.doc(`businesses/${businessId}`), {
      currentCashPaisa: admin.firestore.FieldValue.increment(-amountPaisa),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'payment_paid', 'supplier', supplierId);
  });

  return { success: true };
});

// 15. createExpense
export const createExpense = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'staff']);
  const title = assertNonEmptyString(request.data?.title, 'title', 140);
  const categoryName = assertNonEmptyString(request.data?.categoryName || 'Other', 'categoryName', 80);
  const amountPaisa = assertPositiveInt(request.data?.amountPaisa, 'amountPaisa');
  const expRef = db.collection(`businesses/${businessId}/expenses`).doc();

  await db.runTransaction(async (tx) => {
    tx.set(expRef, {
      expenseId: expRef.id,
      categoryId: String(request.data?.categoryId || 'other'),
      categoryName,
      title,
      amountPaisa,
      paymentMethod: String(request.data?.paymentMethod || 'cash'),
      expenseDate: new Date().toISOString(),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
    tx.set(cashRef, {
      transactionId: cashRef.id,
      transactionType: 'expense',
      category: 'expense',
      amountPaisa,
      direction: 'out',
      paymentMethod: String(request.data?.paymentMethod || 'cash'),
      referenceType: 'expense',
      referenceId: expRef.id,
      transactionDate: new Date().toISOString(),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    tx.update(db.doc(`businesses/${businessId}`), {
      currentCashPaisa: admin.firestore.FieldValue.increment(-amountPaisa),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'expense_created', 'expense', expRef.id);
  });

  return { success: true, expenseId: expRef.id };
});

// 16. adjustStock
export const adjustStock = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'staff']);
  const productId = assertNonEmptyString(request.data?.productId, 'productId', 128);
  const newStock = Number(request.data?.newStock);
  if (!Number.isFinite(newStock) || newStock < 0) throw new HttpsError('invalid-argument', 'Invalid stock quantity.');

  const prodRef = db.doc(`businesses/${businessId}/products/${productId}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(prodRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Product not found.');
    const prev = Number(snap.data()!.currentStock);
    const cost = Number(snap.data()!.purchasePricePaisa);
    tx.update(prodRef, {
      currentStock: newStock,
      stockValuePaisa: Math.round(newStock * cost),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    const movRef = prodRef.collection('stockMovements').doc();
    tx.set(movRef, {
      movementId: movRef.id,
      movementType: 'adjustment',
      quantity: Math.abs(newStock - prev),
      previousStock: prev,
      newStock,
      unitCostPaisa: cost,
      note: String(request.data?.note || 'Manual adjustment').slice(0, 300),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'stock_adjusted', 'product', productId, { prev }, { newStock });
  });

  return { success: true };
});

// 17. reverseTransaction
export const reverseTransaction = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'accountant']);
  const entryId = assertNonEmptyString(request.data?.entryId, 'entryId', 128);

  const entryRef = db.doc(`businesses/${businessId}/ledgerEntries/${entryId}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(entryRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Ledger entry not found.');
    const data = snap.data()!;
    if (data.isReversed) throw new HttpsError('failed-precondition', 'Already reversed.');
    tx.update(entryRef, { isReversed: true });

    const revRef = db.collection(`businesses/${businessId}/ledgerEntries`).doc();
    tx.set(revRef, {
      entryId: revRef.id,
      partyType: data.partyType,
      partyId: data.partyId,
      partyName: data.partyName,
      transactionType: 'reversal',
      debitPaisa: data.creditPaisa,
      creditPaisa: data.debitPaisa,
      balanceEffectPaisa: -Number(data.balanceEffectPaisa),
      reversalOfEntryId: entryId,
      transactionDate: new Date().toISOString(),
      createdBy: actor.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      isReversed: false,
    });
    await writeAuditLogTx(tx, db, businessId, actor, 'financial_reversal', 'ledgerEntry', entryId);
  });

  return { success: true };
});

// 18. reconcileCash
export const reconcileCash = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'accountant']);
  const actualCashPaisa = assertNonNegativeInt(request.data?.actualCashPaisa, 'actualCashPaisa');

  const bizRef = db.doc(`businesses/${businessId}`);
  await db.runTransaction(async (tx) => {
    const bizSnap = await tx.get(bizRef);
    if (!bizSnap.exists) throw new HttpsError('not-found', 'Business not found.');
    const systemCash = Number(bizSnap.data()!.currentCashPaisa || 0);
    const diff = actualCashPaisa - systemCash;
    if (diff !== 0) {
      const cashRef = db.collection(`businesses/${businessId}/cashTransactions`).doc();
      tx.set(cashRef, {
        transactionId: cashRef.id,
        transactionType: 'adjustment',
        category: 'adjustment',
        amountPaisa: Math.abs(diff),
        direction: diff > 0 ? 'in' : 'out',
        paymentMethod: 'cash',
        description: 'Cash reconciliation adjustment',
        transactionDate: new Date().toISOString(),
        createdBy: actor.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        isReversed: false,
      });
      tx.update(bizRef, { currentCashPaisa: actualCashPaisa, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    }
    await writeAuditLogTx(tx, db, businessId, actor, 'cash_reconciled', 'business', businessId, { systemCash }, { actualCashPaisa });
  });

  return { success: true };
});

// 19. generateDailySummary
export const generateDailySummary = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'viewer']);
  const dateKey = assertNonEmptyString(request.data?.date || new Date().toISOString().slice(0, 10).replace(/-/g, ''), 'date', 8);

  const [salesSnap, purSnap, expSnap, cashSnap] = await Promise.all([
    db.collection(`businesses/${businessId}/sales`).where('isReversed', '==', false).get(),
    db.collection(`businesses/${businessId}/purchases`).where('isReversed', '==', false).get(),
    db.collection(`businesses/${businessId}/expenses`).where('isReversed', '==', false).get(),
    db.collection(`businesses/${businessId}/cashTransactions`).where('isReversed', '==', false).get(),
  ]);

  const totalSalesPaisa = salesSnap.docs.reduce((s, d) => s + Number(d.data().totalAmountPaisa || 0), 0);
  const totalPurchasesPaisa = purSnap.docs.reduce((s, d) => s + Number(d.data().totalAmountPaisa || 0), 0);
  const totalExpensePaisa = expSnap.docs.reduce((s, d) => s + Number(d.data().amountPaisa || 0), 0);
  const cashInPaisa = cashSnap.docs.filter((d) => d.data().direction === 'in').reduce((s, d) => s + Number(d.data().amountPaisa || 0), 0);
  const cashOutPaisa = cashSnap.docs.filter((d) => d.data().direction === 'out').reduce((s, d) => s + Number(d.data().amountPaisa || 0), 0);

  const summary = {
    date: dateKey,
    totalSalesPaisa,
    totalPurchasesPaisa,
    totalExpensePaisa,
    cashInPaisa,
    cashOutPaisa,
    closingCashPaisa: cashInPaisa - cashOutPaisa,
    generatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  await db.doc(`businesses/${businessId}/dailySummaries/${dateKey}`).set(summary);
  return { success: true, summary };
});

// 20. generateMonthlyReport
export const generateMonthlyReport = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager', 'accountant', 'viewer']);
  const summaries = await db.collection(`businesses/${businessId}/dailySummaries`).limit(31).get();
  return { success: true, count: summaries.size, records: summaries.docs.map((d) => d.data()) };
});

// 21. sendDueReminder (Requires explicit user action & does not auto-send without SMS provider)
export const sendDueReminder = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin', 'manager']);
  const title = assertNonEmptyString(request.data?.title, 'title', 140);
  const message = assertNonEmptyString(request.data?.message, 'message', 500);
  const targetCustomerIds = Array.isArray(request.data?.targetCustomerIds) ? request.data.targetCustomerIds.slice(0, 50) : [];

  const remRef = db.collection(`businesses/${businessId}/reminders`).doc();
  await remRef.set({
    reminderId: remRef.id,
    title,
    message,
    targetCustomerIds,
    totalRecipients: targetCustomerIds.length,
    sentCount: 0,
    failedCount: 0,
    status: 'scheduled',
    createdBy: actor.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { success: true, reminderId: remRef.id, note: 'Reminder queued; SMS gateway dispatch requires configured provider.' };
});

// 22. createNotification
export const createNotification = onCall(async (request) => {
  const { uid } = await requireAuthenticatedUser(request);
  const notifRef = db.collection(`users/${uid}/notifications`).doc();
  await notifRef.set({
    notificationId: notifRef.id,
    title: assertNonEmptyString(request.data?.title, 'title', 140),
    body: assertNonEmptyString(request.data?.body, 'body', 500),
    type: String(request.data?.type || 'system'),
    isRead: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { success: true, notificationId: notifRef.id };
});

// 23. exportBusinessData
export const exportBusinessData = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner', 'admin']);
  const [customers, suppliers, products, sales, purchases, expenses] = await Promise.all([
    db.collection(`businesses/${businessId}/customers`).get(),
    db.collection(`businesses/${businessId}/suppliers`).get(),
    db.collection(`businesses/${businessId}/products`).get(),
    db.collection(`businesses/${businessId}/sales`).get(),
    db.collection(`businesses/${businessId}/purchases`).get(),
    db.collection(`businesses/${businessId}/expenses`).get(),
  ]);
  const backupRef = db.collection(`businesses/${businessId}/backups`).doc();
  const totalRecords = customers.size + suppliers.size + products.size + sales.size + purchases.size + expenses.size;
  await backupRef.set({
    backupId: backupRef.id,
    businessId,
    backupType: 'manual',
    recordCount: totalRecords,
    createdBy: actor.uid,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return {
    success: true,
    backupId: backupRef.id,
    data: {
      customers: customers.docs.map((d) => d.data()),
      suppliers: suppliers.docs.map((d) => d.data()),
      products: products.docs.map((d) => d.data()),
      sales: sales.docs.map((d) => d.data()),
      purchases: purchases.docs.map((d) => d.data()),
      expenses: expenses.docs.map((d) => d.data()),
    },
  };
});

// 24. restoreBusinessData (Duplicate-safe restore)
export const restoreBusinessData = onCall(async (request) => {
  const businessId = assertNonEmptyString(request.data?.businessId, 'businessId', 128);
  const actor = await requireBusinessRole(db, request, businessId, ['owner']);
  const payload = request.data?.data;
  if (!payload || typeof payload !== 'object') {
    throw new HttpsError('invalid-argument', 'Backup payload required.');
  }
  const batch = db.batch();
  let restoredCount = 0;
  for (const cust of Array.isArray(payload.customers) ? payload.customers.slice(0, 100) : []) {
    if (cust.customerId) {
      batch.set(db.doc(`businesses/${businessId}/customers/${cust.customerId}`), cust, { merge: true });
      restoredCount++;
    }
  }
  await batch.commit();
  return { success: true, restoredCount, restoredBy: actor.uid };
});
