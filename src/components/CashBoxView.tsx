import React, { useState } from 'react';
import {
  ShoppingCart,
  Wallet,
  Coins,
  BarChart3,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
  Receipt,
  UserCheck,
} from 'lucide-react';
import { CashPaymentMethod, CashTransaction } from '../types/ledger';
import {
  BusinessKPIs,
  formatBDT,
  formatDescriptionWithTxId,
  isSameLocalDay,
  parseDescriptionAndTxId,
} from '../accounting/ledgerEngine';

interface CashBoxViewProps {
  kpis: BusinessKPIs;
  cashTransactions: CashTransaction[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onQuickCashSale: (amountTaka: number, method: CashPaymentMethod, note: string) => void;
  onQuickCashPurchase: (amountTaka: number, method: CashPaymentMethod, note: string) => void;
  onQuickExpense: (amountTaka: number, categoryName: string, title: string, method: CashPaymentMethod) => void;
  onOwnerCash: (direction: 'in' | 'out', amountTaka: number, method: CashPaymentMethod, note: string) => void;
  onReconcileCash: (actualCashTaka: number) => void;
  onReverseTransaction: (transactionId: string) => void;
  onOpenDetailedReports: () => void;
}

type CashModalKind = 'sale' | 'purchase' | 'expense' | 'owner' | 'reconcile' | null;

export function CashBoxView({
  kpis,
  cashTransactions,
  decimalEnabled,
  isGuest,
  onRequireLogin,
  onQuickCashSale,
  onQuickCashPurchase,
  onQuickExpense,
  onOwnerCash,
  onReconcileCash,
  onReverseTransaction,
  onOpenDetailedReports,
}: CashBoxViewProps) {
  const [modalKind, setModalKind] = useState<CashModalKind>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [txRefId, setTxRefId] = useState('');
  const [method, setMethod] = useState<CashPaymentMethod>('cash');
  const [expenseCategory, setExpenseCategory] = useState('যাতায়াত');
  const [ownerDirection, setOwnerDirection] = useState<'out' | 'in'>('out');
  const [error, setError] = useState('');
  const [selectedTx, setSelectedTx] = useState<CashTransaction | null>(null);

  const todayIso = new Date().toISOString();
  const todayTxs = cashTransactions.filter(
    (t) => !t.isReversed && isSameLocalDay(t.transactionDate, todayIso)
  );
  const displayTxs = todayTxs.length > 0 ? todayTxs : cashTransactions.filter((t) => !t.isReversed).slice(0, 10);

  const formatTimeLabel = (iso: string) => {
    try {
      const date = new Date(iso);
      const timeStr = date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      return isSameLocalDay(iso, todayIso) ? `আজ ${timeStr}` : `${iso.slice(0, 10)} ${timeStr}`;
    } catch {
      return iso.slice(0, 10);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount);
    if (!Number.isFinite(num) || (modalKind !== 'reconcile' && num <= 0) || (modalKind === 'reconcile' && num < 0)) {
      setError('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    if (modalKind !== 'reconcile' && !note.trim()) {
      setError('লেনদেনের বিবরণ লেখা আবশ্যক');
      return;
    }

    try {
      const formattedNote =
        modalKind !== 'reconcile' ? formatDescriptionWithTxId(note, txRefId) : '';
      if (modalKind === 'sale') {
        onQuickCashSale(num, method, formattedNote);
      } else if (modalKind === 'purchase') {
        onQuickCashPurchase(num, method, formattedNote);
      } else if (modalKind === 'expense') {
        onQuickExpense(num, expenseCategory, formattedNote, method);
      } else if (modalKind === 'owner') {
        onOwnerCash(ownerDirection, num, method, formattedNote);
      } else if (modalKind === 'reconcile') {
        onReconcileCash(num);
      }
      setAmount('');
      setNote('');
      setTxRefId('');
      setModalKind(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Dark Navy Summary Card: আজকের সারসংক্ষেপ */}
      <div className="bg-gradient-to-br from-[#072138] via-[#0B2B46] to-[#0D3A58] text-white rounded-3xl p-5 shadow-md">
        <h2 className="text-center text-sm sm:text-base font-bold text-slate-100 mb-4">
          আজকের সারসংক্ষেপ
        </h2>
        <div className="grid grid-cols-3 divide-x divide-white/15 text-center">
          <div className="px-2">
            <div className="w-9 h-9 mx-auto mb-1.5 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200 mb-0.5">আজকের বিক্রি</p>
            <p className="text-sm sm:text-lg font-extrabold tabular-nums">
              {formatBDT(kpis.todaySalesPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="px-2">
            <div className="w-9 h-9 mx-auto mb-1.5 rounded-xl bg-white/10 flex items-center justify-center text-sky-300">
              <Wallet className="w-5 h-5" />
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200 mb-0.5">বর্তমান ক্যাশ</p>
            <p className="text-sm sm:text-lg font-extrabold tabular-nums">
              {formatBDT(kpis.currentCashPaisa, decimalEnabled)}
            </p>
          </div>
          <div className="px-2">
            <div className="w-9 h-9 mx-auto mb-1.5 rounded-xl bg-white/10 flex items-center justify-center text-amber-300">
              <Coins className="w-5 h-5" />
            </div>
            <p className="text-[11px] sm:text-xs text-slate-200 mb-0.5">আজ পেলাম</p>
            <p className="text-sm sm:text-lg font-extrabold tabular-nums">
              {formatBDT(kpis.todayReceivedPaisa, decimalEnabled)}
            </p>
          </div>
        </div>
      </div>

      {/* Transaction Type Grid */}
      <div>
        <h3 className="text-sm sm:text-base font-bold text-[#0B2545] mb-3">
          লেনদেনের ধরন নির্বাচন করুন
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              setError('');
              setNote('');
              setTxRefId('');
              setModalKind('sale');
            }}
            className="bg-[#E5F7EC] hover:bg-[#D4F2E0] rounded-2xl p-4 flex flex-col items-center text-center gap-2 border border-emerald-200/70 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-white text-[#0E8A44] flex items-center justify-center shadow-2xs">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0B2545]">ক্যাশ বেচা</p>
              <p className="text-xs text-slate-600">(Sale)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              setError('');
              setNote('');
              setTxRefId('');
              setModalKind('purchase');
            }}
            className="bg-[#E5EFFB] hover:bg-[#D7E7F8] rounded-2xl p-4 flex flex-col items-center text-center gap-2 border border-sky-200/70 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-white text-[#1565C0] flex items-center justify-center shadow-2xs">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0B2545]">ক্যাশ কেনা</p>
              <p className="text-xs text-slate-600">(Purchase)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              setError('');
              setNote('');
              setTxRefId('');
              setModalKind('expense');
            }}
            className="bg-[#FDEEE1] hover:bg-[#FCE3CD] rounded-2xl p-4 flex flex-col items-center text-center gap-2 border border-amber-200/70 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-white text-[#D97706] flex items-center justify-center shadow-2xs">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0B2545]">খরচ</p>
              <p className="text-xs text-slate-600">(Expense)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              setError('');
              setNote('');
              setTxRefId('');
              setModalKind('owner');
            }}
            className="bg-[#EDE7FB] hover:bg-[#E1D7F8] rounded-2xl p-4 flex flex-col items-center text-center gap-2 border border-purple-200/70 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-white text-[#6D28D9] flex items-center justify-center shadow-2xs">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0B2545]">মালিক দিল</p>
              <p className="text-xs text-slate-600">(Owner Out)</p>
            </div>
          </button>
        </div>
      </div>

      {/* Action Buttons: বিস্তারিত দেখুন & ক্যাশ মেলান */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenDetailedReports}
          className="w-full py-3.5 px-5 rounded-2xl bg-[#0B3052] hover:bg-[#0E3C66] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
        >
          <BarChart3 className="w-5 h-5" />
          <span>বিস্তারিত দেখুন</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              onRequireLogin?.();
              return;
            }
            setError('');
            setAmount(String(Math.round(kpis.currentCashPaisa / 100)));
            setModalKind('reconcile');
          }}
          className="w-full py-3.5 px-5 rounded-2xl bg-[#0E8A44] hover:bg-[#0B7338] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>ক্যাশ মেলান</span>
        </button>
      </div>

      {/* Today's Transactions List */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs">
        <h3 className="text-sm sm:text-base font-bold text-[#0B2545] mb-3">আজকের লেনদেন</h3>
        {displayTxs.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">আজ এখনো কোনো ক্যাশ লেনদেন হয়নি</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayTxs.map((tx) => {
              const isIn = tx.direction === 'in';
              const parsed = parseDescriptionAndTxId(tx.description);
              return (
                <button
                  key={tx.transactionId}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="w-full text-left py-3 flex items-center gap-3 hover:bg-slate-50/80 px-1 rounded-xl transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isIn ? 'bg-[#E5F7EC] text-[#0E8A44]' : 'bg-[#FDECEC] text-[#DC2626]'
                    }`}
                  >
                    {isIn ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0B2545] truncate">
                      {parsed.description || tx.transactionType}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="text-xs text-slate-500">{formatTimeLabel(tx.transactionDate)}</span>
                      {parsed.transactionId && (
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#0B2545] font-mono text-[10px] font-bold">
                          TrxID: {parsed.transactionId}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-sm font-extrabold tabular-nums shrink-0 ${
                      isIn ? 'text-[#0E8A44]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isIn ? '+ ' : ''}
                    {formatBDT(tx.amountPaisa, decimalEnabled)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Cash Entry / Reconcile Modal */}
      {modalKind && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#0B2545]">
                {modalKind === 'sale' && 'ক্যাশ বেচা (Sale)'}
                {modalKind === 'purchase' && 'ক্যাশ কেনা (Purchase)'}
                {modalKind === 'expense' && 'নতুন খরচ যোগ করুন'}
                {modalKind === 'owner' && 'মালিক ক্যাশ লেনদেন'}
                {modalKind === 'reconcile' && 'ক্যাশ মেলান (Reconcile)'}
              </h3>
              <button
                type="button"
                onClick={() => setModalKind(null)}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {modalKind === 'owner' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnerDirection('out')}
                    className={`py-2 rounded-xl text-xs font-bold ${
                      ownerDirection === 'out'
                        ? 'bg-[#6D28D9] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    মালিক নিলেন (Out)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerDirection('in')}
                    className={`py-2 rounded-xl text-xs font-bold ${
                      ownerDirection === 'in'
                        ? 'bg-[#0E8A44] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    মালিক দিলেন (In)
                  </button>
                </div>
              )}

              {modalKind === 'expense' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">খরচের খাত</label>
                  <select
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                  >
                    <option value="দোকান ভাড়া">দোকান ভাড়া (Rent)</option>
                    <option value="বিদ্যুৎ বিল">বিদ্যুৎ বিল (Electricity)</option>
                    <option value="যাতায়াত">যাতায়াত (Transport)</option>
                    <option value="বেতন">কর্মচারী বেতন (Salary)</option>
                    <option value="আপ্যায়ন">খাবার / আপ্যায়ন (Food)</option>
                    <option value="মেরামত">মেরামত (Maintenance)</option>
                    <option value="ইন্টারনেট">ইন্টারনেট ও মোবাইল</option>
                    <option value="অন্যান্য">অন্যান্য</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {modalKind === 'reconcile' ? 'বাস্তব হাতে থাকা ক্যাশ (৳)' : 'টাকার পরিমাণ (৳) *'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="যেমন: 2500"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-[#0E8A44]"
                />
                {modalKind === 'reconcile' && (
                  <p className="text-xs text-slate-500 mt-1">
                    হিসাব অনুযায়ী বর্তমান ক্যাশ: {formatBDT(kpis.currentCashPaisa, decimalEnabled)}
                  </p>
                )}
              </div>

              {modalKind !== 'reconcile' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">মাধ্যম</label>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value as CashPaymentMethod)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                    >
                      <option value="cash">নগদ ক্যাশ</option>
                      <option value="bkash">বিকাশ</option>
                      <option value="nagad">নগদ</option>
                      <option value="bank">ব্যাংক</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">বিবরণ *</label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="লেনদেনের বিবরণ লিখুন"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      ট্রানজেকশন আইডি (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={txRefId}
                      onChange={(e) => setTxRefId(e.target.value)}
                      placeholder="যেমন: বিকাশ/নগদ TrxID বা রসিদ নং"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                    />
                  </div>
                </>
              )}

              {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm hover:bg-[#0B7338] transition-colors"
              >
                নিশ্চিত করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Transaction Detail & Reversal Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-sm max-h-[88dvh] overflow-y-auto rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">লেনদেনের বিবরণ</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const parsed = parseDescriptionAndTxId(selectedTx.description);
              return (
                <div className="bg-slate-50 rounded-2xl p-4 space-y-1.5 text-sm">
                  <p className="font-bold text-[#0B2545]">
                    {parsed.description || selectedTx.transactionType}
                  </p>
                  {parsed.transactionId && (
                    <p className="inline-block px-2 py-0.5 rounded-md bg-slate-200/80 text-[#0B2545] font-mono text-xs font-bold">
                      TrxID: {parsed.transactionId}
                    </p>
                  )}
                  <p className="text-slate-600 tabular-nums">
                    পরিমাণ: {formatBDT(selectedTx.amountPaisa, decimalEnabled)}
                  </p>
                  <p className="text-xs text-slate-500">মাধ্যম: {selectedTx.paymentMethod}</p>
                  <p className="text-xs text-slate-500">সময়: {formatTimeLabel(selectedTx.transactionDate)}</p>
                </div>
              );
            })()}
            <button
              type="button"
              onClick={() => {
                if (isGuest) {
                  setSelectedTx(null);
                  onRequireLogin?.();
                  return;
                }
                onReverseTransaction(selectedTx.transactionId);
                setSelectedTx(null);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 text-rose-700 font-bold text-sm flex items-center justify-center gap-2 hover:bg-rose-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>লেনদেন বাতিল (রিভার্স) করুন</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
