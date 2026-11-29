import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  Home,
  LogIn,
  Menu as MenuIcon,
  QrCode,
  Settings,
  Store,
  User as UserIcon,
  Wallet,
  BarChart3,
  Package,
  FileText,
  Users,
  CloudUpload,
  ShoppingCart,
  Receipt,
} from 'lucide-react';
import { useFirebaseAuth } from './firebase/FirebaseProvider';
import { signInWithGoogle, signOutUser } from './firebase/auth';
import {
  AppPersistedState,
  createBusinessInFirestore,
  createBusinessInviteInFirestore,
  createGuestDemoState,
  loadBusinessWorkspaceFromFirestore,
  persistWorkspaceDeltaToFirestore,
  revokeBusinessInviteInFirestore,
  saveBusinessSettingsToFirestore,
  saveMemberRoleToFirestore,
  saveSecuritySettingsToFirestore,
  saveSubscriptionPlanToFirestore,
  saveUserProfileToFirestore,
  subscribeToBusinessInvites,
  subscribeToBusinessWorkspace,
  subscribeToPendingInvitesForEmail,
  syncUserAndLoadFromFirestore,
} from './services/ledgerService';
import {
  adjustProductStockInWorkspace,
  applyCustomerPaymentToWorkspace,
  applyExpenseToWorkspace,
  applyOwnerOrAdjustmentCash,
  applyPurchaseToWorkspace,
  applySaleToWorkspace,
  applySupplierPaymentToWorkspace,
  computeBusinessKPIs,
  createOpeningPartyLedgerEntry,
  formatDescriptionWithTxId,
  formatOptionalDescriptionWithTxId,
  restoreWorkspaceWithoutDuplicates,
  reverseCashTransactionInWorkspace,
  toPaisa,
} from './accounting/ledgerEngine';
import {
  canManageBusinessSettings,
  canManageTeam,
  canMutateWorkspace,
  canReverseTransactions,
  getRoleLabelBn,
  resolveUserRoleInWorkspace,
} from './accounting/accessControl';
import {
  BusinessInvite,
  BusinessNote,
  BusinessSettings,
  BusinessWorkspaceData,
  Customer,
  GroupReminder,
  MemberRole,
  Product,
  SecuritySettings,
  SubscriptionPlanId,
  Supplier,
} from './types/ledger';
import { MintWaveBottom, NijerTallyLogo } from './components/BrandMark';
import { SplashScreen } from './components/SplashScreen';
import { FeatureRoute, HomeDashboard } from './components/HomeDashboard';
import { TallyPartiesView } from './components/TallyPartiesView';
import { CashBoxView } from './components/CashBoxView';
import { StockView } from './components/StockView';
import { ReportsView } from './components/ReportsView';
import { ProfileView } from './components/ProfileView';
import { MenuTarget, MenuView } from './components/MenuView';
import {
  BackupRestoreView,
  ExpensesListView,
  LoginRequiredModal,
  MultiBusinessModal,
  NotesView,
  NotificationsModal,
  PinLockOverlay,
  RemindersView,
  SalesPurchasesView,
  SubscriptionModal,
  TallyPayQrView,
} from './components/FeatureViews';

type ScreenView =
  | 'home'
  | 'tally'
  | 'cashbox'
  | 'tally_pay'
  | 'menu'
  | 'stock'
  | 'reports'
  | 'profile'
  | 'notes'
  | 'reminders'
  | 'backup'
  | 'sales_purchases'
  | 'expenses';

const SCREEN_TITLES: Record<ScreenView, string> = {
  home: 'নিজের ট্যালি',
  tally: 'কাস্টমার ও সাপ্লায়ার',
  cashbox: 'ক্যাশ বক্স',
  tally_pay: 'ট্যালি পে ও কিউআর কোড',
  menu: 'মেনু',
  stock: 'স্টক ব্যবস্থাপনা',
  reports: 'রিপোর্ট সেকশন',
  profile: 'প্রোফাইল',
  notes: 'ব্যবসার নোট',
  reminders: 'গ্রুপ তাগাদা',
  backup: 'ডাটা ব্যাকআপ',
  sales_purchases: 'বেচা কেনা হিসাব',
  expenses: 'খরচের হিসাব',
};

export default function App() {
  const { user, authReady } = useFirebaseAuth();
  const isGuest = !user;

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
    }
    return true;
  });

  const [state, setState] = useState<AppPersistedState>(() => createGuestDemoState());
  const [pendingInvites, setPendingInvites] = useState<BusinessInvite[]>([]);
  const [screen, setScreen] = useState<ScreenView>('home');
  const [reportInitialTab, setReportInitialTab] = useState<'sales_purchase' | 'expense' | 'due' | 'cash'>('sales_purchase');
  const [salesPurchasesInitialTab, setSalesPurchasesInitialTab] = useState<'sales' | 'purchases'>('sales');
  const [autoOpenStockAddNonce, setAutoOpenStockAddNonce] = useState(0);
  const [autoOpenSalesAddNonce, setAutoOpenSalesAddNonce] = useState(0);
  const [showBusinessModal, setShowBusinessModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSubscription, setShowSubscription] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'ready' | 'error'>('idle');
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const [syncRetryNonce, setSyncRetryNonce] = useState(0);
  const [sidebarImgFailed, setSidebarImgFailed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const googlePhoto =
    user?.photoURL ||
    user?.providerData?.find((p) => Boolean(p?.photoURL))?.photoURL ||
    '';

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3200);
  };

  // Sync from Cloud Firestore when user signs in with Google
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setState(createGuestDemoState());
      setCloudSyncStatus('idle');
      setSyncErrorMsg(null);
      setPendingInvites([]);
      setIsLocked(false);
      setSidebarImgFailed(false);
      return;
    }
    let cancelled = false;
    setLoadingAuth(true);
    setCloudSyncStatus('syncing');
    setSyncErrorMsg(null);
    setSidebarImgFailed(false);

    const photo =
      user.photoURL ||
      user.providerData?.find((p) => Boolean(p?.photoURL))?.photoURL ||
      '';

    syncUserAndLoadFromFirestore(
      user.uid,
      user.displayName || 'ব্যবসায়ী',
      user.email || '',
      photo
    )
      .then((cloudState) => {
        if (cancelled) return;
        if (cloudState) {
          setState(cloudState);
          setCloudSyncStatus('ready');
          setShowSplash(false);
          setShowLoginPrompt(false);
          if (cloudState.security.pinEnabled && cloudState.security.pinHash) {
            setIsLocked(true);
          }
          showToast('গুগল অ্যাকাউন্ট ও ক্লাউড ডাটা সিঙ্ক হয়েছে');
        } else {
          setCloudSyncStatus('error');
          setSyncErrorMsg('আপনার ব্যবসার ডাটা পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setCloudSyncStatus('error');
        setSyncErrorMsg(err instanceof Error ? err.message : 'ক্লাউড ডাটা লোড করতে সমস্যা হয়েছে');
        showToast('ক্লাউড ডাটা লোড করতে সমস্যা হয়েছে');
      })
      .finally(() => {
        if (!cancelled) setLoadingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, syncRetryNonce]);

  const activeWorkspace =
    state.workspaces[state.activeBusinessId] || Object.values(state.workspaces)[0];

  const currentRole: MemberRole = useMemo(() => {
    if (!user) return 'viewer';
    return resolveUserRoleInWorkspace(
      user.uid,
      activeWorkspace.business.ownerId,
      activeWorkspace.members
    );
  }, [user, activeWorkspace.business.ownerId, activeWorkspace.members]);

  // Keep latest profile name in ref for listeners
  const profileNameRef = useRef(state.profile.fullName);
  profileNameRef.current = state.profile.fullName;

  // Listen for new Admin/Staff email invitations while logged in
  useEffect(() => {
    if (!authReady || !user || !user.email) return;
    const unsub = subscribeToPendingInvitesForEmail(
      user.uid,
      user.displayName || profileNameRef.current || 'ব্যবসায়ী',
      user.email,
      async (acceptedInvites) => {
        for (const inv of acceptedInvites) {
          const loadedWs = await loadBusinessWorkspaceFromFirestore(
            inv.businessId,
            user.uid,
            profileNameRef.current
          );
          if (loadedWs) {
            setState((prev) => ({
              ...prev,
              workspaces: {
                ...prev.workspaces,
                [inv.businessId]: loadedWs,
              },
            }));
            showToast(`"${inv.businessName}" ব্যবসায় ${getRoleLabelBn(inv.role)} হিসেবে যুক্ত হয়েছেন`);
          }
        }
      }
    );
    return () => unsub();
  }, [authReady, user]);

  // Real-time workspace synchronization for signed-in Google user (Owner, Admin, Staff)
  useEffect(() => {
    if (!authReady || !user || cloudSyncStatus !== 'ready' || !activeWorkspace?.business.businessId) return;
    const bId = activeWorkspace.business.businessId;
    if (bId === 'biz_amar_dokan') return;

    const unsub = subscribeToBusinessWorkspace(
      bId,
      user.uid,
      profileNameRef.current,
      (patch) => {
        setState((prev) => {
          const existingWs = prev.workspaces[bId];
          if (!existingWs) return prev;
          return {
            ...prev,
            workspaces: {
              ...prev.workspaces,
              [bId]: {
                ...existingWs,
                ...patch,
              },
            },
          };
        });
      }
    );
    return () => unsub();
  }, [authReady, user, cloudSyncStatus, activeWorkspace?.business.businessId]);

  // Real-time list of pending business invites (visible to Owner & Admin)
  useEffect(() => {
    if (!authReady || !user || cloudSyncStatus !== 'ready' || !activeWorkspace?.business.businessId) {
      setPendingInvites([]);
      return;
    }
    const bId = activeWorkspace.business.businessId;
    if (bId === 'biz_amar_dokan') return;
    const allowed = canManageTeam(false, currentRole);
    const unsub = subscribeToBusinessInvites(bId, user.uid, allowed, setPendingInvites);
    return () => unsub();
  }, [authReady, user, cloudSyncStatus, activeWorkspace?.business.businessId, currentRole]);

  const kpis = useMemo(() => computeBusinessKPIs(activeWorkspace), [activeWorkspace]);
  const unreadCount = state.notifications.filter((n) => !n.isRead).length;
  const decimalEnabled = activeWorkspace.settings.decimalEnabled;

  const guardMutation = (opts?: { requireAccounting?: boolean; requireAdmin?: boolean }): boolean => {
    if (isGuest || !user) {
      setShowLoginPrompt(true);
      return false;
    }
    const base = canMutateWorkspace(false, currentRole);
    if (!base.allowed) {
      showToast(base.reason || 'অনুমতি নেই');
      return false;
    }
    if (opts?.requireAdmin && !canManageBusinessSettings(false, currentRole)) {
      showToast('শুধুমাত্র Owner বা Admin এই কাজটি করতে পারবেন');
      return false;
    }
    if (opts?.requireAccounting && !canReverseTransactions(false, currentRole)) {
      showToast('শুধুমাত্র Owner/Admin/Manager/Accountant রিভার্স করতে পারবেন');
      return false;
    }
    return true;
  };

  const updateActiveWorkspace = (
    updater: (ws: BusinessWorkspaceData) => BusinessWorkspaceData,
    opts?: { requireAccounting?: boolean; requireAdmin?: boolean }
  ): boolean => {
    if (!guardMutation(opts)) return false;
    const prevWs = state.workspaces[state.activeBusinessId];
    if (!prevWs) return false;
    const nextWs = updater(prevWs);
    setState((prev) => ({
      ...prev,
      workspaces: {
        ...prev.workspaces,
        [state.activeBusinessId]: nextWs,
      },
    }));
    if (user) {
      persistWorkspaceDeltaToFirestore(user.uid, prevWs, nextWs).catch((err) => {
        console.error(err);
        showToast('ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে');
      });
    }
    return true;
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setLoadingAuth(true);
    try {
      await signInWithGoogle();
      setShowLoginPrompt(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('গুগল লগইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।');
      } else {
        setAuthError(msg || 'গুগল লগইন ব্যর্থ হয়েছে');
      }
      setLoadingAuth(false);
    }
  };

  const handleGoogleLogout = async () => {
    await signOutUser();
    setScreen('home');
    setShowSplash(true);
    showToast('সাইন আউট সম্পন্ন হয়েছে');
  };

  const openNotifications = () => {
    setShowNotifications(true);
    setState((prev) => {
      if (!prev.notifications.some((n) => !n.isRead)) return prev;
      return {
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
      };
    });
  };

  const handleFeatureNavigate = (route: FeatureRoute) => {
    if (route === 'multi_business') {
      setShowBusinessModal(true);
    } else if (route === 'subscription') {
      setShowSubscription(true);
    } else if (route === 'messages') {
      openNotifications();
    } else if (route === 'qr_code') {
      setScreen('tally_pay');
    } else if (route === 'reports') {
      setReportInitialTab('sales_purchase');
      setScreen('reports');
    } else if (route === 'add_product') {
      setScreen('stock');
      if (isGuest) {
        setShowLoginPrompt(true);
      } else {
        setAutoOpenStockAddNonce((n) => n + 1);
      }
    } else if (route === 'new_sale') {
      setSalesPurchasesInitialTab('sales');
      setScreen('sales_purchases');
      if (isGuest) {
        setShowLoginPrompt(true);
      } else {
        setAutoOpenSalesAddNonce((n) => n + 1);
      }
    } else if (route === 'new_purchase') {
      setSalesPurchasesInitialTab('purchases');
      setScreen('sales_purchases');
      if (isGuest) {
        setShowLoginPrompt(true);
      } else {
        setAutoOpenSalesAddNonce((n) => n + 1);
      }
    } else {
      setScreen(route as ScreenView);
    }
  };

  const handleMenuSelect = (target: MenuTarget) => {
    if (target === 'subscription') {
      setShowSubscription(true);
    } else if (target === 'reports') {
      setReportInitialTab('sales_purchase');
      setScreen('reports');
    } else {
      setScreen(target as ScreenView);
    }
  };

  const handleCreateBusiness = async (input: {
    businessName: string;
    businessType: string;
    ownerPhone: string;
    address: string;
    openingCashTaka: number;
  }) => {
    if (!guardMutation() || !user) return;
    const biz = await createBusinessInFirestore(
      user.uid,
      state.profile.fullName,
      user.email || state.profile.email,
      input
    );
    const newWs: BusinessWorkspaceData = {
      business: biz,
      members: [
        {
          uid: user.uid,
          fullName: state.profile.fullName,
          email: user.email || state.profile.email,
          phoneNumber: input.ownerPhone || state.profile.phoneNumber,
          role: 'owner',
          permissions: ['all'],
          memberStatus: 'active',
          invitedBy: user.uid,
          joinedAt: biz.createdAt,
        },
      ],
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
      settings: {
        ...activeWorkspace.settings,
        updatedAt: biz.createdAt,
      },
      processedIdempotencyKeys: [],
    };
    setState((prev) => ({
      ...prev,
      workspaces: { ...prev.workspaces, [biz.businessId]: newWs },
      activeBusinessId: biz.businessId,
    }));
    showToast(`নতুন ব্যবসা "${biz.businessName}" চালু হয়েছে`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#E6FAEF] via-white to-[#ECFDF5] flex flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 p-3 rounded-3xl bg-white shadow-md border border-emerald-100">
          <NijerTallyLogo />
        </div>
        <p className="text-base font-bold text-[#0B2545]">নিজের ট্যালি লোড হচ্ছে...</p>
      </div>
    );
  }

  if (user && cloudSyncStatus !== 'ready') {
    if (cloudSyncStatus === 'error') {
      return (
        <div className="min-h-screen bg-gradient-to-b from-[#E6FAEF] via-white to-[#ECFDF5] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl border border-emerald-100 space-y-4">
            <NijerTallyLogo />
            <h2 className="text-lg font-extrabold text-[#0B2545]">ক্লাউড ডাটা সিঙ্ক হয়নি</h2>
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3 break-words">
              {syncErrorMsg || 'Firebase-এর সাথে সংযোগ স্থাপন করা যায়নি।'}
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSyncRetryNonce((n) => n + 1)}
                className="w-full py-3 rounded-2xl bg-[#0E8A44] hover:bg-[#0B7338] text-white font-bold text-sm"
              >
                আবার চেষ্টা করুন
              </button>
              <button
                type="button"
                onClick={handleGoogleLogout}
                className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#0B2545] font-bold text-xs"
              >
                সাইন আউট করুন
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#E6FAEF] via-white to-[#ECFDF5] flex flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 p-3.5 rounded-3xl bg-white shadow-lg border border-emerald-100 animate-pulse">
          <NijerTallyLogo />
        </div>
        <p className="text-lg font-extrabold text-[#0B2545] mb-1">
          আপনার অ্যাকাউন্ট সিঙ্ক হচ্ছে...
        </p>
        <p className="text-xs text-slate-600">
          {user.email ? `${user.email} এর হিসাব লোড হচ্ছে` : 'অনুগ্রহ করে একটু অপেক্ষা করুন'}
        </p>
      </div>
    );
  }

  if (!user && showSplash) {
    return (
      <SplashScreen
        onEnterDemo={() => setShowSplash(false)}
        onGoogleLogin={handleGoogleLogin}
        loadingAuth={loadingAuth}
        authError={authError}
      />
    );
  }

  if (isLocked && state.security.pinEnabled && state.security.pinHash) {
    return <PinLockOverlay pinHash={state.security.pinHash} onUnlock={() => setIsLocked(false)} />;
  }

  const effectivePhotoUrl = isGuest
    ? state.profile.photoURL
    : state.profile.photoURL || googlePhoto;
  const avatarInitial = (state.profile.fullName || user?.displayName || 'N').trim().charAt(0).toUpperCase();

  const sidebarLinks: { id: ScreenView; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'হোম ড্যাশবোর্ড', icon: Home },
    { id: 'tally', label: 'কাস্টমার ও সাপ্লায়ার', icon: BookOpen },
    { id: 'sales_purchases', label: 'বেচা কেনা হিসাব', icon: ShoppingCart },
    { id: 'cashbox', label: 'ক্যাশ বক্স', icon: Wallet },
    { id: 'expenses', label: 'খরচের হিসাব', icon: Receipt },
    { id: 'stock', label: 'স্টক ব্যবস্থাপনা', icon: Package },
    { id: 'reports', label: 'রিপোর্ট সেকশন', icon: BarChart3 },
    { id: 'notes', label: 'ব্যবসার নোট', icon: FileText },
    { id: 'reminders', label: 'গ্রুপ তাগাদা', icon: Users },
    { id: 'tally_pay', label: 'ট্যালি পে / QR', icon: QrCode },
    { id: 'backup', label: 'ডাটা ব্যাকআপ', icon: CloudUpload },
    { id: 'profile', label: 'প্রোফাইল ও সেটিংস', icon: UserIcon },
    { id: 'menu', label: 'সকল মেনু', icon: MenuIcon },
  ];

  const bottomTabs: { id: ScreenView; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'হোম', icon: Home },
    { id: 'tally', label: 'ট্যালি', icon: BookOpen },
    { id: 'cashbox', label: 'ক্যাশ বক্স', icon: Wallet },
    { id: 'tally_pay', label: 'ট্যালি পে', icon: QrCode },
    { id: 'menu', label: 'মেনু', icon: MenuIcon },
  ];

  const isHome = screen === 'home';

  return (
    <div className="h-dvh overflow-hidden bg-[#F4FBF7] text-[#0B2545] flex flex-col lg:flex-row">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-emerald-100 z-30">
        <div className="p-4 border-b border-emerald-100 flex items-center gap-3 shrink-0">
          <NijerTallyLogo compact />
          <div>
            <h1 className="text-xl font-extrabold text-[#0B2545] leading-tight">নিজের ট্যালি</h1>
            <p className="text-xs text-[#0E8A44] font-semibold">হিসাব রাখুন, ব্যবসা বাড়ান</p>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-100 shrink-0">
          <button
            type="button"
            onClick={() => setShowBusinessModal(true)}
            className="w-full p-2.5 rounded-2xl bg-[#F3FCF7] border border-emerald-200 flex items-center gap-3 text-left hover:border-[#0E8A44] transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-[#0B2545] text-white flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#0B2545] truncate">
                {activeWorkspace.business.businessName}
              </p>
              <p className="text-[11px] text-[#0E8A44] font-semibold">
                {isGuest ? 'গেস্ট ভিউ · শুধু দেখার জন্য' : `${getRoleLabelBn(currentRole)} · পরিবর্তন`}
              </p>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5" aria-label="মূল নেভিগেশন">
          {sidebarLinks.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0E8A44] text-white shadow-xs'
                    : 'text-[#0B2545] hover:bg-[#F3FCF7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2">
          {isGuest && (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loadingAuth}
              className="w-full py-2.5 px-3 rounded-xl bg-[#0E8A44] hover:bg-[#0B7338] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>গুগল দিয়ে লগইন করুন</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setScreen('profile')}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 text-left"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-emerald-200 bg-[#E8F8EE] flex items-center justify-center shrink-0">
              {effectivePhotoUrl && !sidebarImgFailed ? (
                <img
                  src={effectivePhotoUrl}
                  alt={state.profile.fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setSidebarImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-sm font-extrabold text-[#0E8A44]">{avatarInitial}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#0B2545] truncate">{state.profile.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {isGuest ? 'গেস্ট মোড (রিড-অনলি)' : state.profile.email || state.profile.phoneNumber || 'গুগল অ্যাকাউন্ট'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-72 flex flex-col h-full overflow-y-auto relative">
        {/* Top App Bar */}
        <header className="sticky top-0 z-20 shrink-0 bg-white/95 backdrop-blur-md border-b border-emerald-100/80 px-4 lg:px-8 h-14 flex items-center justify-between">
          {isHome ? (
            <button
              type="button"
              onClick={() => setScreen('menu')}
              aria-label="মেনু খুলুন"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B2545]"
            >
              <MenuIcon className="w-6 h-6" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setScreen('home')}
              aria-label="হোমে ফিরুন"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B2545]"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
          )}

          {/* Center Title */}
          <div className="text-center lg:text-left lg:flex-1">
            {isHome ? (
              <div className="lg:hidden">
                <p className="text-lg font-extrabold leading-none text-[#0B2545]">
                  নিজের <span className="text-[#0E8A44]">ট্যালি</span>
                </p>
                <p className="text-[10px] font-semibold text-slate-500">
                  হিসাব রাখুন, ব্যবসা বাড়ান
                </p>
              </div>
            ) : (
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545] truncate">
                {SCREEN_TITLES[screen]}
              </h2>
            )}
            {isHome && (
              <h2 className="hidden lg:block text-lg font-extrabold text-[#0B2545]">
                ব্যবসা ড্যাশবোর্ড — {activeWorkspace.business.businessName}
              </h2>
            )}
          </div>

          {/* Right Contextual Icon */}
          <div className="flex items-center gap-1.5">
            {isGuest && (
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="px-2.5 py-1.5 rounded-xl bg-[#EBF9F1] border border-emerald-200 text-[#0E8A44] text-[11px] font-bold flex items-center gap-1 hover:bg-[#DDF5E8] whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">গুগল লগইন</span>
                <span className="sm:hidden">লগইন</span>
              </button>
            )}
            {screen === 'cashbox' && (
              <button
                type="button"
                onClick={() => {
                  setReportInitialTab('cash');
                  setScreen('reports');
                }}
                aria-label="ক্যাশ রিপোর্ট"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B2545]"
              >
                <Calendar className="w-5 h-5" />
              </button>
            )}
            {(screen === 'tally' || screen === 'menu') && (
              <button
                type="button"
                onClick={() => setScreen('profile')}
                aria-label="সেটিংস"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B2545]"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={openNotifications}
              aria-label="নোটিফিকেশন"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0B2545]"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content (no z-index stacking trap so view modals appear above fixed header/nav) */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 pb-28 lg:pb-14 relative">
          {screen === 'home' && (
            <HomeDashboard
              business={activeWorkspace.business}
              kpis={kpis}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              currentRole={currentRole}
              onNavigate={handleFeatureNavigate}
              onOpenBusinessSwitcher={() => setShowBusinessModal(true)}
            />
          )}

          {screen === 'tally' && (
            <TallyPartiesView
              customers={activeWorkspace.customers}
              suppliers={activeWorkspace.suppliers}
              ledgerEntries={activeWorkspace.ledgerEntries}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onAddCustomer={(data) => {
                const now = new Date().toISOString();
                const openingPaisa = toPaisa(data.openingBalanceTaka);
                const customerId = `cust_${Date.now().toString(36)}`;
                const formattedDesc =
                  openingPaisa !== 0
                    ? formatDescriptionWithTxId(data.note, data.transactionId, 300)
                    : formatOptionalDescriptionWithTxId(data.note, data.transactionId, 300);
                const newCustomer: Customer = {
                  customerId,
                  name: data.name,
                  phoneNumber: data.phoneNumber,
                  address: data.address,
                  customerType: 'regular',
                  openingBalancePaisa: openingPaisa,
                  currentBalancePaisa: openingPaisa,
                  totalCreditPaisa: openingPaisa > 0 ? openingPaisa : 0,
                  totalPaidPaisa: 0,
                  ...(formattedDesc ? { notes: formattedDesc } : {}),
                  isActive: true,
                  createdBy: state.profile.uid,
                  createdAt: now,
                  updatedAt: now,
                };
                const openingEntry =
                  openingPaisa !== 0 && formattedDesc
                    ? createOpeningPartyLedgerEntry({
                        partyType: 'customer',
                        partyId: customerId,
                        partyName: data.name,
                        openingBalancePaisa: openingPaisa,
                        description: formattedDesc,
                        date: now,
                        actorUid: state.profile.uid,
                      })
                    : null;
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    customers: [newCustomer, ...ws.customers],
                    ledgerEntries: openingEntry
                      ? [openingEntry, ...ws.ledgerEntries]
                      : ws.ledgerEntries,
                  }))
                ) {
                  showToast(`${data.name} কাস্টমার হিসেবে যুক্ত হয়েছেন`);
                }
              }}
              onAddSupplier={(data) => {
                const now = new Date().toISOString();
                const openingPaisa = toPaisa(data.openingBalanceTaka);
                const supplierId = `sup_${Date.now().toString(36)}`;
                const formattedDesc =
                  openingPaisa !== 0
                    ? formatDescriptionWithTxId(data.note, data.transactionId, 300)
                    : formatOptionalDescriptionWithTxId(data.note, data.transactionId, 300);
                const newSupplier: Supplier = {
                  supplierId,
                  name: data.name,
                  phoneNumber: data.phoneNumber,
                  companyName: data.companyName,
                  openingBalancePaisa: openingPaisa,
                  currentBalancePaisa: openingPaisa,
                  totalPurchasePaisa: openingPaisa > 0 ? openingPaisa : 0,
                  totalPaidPaisa: 0,
                  ...(formattedDesc ? { notes: formattedDesc } : {}),
                  isActive: true,
                  createdBy: state.profile.uid,
                  createdAt: now,
                  updatedAt: now,
                };
                const openingEntry =
                  openingPaisa !== 0 && formattedDesc
                    ? createOpeningPartyLedgerEntry({
                        partyType: 'supplier',
                        partyId: supplierId,
                        partyName: data.name,
                        openingBalancePaisa: openingPaisa,
                        description: formattedDesc,
                        date: now,
                        actorUid: state.profile.uid,
                      })
                    : null;
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    suppliers: [newSupplier, ...ws.suppliers],
                    ledgerEntries: openingEntry
                      ? [openingEntry, ...ws.ledgerEntries]
                      : ws.ledgerEntries,
                  }))
                ) {
                  showToast(`${data.name} সাপ্লায়ার হিসেবে যুক্ত হয়েছেন`);
                }
              }}
              onCustomerCreditSale={(customerId, amountTaka, note) => {
                const now = new Date().toISOString();
                const saleId = `sale_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applySaleToWorkspace(ws, {
                      saleId,
                      invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
                      customerId,
                      items: [],
                      quickAmountPaisa: toPaisa(amountTaka),
                      paidAmountPaisa: 0,
                      paymentMethod: 'credit',
                      note,
                      saleDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${saleId}`,
                    })
                  )
                ) {
                  showToast('বাকি বিক্রি যুক্ত হয়েছে');
                }
              }}
              onCustomerReceivePayment={(customerId, amountTaka, method, note) => {
                const now = new Date().toISOString();
                const paymentId = `pay_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyCustomerPaymentToWorkspace(ws, {
                      paymentId,
                      customerId,
                      amountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      note,
                      date: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${paymentId}`,
                    })
                  )
                ) {
                  showToast('কাস্টমার পেমেন্ট গৃহীত হয়েছে');
                }
              }}
              onSupplierCreditPurchase={(supplierId, amountTaka, note) => {
                const now = new Date().toISOString();
                const purchaseId = `pur_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyPurchaseToWorkspace(ws, {
                      purchaseId,
                      invoiceNumber: `PUR-${Date.now().toString().slice(-4)}`,
                      supplierId,
                      items: [],
                      quickAmountPaisa: toPaisa(amountTaka),
                      paidAmountPaisa: 0,
                      paymentMethod: 'credit',
                      note,
                      purchaseDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${purchaseId}`,
                    })
                  )
                ) {
                  showToast('বাকি ক্রয় যুক্ত হয়েছে');
                }
              }}
              onSupplierMakePayment={(supplierId, amountTaka, method, note) => {
                const now = new Date().toISOString();
                const paymentId = `spay_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applySupplierPaymentToWorkspace(ws, {
                      paymentId,
                      supplierId,
                      amountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      note,
                      date: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${paymentId}`,
                    })
                  )
                ) {
                  showToast('সাপ্লায়ার পেমেন্ট পরিশোধ হয়েছে');
                }
              }}
              onArchiveParty={(partyType, partyId) => {
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    customers:
                      partyType === 'customer'
                        ? ws.customers.map((c) =>
                            c.customerId === partyId ? { ...c, isActive: false } : c
                          )
                        : ws.customers,
                    suppliers:
                      partyType === 'supplier'
                        ? ws.suppliers.map((s) =>
                            s.supplierId === partyId ? { ...s, isActive: false } : s
                          )
                        : ws.suppliers,
                  }))
                ) {
                  showToast('আর্কাইভ করা হয়েছে');
                }
              }}
            />
          )}

          {screen === 'cashbox' && (
            <CashBoxView
              kpis={kpis}
              cashTransactions={activeWorkspace.cashTransactions}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onQuickCashSale={(amountTaka, method, note) => {
                const now = new Date().toISOString();
                const saleId = `sale_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applySaleToWorkspace(ws, {
                      saleId,
                      invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
                      items: [],
                      quickAmountPaisa: toPaisa(amountTaka),
                      paidAmountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      note,
                      saleDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${saleId}`,
                    })
                  )
                ) {
                  showToast('ক্যাশ বেচা যুক্ত হয়েছে');
                }
              }}
              onQuickCashPurchase={(amountTaka, method, note) => {
                const now = new Date().toISOString();
                const purchaseId = `pur_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyPurchaseToWorkspace(ws, {
                      purchaseId,
                      invoiceNumber: `PUR-${Date.now().toString().slice(-4)}`,
                      items: [],
                      quickAmountPaisa: toPaisa(amountTaka),
                      paidAmountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      note,
                      purchaseDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${purchaseId}`,
                    })
                  )
                ) {
                  showToast('ক্যাশ কেনা যুক্ত হয়েছে');
                }
              }}
              onQuickExpense={(amountTaka, categoryName, title, method) => {
                const now = new Date().toISOString();
                const expenseId = `exp_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyExpenseToWorkspace(ws, {
                      expenseId,
                      categoryId: categoryName.toLowerCase(),
                      categoryName,
                      title,
                      amountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      expenseDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${expenseId}`,
                    })
                  )
                ) {
                  showToast('খরচ যুক্ত হয়েছে');
                }
              }}
              onOwnerCash={(direction, amountTaka, method, note) => {
                const now = new Date().toISOString();
                const txId = `own_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyOwnerOrAdjustmentCash(ws, {
                      transactionId: txId,
                      category: direction === 'in' ? 'owner_capital_in' : 'owner_withdrawal',
                      direction,
                      amountPaisa: toPaisa(amountTaka),
                      paymentMethod: method,
                      description: note,
                      date: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${txId}`,
                    })
                  )
                ) {
                  showToast('মালিকের লেনদেন যুক্ত হয়েছে');
                }
              }}
              onReconcileCash={(actualCashTaka) => {
                if (!guardMutation()) return;
                const actualPaisa = toPaisa(actualCashTaka);
                const diff = actualPaisa - kpis.currentCashPaisa;
                if (diff === 0) {
                  showToast('ক্যাশ সম্পূর্ণভাবে মিলেছে');
                  return;
                }
                const now = new Date().toISOString();
                const txId = `adj_${Date.now().toString(36)}`;
                if (
                  updateActiveWorkspace((ws) =>
                    applyOwnerOrAdjustmentCash(ws, {
                      transactionId: txId,
                      category: 'adjustment',
                      direction: diff > 0 ? 'in' : 'out',
                      amountPaisa: Math.abs(diff),
                      paymentMethod: 'cash',
                      description: 'ক্যাশ মেলানো সমন্বয়',
                      date: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${txId}`,
                    })
                  )
                ) {
                  showToast('ক্যাশ মেলানো সমন্বয় সম্পন্ন হয়েছে');
                }
              }}
              onReverseTransaction={(transactionId) => {
                const now = new Date().toISOString();
                if (
                  updateActiveWorkspace(
                    (ws) =>
                      reverseCashTransactionInWorkspace(
                        ws,
                        transactionId,
                        state.profile.uid,
                        state.profile.fullName,
                        now
                      ),
                    { requireAccounting: true }
                  )
                ) {
                  showToast('লেনদেন রিভার্স (বাতিল) করা হয়েছে');
                }
              }}
              onOpenDetailedReports={() => {
                setReportInitialTab('cash');
                setScreen('reports');
              }}
            />
          )}

          {screen === 'stock' && (
            <StockView
              products={activeWorkspace.products}
              stockMovements={activeWorkspace.stockMovements}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              autoOpenAddNonce={autoOpenStockAddNonce}
              onAutoOpenConsumed={() => setAutoOpenStockAddNonce(0)}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onAddProduct={(data) => {
                const now = new Date().toISOString();
                const purchasePricePaisa = toPaisa(data.purchasePriceTaka);
                const sellingPricePaisa = toPaisa(data.sellingPriceTaka);
                const product: Product = {
                  productId: `prod_${Date.now().toString(36)}`,
                  productName: data.productName,
                  unit: data.unit,
                  purchasePricePaisa,
                  sellingPricePaisa,
                  currentStock: data.currentStock,
                  minimumStock: data.minimumStock,
                  stockValuePaisa: Math.round(data.currentStock * purchasePricePaisa),
                  isActive: true,
                  createdBy: state.profile.uid,
                  createdAt: now,
                  updatedAt: now,
                };
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    products: [product, ...ws.products],
                  }))
                ) {
                  showToast(`${data.productName} স্টকে যুক্ত হয়েছে`);
                }
              }}
              onUpdateProduct={(productId, data) => {
                const now = new Date().toISOString();
                const purchasePricePaisa = toPaisa(data.purchasePriceTaka);
                const sellingPricePaisa = toPaisa(data.sellingPriceTaka);
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    products: ws.products.map((p) =>
                      p.productId === productId
                        ? {
                            ...p,
                            productName: data.productName,
                            unit: data.unit,
                            purchasePricePaisa,
                            sellingPricePaisa,
                            minimumStock: data.minimumStock,
                            stockValuePaisa: Math.round(p.currentStock * purchasePricePaisa),
                            updatedAt: now,
                          }
                        : p
                    ),
                  }))
                ) {
                  showToast('পণ্য আপডেট হয়েছে');
                }
              }}
              onArchiveProduct={(productId) => {
                if (
                  updateActiveWorkspace((ws) => ({
                    ...ws,
                    products: ws.products.map((p) =>
                      p.productId === productId ? { ...p, isActive: false } : p
                    ),
                  }))
                ) {
                  showToast('পণ্য আর্কাইভ করা হয়েছে');
                }
              }}
              onAdjustStock={(productId, movementType, quantity, note) => {
                const now = new Date().toISOString();
                if (
                  updateActiveWorkspace((ws) =>
                    adjustProductStockInWorkspace(ws, {
                      movementId: `mov_${Date.now().toString(36)}`,
                      productId,
                      movementType,
                      quantity,
                      note,
                      date: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                    })
                  )
                ) {
                  showToast('স্টক সমন্বয় সম্পন্ন হয়েছে');
                }
              }}
            />
          )}

          {screen === 'reports' && (
            <ReportsView
              workspace={activeWorkspace}
              kpis={kpis}
              decimalEnabled={decimalEnabled}
              initialTab={reportInitialTab}
            />
          )}

          {screen === 'profile' && (
            <ProfileView
              profile={{ ...state.profile, photoURL: effectivePhotoUrl }}
              business={activeWorkspace.business}
              settings={activeWorkspace.settings}
              security={state.security}
              members={activeWorkspace.members}
              pendingInvites={pendingInvites}
              currentRole={currentRole}
              isCloudSignedIn={Boolean(user)}
              onGoogleLogin={handleGoogleLogin}
              onGoogleLogout={handleGoogleLogout}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onUpdateProfile={(fullName, phoneNumber) => {
                if (!guardMutation() || !user) return;
                setState((prev) => ({
                  ...prev,
                  profile: {
                    ...prev.profile,
                    fullName,
                    phoneNumber,
                    updatedAt: new Date().toISOString(),
                  },
                }));
                saveUserProfileToFirestore(user.uid, fullName, phoneNumber).catch(console.error);
                showToast('প্রোফাইল আপডেট হয়েছে');
              }}
              onUpdateSettings={(next: BusinessSettings) => {
                if (!guardMutation({ requireAdmin: true })) return;
                setState((prev) => {
                  const current = prev.workspaces[prev.activeBusinessId];
                  if (!current) return prev;
                  return {
                    ...prev,
                    workspaces: {
                      ...prev.workspaces,
                      [prev.activeBusinessId]: { ...current, settings: next },
                    },
                  };
                });
                saveBusinessSettingsToFirestore(activeWorkspace.business.businessId, next).catch(
                  console.error
                );
              }}
              onUpdateSecurity={(next: SecuritySettings) => {
                if (!guardMutation() || !user) return;
                setState((prev) => ({ ...prev, security: next }));
                saveSecuritySettingsToFirestore(user.uid, next).catch(console.error);
                showToast(next.pinEnabled ? 'পিন লক চালু হয়েছে' : 'পিন লক বন্ধ করা হয়েছে');
              }}
              onInviteMember={async (fullName, email, phoneNumber, role) => {
                if (!guardMutation({ requireAdmin: true }) || !user) return;
                try {
                  await createBusinessInviteInFirestore({
                    businessId: activeWorkspace.business.businessId,
                    businessName: activeWorkspace.business.businessName,
                    invitedName: fullName,
                    invitedEmail: email,
                    invitedPhone: phoneNumber,
                    role,
                    invitedByUid: user.uid,
                    invitedByName: state.profile.fullName,
                  });
                  showToast(`${fullName} (${email})-কে আমন্ত্রণ পাঠানো হয়েছে`);
                } catch (err) {
                  console.error(err);
                  showToast('আমন্ত্রণ পাঠাতে সমস্যা হয়েছে');
                }
              }}
              onRevokeInvite={async (inviteId) => {
                if (!guardMutation({ requireAdmin: true })) return;
                try {
                  await revokeBusinessInviteInFirestore(inviteId);
                  showToast('আমন্ত্রণ বাতিল করা হয়েছে');
                } catch (err) {
                  console.error(err);
                  showToast('আমন্ত্রণ বাতিল করতে সমস্যা হয়েছে');
                }
              }}
              onUpdateMemberRole={(uid, role: MemberRole) => {
                if (!guardMutation({ requireAdmin: true })) return;
                setState((prev) => {
                  const current = prev.workspaces[prev.activeBusinessId];
                  if (!current) return prev;
                  return {
                    ...prev,
                    workspaces: {
                      ...prev.workspaces,
                      [prev.activeBusinessId]: {
                        ...current,
                        members: current.members.map((m) => (m.uid === uid ? { ...m, role } : m)),
                      },
                    },
                  };
                });
                const target = activeWorkspace.members.find((m) => m.uid === uid);
                if (target) {
                  saveMemberRoleToFirestore(
                    activeWorkspace.business.businessId,
                    target,
                    role
                  ).catch(console.error);
                  showToast('মেম্বার রোল আপডেট হয়েছে');
                }
              }}
              onOpenBackup={() => setScreen('backup')}
              onOpenSubscription={() => setShowSubscription(true)}
            />
          )}

          {screen === 'menu' && (
            <MenuView business={activeWorkspace.business} onSelect={handleMenuSelect} />
          )}

          {screen === 'notes' && (
            <NotesView
              notes={activeWorkspace.notes}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onAddNote={(title, content) => {
                const now = new Date().toISOString();
                const note: BusinessNote = {
                  noteId: `note_${Date.now().toString(36)}`,
                  title,
                  content,
                  category: 'সাধারণ',
                  isPinned: false,
                  createdBy: state.profile.uid,
                  createdAt: now,
                  updatedAt: now,
                };
                if (updateActiveWorkspace((ws) => ({ ...ws, notes: [note, ...ws.notes] }))) {
                  showToast('নোট সংরক্ষিত হয়েছে');
                }
              }}
              onTogglePin={(noteId) =>
                updateActiveWorkspace((ws) => ({
                  ...ws,
                  notes: ws.notes.map((n) =>
                    n.noteId === noteId ? { ...n, isPinned: !n.isPinned } : n
                  ),
                }))
              }
              onDeleteNote={(noteId) =>
                updateActiveWorkspace(
                  (ws) => ({
                    ...ws,
                    notes: ws.notes.filter((n) => n.noteId !== noteId),
                  }),
                  { requireAdmin: true }
                )
              }
            />
          )}

          {screen === 'reminders' && (
            <RemindersView
              customers={activeWorkspace.customers}
              reminders={activeWorkspace.reminders}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onCreateReminder={(title, message, targetCustomerIds) => {
                const rem: GroupReminder = {
                  reminderId: `rem_${Date.now().toString(36)}`,
                  title,
                  message,
                  targetCustomerIds,
                  totalRecipients: targetCustomerIds.length,
                  sentCount: 0,
                  failedCount: 0,
                  status: 'scheduled',
                  createdBy: state.profile.uid,
                  createdAt: new Date().toISOString(),
                };
                updateActiveWorkspace((ws) => ({ ...ws, reminders: [rem, ...ws.reminders] }));
              }}
            />
          )}

          {screen === 'tally_pay' && <TallyPayQrView business={activeWorkspace.business} />}

          {screen === 'backup' && (
            <BackupRestoreView
              workspace={activeWorkspace}
              backups={activeWorkspace.backups}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onCreateManualBackup={() => {
                const count =
                  activeWorkspace.customers.length +
                  activeWorkspace.suppliers.length +
                  activeWorkspace.products.length +
                  activeWorkspace.sales.length +
                  activeWorkspace.purchases.length;
                updateActiveWorkspace(
                  (ws) => ({
                    ...ws,
                    backups: [
                      {
                        backupId: `bkp_${Date.now().toString(36)}`,
                        businessId: ws.business.businessId,
                        backupType: 'manual',
                        recordCount: count,
                        createdBy: state.profile.uid,
                        createdAt: new Date().toISOString(),
                      },
                      ...ws.backups,
                    ],
                  }),
                  { requireAdmin: true }
                );
              }}
              onRestoreBackupJson={(jsonText) => {
                if (!guardMutation({ requireAdmin: true })) {
                  return 'প্রথমে গুগল দিয়ে লগইন করুন';
                }
                try {
                  const parsed = JSON.parse(jsonText) as BusinessWorkspaceData;
                  if (!parsed || !Array.isArray(parsed.customers)) {
                    return 'অবৈধ ব্যাকআপ ফাইল';
                  }
                  updateActiveWorkspace((ws) => restoreWorkspaceWithoutDuplicates(ws, parsed), {
                    requireAdmin: true,
                  });
                  return 'ডুপ্লিকেট-মুক্ত ডাটা সফলভাবে রিস্টোর হয়েছে!';
                } catch {
                  return 'ফাইল পার্স করতে সমস্যা হয়েছে';
                }
              }}
            />
          )}

          {screen === 'sales_purchases' && (
            <SalesPurchasesView
              sales={activeWorkspace.sales}
              purchases={activeWorkspace.purchases}
              products={activeWorkspace.products}
              customers={activeWorkspace.customers}
              suppliers={activeWorkspace.suppliers}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              initialSubTab={salesPurchasesInitialTab}
              autoOpenAddNonce={autoOpenSalesAddNonce}
              onAutoOpenConsumed={() => setAutoOpenSalesAddNonce(0)}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onAddSale={(input) => {
                const now = new Date().toISOString();
                const saleId = `sale_${Date.now().toString(36)}`;
                const items =
                  input.productId && input.quantity && input.quantity > 0
                    ? [
                        {
                          productId: input.productId,
                          quantity: input.quantity,
                          unitPricePaisa: Math.round(toPaisa(input.totalTaka) / input.quantity),
                        },
                      ]
                    : [];
                if (
                  updateActiveWorkspace((ws) =>
                    applySaleToWorkspace(ws, {
                      saleId,
                      invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
                      ...(input.customerId ? { customerId: input.customerId } : {}),
                      items,
                      ...(items.length === 0 ? { quickAmountPaisa: toPaisa(input.totalTaka) } : {}),
                      ...(items.length === 0 && input.quickCostTaka !== undefined
                        ? { quickCostPaisa: toPaisa(input.quickCostTaka) }
                        : {}),
                      paidAmountPaisa: toPaisa(input.paidTaka),
                      paymentMethod: input.paymentMethod,
                      note: input.note,
                      saleDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${saleId}`,
                    })
                  )
                ) {
                  showToast('নতুন বিক্রি যুক্ত হয়েছে');
                }
              }}
              onAddPurchase={(input) => {
                const now = new Date().toISOString();
                const purchaseId = `pur_${Date.now().toString(36)}`;
                const items =
                  input.productId && input.quantity && input.quantity > 0
                    ? [
                        {
                          productId: input.productId,
                          quantity: input.quantity,
                          unitCostPaisa: toPaisa(input.unitCostTaka ?? input.totalTaka / input.quantity),
                        },
                      ]
                    : [];
                if (
                  updateActiveWorkspace((ws) =>
                    applyPurchaseToWorkspace(ws, {
                      purchaseId,
                      invoiceNumber: `PUR-${Date.now().toString().slice(-4)}`,
                      ...(input.supplierId ? { supplierId: input.supplierId } : {}),
                      items,
                      ...(items.length === 0 ? { quickAmountPaisa: toPaisa(input.totalTaka) } : {}),
                      paidAmountPaisa: toPaisa(input.paidTaka),
                      paymentMethod: input.paymentMethod,
                      note: input.note,
                      purchaseDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${purchaseId}`,
                    })
                  )
                ) {
                  showToast('নতুন ক্রয় যুক্ত হয়েছে');
                }
              }}
            />
          )}

          {screen === 'expenses' && (
            <ExpensesListView
              expenses={activeWorkspace.expenses}
              decimalEnabled={decimalEnabled}
              isGuest={isGuest}
              onRequireLogin={() => setShowLoginPrompt(true)}
              onAddExpense={(title, categoryName, amountTaka, transactionId) => {
                const now = new Date().toISOString();
                const expenseId = `exp_${Date.now().toString(36)}`;
                const formattedDesc = formatDescriptionWithTxId(title, transactionId, 300);
                if (
                  updateActiveWorkspace((ws) =>
                    applyExpenseToWorkspace(ws, {
                      expenseId,
                      categoryId: categoryName.toLowerCase(),
                      categoryName,
                      title,
                      description: formattedDesc,
                      amountPaisa: toPaisa(amountTaka),
                      paymentMethod: 'cash',
                      expenseDate: now,
                      actorUid: state.profile.uid,
                      actorName: state.profile.fullName,
                      idempotencyKey: `idem_${expenseId}`,
                    })
                  )
                ) {
                  showToast('খরচ যুক্ত হয়েছে');
                }
              }}
            />
          )}
        </main>

        {/* Subtle Mint Wave Bottom Accent */}
        <div className="pointer-events-none fixed bottom-14 lg:bottom-0 left-0 lg:left-72 right-0 z-0 opacity-75">
          <MintWaveBottom />
        </div>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="মোবাইল বটম নেভিগেশন"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-emerald-100 h-16 pb-safe grid grid-cols-5 items-center"
        >
          {bottomTabs.map((t) => {
            const Icon = t.icon;
            const active = screen === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setScreen(t.id)}
                className={`flex flex-col items-center justify-center h-full transition-colors ${
                  active ? 'text-[#0E8A44]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold mt-1 leading-none whitespace-nowrap">
                  {t.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      {showBusinessModal && (
        <MultiBusinessModal
          workspaces={state.workspaces}
          activeBusinessId={state.activeBusinessId}
          currentUid={state.profile.uid}
          isGuest={isGuest}
          onRequireLogin={() => setShowLoginPrompt(true)}
          onSelectBusiness={(id) => {
            setState((prev) => ({ ...prev, activeBusinessId: id }));
            if (user) {
              saveUserProfileToFirestore(
                user.uid,
                state.profile.fullName,
                state.profile.phoneNumber,
                id
              ).catch(console.error);
            }
            showToast(`"${state.workspaces[id]?.business.businessName}" চালু হয়েছে`);
          }}
          onCreateBusiness={handleCreateBusiness}
          onClose={() => setShowBusinessModal(false)}
        />
      )}

      {showNotifications && (
        <NotificationsModal
          notifications={state.notifications}
          onMarkAllRead={() => {
            setState((prev) => ({
              ...prev,
              notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
            }));
          }}
          onClose={() => setShowNotifications(false)}
        />
      )}

      {showSubscription && (
        <SubscriptionModal
          currentPlan={activeWorkspace.business.subscriptionPlan}
          onSelectPlan={(planId: SubscriptionPlanId) => {
            if (!guardMutation({ requireAdmin: true })) return;
            setState((prev) => {
              const current = prev.workspaces[prev.activeBusinessId];
              if (!current) return prev;
              return {
                ...prev,
                workspaces: {
                  ...prev.workspaces,
                  [prev.activeBusinessId]: {
                    ...current,
                    business: {
                      ...current.business,
                      subscriptionPlan: planId,
                      subscriptionStatus: planId === 'gold_trial' ? 'trialing' : 'active',
                    },
                  },
                },
              };
            });
            saveSubscriptionPlanToFirestore(activeWorkspace.business.businessId, planId).catch(
              console.error
            );
            showToast('সাবস্ক্রিপশন প্ল্যান আপডেট হয়েছে');
          }}
          onClose={() => setShowSubscription(false)}
        />
      )}

      {showLoginPrompt && (
        <LoginRequiredModal
          onGoogleLogin={handleGoogleLogin}
          onClose={() => setShowLoginPrompt(false)}
          loadingAuth={loadingAuth}
        />
      )}

      {/* Subtle Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#0B2545] text-white text-xs font-bold shadow-lg whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
