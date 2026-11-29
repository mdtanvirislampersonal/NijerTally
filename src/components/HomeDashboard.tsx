import {
  ChevronDown,
  ChevronRight,
  Crown,
  Store,
  Package,
  FileText,
  Users,
  QrCode,
  CloudUpload,
  MessageSquareText,
  Wallet,
  TrendingUp,
  Plus,
  ShoppingCart,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { Business, MemberRole } from '../types/ledger';
import { BusinessKPIs, formatBDT } from '../accounting/ledgerEngine';
import { getRoleLabelBn } from '../accounting/accessControl';

export type FeatureRoute =
  | 'multi_business'
  | 'stock'
  | 'notes'
  | 'reminders'
  | 'qr_code'
  | 'backup'
  | 'messages'
  | 'cashbox'
  | 'subscription'
  | 'tally'
  | 'reports'
  | 'new_sale'
  | 'new_purchase'
  | 'add_product';

interface HomeDashboardProps {
  business: Business;
  kpis: BusinessKPIs;
  decimalEnabled: boolean;
  isGuest?: boolean;
  currentRole?: MemberRole;
  onNavigate: (route: FeatureRoute) => void;
  onOpenBusinessSwitcher: () => void;
}

export function HomeDashboard({
  business,
  kpis,
  decimalEnabled,
  isGuest,
  currentRole,
  onNavigate,
  onOpenBusinessSwitcher,
}: HomeDashboardProps) {
  const tiles: {
    id: FeatureRoute;
    label: string;
    icon: typeof Store;
  }[] = [
    { id: 'multi_business', label: 'মাল্টি ব্যবসা', icon: Store },
    { id: 'stock', label: 'স্টক হিসাব', icon: Package },
    { id: 'notes', label: 'ব্যবসার নোট', icon: FileText },
    { id: 'reminders', label: 'গ্রুপ তাগাদা', icon: Users },
    { id: 'qr_code', label: 'কিউআর কোড', icon: QrCode },
    { id: 'backup', label: 'ডাটা ব্যাকআপ', icon: CloudUpload },
    { id: 'messages', label: 'ট্যালি-মেসেজ', icon: MessageSquareText },
    { id: 'cashbox', label: 'ক্যাশ বক্স', icon: Wallet },
  ];

  const planBadge =
    business.subscriptionPlan === 'gold_trial'
      ? 'গোল্ড ট্রায়াল'
      : business.subscriptionPlan === 'free'
      ? 'ফ্রি প্ল্যান'
      : 'গোল্ড প্রো';

  const profitMarginPct =
    kpis.todaySalesPaisa > 0
      ? Math.round((kpis.todayProfitPaisa / kpis.todaySalesPaisa) * 100)
      : 0;

  return (
    <div className="space-y-3 sm:space-y-4 lg:space-y-6">
      {/* Top Business Switcher Card + Desktop 2-col layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-6 items-stretch">
        {/* Left column on desktop: Business Card + Gold Banner */}
        <div className="lg:col-span-5 flex flex-col gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onOpenBusinessSwitcher}
            className="w-full text-left bg-[#F3FCF7] border border-emerald-200/80 rounded-2xl p-3.5 sm:p-4 flex items-center gap-3.5 shadow-xs hover:border-emerald-300 transition-colors"
            aria-label="ব্যবসা পরিবর্তন করুন"
          >
            <div className="w-16 h-16 rounded-full bg-white border-2 border-emerald-200 flex items-center justify-center shrink-0 shadow-xs">
              <Store className="w-8 h-8 text-[#0B3B49]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-bold text-[#0B2545] truncate">
                  {business.businessName}
                </span>
                <ChevronDown className="w-4 h-4 text-[#0B2545] shrink-0" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
                {business.ownerPhone || business.address || 'আমার ব্যবসা'}
              </p>
              <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5B731] text-[#0B2545] text-[11px] font-bold">
                  <Crown className="w-3 h-3" />
                  {planBadge}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[#0E8A44] text-[10px] font-bold">
                  {isGuest ? 'গেস্ট ভিউ' : getRoleLabelBn(currentRole)}
                </span>
              </div>
            </div>
          </button>

          {/* Gold Trial Promotional Banner */}
          <button
            type="button"
            onClick={() => onNavigate('subscription')}
            className="w-full text-left bg-[#FEF6DF] border border-amber-200 rounded-2xl px-4 py-3 flex items-center gap-3 hover:bg-[#FDF0CC] transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-[#F5B731]/20 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#D99B16]" />
            </div>
            <div className="flex-1 text-xs sm:text-sm font-semibold text-[#0B2545] leading-snug">
              আপনি এখন গোল্ড ট্রায়াল ব্যবহার করছেন। আরও{' '}
              <span className="text-rose-600 font-bold">{business.trialDaysRemaining}</span> দিন বাকি!
            </div>
            <ChevronRight className="w-5 h-5 text-slate-600 shrink-0" />
          </button>
        </div>

        {/* Right column on desktop: Dark Navy KPI Summary Card */}
        <div className="lg:col-span-7 bg-gradient-to-br from-[#072138] via-[#0B2B46] to-[#0D3A58] text-white rounded-3xl p-5 shadow-md flex flex-col justify-between">
          <div className="grid grid-cols-2 divide-x divide-white/15 pb-4">
            <button
              type="button"
              onClick={() => onNavigate('tally')}
              className="text-left pr-3 hover:opacity-90 transition-opacity"
            >
              <p className="text-xs sm:text-sm text-rose-200 font-medium mb-1">মোট পাবো</p>
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-[#F87171]">
                {formatBDT(kpis.totalReceivablePaisa, decimalEnabled)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tally')}
              className="text-left pl-4 hover:opacity-90 transition-opacity"
            >
              <p className="text-xs sm:text-sm text-yellow-200 font-medium mb-1">মোট দিবো</p>
              <p className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-[#FACC15]">
                {formatBDT(kpis.totalPayablePaisa, decimalEnabled)}
              </p>
            </button>
          </div>

          <div className="border-t border-white/15 pt-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs sm:text-sm text-slate-200 font-medium mb-1">আজকের লাভ</p>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-white">
                  {formatBDT(kpis.todayProfitPaisa, decimalEnabled)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full text-white text-xs font-bold ${
                    kpis.todayProfitPaisa >= 0 ? 'bg-[#16A34A]' : 'bg-rose-600'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  {profitMarginPct}%
                </span>
              </div>
              <p className="text-[11px] text-slate-300/90 mt-1">
                হিসাব: বিক্রি − পণ্যের ক্রয়মূল্য − খরচ
              </p>
            </div>

            {/* Ascending green profit bar graphic matching UI */}
            <div className="flex items-end gap-1.5 h-11 shrink-0" aria-hidden="true">
              <div className="w-2.5 h-4 rounded-t bg-[#22C55E]" />
              <div className="w-2.5 h-6 rounded-t bg-[#22C55E]" />
              <div className="w-2.5 h-8 rounded-t bg-[#16A34A]" />
              <div className="w-2.5 h-11 rounded-t bg-[#10B981]" />
            </div>
          </div>
        </div>
      </div>

      {/* 8-Tile Feature Grid (4 columns x 2 rows) */}
      <div className="bg-white rounded-3xl p-3 sm:p-5 border border-emerald-100/80 shadow-xs">
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onNavigate(tile.id)}
                className="group flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-[#F3FCF7] transition-colors min-h-[44px]"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#E8F8EE] group-hover:bg-[#D5F3E0] flex items-center justify-center transition-colors">
                  <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-[#0E7449]" />
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-[#0B2545] text-center leading-tight">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Insert Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('new_sale')}
          className="py-2.5 px-3 rounded-2xl bg-[#0E8A44] hover:bg-[#0B7338] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
        >
          <ShoppingCart className="w-4 h-4 shrink-0" />
          <span>+ নতুন বিক্রি</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('new_purchase')}
          className="py-2.5 px-3 rounded-2xl bg-[#0B2545] hover:bg-[#10335F] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>+ নতুন ক্রয়</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('add_product')}
          className="py-2.5 px-3 rounded-2xl bg-white hover:bg-[#F3FCF7] text-[#0B2545] border border-emerald-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
        >
          <Plus className="w-4 h-4 text-[#0E8A44] shrink-0" />
          <span>পণ্য যোগ</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tally')}
          className="py-2.5 px-3 rounded-2xl bg-white hover:bg-[#F3FCF7] text-[#0B2545] border border-emerald-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
        >
          <UserPlus className="w-4 h-4 text-[#0E8A44] shrink-0" />
          <span>কাস্টমার/বাকি</span>
        </button>
      </div>

      {/* Quick Live Snapshot Strip for Desktop & Mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('cashbox')}
          className="bg-white rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between hover:border-emerald-300 transition-colors text-left"
        >
          <div>
            <p className="text-xs text-slate-500 font-medium">বর্তমান ক্যাশ</p>
            <p className="text-lg font-bold text-[#0B2545] tabular-nums">
              {formatBDT(kpis.currentCashPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#E8F8EE] flex items-center justify-center text-[#0E8A44]">
            <Wallet className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="bg-white rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between hover:border-emerald-300 transition-colors text-left"
        >
          <div>
            <p className="text-xs text-slate-500 font-medium">মোট স্টক মূল্য</p>
            <p className="text-lg font-bold text-[#0B2545] tabular-nums">
              {formatBDT(kpis.totalStockValuePaisa, decimalEnabled)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center text-sky-700">
            <Package className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="bg-white rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between hover:border-emerald-300 transition-colors text-left"
        >
          <div>
            <p className="text-xs text-slate-500 font-medium">মাসিক বিক্রি</p>
            <p className="text-lg font-bold text-[#0E8A44] tabular-nums">
              {formatBDT(kpis.periodSalesPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-700">
            <TrendingUp className="w-5 h-5" />
          </div>
        </button>
      </div>
    </div>
  );
}
