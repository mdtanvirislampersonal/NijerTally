import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Plus,
  Search,
  User,
  Phone,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Archive,
} from 'lucide-react';
import { Customer, LedgerEntry, Supplier } from '../types/ledger';
import {
  formatBDT,
  formatDescriptionWithTxId,
  isPartyOpeningDescriptionRequired,
  parseDescriptionAndTxId,
  resolvePartyOpeningBalanceTaka,
  toPaisa,
} from '../accounting/ledgerEngine';

interface TallyPartiesViewProps {
  customers: Customer[];
  suppliers: Supplier[];
  ledgerEntries: LedgerEntry[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onAddCustomer: (data: {
    name: string;
    phoneNumber: string;
    address: string;
    openingBalanceTaka: number;
    note: string;
    transactionId?: string;
  }) => void;
  onAddSupplier: (data: {
    name: string;
    phoneNumber: string;
    companyName: string;
    openingBalanceTaka: number;
    note: string;
    transactionId?: string;
  }) => void;
  onCustomerCreditSale: (customerId: string, amountTaka: number, note: string) => void;
  onCustomerReceivePayment: (customerId: string, amountTaka: number, method: 'cash' | 'bkash' | 'nagad' | 'bank', note: string) => void;
  onSupplierCreditPurchase: (supplierId: string, amountTaka: number, note: string) => void;
  onSupplierMakePayment: (supplierId: string, amountTaka: number, method: 'cash' | 'bkash' | 'nagad' | 'bank', note: string) => void;
  onArchiveParty: (partyType: 'customer' | 'supplier', partyId: string) => void;
}

export function TallyPartiesView({
  customers,
  suppliers,
  ledgerEntries,
  decimalEnabled,
  isGuest,
  onRequireLogin,
  onAddCustomer,
  onAddSupplier,
  onCustomerCreditSale,
  onCustomerReceivePayment,
  onSupplierCreditPurchase,
  onSupplierMakePayment,
  onArchiveParty,
}: TallyPartiesViewProps) {
  const [activeTab, setActiveTab] = useState<'customer' | 'supplier'>('customer');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);

  // Add party form state
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formExtra, setFormExtra] = useState('');
  const [formOpening, setFormOpening] = useState('');
  const [formBalanceType, setFormBalanceType] = useState<'pabo' | 'dibo' | 'no_due'>('pabo');
  const [formNote, setFormNote] = useState('');
  const [formTxId, setFormTxId] = useState('');
  const [formError, setFormError] = useState('');

  // Party transaction modal state
  const [txMode, setTxMode] = useState<'credit' | 'payment'>('payment');
  const [txAmount, setTxAmount] = useState('');
  const [txMethod, setTxMethod] = useState<'cash' | 'bkash' | 'nagad' | 'bank'>('cash');
  const [txNote, setTxNote] = useState('');
  const [txRefId, setTxRefId] = useState('');
  const [txError, setTxError] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        c.isActive &&
        (c.name.toLowerCase().includes(q) || c.phoneNumber.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        s.isActive &&
        (s.name.toLowerCase().includes(q) || s.phoneNumber.toLowerCase().includes(q))
    );
  }, [suppliers, search]);

  const selectedCustomer =
    activeTab === 'customer' ? customers.find((c) => c.customerId === selectedPartyId) : undefined;
  const selectedSupplier =
    activeTab === 'supplier' ? suppliers.find((s) => s.supplierId === selectedPartyId) : undefined;

  const partyLedger = useMemo(() => {
    if (!selectedPartyId) return [];
    return ledgerEntries.filter((l) => l.partyId === selectedPartyId && !l.isReversed);
  }, [ledgerEntries, selectedPartyId]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) {
      setFormError('নাম লিখুন');
      return;
    }
    if (!formPhone.trim() || formPhone.trim().length < 6) {
      setFormError('সঠিক ফোন নম্বর দিন');
      return;
    }
    const opening =
      formBalanceType === 'no_due' ? 0 : formOpening.trim() ? Number(formOpening) : 0;
    if (!Number.isFinite(opening) || opening < 0) {
      setFormError('টাকার পরিমাণ ০ বা তার বেশি হতে হবে');
      return;
    }
    if (isPartyOpeningDescriptionRequired(formBalanceType, opening) && !formNote.trim()) {
      setFormError('বিবরণ লেখা আবশ্যক');
      return;
    }
    const signedOpening = resolvePartyOpeningBalanceTaka(activeTab, formBalanceType, opening);
    if (activeTab === 'customer') {
      onAddCustomer({
        name: formName.trim(),
        phoneNumber: formPhone.trim(),
        address: formExtra.trim(),
        openingBalanceTaka: signedOpening,
        note: formNote.trim(),
        ...(formTxId.trim() ? { transactionId: formTxId.trim() } : {}),
      });
    } else {
      onAddSupplier({
        name: formName.trim(),
        phoneNumber: formPhone.trim(),
        companyName: formExtra.trim(),
        openingBalanceTaka: signedOpening,
        note: formNote.trim(),
        ...(formTxId.trim() ? { transactionId: formTxId.trim() } : {}),
      });
    }
    setFormName('');
    setFormPhone('');
    setFormExtra('');
    setFormOpening('');
    setFormNote('');
    setFormTxId('');
    setFormBalanceType(activeTab === 'customer' ? 'pabo' : 'dibo');
    setShowAddModal(false);
  };

  const handleTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    setTxError('');
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setTxError('টাকার পরিমাণ ০-এর বেশি হতে হবে');
      return;
    }
    try {
      toPaisa(amt);
    } catch {
      setTxError('অবৈধ টাকার পরিমাণ');
      return;
    }
    if (!txNote.trim()) {
      setTxError('লেনদেনের বিবরণ লেখা আবশ্যক');
      return;
    }
    const formattedNote = formatDescriptionWithTxId(txNote, txRefId);
    try {
      if (activeTab === 'customer' && selectedCustomer) {
        if (txMode === 'credit') {
          onCustomerCreditSale(selectedCustomer.customerId, amt, formattedNote);
        } else {
          onCustomerReceivePayment(selectedCustomer.customerId, amt, txMethod, formattedNote);
        }
      } else if (activeTab === 'supplier' && selectedSupplier) {
        if (txMode === 'credit') {
          onSupplierCreditPurchase(selectedSupplier.supplierId, amt, formattedNote);
        } else {
          onSupplierMakePayment(selectedSupplier.supplierId, amt, txMethod, formattedNote);
        }
      }
      setTxAmount('');
      setTxNote('');
      setTxRefId('');
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  return (
    <div className="space-y-4">
      {/* Segmented Toggle: কাস্টমার | সাপ্লায়ার */}
      <div className="bg-[#EEF4F1] p-1 rounded-full grid grid-cols-2 border border-emerald-100">
        <button
          type="button"
          onClick={() => {
            setActiveTab('customer');
            setSelectedPartyId(null);
          }}
          className={`py-2.5 px-4 rounded-full text-sm font-bold transition-colors whitespace-nowrap ${
            activeTab === 'customer'
              ? 'bg-[#0E8A44] text-white shadow-xs'
              : 'text-[#0B2545] hover:bg-white/60'
          }`}
        >
          কাস্টমার ({filteredCustomers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('supplier');
            setSelectedPartyId(null);
          }}
          className={`py-2.5 px-4 rounded-full text-sm font-bold transition-colors whitespace-nowrap ${
            activeTab === 'supplier'
              ? 'bg-[#0E8A44] text-white shadow-xs'
              : 'text-[#0B2545] hover:bg-white/60'
          }`}
        >
          সাপ্লায়ার ({filteredSuppliers.length})
        </button>
      </div>

      {/* Primary Add CTA */}
      <button
        type="button"
        onClick={() => {
          if (isGuest) {
            onRequireLogin?.();
            return;
          }
          setFormError('');
          setFormNote('');
          setFormTxId('');
          setFormBalanceType(activeTab === 'customer' ? 'pabo' : 'dibo');
          setShowAddModal(true);
        }}
        className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#0B6E3D] to-[#12A150] hover:opacity-95 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
      >
        <Plus className="w-5 h-5" />
        <span>
          {activeTab === 'customer' ? 'নতুন কাস্টমার যোগ করুন' : 'নতুন সাপ্লায়ার যোগ করুন'}
        </span>
      </button>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম বা ফোন নম্বর দিয়ে খুঁজুন..."
          aria-label="নাম বা ফোন নম্বর দিয়ে খুঁজুন"
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm text-[#0B2545] placeholder:text-slate-400 focus:outline-none focus:border-[#0E8A44]"
        />
      </div>

      {/* Party List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {activeTab === 'customer' &&
          filteredCustomers.map((c) => {
            const isZero = c.currentBalancePaisa === 0;
            const isReceivable = c.currentBalancePaisa > 0;
            const statusLabel = isReceivable ? 'পাবো' : 'দিবো';
            return (
              <button
                key={c.customerId}
                type="button"
                onClick={() => {
                  setSelectedPartyId(c.customerId);
                  setTxMode('payment');
                  setTxNote('');
                  setTxRefId('');
                  setTxError('');
                }}
                className="w-full text-left bg-white rounded-2xl p-3.5 border border-slate-200/80 hover:border-emerald-300 shadow-2xs flex items-center gap-3 transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-[#E3F2FD] text-[#1565C0] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-bold text-[#0B2545] truncate">{c.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{c.phoneNumber}</p>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-xl text-right shrink-0 ${
                    isZero
                      ? 'bg-slate-100 text-slate-600'
                      : isReceivable
                      ? 'bg-[#FDECEC] text-[#DC2626] border border-rose-200/80'
                      : 'bg-[#FEF9C3] text-[#A16207] border border-yellow-300/80'
                  }`}
                >
                  {!isZero && (
                    <p className="text-[11px] font-semibold leading-none mb-0.5">{statusLabel}</p>
                  )}
                  <p className="text-xs sm:text-sm font-extrabold tabular-nums">
                    {formatBDT(Math.abs(c.currentBalancePaisa), decimalEnabled)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}

        {activeTab === 'supplier' &&
          filteredSuppliers.map((s) => {
            const isZero = s.currentBalancePaisa === 0;
            const isPayable = s.currentBalancePaisa > 0;
            return (
              <button
                key={s.supplierId}
                type="button"
                onClick={() => {
                  setSelectedPartyId(s.supplierId);
                  setTxMode('payment');
                  setTxNote('');
                  setTxRefId('');
                  setTxError('');
                }}
                className="w-full text-left bg-white rounded-2xl p-3.5 border border-slate-200/80 hover:border-emerald-300 shadow-2xs flex items-center gap-3 transition-all"
              >
                <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-bold text-[#0B2545] truncate">{s.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{s.phoneNumber}</p>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-xl text-right shrink-0 ${
                    isZero
                      ? 'bg-slate-100 text-slate-600'
                      : isPayable
                      ? 'bg-[#FEF9C3] text-[#A16207] border border-yellow-300/80'
                      : 'bg-[#FDECEC] text-[#DC2626] border border-rose-200/80'
                  }`}
                >
                  {!isZero && (
                    <p className="text-[11px] font-semibold leading-none mb-0.5">
                      {isPayable ? 'দিবো' : 'পাবো'}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm font-extrabold tabular-nums">
                    {formatBDT(Math.abs(s.currentBalancePaisa), decimalEnabled)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
      </div>

      {((activeTab === 'customer' && filteredCustomers.length === 0) ||
        (activeTab === 'supplier' && filteredSuppliers.length === 0)) && (
        <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
          <p className="text-sm font-semibold text-slate-500">কোনো তথ্য পাওয়া যায়নি</p>
        </div>
      )}

      {/* Add Customer / Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#0B2545]">
                {activeTab === 'customer' ? 'নতুন কাস্টমার যোগ করুন' : 'নতুন সাপ্লায়ার যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">নাম *</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="যেমন: জামাল উদ্দিন"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">মোবাইল নম্বর *</label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="+88017..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {activeTab === 'customer' ? 'ঠিকানা (ঐচ্ছিক)' : 'প্রতিষ্ঠানের নাম (ঐচ্ছিক)'}
                </label>
                <input
                  type="text"
                  value={formExtra}
                  onChange={(e) => setFormExtra(e.target.value)}
                  placeholder={activeTab === 'customer' ? 'মিরপুর, ঢাকা' : 'মেসার্স এন্টারপ্রাইজ'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  পূর্বের হিসাবের ধরন
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormBalanceType('pabo')}
                    className={`py-2.5 px-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors ${
                      formBalanceType === 'pabo'
                        ? 'bg-[#FDECEC] text-[#DC2626] border-[#DC2626] shadow-2xs'
                        : 'bg-white text-[#0B2545] border-slate-200 hover:bg-rose-50/40'
                    }`}
                  >
                    টাকা পাবো
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormBalanceType('dibo')}
                    className={`py-2.5 px-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors ${
                      formBalanceType === 'dibo'
                        ? 'bg-[#FEF9C3] text-[#A16207] border-[#EAB308] shadow-2xs'
                        : 'bg-white text-[#0B2545] border-slate-200 hover:bg-yellow-50/40'
                    }`}
                  >
                    টাকা দিবো
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormBalanceType('no_due');
                      setFormOpening('');
                    }}
                    className={`py-2.5 px-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors ${
                      formBalanceType === 'no_due'
                        ? 'bg-[#E8F8EE] text-[#0E8A44] border-[#0E8A44] shadow-2xs'
                        : 'bg-white text-[#0B2545] border-slate-200 hover:bg-emerald-50/40'
                    }`}
                  >
                    কোনো বাকি নেই
                  </button>
                </div>
              </div>
              {formBalanceType === 'no_due' ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#F4FBF7] border border-emerald-200 text-xs font-semibold text-[#0E8A44]">
                  পূর্বের কোনো বাকি বা পাওনা নেই — হিসাব ৳ ০ থেকে শুরু হবে।
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {formBalanceType === 'pabo'
                      ? 'টাকার পরিমাণ — পাবো (৳)'
                      : 'টাকার পরিমাণ — দিবো (৳)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formOpening}
                    onChange={(e) => setFormOpening(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                  />
                </div>
              )}
              {(() => {
                const openingVal =
                  formBalanceType === 'no_due' ? 0 : formOpening.trim() ? Number(formOpening) : 0;
                const descRequired = isPartyOpeningDescriptionRequired(
                  formBalanceType,
                  Number.isFinite(openingVal) ? openingVal : 0
                );
                return (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {descRequired ? 'বিবরণ *' : 'বিবরণ (ঐচ্ছিক)'}
                    </label>
                    <input
                      type="text"
                      value={formNote}
                      onChange={(e) => setFormNote(e.target.value)}
                      placeholder={
                        descRequired
                          ? 'যেমন: পূর্বের বাকি / লেনদেনের বিবরণ (আবশ্যক)'
                          : 'কোনো লেনদেন না থাকলে বিবরণ দেওয়া জরুরি নয়'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                    />
                  </div>
                );
              })()}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ট্রানজেকশন আইডি (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={formTxId}
                  onChange={(e) => setFormTxId(e.target.value)}
                  placeholder="যেমন: BKX9821 বা ভাউচার/স্লিপ নং"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
              </div>
              {formError && <p className="text-xs text-rose-600 font-medium">{formError}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm hover:bg-[#0B7338] transition-colors"
              >
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Party Details & Statement Modal */}
      {(selectedCustomer || selectedSupplier) && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#0B2545]">
                  {selectedCustomer?.name || selectedSupplier?.name}
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3.5 h-3.5" />
                  {selectedCustomer?.phoneNumber || selectedSupplier?.phoneNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onRequireLogin?.();
                      return;
                    }
                    const id = selectedCustomer?.customerId || selectedSupplier?.supplierId;
                    if (id) {
                      onArchiveParty(activeTab, id);
                      setSelectedPartyId(null);
                    }
                  }}
                  aria-label="আর্কাইভ করুন"
                  className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100"
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPartyId(null)}
                  aria-label="বন্ধ করুন"
                  className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Balance banner */}
            {(() => {
              const bal =
                selectedCustomer?.currentBalancePaisa ??
                selectedSupplier?.currentBalancePaisa ??
                0;
              const badgeLabel =
                bal === 0
                  ? null
                  : selectedCustomer
                  ? bal > 0
                    ? 'মোট পাবো'
                    : 'মোট দিবো'
                  : bal > 0
                  ? 'মোট দিবো'
                  : 'মোট পাবো';
              return (
                <div className="bg-[#0B2545] text-white rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-300">বর্তমান ব্যালেন্স</p>
                    <p
                      className={`text-2xl font-extrabold tabular-nums ${
                        badgeLabel === 'মোট পাবো'
                          ? 'text-[#F87171]'
                          : badgeLabel === 'মোট দিবো'
                          ? 'text-[#FACC15]'
                          : 'text-white'
                      }`}
                    >
                      {formatBDT(Math.abs(bal), decimalEnabled)}
                    </p>
                  </div>
                  {badgeLabel && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        badgeLabel === 'মোট পাবো'
                          ? 'bg-rose-500/20 text-[#FCA5A5]'
                          : 'bg-yellow-400/20 text-[#FDE047]'
                      }`}
                    >
                      {badgeLabel}
                    </span>
                  )}
                </div>
              );
            })()}

            {/* Transaction Entry Form */}
            <form onSubmit={handleTxSubmit} className="bg-[#F4FBF7] rounded-2xl p-4 border border-emerald-100 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxMode('payment')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                    txMode === 'payment'
                      ? 'bg-[#0E8A44] text-white'
                      : 'bg-white text-[#0B2545] border border-slate-200'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  {activeTab === 'customer' ? 'টাকা পেলাম' : 'টাকা দিলাম'}
                </button>
                <button
                  type="button"
                  onClick={() => setTxMode('credit')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                    txMode === 'credit'
                      ? 'bg-[#0B2545] text-white'
                      : 'bg-white text-[#0B2545] border border-slate-200'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  {activeTab === 'customer' ? 'টাকা দিলাম' : 'বাকি কিনলাম'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="টাকার পরিমাণ (৳)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
                {txMode === 'payment' && (
                  <select
                    value={txMethod}
                    onChange={(e) => setTxMethod(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                  >
                    <option value="cash">নগদ ক্যাশ</option>
                    <option value="bkash">বিকাশ</option>
                    <option value="nagad">নগদ (মোবাইল)</option>
                    <option value="bank">ব্যাংক</option>
                  </select>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  বিবরণ *
                </label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="লেনদেনের বিবরণ (যেমন: পণ্যের নাম বা রসিদ নং)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#0E8A44]"
                />
              </div>
              {txError && <p className="text-xs text-rose-600 font-medium">{txError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-sm hover:bg-[#0B7338] transition-colors"
              >
                হিসাব যোগ করুন
              </button>
            </form>

            {/* Statement History */}
            <div>
              <h4 className="text-xs font-bold text-slate-500 mb-2">লেনদেনের বিবরণী (স্টেটমেন্ট)</h4>
              {(() => {
                const partyNotesRaw = selectedCustomer?.notes || selectedSupplier?.notes;
                const hasOpeningEntry = partyLedger.some(
                  (e) => e.referenceType === 'opening_balance'
                );
                const parsedInitialNote =
                  partyNotesRaw && !hasOpeningEntry
                    ? parseDescriptionAndTxId(partyNotesRaw)
                    : null;

                if (
                  partyLedger.length === 0 &&
                  !parsedInitialNote?.description &&
                  !parsedInitialNote?.transactionId
                ) {
                  return (
                    <p className="text-xs text-slate-400 py-3 text-center">
                      সাম্প্রতিক কোনো লেজার এন্ট্রি নেই
                    </p>
                  );
                }

                return (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                    {partyLedger.map((entry) => {
                      const parsed = parseDescriptionAndTxId(entry.description);
                      return (
                        <div
                          key={entry.entryId}
                          className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#0B2545] break-words">
                              {parsed.description || entry.transactionType}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="text-slate-400">{entry.transactionDate.slice(0, 10)}</span>
                              {parsed.transactionId && (
                                <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 text-[#0B2545] font-mono text-[10px] font-bold">
                                  TrxID: {parsed.transactionId}
                                </span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`font-bold tabular-nums shrink-0 ${
                              entry.balanceEffectPaisa > 0 ? 'text-rose-600' : 'text-[#0E8A44]'
                            }`}
                          >
                            {entry.balanceEffectPaisa > 0 ? '+' : '-'}{' '}
                            {formatBDT(
                              Math.abs(entry.debitPaisa || entry.creditPaisa),
                              decimalEnabled
                            )}
                          </span>
                        </div>
                      );
                    })}
                    {parsedInitialNote && (parsedInitialNote.description || parsedInitialNote.transactionId) && (
                      <div className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#0B2545] break-words">
                            {parsedInitialNote.description || 'খাতা খোলা হয়েছে'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="text-slate-400">
                              {(selectedCustomer?.createdAt || selectedSupplier?.createdAt || '').slice(0, 10)}
                            </span>
                            {parsedInitialNote.transactionId && (
                              <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 text-[#0B2545] font-mono text-[10px] font-bold">
                                TrxID: {parsedInitialNote.transactionId}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-bold tabular-nums shrink-0 text-slate-600">
                          {formatBDT(0, decimalEnabled)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
