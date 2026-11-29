import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '../firebase/firestore';
import {
  AppNotification,
  AuditLog,
  BackupRecord,
  Business,
  BusinessInvite,
  BusinessMember,
  BusinessNote,
  BusinessSettings,
  BusinessWorkspaceData,
  CashTransaction,
  Customer,
  Expense,
  GroupReminder,
  LedgerEntry,
  MemberRole,
  Product,
  Purchase,
  PurchaseItem,
  Sale,
  SaleItem,
  SecuritySettings,
  StockMovement,
  SubscriptionPlanId,
  Supplier,
  UserProfile,
} from '../types/ledger';
import { createSeedWorkspace, DEFAULT_NOTIFICATIONS, DEFAULT_USER_PROFILE } from '../data/seedData';
import { toPaisa } from '../accounting/ledgerEngine';
import { normalizeInviteEmail } from '../accounting/accessControl';

export interface AppPersistedState {
  profile: UserProfile;
  workspaces: Record<string, BusinessWorkspaceData>;
  activeBusinessId: string;
  notifications: AppNotification[];
  security: SecuritySettings;
}

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function defaultBusinessSettings(): BusinessSettings {
  return {
    decimalEnabled: false,
    notificationSoundEnabled: true,
    voiceNotificationEnabled: false,
    currencyCode: 'BDT',
    currencySymbol: '৳',
    dateFormat: 'dd MMM yyyy',
    timezone: 'Asia/Dhaka',
    lowStockAlertEnabled: true,
    autoBackupEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}

export function createGuestDemoState(): AppPersistedState {
  const seed = createSeedWorkspace();
  return {
    profile: {
      ...DEFAULT_USER_PROFILE,
      fullName: 'গেস্ট ব্যবহারকারী',
      phoneNumber: '+8801610032562',
      email: '',
    },
    workspaces: { [seed.business.businessId]: seed },
    activeBusinessId: seed.business.businessId,
    notifications: DEFAULT_NOTIFICATIONS,
    security: {
      pinEnabled: false,
      biometricEnabled: false,
      updatedAt: new Date().toISOString(),
    },
  };
}

function createCleanBusinessWorkspace(
  business: Business,
  members: BusinessMember[],
  settings?: BusinessSettings
): BusinessWorkspaceData {
  return {
    business,
    members,
    customers: [],
    suppliers: [],
    products: [],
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
    settings: settings || defaultBusinessSettings(),
    processedIdempotencyKeys: [],
  };
}

function mapBusinessDoc(bId: string, bData: Record<string, unknown>, fallbackUid: string, fallbackName: string): Business {
  return {
    businessId: bId,
    businessName: String(bData.businessName || 'আমার দোকান'),
    businessType: String(bData.businessType || 'মুদি দোকান'),
    ownerId: String(bData.ownerId || fallbackUid),
    ownerName: String(bData.ownerName || fallbackName),
    ownerPhone: String(bData.ownerPhone || ''),
    address: String(bData.address || 'বাংলাদেশ'),
    district: String(bData.district || 'ঢাকা'),
    upazila: String(bData.upazila || 'মিরপুর'),
    currencyCode: 'BDT',
    currencySymbol: '৳',
    isActive: Boolean(bData.isActive ?? true),
    subscriptionPlan: (bData.subscriptionPlan as SubscriptionPlanId) || 'gold_trial',
    subscriptionStatus: (bData.subscriptionStatus as Business['subscriptionStatus']) || 'trialing',
    trialDaysRemaining: 29,
    openingCashPaisa: Number(bData.openingCashPaisa ?? 0),
    currentCashPaisa: Number(bData.currentCashPaisa ?? 0),
    createdAt: tsToIso(bData.createdAt),
    updatedAt: tsToIso(bData.updatedAt),
  };
}

function mapCustomerDoc(d: Record<string, unknown>): Customer {
  return {
    ...(d as unknown as Customer),
    isActive: d.isActive !== false,
    openingBalancePaisa: Number(d.openingBalancePaisa ?? 0),
    currentBalancePaisa: Number(d.currentBalancePaisa ?? 0),
    totalCreditPaisa: Number(d.totalCreditPaisa ?? 0),
    totalPaidPaisa: Number(d.totalPaidPaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapSupplierDoc(d: Record<string, unknown>): Supplier {
  return {
    ...(d as unknown as Supplier),
    isActive: d.isActive !== false,
    openingBalancePaisa: Number(d.openingBalancePaisa ?? 0),
    currentBalancePaisa: Number(d.currentBalancePaisa ?? 0),
    totalPurchasePaisa: Number(d.totalPurchasePaisa ?? 0),
    totalPaidPaisa: Number(d.totalPaidPaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapProductDoc(d: Record<string, unknown>): Product {
  return {
    ...(d as unknown as Product),
    isActive: d.isActive !== false,
    purchasePricePaisa: Number(d.purchasePricePaisa ?? 0),
    sellingPricePaisa: Number(d.sellingPricePaisa ?? 0),
    currentStock: Number(d.currentStock ?? 0),
    minimumStock: Number(d.minimumStock ?? 0),
    stockValuePaisa: Number(d.stockValuePaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapMemberDoc(d: Record<string, unknown>): BusinessMember {
  return {
    uid: String(d.uid),
    fullName: String(d.fullName || ''),
    email: String(d.email || ''),
    phoneNumber: String(d.phoneNumber || ''),
    role: (d.role as MemberRole) || 'staff',
    permissions: Array.isArray(d.permissions) ? (d.permissions as string[]) : [],
    memberStatus: (d.memberStatus as BusinessMember['memberStatus']) || 'active',
    invitedBy: String(d.invitedBy || ''),
    ...(d.inviteId ? { inviteId: String(d.inviteId) } : {}),
    joinedAt: tsToIso(d.joinedAt),
  };
}

function mapCashDoc(d: Record<string, unknown>): CashTransaction {
  return {
    ...(d as unknown as CashTransaction),
    amountPaisa: Number(d.amountPaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    transactionDate: tsToIso(d.transactionDate),
  };
}

function mapExpenseDoc(d: Record<string, unknown>): Expense {
  return {
    ...(d as unknown as Expense),
    amountPaisa: Number(d.amountPaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
    expenseDate: tsToIso(d.expenseDate),
  };
}

function mapNoteDoc(d: Record<string, unknown>): BusinessNote {
  return {
    ...(d as unknown as BusinessNote),
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapReminderDoc(d: Record<string, unknown>): GroupReminder {
  return {
    ...(d as unknown as GroupReminder),
    targetCustomerIds: Array.isArray(d.targetCustomerIds) ? (d.targetCustomerIds as string[]) : [],
    createdAt: tsToIso(d.createdAt),
  };
}

function mapLedgerDoc(d: Record<string, unknown>): LedgerEntry {
  return {
    ...(d as unknown as LedgerEntry),
    debitPaisa: Number(d.debitPaisa ?? 0),
    creditPaisa: Number(d.creditPaisa ?? 0),
    balanceEffectPaisa: Number(d.balanceEffectPaisa ?? 0),
    createdAt: tsToIso(d.createdAt),
    transactionDate: tsToIso(d.transactionDate),
  };
}

function mapBackupDoc(d: Record<string, unknown>): BackupRecord {
  return {
    ...(d as unknown as BackupRecord),
    recordCount: Number(d.recordCount ?? 0),
    createdAt: tsToIso(d.createdAt),
  };
}

function mapInviteDoc(d: Record<string, unknown>): BusinessInvite {
  return {
    inviteId: String(d.inviteId),
    businessId: String(d.businessId),
    businessName: String(d.businessName || ''),
    invitedEmail: String(d.invitedEmail || ''),
    invitedName: String(d.invitedName || ''),
    invitedPhone: d.invitedPhone ? String(d.invitedPhone) : undefined,
    role: (d.role as BusinessInvite['role']) || 'staff',
    status: (d.status as BusinessInvite['status']) || 'pending',
    invitedByUid: String(d.invitedByUid || ''),
    invitedByName: String(d.invitedByName || ''),
    acceptedByUid: d.acceptedByUid ? String(d.acceptedByUid) : undefined,
    createdAt: tsToIso(d.createdAt),
    acceptedAt: d.acceptedAt ? tsToIso(d.acceptedAt) : undefined,
  };
}

export async function loadBusinessWorkspaceFromFirestore(
  bId: string,
  fallbackUid: string,
  fallbackName: string
): Promise<BusinessWorkspaceData | null> {
  const bSnap = await getDoc(doc(db, 'businesses', bId));
  if (!bSnap.exists()) return null;
  const bData = bSnap.data();

  const [
    custSnap,
    supSnap,
    prodSnap,
    cashSnap,
    expSnap,
    noteSnap,
    remSnap,
    memSnap,
    salesSnap,
    purchasesSnap,
    ledgerSnap,
    settingsSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'businesses', bId, 'customers')),
    getDocs(collection(db, 'businesses', bId, 'suppliers')),
    getDocs(collection(db, 'businesses', bId, 'products')),
    getDocs(collection(db, 'businesses', bId, 'cashTransactions')),
    getDocs(collection(db, 'businesses', bId, 'expenses')),
    getDocs(collection(db, 'businesses', bId, 'notes')),
    getDocs(collection(db, 'businesses', bId, 'reminders')),
    getDocs(collection(db, 'businesses', bId, 'members')),
    getDocs(collection(db, 'businesses', bId, 'sales')),
    getDocs(collection(db, 'businesses', bId, 'purchases')),
    getDocs(collection(db, 'businesses', bId, 'ledgerEntries')),
    getDoc(doc(db, 'businesses', bId, 'settings', 'general')),
  ]);

  const members = memSnap.docs.map((d) => mapMemberDoc(d.data()));
  const myMember = members.find((m) => m.uid === fallbackUid);
  const isAdminOrOwner = myMember?.role === 'owner' || myMember?.role === 'admin' || bData.ownerId === fallbackUid;

  let backups: BackupRecord[] = [];
  if (isAdminOrOwner) {
    try {
      const bkpSnap = await getDocs(collection(db, 'businesses', bId, 'backups'));
      backups = bkpSnap.docs.map((d) => mapBackupDoc(d.data()));
    } catch {
      backups = [];
    }
  }

  const stockMovementsNested = await Promise.all(
    prodSnap.docs.map(async (pDoc) => {
      const movSnap = await getDocs(
        collection(db, 'businesses', bId, 'products', pDoc.id, 'stockMovements')
      );
      return movSnap.docs.map((m) => {
        const md = m.data();
        return {
          movementId: String(md.movementId),
          productId: pDoc.id,
          movementType: md.movementType as StockMovement['movementType'],
          quantity: Number(md.quantity ?? 0),
          previousStock: Number(md.previousStock ?? 0),
          newStock: Number(md.newStock ?? 0),
          unitCostPaisa: Number(md.unitCostPaisa ?? 0),
          referenceType: md.referenceType ? String(md.referenceType) : undefined,
          referenceId: md.referenceId ? String(md.referenceId) : undefined,
          note: md.note ? String(md.note) : undefined,
          createdBy: String(md.createdBy || ''),
          createdAt: tsToIso(md.createdAt),
        } satisfies StockMovement;
      });
    })
  );

  const salesWithItems: Sale[] = await Promise.all(
    salesSnap.docs.map(async (sDoc) => {
      const sd = sDoc.data();
      const itemSnap = await getDocs(collection(db, 'businesses', bId, 'sales', sDoc.id, 'items'));
      const items: SaleItem[] = itemSnap.docs.map((idDoc) => {
        const it = idDoc.data();
        return {
          productId: String(it.productId),
          productName: String(it.productName),
          quantity: Number(it.quantity ?? 0),
          unit: String(it.unit || 'Piece'),
          unitPricePaisa: Number(it.unitPricePaisa ?? 0),
          purchaseCostPaisa: Number(it.purchaseCostPaisa ?? 0),
          discountPaisa: Number(it.discountPaisa ?? 0),
          totalPaisa: Number(it.totalPaisa ?? 0),
        };
      });
      return {
        ...(sd as unknown as Sale),
        subtotalPaisa: Number(sd.subtotalPaisa ?? 0),
        discountPaisa: Number(sd.discountPaisa ?? 0),
        taxPaisa: Number(sd.taxPaisa ?? 0),
        totalAmountPaisa: Number(sd.totalAmountPaisa ?? 0),
        paidAmountPaisa: Number(sd.paidAmountPaisa ?? 0),
        dueAmountPaisa: Number(sd.dueAmountPaisa ?? 0),
        saleDate: tsToIso(sd.saleDate),
        createdAt: tsToIso(sd.createdAt),
        updatedAt: tsToIso(sd.updatedAt),
        items,
      };
    })
  );

  const purchasesWithItems: Purchase[] = await Promise.all(
    purchasesSnap.docs.map(async (pDoc) => {
      const pd = pDoc.data();
      const itemSnap = await getDocs(collection(db, 'businesses', bId, 'purchases', pDoc.id, 'items'));
      const items: PurchaseItem[] = itemSnap.docs.map((idDoc) => {
        const it = idDoc.data();
        return {
          productId: String(it.productId),
          productName: String(it.productName),
          quantity: Number(it.quantity ?? 0),
          unit: String(it.unit || 'Piece'),
          unitCostPaisa: Number(it.unitCostPaisa ?? 0),
          totalPaisa: Number(it.totalPaisa ?? 0),
        };
      });
      return {
        ...(pd as unknown as Purchase),
        subtotalPaisa: Number(pd.subtotalPaisa ?? 0),
        discountPaisa: Number(pd.discountPaisa ?? 0),
        totalAmountPaisa: Number(pd.totalAmountPaisa ?? 0),
        paidAmountPaisa: Number(pd.paidAmountPaisa ?? 0),
        dueAmountPaisa: Number(pd.dueAmountPaisa ?? 0),
        purchaseDate: tsToIso(pd.purchaseDate),
        createdAt: tsToIso(pd.createdAt),
        updatedAt: tsToIso(pd.updatedAt),
        items,
      };
    })
  );

  const settingsData = settingsSnap.exists()
    ? ({
        ...defaultBusinessSettings(),
        ...(settingsSnap.data() as Partial<BusinessSettings>),
        updatedAt: tsToIso(settingsSnap.data().updatedAt),
      } as BusinessSettings)
    : defaultBusinessSettings();

  const sortDesc = <T extends { createdAt?: string }>(arr: T[]) =>
    [...arr].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const ws = createCleanBusinessWorkspace(
    mapBusinessDoc(bId, bData, fallbackUid, fallbackName),
    members,
    settingsData
  );
  ws.customers = sortDesc(custSnap.docs.map((d) => mapCustomerDoc(d.data())));
  ws.suppliers = sortDesc(supSnap.docs.map((d) => mapSupplierDoc(d.data())));
  ws.products = sortDesc(prodSnap.docs.map((d) => mapProductDoc(d.data())));
  ws.stockMovements = sortDesc(stockMovementsNested.flat());
  ws.sales = sortDesc(salesWithItems);
  ws.purchases = sortDesc(purchasesWithItems);
  ws.ledgerEntries = sortDesc(ledgerSnap.docs.map((d) => mapLedgerDoc(d.data())));
  ws.cashTransactions = sortDesc(cashSnap.docs.map((d) => mapCashDoc(d.data())));
  ws.expenses = sortDesc(expSnap.docs.map((d) => mapExpenseDoc(d.data())));
  ws.notes = sortDesc(noteSnap.docs.map((d) => mapNoteDoc(d.data())));
  ws.reminders = sortDesc(remSnap.docs.map((d) => mapReminderDoc(d.data())));
  ws.backups = sortDesc(backups);

  const idemSet = new Set<string>();
  ws.sales.forEach((s) => s.idempotencyKey && idemSet.add(s.idempotencyKey));
  ws.purchases.forEach((p) => p.idempotencyKey && idemSet.add(p.idempotencyKey));
  ws.cashTransactions.forEach((c) => c.idempotencyKey && idemSet.add(c.idempotencyKey));
  ws.ledgerEntries.forEach((l) => l.idempotencyKey && idemSet.add(l.idempotencyKey));
  ws.processedIdempotencyKeys = Array.from(idemSet);

  return ws;
}

/**
 * Auto-accepts any pending email invitations matching the signed-in Google user's email.
 */
export async function acceptPendingInvitesForUser(
  uid: string,
  fullName: string,
  email: string
): Promise<BusinessInvite[]> {
  const normalized = normalizeInviteEmail(email);
  if (!normalized) return [];

  const acceptedInvites: BusinessInvite[] = [];
  const q = query(
    collection(db, 'businessInvites'),
    where('invitedEmail', '==', normalized)
  );
  const snap = await getDocs(q);

  for (const inviteDoc of snap.docs) {
    const invite = mapInviteDoc(inviteDoc.data());
    if (invite.status !== 'pending') continue;
    try {
      const existingRefSnap = await getDoc(doc(db, 'users', uid, 'businessRefs', invite.businessId));
      const existingMemberSnap = await getDoc(
        doc(db, 'businesses', invite.businessId, 'members', uid)
      );

      const batch = writeBatch(db);
      batch.update(doc(db, 'businessInvites', invite.inviteId), {
        status: 'accepted',
        acceptedByUid: uid,
        acceptedAt: serverTimestamp(),
      });

      if (!existingMemberSnap.exists()) {
        batch.set(doc(db, 'businesses', invite.businessId, 'members', uid), {
          uid,
          fullName: fullName || invite.invitedName,
          email: normalized,
          phoneNumber: invite.invitedPhone || '',
          role: invite.role,
          permissions: invite.role === 'admin' ? ['all'] : ['operations'],
          memberStatus: 'active',
          invitedBy: invite.invitedByUid,
          inviteId: invite.inviteId,
          joinedAt: serverTimestamp(),
        });
      }

      if (!existingRefSnap.exists()) {
        batch.set(doc(db, 'users', uid, 'businessRefs', invite.businessId), {
          businessId: invite.businessId,
          businessName: invite.businessName,
          role: invite.role,
          isPrimary: false,
          joinedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      acceptedInvites.push({ ...invite, status: 'accepted', acceptedByUid: uid });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `businessInvites/${invite.inviteId}`);
    }
  }
  return acceptedInvites;
}

/**
 * Syncs Google user profile, accepts pending Admin/Staff invites, and loads all businesses from Firestore.
 */
export async function syncUserAndLoadFromFirestore(
  uid: string,
  displayName: string,
  email: string,
  photoURL: string
): Promise<AppPersistedState | null> {
  const userPath = `users/${uid}`;
  const normalizedEmail = normalizeInviteEmail(email);

  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    let storedPhone = '';
    let storedName = displayName || 'ব্যবসায়ী';
    let storedPrimaryId = '';
    let resolvedPhoto = photoURL || '';

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        fullName: storedName,
        email: normalizedEmail,
        phoneNumber: storedPhone,
        photoURL: resolvedPhoto,
        primaryBusinessId: '',
        preferredLanguage: 'bn',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const existingData = userSnap.data();
      storedName = String(existingData.fullName || storedName);
      storedPhone = String(existingData.phoneNumber || '');
      storedPrimaryId = String(existingData.primaryBusinessId || '');
      resolvedPhoto = photoURL || String(existingData.photoURL || '');
      await updateDoc(userRef, {
        ...(resolvedPhoto ? { photoURL: resolvedPhoto } : {}),
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 1. Auto-accept any email invitations for Admin / Staff roles
    try {
      await acceptPendingInvitesForUser(uid, storedName, normalizedEmail);
    } catch (inviteErr) {
      console.warn('Pending invite check skipped:', inviteErr);
    }

    // 2. Read user business references
    const refsSnap = await getDocs(collection(db, 'users', uid, 'businessRefs'));
    if (refsSnap.empty) {
      // Provision clean personal business atomically in Firestore
      const bizId = `biz_${uid.slice(0, 8)}_${Date.now().toString(36)}`;
      const now = new Date().toISOString();
      const newBiz: Business = {
        businessId: bizId,
        businessName: 'আমার দোকান',
        businessType: 'মুদি দোকান',
        ownerId: uid,
        ownerName: storedName,
        ownerPhone: storedPhone,
        address: 'ঢাকা, বাংলাদেশ',
        district: 'ঢাকা',
        upazila: 'মিরপুর',
        currencyCode: 'BDT',
        currencySymbol: '৳',
        isActive: true,
        subscriptionPlan: 'gold_trial',
        subscriptionStatus: 'trialing',
        trialDaysRemaining: 29,
        openingCashPaisa: 0,
        currentCashPaisa: 0,
        createdAt: now,
        updatedAt: now,
      };
      const ownerMember: BusinessMember = {
        uid,
        fullName: storedName,
        email: normalizedEmail,
        phoneNumber: storedPhone,
        role: 'owner',
        permissions: ['all'],
        memberStatus: 'active',
        invitedBy: uid,
        joinedAt: now,
      };
      const settings = defaultBusinessSettings();

      const batch = writeBatch(db);
      batch.set(doc(db, 'businesses', bizId), {
        businessId: bizId,
        businessName: newBiz.businessName,
        businessType: newBiz.businessType,
        ownerId: uid,
        ownerName: storedName,
        ownerPhone: storedPhone,
        address: newBiz.address,
        district: newBiz.district,
        upazila: newBiz.upazila,
        currencyCode: 'BDT',
        currencySymbol: '৳',
        isActive: true,
        subscriptionPlan: 'gold_trial',
        subscriptionStatus: 'trialing',
        openingCashPaisa: 0,
        currentCashPaisa: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'businesses', bizId, 'members', uid), {
        uid,
        fullName: storedName,
        email: normalizedEmail,
        phoneNumber: storedPhone,
        role: 'owner',
        permissions: ['all'],
        memberStatus: 'active',
        invitedBy: uid,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'businessRefs', bizId), {
        businessId: bizId,
        businessName: newBiz.businessName,
        role: 'owner',
        isPrimary: true,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'businesses', bizId, 'settings', 'general'), {
        decimalEnabled: settings.decimalEnabled,
        notificationSoundEnabled: settings.notificationSoundEnabled,
        voiceNotificationEnabled: settings.voiceNotificationEnabled,
        currencyCode: 'BDT',
        currencySymbol: '৳',
        dateFormat: settings.dateFormat,
        timezone: settings.timezone,
        lowStockAlertEnabled: settings.lowStockAlertEnabled,
        autoBackupEnabled: settings.autoBackupEnabled,
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        primaryBusinessId: bizId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const cleanWs = createCleanBusinessWorkspace(newBiz, [ownerMember], settings);
      return {
        profile: {
          uid,
          fullName: storedName,
          email: normalizedEmail,
          phoneNumber: storedPhone,
          photoURL: resolvedPhoto,
          primaryBusinessId: bizId,
          preferredLanguage: 'bn',
          accountStatus: 'active',
          createdAt: now,
          updatedAt: now,
          lastLoginAt: now,
        },
        workspaces: { [bizId]: cleanWs },
        activeBusinessId: bizId,
        notifications: [],
        security: { pinEnabled: false, biometricEnabled: false, updatedAt: now },
      };
    }

    const workspaces: Record<string, BusinessWorkspaceData> = {};
    let activeBusinessId = '';

    for (const refDoc of refsSnap.docs) {
      const refData = refDoc.data();
      const bId = String(refData.businessId);
      const ws = await loadBusinessWorkspaceFromFirestore(bId, uid, storedName);
      if (!ws) continue;
      workspaces[bId] = ws;
      if (bId === storedPrimaryId || refData.isPrimary || !activeBusinessId) {
        activeBusinessId = bId;
      }
    }

    if (!activeBusinessId || !workspaces[activeBusinessId]) return null;

    let security: SecuritySettings = {
      pinEnabled: false,
      biometricEnabled: false,
      updatedAt: new Date().toISOString(),
    };
    try {
      const secSnap = await getDoc(doc(db, 'users', uid, 'settings', 'security'));
      if (secSnap.exists()) {
        const sd = secSnap.data();
        security = {
          pinEnabled: Boolean(sd.pinEnabled),
          ...(sd.pinHash ? { pinHash: String(sd.pinHash) } : {}),
          biometricEnabled: Boolean(sd.biometricEnabled),
          updatedAt: tsToIso(sd.updatedAt),
        };
      }
    } catch {
      // ignore optional security fetch error
    }

    return {
      profile: {
        uid,
        fullName: storedName,
        email: normalizedEmail,
        phoneNumber: storedPhone,
        photoURL: resolvedPhoto,
        primaryBusinessId: activeBusinessId,
        preferredLanguage: 'bn',
        accountStatus: 'active',
        createdAt: userSnap.exists() ? tsToIso(userSnap.data().createdAt) : new Date().toISOString(),
        updatedAt: userSnap.exists() ? tsToIso(userSnap.data().updatedAt) : new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      },
      workspaces,
      activeBusinessId,
      notifications: [],
      security,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

/**
 * Live real-time listener for pending invites addressed to this user's Gmail.
 */
export function subscribeToPendingInvitesForEmail(
  uid: string,
  fullName: string,
  email: string,
  onAccepted: (acceptedInvites: BusinessInvite[]) => void
): Unsubscribe {
  const normalized = normalizeInviteEmail(email);
  if (!normalized) return () => {};
  const q = query(
    collection(db, 'businessInvites'),
    where('invitedEmail', '==', normalized)
  );
  return onSnapshot(
    q,
    async (snap) => {
      const hasPending = snap.docs.some((d) => d.data().status === 'pending');
      if (!hasPending) return;
      const accepted = await acceptPendingInvitesForUser(uid, fullName, normalized);
      if (accepted.length > 0) {
        onAccepted(accepted);
      }
    },
    (error) => {
      console.error('Invite listener error:', error);
    }
  );
}

/**
 * Live real-time listener for active business subcollections so Owner, Admin, and Staff stay synced.
 */
export function subscribeToBusinessWorkspace(
  businessId: string,
  uid: string,
  fallbackName: string,
  onPatch: (patch: Partial<BusinessWorkspaceData>) => void
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const sortDesc = <T extends { createdAt?: string }>(arr: T[]) =>
    [...arr].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  unsubs.push(
    onSnapshot(
      doc(db, 'businesses', businessId),
      (snap) => {
        if (snap.exists()) {
          onPatch({ business: mapBusinessDoc(businessId, snap.data(), uid, fallbackName) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `businesses/${businessId}`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'members'),
      (snap) => onPatch({ members: snap.docs.map((d) => mapMemberDoc(d.data())) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/members`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'customers'),
      (snap) => onPatch({ customers: sortDesc(snap.docs.map((d) => mapCustomerDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/customers`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'suppliers'),
      (snap) => onPatch({ suppliers: sortDesc(snap.docs.map((d) => mapSupplierDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/suppliers`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'products'),
      (snap) => onPatch({ products: sortDesc(snap.docs.map((d) => mapProductDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/products`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'cashTransactions'),
      (snap) => onPatch({ cashTransactions: sortDesc(snap.docs.map((d) => mapCashDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/cashTransactions`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'expenses'),
      (snap) => onPatch({ expenses: sortDesc(snap.docs.map((d) => mapExpenseDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/expenses`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'notes'),
      (snap) => onPatch({ notes: sortDesc(snap.docs.map((d) => mapNoteDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/notes`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'reminders'),
      (snap) => onPatch({ reminders: sortDesc(snap.docs.map((d) => mapReminderDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/reminders`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'ledgerEntries'),
      (snap) => onPatch({ ledgerEntries: sortDesc(snap.docs.map((d) => mapLedgerDoc(d.data()))) }),
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/ledgerEntries`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'sales'),
      async (snap) => {
        try {
          const list: Sale[] = await Promise.all(
            snap.docs.map(async (sDoc) => {
              const sd = sDoc.data();
              const itemSnap = await getDocs(
                collection(db, 'businesses', businessId, 'sales', sDoc.id, 'items')
              );
              const items: SaleItem[] = itemSnap.docs.map((idDoc) => {
                const it = idDoc.data();
                return {
                  productId: String(it.productId),
                  productName: String(it.productName),
                  quantity: Number(it.quantity ?? 0),
                  unit: String(it.unit || 'Piece'),
                  unitPricePaisa: Number(it.unitPricePaisa ?? 0),
                  purchaseCostPaisa: Number(it.purchaseCostPaisa ?? 0),
                  discountPaisa: Number(it.discountPaisa ?? 0),
                  totalPaisa: Number(it.totalPaisa ?? 0),
                };
              });
              return {
                ...(sd as unknown as Sale),
                subtotalPaisa: Number(sd.subtotalPaisa ?? 0),
                discountPaisa: Number(sd.discountPaisa ?? 0),
                taxPaisa: Number(sd.taxPaisa ?? 0),
                totalAmountPaisa: Number(sd.totalAmountPaisa ?? 0),
                paidAmountPaisa: Number(sd.paidAmountPaisa ?? 0),
                dueAmountPaisa: Number(sd.dueAmountPaisa ?? 0),
                saleDate: tsToIso(sd.saleDate),
                createdAt: tsToIso(sd.createdAt),
                updatedAt: tsToIso(sd.updatedAt),
                items,
              };
            })
          );
          onPatch({ sales: sortDesc(list) });
        } catch (err) {
          console.error('Sales live sync error:', err);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/sales`)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'businesses', businessId, 'purchases'),
      async (snap) => {
        try {
          const list: Purchase[] = await Promise.all(
            snap.docs.map(async (pDoc) => {
              const pd = pDoc.data();
              const itemSnap = await getDocs(
                collection(db, 'businesses', businessId, 'purchases', pDoc.id, 'items')
              );
              const items: PurchaseItem[] = itemSnap.docs.map((idDoc) => {
                const it = idDoc.data();
                return {
                  productId: String(it.productId),
                  productName: String(it.productName),
                  quantity: Number(it.quantity ?? 0),
                  unit: String(it.unit || 'Piece'),
                  unitCostPaisa: Number(it.unitCostPaisa ?? 0),
                  totalPaisa: Number(it.totalPaisa ?? 0),
                };
              });
              return {
                ...(pd as unknown as Purchase),
                subtotalPaisa: Number(pd.subtotalPaisa ?? 0),
                discountPaisa: Number(pd.discountPaisa ?? 0),
                totalAmountPaisa: Number(pd.totalAmountPaisa ?? 0),
                paidAmountPaisa: Number(pd.paidAmountPaisa ?? 0),
                dueAmountPaisa: Number(pd.dueAmountPaisa ?? 0),
                purchaseDate: tsToIso(pd.purchaseDate),
                createdAt: tsToIso(pd.createdAt),
                updatedAt: tsToIso(pd.updatedAt),
                items,
              };
            })
          );
          onPatch({ purchases: sortDesc(list) });
        } catch (err) {
          console.error('Purchases live sync error:', err);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `businesses/${businessId}/purchases`)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeToBusinessInvites(
  businessId: string,
  invitedByUid: string,
  enabled: boolean,
  onInvites: (invites: BusinessInvite[]) => void
): Unsubscribe {
  if (!enabled || !invitedByUid) {
    onInvites([]);
    return () => {};
  }
  const q = query(
    collection(db, 'businessInvites'),
    where('invitedByUid', '==', invitedByUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapInviteDoc(d.data()))
        .filter((inv) => inv.businessId === businessId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onInvites(list);
    },
    (err) => {
      console.error('Business invites listener error:', err);
    }
  );
}

export async function createBusinessInviteInFirestore(input: {
  businessId: string;
  businessName: string;
  invitedName: string;
  invitedEmail: string;
  invitedPhone?: string;
  role: Exclude<MemberRole, 'owner'>;
  invitedByUid: string;
  invitedByName: string;
}): Promise<BusinessInvite> {
  const inviteId = `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const normalizedEmail = normalizeInviteEmail(input.invitedEmail);
  const now = new Date().toISOString();

  try {
    await setDoc(doc(db, 'businessInvites', inviteId), {
      inviteId,
      businessId: input.businessId,
      businessName: input.businessName,
      invitedEmail: normalizedEmail,
      invitedName: input.invitedName.trim(),
      ...(input.invitedPhone?.trim() ? { invitedPhone: input.invitedPhone.trim() } : {}),
      role: input.role,
      status: 'pending',
      invitedByUid: input.invitedByUid,
      invitedByName: input.invitedByName,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businessInvites/${inviteId}`);
  }

  return {
    inviteId,
    businessId: input.businessId,
    businessName: input.businessName,
    invitedEmail: normalizedEmail,
    invitedName: input.invitedName.trim(),
    invitedPhone: input.invitedPhone?.trim(),
    role: input.role,
    status: 'pending',
    invitedByUid: input.invitedByUid,
    invitedByName: input.invitedByName,
    createdAt: now,
  };
}

export async function revokeBusinessInviteInFirestore(inviteId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'businessInvites', inviteId), { status: 'revoked' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `businessInvites/${inviteId}`);
  }
}

export async function createBusinessInFirestore(
  uid: string,
  ownerName: string,
  ownerEmail: string,
  input: { businessName: string; businessType: string; ownerPhone: string; address: string; openingCashTaka: number }
): Promise<Business> {
  const businessId = `biz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const openingCashPaisa = toPaisa(input.openingCashTaka || 0);
  const now = new Date().toISOString();

  const business: Business = {
    businessId,
    businessName: input.businessName.trim(),
    businessType: input.businessType.trim() || 'মুদি দোকান',
    ownerId: uid,
    ownerName,
    ownerPhone: input.ownerPhone.trim(),
    address: input.address.trim() || 'বাংলাদেশ',
    district: 'ঢাকা',
    upazila: 'মিরপুর',
    currencyCode: 'BDT',
    currencySymbol: '৳',
    isActive: true,
    subscriptionPlan: 'gold_trial',
    subscriptionStatus: 'trialing',
    trialDaysRemaining: 29,
    openingCashPaisa,
    currentCashPaisa: openingCashPaisa,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId), {
      businessId,
      businessName: business.businessName,
      businessType: business.businessType,
      ownerId: uid,
      ownerName,
      ownerPhone: business.ownerPhone,
      address: business.address,
      district: business.district,
      upazila: business.upazila,
      currencyCode: 'BDT',
      currencySymbol: '৳',
      isActive: true,
      subscriptionPlan: 'gold_trial',
      subscriptionStatus: 'trialing',
      openingCashPaisa,
      currentCashPaisa: openingCashPaisa,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'members', uid), {
      uid,
      fullName: ownerName,
      email: normalizeInviteEmail(ownerEmail),
      phoneNumber: business.ownerPhone,
      role: 'owner',
      permissions: ['all'],
      memberStatus: 'active',
      invitedBy: uid,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'businessRefs', businessId), {
      businessId,
      businessName: business.businessName,
      role: 'owner',
      isPrimary: false,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businesses/${businessId}`);
  }

  return business;
}

export async function saveUserProfileToFirestore(
  uid: string,
  fullName: string,
  phoneNumber: string,
  primaryBusinessId?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName,
      phoneNumber,
      ...(primaryBusinessId ? { primaryBusinessId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveBusinessSettingsToFirestore(
  businessId: string,
  settings: BusinessSettings
): Promise<void> {
  const path = `businesses/${businessId}/settings/general`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'settings', 'general'), {
      decimalEnabled: settings.decimalEnabled,
      notificationSoundEnabled: settings.notificationSoundEnabled,
      voiceNotificationEnabled: settings.voiceNotificationEnabled,
      currencyCode: 'BDT',
      currencySymbol: '৳',
      dateFormat: settings.dateFormat,
      timezone: settings.timezone,
      lowStockAlertEnabled: settings.lowStockAlertEnabled,
      autoBackupEnabled: settings.autoBackupEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSecuritySettingsToFirestore(
  uid: string,
  security: SecuritySettings
): Promise<void> {
  const path = `users/${uid}/settings/security`;
  try {
    await setDoc(doc(db, 'users', uid, 'settings', 'security'), {
      pinEnabled: security.pinEnabled,
      ...(security.pinHash ? { pinHash: security.pinHash } : {}),
      biometricEnabled: security.biometricEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMemberRoleToFirestore(
  businessId: string,
  member: BusinessMember,
  role: MemberRole
): Promise<void> {
  const path = `businesses/${businessId}/members/${member.uid}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'members', member.uid), {
      role,
      permissions: role === 'admin' ? ['all'] : ['operations'],
      memberStatus: member.memberStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSubscriptionPlanToFirestore(
  businessId: string,
  planId: SubscriptionPlanId
): Promise<void> {
  const path = `businesses/${businessId}/subscriptions/current`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'subscriptions', 'current'), {
      planId,
      status: planId === 'gold_trial' ? 'trialing' : 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomically persists all changes between prevWs and nextWs to Cloud Firestore
 * strictly honoring firestore.rules schemas and serverTimestamp() invariants.
 */
export async function persistWorkspaceDeltaToFirestore(
  uid: string,
  prevWs: BusinessWorkspaceData,
  nextWs: BusinessWorkspaceData
): Promise<void> {
  const bId = nextWs.business.businessId;
  const batch = writeBatch(db);
  let opCount = 0;

  // 1. Business currentCashPaisa
  if (nextWs.business.currentCashPaisa !== prevWs.business.currentCashPaisa) {
    batch.update(doc(db, 'businesses', bId), {
      currentCashPaisa: nextWs.business.currentCashPaisa,
      updatedAt: serverTimestamp(),
    });
    opCount++;
  }

  // 2. Customers (create or update)
  const prevCustMap = new Map(prevWs.customers.map((c) => [c.customerId, c]));
  for (const c of nextWs.customers) {
    const old = prevCustMap.get(c.customerId);
    const ref = doc(db, 'businesses', bId, 'customers', c.customerId);
    if (!old) {
      batch.set(ref, {
        customerId: c.customerId,
        name: c.name,
        phoneNumber: c.phoneNumber,
        ...(c.alternatePhone ? { alternatePhone: c.alternatePhone } : {}),
        ...(c.address ? { address: c.address } : {}),
        customerType: c.customerType,
        openingBalancePaisa: c.openingBalancePaisa,
        currentBalancePaisa: c.currentBalancePaisa,
        totalCreditPaisa: c.totalCreditPaisa,
        totalPaidPaisa: c.totalPaidPaisa,
        ...(c.notes ? { notes: c.notes } : {}),
        isActive: c.isActive,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    } else if (
      old.name !== c.name ||
      old.phoneNumber !== c.phoneNumber ||
      old.currentBalancePaisa !== c.currentBalancePaisa ||
      old.totalCreditPaisa !== c.totalCreditPaisa ||
      old.totalPaidPaisa !== c.totalPaidPaisa ||
      old.isActive !== c.isActive
    ) {
      batch.update(ref, {
        name: c.name,
        phoneNumber: c.phoneNumber,
        ...(c.address !== undefined ? { address: c.address } : {}),
        customerType: c.customerType,
        currentBalancePaisa: c.currentBalancePaisa,
        totalCreditPaisa: c.totalCreditPaisa,
        totalPaidPaisa: c.totalPaidPaisa,
        isActive: c.isActive,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }

  // 3. Suppliers
  const prevSupMap = new Map(prevWs.suppliers.map((s) => [s.supplierId, s]));
  for (const s of nextWs.suppliers) {
    const old = prevSupMap.get(s.supplierId);
    const ref = doc(db, 'businesses', bId, 'suppliers', s.supplierId);
    if (!old) {
      batch.set(ref, {
        supplierId: s.supplierId,
        name: s.name,
        phoneNumber: s.phoneNumber,
        ...(s.companyName ? { companyName: s.companyName } : {}),
        ...(s.address ? { address: s.address } : {}),
        openingBalancePaisa: s.openingBalancePaisa,
        currentBalancePaisa: s.currentBalancePaisa,
        totalPurchasePaisa: s.totalPurchasePaisa,
        totalPaidPaisa: s.totalPaidPaisa,
        ...(s.notes ? { notes: s.notes } : {}),
        isActive: s.isActive,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    } else if (
      old.name !== s.name ||
      old.phoneNumber !== s.phoneNumber ||
      old.currentBalancePaisa !== s.currentBalancePaisa ||
      old.totalPurchasePaisa !== s.totalPurchasePaisa ||
      old.totalPaidPaisa !== s.totalPaidPaisa ||
      old.isActive !== s.isActive
    ) {
      batch.update(ref, {
        name: s.name,
        phoneNumber: s.phoneNumber,
        ...(s.companyName !== undefined ? { companyName: s.companyName } : {}),
        currentBalancePaisa: s.currentBalancePaisa,
        totalPurchasePaisa: s.totalPurchasePaisa,
        totalPaidPaisa: s.totalPaidPaisa,
        isActive: s.isActive,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }

  // 4. Products
  const prevProdMap = new Map(prevWs.products.map((p) => [p.productId, p]));
  for (const p of nextWs.products) {
    const old = prevProdMap.get(p.productId);
    const ref = doc(db, 'businesses', bId, 'products', p.productId);
    if (!old) {
      batch.set(ref, {
        productId: p.productId,
        productName: p.productName,
        unit: p.unit,
        purchasePricePaisa: p.purchasePricePaisa,
        sellingPricePaisa: p.sellingPricePaisa,
        currentStock: p.currentStock,
        minimumStock: p.minimumStock,
        stockValuePaisa: p.stockValuePaisa,
        ...(p.imageURL ? { imageURL: p.imageURL } : {}),
        isActive: p.isActive,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    } else if (
      old.productName !== p.productName ||
      old.unit !== p.unit ||
      old.purchasePricePaisa !== p.purchasePricePaisa ||
      old.sellingPricePaisa !== p.sellingPricePaisa ||
      old.currentStock !== p.currentStock ||
      old.minimumStock !== p.minimumStock ||
      old.stockValuePaisa !== p.stockValuePaisa ||
      old.isActive !== p.isActive
    ) {
      batch.update(ref, {
        productName: p.productName,
        unit: p.unit,
        purchasePricePaisa: p.purchasePricePaisa,
        sellingPricePaisa: p.sellingPricePaisa,
        currentStock: p.currentStock,
        minimumStock: p.minimumStock,
        stockValuePaisa: p.stockValuePaisa,
        isActive: p.isActive,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }

  // 5. Stock Movements (append-only)
  const prevMovIds = new Set(prevWs.stockMovements.map((m) => m.movementId));
  for (const m of nextWs.stockMovements) {
    if (prevMovIds.has(m.movementId)) continue;
    batch.set(doc(db, 'businesses', bId, 'products', m.productId, 'stockMovements', m.movementId), {
      movementId: m.movementId,
      movementType: m.movementType,
      quantity: m.quantity,
      previousStock: m.previousStock,
      newStock: m.newStock,
      unitCostPaisa: m.unitCostPaisa,
      ...(m.referenceType ? { referenceType: m.referenceType } : {}),
      ...(m.referenceId ? { referenceId: m.referenceId } : {}),
      ...(m.note ? { note: m.note } : {}),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    opCount++;
  }

  // 6. Sales + Items
  const prevSaleMap = new Map(prevWs.sales.map((s) => [s.saleId, s]));
  for (const s of nextWs.sales) {
    const old = prevSaleMap.get(s.saleId);
    const ref = doc(db, 'businesses', bId, 'sales', s.saleId);
    if (!old) {
      batch.set(ref, {
        saleId: s.saleId,
        invoiceNumber: s.invoiceNumber,
        ...(s.customerId ? { customerId: s.customerId } : {}),
        ...(s.customerName ? { customerName: s.customerName } : {}),
        saleDate: s.saleDate,
        subtotalPaisa: s.subtotalPaisa,
        discountPaisa: s.discountPaisa,
        taxPaisa: s.taxPaisa,
        totalAmountPaisa: s.totalAmountPaisa,
        paidAmountPaisa: s.paidAmountPaisa,
        dueAmountPaisa: s.dueAmountPaisa,
        paymentStatus: s.paymentStatus,
        paymentMethod: s.paymentMethod,
        ...(s.note ? { note: s.note } : {}),
        ...(s.idempotencyKey ? { idempotencyKey: s.idempotencyKey } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isReversed: s.isReversed,
      });
      opCount++;
      s.items.forEach((it, idx) => {
        const itemId = `item_${idx}_${it.productId}`;
        batch.set(doc(db, 'businesses', bId, 'sales', s.saleId, 'items', itemId), {
          productId: it.productId,
          productName: it.productName,
          quantity: it.quantity,
          unit: it.unit,
          unitPricePaisa: it.unitPricePaisa,
          purchaseCostPaisa: it.purchaseCostPaisa,
          totalPaisa: it.totalPaisa,
        });
        opCount++;
      });
    } else if (!old.isReversed && s.isReversed) {
      batch.update(ref, {
        isReversed: true,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }

  // 7. Purchases + Items
  const prevPurMap = new Map(prevWs.purchases.map((p) => [p.purchaseId, p]));
  for (const p of nextWs.purchases) {
    const old = prevPurMap.get(p.purchaseId);
    const ref = doc(db, 'businesses', bId, 'purchases', p.purchaseId);
    if (!old) {
      batch.set(ref, {
        purchaseId: p.purchaseId,
        invoiceNumber: p.invoiceNumber,
        ...(p.supplierId ? { supplierId: p.supplierId } : {}),
        ...(p.supplierName ? { supplierName: p.supplierName } : {}),
        purchaseDate: p.purchaseDate,
        subtotalPaisa: p.subtotalPaisa,
        discountPaisa: p.discountPaisa,
        totalAmountPaisa: p.totalAmountPaisa,
        paidAmountPaisa: p.paidAmountPaisa,
        dueAmountPaisa: p.dueAmountPaisa,
        paymentStatus: p.paymentStatus,
        paymentMethod: p.paymentMethod,
        ...(p.note ? { note: p.note } : {}),
        ...(p.idempotencyKey ? { idempotencyKey: p.idempotencyKey } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isReversed: p.isReversed,
      });
      opCount++;
      p.items.forEach((it, idx) => {
        const itemId = `item_${idx}_${it.productId}`;
        batch.set(doc(db, 'businesses', bId, 'purchases', p.purchaseId, 'items', itemId), {
          productId: it.productId,
          productName: it.productName,
          quantity: it.quantity,
          unit: it.unit,
          unitCostPaisa: it.unitCostPaisa,
          totalPaisa: it.totalPaisa,
        });
        opCount++;
      });
    } else if (!old.isReversed && p.isReversed) {
      batch.update(ref, {
        isReversed: true,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }

  // 8. Ledger Entries
  const prevLedMap = new Map(prevWs.ledgerEntries.map((l) => [l.entryId, l]));
  for (const l of nextWs.ledgerEntries) {
    const old = prevLedMap.get(l.entryId);
    const ref = doc(db, 'businesses', bId, 'ledgerEntries', l.entryId);
    if (!old) {
      batch.set(ref, {
        entryId: l.entryId,
        partyType: l.partyType,
        partyId: l.partyId,
        partyName: l.partyName,
        transactionType: l.transactionType,
        ...(l.referenceType ? { referenceType: l.referenceType } : {}),
        ...(l.referenceId ? { referenceId: l.referenceId } : {}),
        debitPaisa: l.debitPaisa,
        creditPaisa: l.creditPaisa,
        balanceEffectPaisa: l.balanceEffectPaisa,
        ...(l.description ? { description: l.description } : {}),
        transactionDate: l.transactionDate,
        ...(l.idempotencyKey ? { idempotencyKey: l.idempotencyKey } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        isReversed: l.isReversed,
        ...(l.reversalOfEntryId ? { reversalOfEntryId: l.reversalOfEntryId } : {}),
      });
      opCount++;
    } else if (!old.isReversed && l.isReversed) {
      batch.update(ref, { isReversed: true });
      opCount++;
    }
  }

  // 9. Cash Transactions
  const prevCashMap = new Map(prevWs.cashTransactions.map((c) => [c.transactionId, c]));
  for (const c of nextWs.cashTransactions) {
    const old = prevCashMap.get(c.transactionId);
    const ref = doc(db, 'businesses', bId, 'cashTransactions', c.transactionId);
    if (!old) {
      batch.set(ref, {
        transactionId: c.transactionId,
        transactionType: c.transactionType,
        category: c.category,
        amountPaisa: c.amountPaisa,
        direction: c.direction,
        paymentMethod: c.paymentMethod,
        ...(c.referenceType ? { referenceType: c.referenceType } : {}),
        ...(c.referenceId ? { referenceId: c.referenceId } : {}),
        ...(c.description ? { description: c.description } : {}),
        transactionDate: c.transactionDate,
        ...(c.idempotencyKey ? { idempotencyKey: c.idempotencyKey } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        isReversed: c.isReversed,
      });
      opCount++;
    } else if (!old.isReversed && c.isReversed) {
      batch.update(ref, { isReversed: true });
      opCount++;
    }
  }

  // 10. Expenses
  const prevExpMap = new Map(prevWs.expenses.map((e) => [e.expenseId, e]));
  for (const e of nextWs.expenses) {
    const old = prevExpMap.get(e.expenseId);
    const ref = doc(db, 'businesses', bId, 'expenses', e.expenseId);
    if (!old) {
      batch.set(ref, {
        expenseId: e.expenseId,
        categoryId: e.categoryId,
        categoryName: e.categoryName,
        title: e.title,
        amountPaisa: e.amountPaisa,
        paymentMethod: e.paymentMethod,
        expenseDate: e.expenseDate,
        ...(e.description ? { description: e.description } : {}),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        isReversed: e.isReversed,
      });
      opCount++;
    } else if (!old.isReversed && e.isReversed) {
      batch.update(ref, { isReversed: true, updatedAt: serverTimestamp() });
      opCount++;
    }
  }

  // 11. Notes (create, update, delete)
  const prevNoteMap = new Map(prevWs.notes.map((n) => [n.noteId, n]));
  const nextNoteIds = new Set(nextWs.notes.map((n) => n.noteId));
  for (const n of nextWs.notes) {
    const old = prevNoteMap.get(n.noteId);
    const ref = doc(db, 'businesses', bId, 'notes', n.noteId);
    if (!old) {
      batch.set(ref, {
        noteId: n.noteId,
        title: n.title,
        content: n.content,
        category: n.category,
        isPinned: n.isPinned,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    } else if (old.isPinned !== n.isPinned || old.title !== n.title || old.content !== n.content) {
      batch.update(ref, {
        title: n.title,
        content: n.content,
        category: n.category,
        isPinned: n.isPinned,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }
  }
  for (const oldNote of prevWs.notes) {
    if (!nextNoteIds.has(oldNote.noteId)) {
      batch.delete(doc(db, 'businesses', bId, 'notes', oldNote.noteId));
      opCount++;
    }
  }

  // 12. Reminders
  const prevRemIds = new Set(prevWs.reminders.map((r) => r.reminderId));
  for (const r of nextWs.reminders) {
    if (prevRemIds.has(r.reminderId)) continue;
    batch.set(doc(db, 'businesses', bId, 'reminders', r.reminderId), {
      reminderId: r.reminderId,
      title: r.title,
      message: r.message,
      targetCustomerIds: r.targetCustomerIds.slice(0, 50),
      totalRecipients: r.totalRecipients,
      sentCount: r.sentCount,
      failedCount: r.failedCount,
      status: r.status,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    opCount++;
  }

  // 13. Backups
  const prevBkpIds = new Set(prevWs.backups.map((b) => b.backupId));
  for (const b of nextWs.backups) {
    if (prevBkpIds.has(b.backupId)) continue;
    batch.set(doc(db, 'businesses', bId, 'backups', b.backupId), {
      backupId: b.backupId,
      businessId: bId,
      backupType: b.backupType,
      recordCount: b.recordCount,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    opCount++;
  }

  // 14. Audit Logs
  const prevLogIds = new Set(prevWs.auditLogs.map((a) => a.logId));
  for (const a of nextWs.auditLogs) {
    if (prevLogIds.has(a.logId)) continue;
    batch.set(doc(db, 'businesses', bId, 'auditLogs', a.logId), {
      logId: a.logId,
      actorUid: uid,
      actorName: a.actorName?.trim() || 'ব্যবসায়ী',
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      timestamp: serverTimestamp(),
    });
    opCount++;
  }

  if (opCount === 0) return;

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `businesses/${bId}`);
  }
}
