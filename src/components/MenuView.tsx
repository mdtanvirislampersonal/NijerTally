import {
  Crown,
  ShoppingCart,
  Receipt,
  BookOpen,
  Wallet,
  BarChart3,
  CloudUpload,
  Megaphone,
  ChevronRight,
} from 'lucide-react';
import { Business } from '../types/ledger';

export type MenuTarget =
  | 'sales_purchases'
  | 'expenses'
  | 'tally'
  | 'cashbox'
  | 'reports'
  | 'backup'
  | 'profile'
  | 'subscription';

interface MenuViewProps {
  business: Business;
  onSelect: (target: MenuTarget) => void;
}

export function MenuView({ business, onSelect }: MenuViewProps) {
  const mainSections: { id: MenuTarget; label: string; icon: typeof ShoppingCart; color: string }[] = [
    { id: 'sales_purchases', label: 'বেচা কেনা হিসাব', icon: ShoppingCart, color: 'bg-blue-50 text-[#1D4ED8]' },
    { id: 'expenses', label: 'খরচের হিসাব', icon: Receipt, color: 'bg-purple-50 text-[#7C3AED]' },
    { id: 'tally', label: 'বাকি হিসাব', icon: BookOpen, color: 'bg-emerald-50 text-[#0E8A44]' },
    { id: 'cashbox', label: 'ক্যাশ হিসাব', icon: Wallet, color: 'bg-teal-50 text-[#0F766E]' },
    { id: 'reports', label: 'মালিকের রিপোর্ট', icon: BarChart3, color: 'bg-sky-50 text-[#0369A1]' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Sections */}
      <div className="lg:col-span-7">
        <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545] mb-2.5">
          প্রধান সেকশনসমূহ
        </h3>
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs divide-y divide-slate-100 overflow-hidden">
          {mainSections.map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelect(sec.id)}
                className="w-full text-left px-4 py-3.5 flex items-center gap-3.5 hover:bg-[#F4FBF7] transition-colors"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${sec.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="flex-1 text-sm sm:text-base font-bold text-[#0B2545]">
                  {sec.label}
                </span>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Right column on desktop: Gold Trial Card + Other Options */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-[#FDF8E6] border border-amber-200 rounded-3xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center gap-3.5 mb-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#F5B731]/20 flex items-center justify-center shrink-0">
              <Crown className="w-7 h-7 text-[#D99B16]" />
            </div>
            <div>
              <p className="text-base font-extrabold text-[#0B2545]">নিজের ট্যালি গোল্ড ট্রায়াল</p>
              <p className="text-sm font-bold text-[#0E8A44]">
                বাকি: {business.trialDaysRemaining} দিন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect('subscription')}
            className="w-full py-3 rounded-full bg-[#F5C524] hover:bg-[#EAB614] text-[#0B2545] font-extrabold text-sm shadow-xs transition-colors"
          >
            এখনই আপগ্রেড করুন
          </button>
        </div>

        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545] mb-2.5">
            অন্যান্য অপশন
          </h3>
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs divide-y divide-slate-100 overflow-hidden">
            <button
              type="button"
              onClick={() => onSelect('backup')}
              className="w-full text-left px-4 py-3.5 flex items-center gap-3.5 hover:bg-[#F4FBF7] transition-colors"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#1565C0] flex items-center justify-center shrink-0">
                <CloudUpload className="w-5 h-5" />
              </div>
              <span className="flex-1 text-sm sm:text-base font-bold text-[#0B2545]">
                ডাটা ব্যাকআপ
              </span>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onSelect('profile')}
              className="w-full text-left px-4 py-3.5 flex items-center gap-3.5 hover:bg-[#F4FBF7] transition-colors"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <span className="flex-1 text-sm sm:text-base font-bold text-[#0B2545]">
                অ্যাপ নিয়ে বলুন
              </span>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
