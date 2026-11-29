import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudUpload,
  Crown,
  Download,
  FileText,
  Lock,
  LogIn,
  Pin,
  Plus,
  QrCode,
  Send,
  ShieldAlert,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppNotification,
  BackupRecord,
  Business,
  BusinessNote,
  BusinessWorkspaceData,
  Customer,
  Expense,
  GroupReminder,
  PaymentMethod,
  Product,
  Purchase,
  Sale,
  SubscriptionPlanId,
  Supplier,
} from '../types/ledger';
import {
  formatBDT,
  formatDescriptionWithTxId,
  generateReportCsv,
  parseDescriptionAndTxId,
} from '../accounting/ledgerEngine';
import { getRoleLabelBn, resolveUserRoleInWorkspace } from '../accounting/accessControl';
import { hashPin } from '../firebase/auth';

/* 0. Login Required Modal (Guest View Guard) */
export function LoginRequiredModal({
  onGoogleLogin,
  onClose,
  loadingAuth,
}: {
  onGoogleLogin: () => void;
  onClose: () => void;
  loadingAuth?: boolean;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-required-title"
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-6 shadow-2xl space-y-4 text-center">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h3 id="login-required-title" className="text-lg font-extrabold text-[#0B2545]">
            প্রথমে গুগল দিয়ে লগইন করুন
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            গেস্ট ভিউতে কোনো ডাটা যোগ, পরিবর্তন বা সংরক্ষণ করা যাবে না। অটো ক্লাউড সিঙ্ক ও
            অ্যাডমিন/স্টাফ অ্যাক্সেস পেতে গুগল দিয়ে লগইন করুন।
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onGoogleLogin}
            disabled={loadingAuth}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#0E8A44] hover:bg-[#0B7338] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{loadingAuth ? 'লগইন হচ্ছে...' : 'গুগল দিয়ে লগইন করুন'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#0B2545] font-bold text-xs"
          >
            গেস্ট ভিউয়ে থাকুন
          </button>
        </div>
      </div>
    </div>
  );
}

/* 1. Multi-Business Switcher & Creator Modal */
export function MultiBusinessModal({
  workspaces,
  activeBusinessId,
  currentUid,
  isGuest,
  onRequireLogin,
  onSelectBusiness,
  onCreateBusiness,
  onClose,
}: {
  workspaces: Record<string, BusinessWorkspaceData>;
  activeBusinessId: string;
  currentUid: string;
  isGuest: boolean;
  onRequireLogin: () => void;
  onSelectBusiness: (id: string) => void;
  onCreateBusiness: (input: {
    businessName: string;
    businessType: string;
    ownerPhone: string;
    address: string;
    openingCashTaka: number;
  }) => void;
  onClose: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('ইলেকট্রনিক্স / মুদি দোকান');
  const [phone, setPhone] = useState('+8801610032562');
  const [address, setAddress] = useState('ঢাকা');
  const [openingCash, setOpeningCash] = useState('0');

  const workspaceList = Object.values(workspaces);

  return (
    <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0B2545]">মাল্টি ব্যবসা পরিচালনা</h3>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {workspaceList.map((ws) => {
            const b: Business = ws.business;
            const active = b.businessId === activeBusinessId;
            const role = isGuest
              ? undefined
              : resolveUserRoleInWorkspace(currentUid, b.ownerId, ws.members);
            return (
              <button
                key={b.businessId}
                type="button"
                onClick={() => {
                  onSelectBusiness(b.businessId);
                  onClose();
                }}
                className={`w-full text-left p-3.5 rounded-2xl border flex items-center gap-3 transition-colors ${
                  active ? 'bg-[#EBF9F1] border-[#0E8A44]' : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#0B2545] text-white flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#0B2545] truncate">{b.businessName}</p>
                    {!isGuest && role && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#0B2545] text-[10px] font-bold shrink-0">
                        {getRoleLabelBn(role)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">{b.businessType}</p>
                </div>
                {active && <Check className="w-5 h-5 text-[#0E8A44] shrink-0" />}
              </button>
            );
          })}
        </div>

        {!showCreate ? (
          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onClose();
                onRequireLogin();
                return;
              }
              setShowCreate(true);
            }}
            className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন ব্যবসা যোগ করুন</span>
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isGuest) {
                onClose();
                onRequireLogin();
                return;
              }
              if (!name.trim()) return;
              onCreateBusiness({
                businessName: name.trim(),
                businessType: type.trim(),
                ownerPhone: phone.trim(),
                address: address.trim(),
                openingCashTaka: Number(openingCash || 0),
              });
              onClose();
            }}
            className="bg-[#F4FBF7] p-4 rounded-2xl border border-emerald-100 space-y-2.5"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="নতুন দোকানের নাম *"
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={type}
              onChange={(e) => setType(e.target.value)}
              placeholder="ব্যবসার ধরন"
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="ফোন"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm"
              />
              <input
                type="number"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="প্রাথমিক ক্যাশ (৳)"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0B2545] text-white font-bold text-sm">
              তৈরি করুন ও চালু করুন
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* 2. Business Notes View */
export function NotesView({
  notes,
  isGuest,
  onRequireLogin,
  onAddNote,
  onTogglePin,
  onDeleteNote,
}: {
  notes: BusinessNote[];
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onAddNote: (title: string, content: string) => void;
  onTogglePin: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isGuest) {
            onRequireLogin?.();
            return;
          }
          if (!title.trim() || !content.trim()) return;
          onAddNote(title.trim(), content.trim());
          setTitle('');
          setContent('');
        }}
        className="bg-white rounded-3xl p-4 border border-slate-200 space-y-2.5"
      >
        <h3 className="text-sm font-bold text-[#0B2545]">নতুন ব্যবসার নোট লিখুন</h3>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="শিরোনাম"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
        />
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="বিস্তারিত নোট..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
        />
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-xs">
          নোট সংরক্ষণ করুন
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[...notes]
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
          .map((n) => (
            <div key={n.noteId} className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0E8A44]" />
                  <h4 className="font-bold text-sm text-[#0B2545]">{n.title}</h4>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isGuest) {
                        onRequireLogin?.();
                        return;
                      }
                      onTogglePin(n.noteId);
                    }}
                    aria-label="পিন করুন"
                    className={`p-1.5 rounded-lg ${n.isPinned ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isGuest) {
                        onRequireLogin?.();
                        return;
                      }
                      onDeleteNote(n.noteId);
                    }}
                    aria-label="মুছে ফেলুন"
                    className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
            </div>
          ))}
      </div>
    </div>
  );
}

/* 3. Group Due Reminders View */
export function RemindersView({
  customers,
  reminders,
  decimalEnabled,
  isGuest,
  onRequireLogin,
  onCreateReminder,
}: {
  customers: Customer[];
  reminders: GroupReminder[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onCreateReminder: (title: string, message: string, customerIds: string[]) => void;
}) {
  const dueCustomers = customers.filter((c) => c.isActive && c.currentBalancePaisa > 0);
  const [selectedIds, setSelectedIds] = useState<string[]>(dueCustomers.map((c) => c.customerId));
  const [message, setMessage] = useState(
    'প্রিয় গ্রাহক, আপনার বকেয়া হিসাব দ্রুত পরিশোধ করার জন্য অনুরোধ করা হলো।'
  );
  const [notice, setNotice] = useState('');

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl p-4 border border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-[#0B2545]">গ্রুপ তাগাদা ক্যাম্পেইন তৈরি করুন</h3>
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
        />
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {dueCustomers.map((c) => (
            <label key={c.customerId} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 cursor-pointer text-xs">
              <span className="flex items-center gap-2 font-bold text-[#0B2545]">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(c.customerId)}
                  onChange={() => toggle(c.customerId)}
                  className="w-4 h-4 accent-[#0E8A44]"
                />
                {c.name} ({c.phoneNumber})
              </span>
              <span className="font-bold text-[#0E8A44] tabular-nums">
                {formatBDT(c.currentBalancePaisa, decimalEnabled)}
              </span>
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              onRequireLogin?.();
              return;
            }
            if (selectedIds.length === 0) return;
            onCreateReminder('বাকি আদায় তাগাদা', message, selectedIds);
            setNotice('তাগাদা ক্যাম্পেইন সংরক্ষিত হয়েছে (এসএমএস গেটওয়ে কনফিগার করলে স্বয়ংক্রিয়ভাবে পাঠানো যাবে)।');
          }}
          className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" />
          <span>তাগাদা সংরক্ষণ করুন ({selectedIds.length} জন)</span>
        </button>
        {notice && <p className="text-xs text-[#0E8A44] font-semibold">{notice}</p>}
      </div>

      <div className="bg-white rounded-3xl p-4 border border-slate-200 space-y-2">
        <h4 className="text-xs font-bold text-slate-500">তাগাদা ইতিহাস</h4>
        {reminders.map((r) => (
          <div key={r.reminderId} className="p-3 rounded-xl bg-slate-50 text-xs flex justify-between items-center">
            <div>
              <p className="font-bold text-[#0B2545]">{r.title}</p>
              <p className="text-slate-500">{r.message}</p>
            </div>
            <span className="font-bold text-[#0B2545]">{r.totalRecipients} জন</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 4. Tally Pay & Business QR View */
export function TallyPayQrView({ business }: { business: Business }) {
  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200 text-center space-y-4 max-w-md mx-auto">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EBF9F1] text-[#0E8A44] text-xs font-bold">
        <QrCode className="w-4 h-4" />
        <span>ট্যালি পে — ডিজিটাল পেমেন্ট</span>
      </div>
      <h3 className="text-xl font-extrabold text-[#0B2545]">{business.businessName}</h3>
      <p className="text-xs text-slate-500">{business.ownerPhone} · {business.address}</p>

      {/* Deterministic crisp SVG QR matrix */}
      <div className="mx-auto w-48 h-48 p-3 rounded-2xl border-2 border-[#0B2545] bg-white flex items-center justify-center">
        <svg viewBox="0 0 21 21" className="w-full h-full" aria-label="Business QR Code">
          <rect width="21" height="21" fill="#fff" />
          <path d="M1,1 h6 v6 h-6 z M2,2 v4 h4 v-4 z M3,3 h2 v2 h-2 z" fill="#0B2545" />
          <path d="M14,1 h6 v6 h-6 z M15,2 v4 h4 v-4 z M16,3 h2 v2 h-2 z" fill="#0B2545" />
          <path d="M1,14 h6 v6 h-6 z M2,15 v4 h4 v-4 z M3,16 h2 v2 h-2 z" fill="#0B2545" />
          <path d="M9,2 h2 v2 h-2 z M9,6 h3 v2 h-3 z M8,9 h5 v3 h-5 z M14,10 h2 v2 h-2 z M10,14 h3 v2 h-3 z M15,15 h4 v4 h-4 z M11,17 h2 v2 h-2 z" fill="#0E8A44" />
        </svg>
      </div>
      <p className="text-xs text-slate-600">
        কাস্টমারকে পেমেন্ট করতে এই কিউআর কোডটি স্ক্যান করতে বলুন।
      </p>
    </div>
  );
}

/* 5. Cloud Backup, Export & Duplicate-Safe Restore */
export function BackupRestoreView({
  workspace,
  backups,
  isGuest,
  onRequireLogin,
  onCreateManualBackup,
  onRestoreBackupJson,
}: {
  workspace: BusinessWorkspaceData;
  backups: BackupRecord[];
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onCreateManualBackup: () => void;
  onRestoreBackupJson: (jsonText: string) => string;
}) {
  const [statusMsg, setStatusMsg] = useState('');

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NijerTally_Backup_${workspace.business.businessId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    const blob = new Blob([generateReportCsv(workspace)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NijerTally_Ledger_${workspace.business.businessId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EBF9F1] text-[#0E8A44] flex items-center justify-center">
            <CloudUpload className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0B2545]">ডাটা ব্যাকআপ ও এক্সপোর্ট</h3>
            <p className="text-xs text-slate-500">
              সর্বশেষ ব্যাকআপ: {backups[0]?.createdAt.slice(0, 10) || 'আজ'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              onCreateManualBackup();
              setStatusMsg('নতুন ব্যাকআপ সফলভাবে সংরক্ষিত হয়েছে।');
            }}
            className="py-2.5 px-4 rounded-xl bg-[#0E8A44] text-white font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <CloudUpload className="w-4 h-4" />
            <span>এখনই ব্যাকআপ নিন</span>
          </button>
          <button
            type="button"
            onClick={downloadJson}
            className="py-2.5 px-4 rounded-xl bg-[#0B2545] text-white font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>JSON ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="py-2.5 px-4 rounded-xl bg-slate-100 text-[#0B2545] font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>CSV ডাউনলোড</span>
          </button>
        </div>

        <label
          onClick={(e) => {
            if (isGuest) {
              e.preventDefault();
              onRequireLogin?.();
            }
          }}
          className="block p-3.5 rounded-2xl border-2 border-dashed border-emerald-200 bg-[#F4FBF7] text-center cursor-pointer hover:border-[#0E8A44]"
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0B2545]">
            <Upload className="w-4 h-4 text-[#0E8A44]" />
            <span>JSON ব্যাকআপ ফাইল থেকে ডুপ্লিকেট-মুক্ত রিস্টোর করুন</span>
          </span>
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              if (isGuest) {
                onRequireLogin?.();
                return;
              }
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => setStatusMsg(onRestoreBackupJson(txt)));
            }}
          />
        </label>

        {statusMsg && <p className="text-xs font-semibold text-[#0E8A44]">{statusMsg}</p>}
      </div>

      <div className="bg-white rounded-3xl p-4 border border-slate-200 space-y-2">
        <h4 className="text-xs font-bold text-slate-500">ব্যাকআপ হিস্ট্রি</h4>
        {backups.map((b) => (
          <div key={b.backupId} className="flex justify-between items-center p-2.5 rounded-xl bg-slate-50 text-xs">
            <span className="font-bold text-[#0B2545]">
              {b.backupType === 'manual' ? 'ম্যানুয়াল ব্যাকআপ' : 'অটো ব্যাকআপ'} ({b.recordCount} রেকর্ড)
            </span>
            <span className="text-slate-500">{b.createdAt.slice(0, 10)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 6. Sales & Purchases & Expenses Ledger Views */
export function SalesPurchasesView({
  sales,
  purchases,
  products,
  customers,
  suppliers,
  decimalEnabled,
  isGuest,
  initialSubTab = 'sales',
  autoOpenAddNonce,
  onAutoOpenConsumed,
  onRequireLogin,
  onAddSale,
  onAddPurchase,
}: {
  sales: Sale[];
  purchases: Purchase[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  initialSubTab?: 'sales' | 'purchases';
  autoOpenAddNonce?: number;
  onAutoOpenConsumed?: () => void;
  onRequireLogin?: () => void;
  onAddSale: (input: {
    productId?: string;
    quantity?: number;
    customerId?: string;
    totalTaka: number;
    paidTaka: number;
    quickCostTaka?: number;
    paymentMethod: PaymentMethod;
    note: string;
  }) => void;
  onAddPurchase: (input: {
    productId?: string;
    quantity?: number;
    unitCostTaka?: number;
    supplierId?: string;
    totalTaka: number;
    paidTaka: number;
    paymentMethod: PaymentMethod;
    note: string;
  }) => void;
}) {
  const [subTab, setSubTab] = useState<'sales' | 'purchases'>(initialSubTab);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [partyId, setPartyId] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [quickCost, setQuickCost] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [txRefId, setTxRefId] = useState('');
  const [formErr, setFormErr] = useState('');

  const activeProducts = products.filter((p) => p.isActive);
  const activeCustomers = customers.filter((c) => c.isActive);
  const activeSuppliers = suppliers.filter((s) => s.isActive);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const openEntryModal = (kind: 'sales' | 'purchases') => {
    if (isGuest) {
      onRequireLogin?.();
      return;
    }
    setSubTab(kind);
    setSelectedProductId('');
    setQuantity('1');
    setPartyId('');
    setTotalAmount('');
    setPaidAmount('');
    setQuickCost('');
    setPayMethod('cash');
    setNote('');
    setTxRefId('');
    setFormErr('');
    setShowAddModal(true);
  };

  useEffect(() => {
    if (autoOpenAddNonce && autoOpenAddNonce > 0) {
      openEntryModal(initialSubTab);
      onAutoOpenConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAddNonce]);

  const handleProductChange = (prodId: string, qtyStr: string) => {
    setSelectedProductId(prodId);
    const prod = activeProducts.find((p) => p.productId === prodId);
    const qty = Math.max(0, Number(qtyStr || 0));
    if (prod && qty > 0) {
      const unitPaisa = subTab === 'sales' ? prod.sellingPricePaisa : prod.purchasePricePaisa;
      const calc = Math.round((unitPaisa / 100) * qty * 100) / 100;
      setTotalAmount(String(calc));
      if (payMethod !== 'credit') {
        setPaidAmount(String(calc));
      }
    }
  };

  const handleQuantityChange = (qtyStr: string) => {
    setQuantity(qtyStr);
    if (selectedProductId) {
      const prod = activeProducts.find((p) => p.productId === selectedProductId);
      const qty = Math.max(0, Number(qtyStr || 0));
      if (prod && qty > 0) {
        const unitPaisa = subTab === 'sales' ? prod.sellingPricePaisa : prod.purchasePricePaisa;
        const calc = Math.round((unitPaisa / 100) * qty * 100) / 100;
        setTotalAmount(String(calc));
        if (payMethod !== 'credit') {
          setPaidAmount(String(calc));
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    const total = Number(totalAmount);
    const paid =
      payMethod === 'credit'
        ? 0
        : paidAmount.trim() === ''
        ? 0
        : Number(paidAmount);
    const qty = Number(quantity || 1);
    const parsedQuickCost =
      subTab === 'sales' && !selectedProductId && quickCost.trim() !== ''
        ? Number(quickCost)
        : undefined;

    if (!Number.isFinite(total) || total <= 0) {
      setFormErr('মোট টাকার পরিমাণ ০-এর বেশি হতে হবে');
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setFormErr('পরিশোধিত টাকা ০ থেকে মোট টাকার মধ্যে হতে হবে');
      return;
    }
    if (
      parsedQuickCost !== undefined &&
      (!Number.isFinite(parsedQuickCost) || parsedQuickCost < 0)
    ) {
      setFormErr('পণ্যের ক্রয়মূল্য ০ বা তার বেশি হতে হবে');
      return;
    }
    if (selectedProductId && (!Number.isFinite(qty) || qty <= 0)) {
      setFormErr('পণ্যের সঠিক পরিমাণ লিখুন');
      return;
    }
    if (total - paid > 0 && !partyId) {
      setFormErr(
        subTab === 'sales'
          ? 'বাকি বিক্রির জন্য কাস্টমার নির্বাচন করুন'
          : 'বাকি ক্রয়ের জন্য সাপ্লায়ার নির্বাচন করুন'
      );
      return;
    }

    if (!note.trim()) {
      setFormErr('লেনদেনের বিবরণ লেখা আবশ্যক');
      return;
    }

    const formattedNote = formatDescriptionWithTxId(note, txRefId);

    try {
      if (subTab === 'sales') {
        onAddSale({
          ...(selectedProductId ? { productId: selectedProductId, quantity: qty } : {}),
          ...(partyId ? { customerId: partyId } : {}),
          totalTaka: total,
          paidTaka: paid,
          ...(parsedQuickCost !== undefined ? { quickCostTaka: parsedQuickCost } : {}),
          paymentMethod: payMethod,
          note: formattedNote,
        });
      } else {
        onAddPurchase({
          ...(selectedProductId ? { productId: selectedProductId, quantity: qty, unitCostTaka: total / qty } : {}),
          ...(partyId ? { supplierId: partyId } : {}),
          totalTaka: total,
          paidTaka: paid,
          paymentMethod: payMethod,
          note: formattedNote,
        });
      }
      setShowAddModal(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  const totalNum = Number(totalAmount || 0);
  const livePaidNum =
    payMethod === 'credit'
      ? 0
      : paidAmount.trim() === ''
      ? 0
      : Number(paidAmount);
  const liveDuePaisa =
    Number.isFinite(totalNum) && Number.isFinite(livePaidNum) && totalNum > livePaidNum
      ? Math.round((totalNum - livePaidNum) * 100)
      : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 bg-[#EEF4F1] p-1 rounded-full">
        <button
          type="button"
          onClick={() => setSubTab('sales')}
          className={`py-2 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'sales' ? 'bg-[#0E8A44] text-white' : 'text-[#0B2545]'
          }`}
        >
          বিক্রি হিসাব ({sales.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('purchases')}
          className={`py-2 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'purchases' ? 'bg-[#0E8A44] text-white' : 'text-[#0B2545]'
          }`}
        >
          ক্রয় হিসাব ({purchases.length})
        </button>
      </div>

      {/* Primary Add Sale / Add Purchase CTA */}
      <button
        type="button"
        onClick={() => openEntryModal(subTab)}
        className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#0B6E3D] to-[#12A150] hover:opacity-95 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition-all"
      >
        <Plus className="w-5 h-5" />
        <span>
          {subTab === 'sales' ? 'নতুন বিক্রি যোগ করুন' : 'নতুন ক্রয় যোগ করুন'}
        </span>
      </button>

      <div className="space-y-2.5">
        {subTab === 'sales' &&
          sales.map((s) => {
            const parsed = parseDescriptionAndTxId(s.note);
            return (
              <div key={s.saleId} className="bg-white rounded-2xl p-3.5 border border-slate-200 flex justify-between items-center gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#0B2545] truncate">
                    #{s.invoiceNumber} {s.customerName ? `· ${s.customerName}` : ''}
                  </p>
                  {parsed.description && (
                    <p className="text-slate-600 truncate mt-0.5">{parsed.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="text-slate-500">{s.saleDate.slice(0, 10)} · {s.paymentMethod}</span>
                    {parsed.transactionId && (
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#0B2545] font-mono text-[10px] font-bold">
                        TrxID: {parsed.transactionId}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-extrabold text-sm text-[#0E8A44] tabular-nums">
                    {formatBDT(s.totalAmountPaisa, decimalEnabled)}
                  </p>
                  {s.dueAmountPaisa > 0 && (
                    <p className="text-rose-600 font-semibold tabular-nums">
                      বাকি: {formatBDT(s.dueAmountPaisa, decimalEnabled)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

        {subTab === 'sales' && sales.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
            <p className="text-sm font-semibold text-slate-500">এখনো কোনো বিক্রি রেকর্ড নেই</p>
          </div>
        )}

        {subTab === 'purchases' &&
          purchases.map((p) => {
            const parsed = parseDescriptionAndTxId(p.note);
            return (
              <div key={p.purchaseId} className="bg-white rounded-2xl p-3.5 border border-slate-200 flex justify-between items-center gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#0B2545] truncate">
                    #{p.invoiceNumber} {p.supplierName ? `· ${p.supplierName}` : ''}
                  </p>
                  {parsed.description && (
                    <p className="text-slate-600 truncate mt-0.5">{parsed.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="text-slate-500">{p.purchaseDate.slice(0, 10)} · {p.paymentMethod}</span>
                    {parsed.transactionId && (
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#0B2545] font-mono text-[10px] font-bold">
                        TrxID: {parsed.transactionId}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-extrabold text-sm text-[#0B2545] tabular-nums">
                    {formatBDT(p.totalAmountPaisa, decimalEnabled)}
                  </p>
                  {p.dueAmountPaisa > 0 && (
                    <p className="text-rose-600 font-semibold tabular-nums">
                      বাকি: {formatBDT(p.dueAmountPaisa, decimalEnabled)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

        {subTab === 'purchases' && purchases.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
            <p className="text-sm font-semibold text-slate-500">এখনো কোনো ক্রয় রেকর্ড নেই</p>
          </div>
        )}
      </div>

      {/* Add Sale / Purchase Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0B2545]">
                {subTab === 'sales' ? 'নতুন বিক্রি যোগ করুন' : 'নতুন ক্রয় যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="বন্ধ করুন"
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  পণ্য নির্বাচন করুন (ঐচ্ছিক)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value, quantity)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">পণ্য ছাড়া সরাসরি টাকা লিখুন</option>
                  {activeProducts.map((prod) => (
                    <option key={prod.productId} value={prod.productId}>
                      {prod.productName} (স্টক: {prod.currentStock} ·{' '}
                      {formatBDT(
                        subTab === 'sales' ? prod.sellingPricePaisa : prod.purchasePricePaisa,
                        decimalEnabled
                      )}
                      )
                    </option>
                  ))}
                </select>
              </div>

              {selectedProductId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">পরিমাণ</label>
                  <input
                    type="number"
                    step="0.01"
                    value={quantity}
                    onChange={(e) => handleQuantityChange(e.target.value)}
                    placeholder="1"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {subTab === 'sales' ? 'কাস্টমার (ঐচ্ছিক)' : 'সাপ্লায়ার (ঐচ্ছিক)'}
                </label>
                <select
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">সাধারণ / নগদ</option>
                  {subTab === 'sales'
                    ? activeCustomers.map((c) => (
                        <option key={c.customerId} value={c.customerId}>
                          {c.name} ({c.phoneNumber})
                        </option>
                      ))
                    : activeSuppliers.map((s) => (
                        <option key={s.supplierId} value={s.supplierId}>
                          {s.name} ({s.phoneNumber})
                        </option>
                      ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">মোট টাকা (৳) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={totalAmount}
                    onChange={(e) => {
                      setTotalAmount(e.target.value);
                      if (payMethod !== 'credit') setPaidAmount(e.target.value);
                    }}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">পরিশোধের মাধ্যম</label>
                  <select
                    value={payMethod}
                    onChange={(e) => {
                      const next = e.target.value as PaymentMethod;
                      setPayMethod(next);
                      if (next === 'credit') {
                        setPaidAmount('0');
                      } else if (totalAmount) {
                        setPaidAmount(totalAmount);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="cash">নগদ ক্যাশ</option>
                    <option value="bkash">বিকাশ</option>
                    <option value="nagad">নগদ (মোবাইল)</option>
                    <option value="bank">ব্যাংক</option>
                    <option value="credit">পুরোটাই বাকি</option>
                  </select>
                </div>
              </div>

              {payMethod !== 'credit' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    নগদ/জমা টাকা (৳) — বাকি থাকলে কম লিখুন বা ০ দিন
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}

              {liveDuePaisa > 0 && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-[#0B2545] flex items-center justify-between">
                  <span>বাকি থাকবে ({subTab === 'sales' ? 'পাবো' : 'দিবো'})</span>
                  <span className="tabular-nums text-rose-600">
                    {formatBDT(liveDuePaisa, decimalEnabled)}
                  </span>
                </div>
              )}

              {subTab === 'sales' && !selectedProductId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    পণ্যের ক্রয়মূল্য (ঐচ্ছিক ৳ — সঠিক লাভ হিসাবের জন্য)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={quickCost}
                    onChange={(e) => setQuickCost(e.target.value)}
                    placeholder="ফাঁকা রাখলে আনুমানিক ৮০% ক্রয়মূল্য ধরা হবে"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    স্টক থেকে পণ্য সিলেক্ট করলে ক্রয়মূল্য স্বয়ংক্রিয়ভাবে হিসাব হয়।
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">বিবরণ *</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="লেনদেনের বিবরণ লিখুন"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {formErr && <p className="text-xs text-rose-600 font-medium">{formErr}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0E8A44] text-white font-bold text-sm hover:bg-[#0B7338]"
              >
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExpensesListView({
  expenses,
  decimalEnabled,
  isGuest,
  onRequireLogin,
  onAddExpense,
}: {
  expenses: Expense[];
  decimalEnabled: boolean;
  isGuest?: boolean;
  onRequireLogin?: () => void;
  onAddExpense: (title: string, categoryName: string, amountTaka: number, transactionId?: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState('দোকান ভাড়া');
  const [amt, setAmt] = useState('');
  const [txRefId, setTxRefId] = useState('');
  const [err, setErr] = useState('');

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isGuest) {
            onRequireLogin?.();
            return;
          }
          setErr('');
          if (!title.trim()) {
            setErr('খরচের বিবরণ লেখা আবশ্যক');
            return;
          }
          const num = Number(amt);
          if (!Number.isFinite(num) || num <= 0) {
            setErr('সঠিক টাকার পরিমাণ লিখুন');
            return;
          }
          onAddExpense(title.trim(), cat, num, txRefId.trim() || undefined);
          setTitle('');
          setAmt('');
          setTxRefId('');
        }}
        className="bg-white rounded-3xl p-4 border border-slate-200 space-y-2.5"
      >
        <h3 className="text-sm font-bold text-[#0B2545]">নতুন খরচ যোগ করুন</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="খরচের বিবরণ *"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          >
            <option value="দোকান ভাড়া">দোকান ভাড়া</option>
            <option value="বিদ্যুৎ বিল">বিদ্যুৎ বিল</option>
            <option value="যাতায়াত">যাতায়াত</option>
            <option value="বেতন">বেতন</option>
            <option value="আপ্যায়ন">আপ্যায়ন</option>
            <option value="অন্যান্য">অন্যান্য</option>
          </select>
          <input
            type="number"
            step="0.01"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            placeholder="টাকা (৳) *"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="text"
            value={txRefId}
            onChange={(e) => setTxRefId(e.target.value)}
            placeholder="ট্রানজেকশন আইডি (ঐচ্ছিক)"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        {err && <p className="text-xs text-rose-600 font-medium">{err}</p>}
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-xs">
          খরচ যুক্ত করুন
        </button>
      </form>

      <div className="space-y-2">
        {expenses
          .filter((e) => !e.isReversed)
          .map((e) => {
            const parsed = parseDescriptionAndTxId(e.description);
            return (
              <div key={e.expenseId} className="bg-white rounded-2xl p-3.5 border border-slate-200 flex justify-between items-center gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#0B2545] truncate">{e.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="text-slate-500">{e.categoryName} · {e.expenseDate.slice(0, 10)}</span>
                    {parsed.transactionId && (
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#0B2545] font-mono text-[10px] font-bold">
                        TrxID: {parsed.transactionId}
                      </span>
                    )}
                  </div>
                </div>
                <span className="font-extrabold text-sm text-rose-600 tabular-nums shrink-0">
                  {formatBDT(e.amountPaisa, decimalEnabled)}
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}

/* 7. Subscription Plans Modal */
export function SubscriptionModal({
  currentPlan,
  onSelectPlan,
  onClose,
}: {
  currentPlan: SubscriptionPlanId;
  onSelectPlan: (planId: SubscriptionPlanId) => void;
  onClose: () => void;
}) {
  const plans: { id: SubscriptionPlanId; name: string; price: string; desc: string }[] = [
    { id: 'free', name: 'ফ্রি প্ল্যান', price: '৳ ০ / মাস', desc: '১টি ব্যবসা ও সাধারণ হিসাব খাতা' },
    { id: 'gold_trial', name: 'গোল্ড ট্রায়াল', price: '২৯ দিন ফ্রি', desc: 'সকল প্রো ফিচার ও মাল্টি ব্যবসা' },
    { id: 'gold_monthly', name: 'গোল্ড মাসিক', price: '৳ ১৯৯ / মাস', desc: 'আনলিমিটেড ব্যবসা, ক্লাউড ব্যাকআপ ও টিম রোল' },
    { id: 'gold_yearly', name: 'গোল্ড বাৎসরিক', price: '৳ ১,৯৯৯ / বছর', desc: 'সর্বোচ্চ সাশ্রয় ও প্রাইওরিটি সাপোর্ট' },
  ];

  return (
    <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0B2545] flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#D99B16]" />
            <span>নিজের ট্যালি সাবস্ক্রিপশন</span>
          </h3>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {plans.map((p) => {
            const active = p.id === currentPlan;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPlan(p.id);
                  onClose();
                }}
                className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between ${
                  active ? 'bg-[#FEF6DF] border-[#F5B731]' : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#0B2545]">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.desc}</p>
                </div>
                <span className="text-xs font-extrabold text-[#0E8A44]">{p.price}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* 8. Notifications Drawer */
export function NotificationsModal({
  notifications,
  onMarkAllRead,
  onClose,
}: {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0B2545]">নোটিফিকেশন ও ট্যালি-মেসেজ</h3>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              কোনো নতুন নোটিফিকেশন নেই
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.notificationId}
                className={`p-3 rounded-2xl border text-xs ${
                  n.isRead ? 'bg-slate-50 border-slate-100' : 'bg-[#EBF9F1] border-emerald-200'
                }`}
              >
                <p className="font-bold text-[#0B2545]">{n.title}</p>
                <p className="text-slate-600 mt-0.5">{n.body}</p>
              </div>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            onMarkAllRead();
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-[#0B2545] text-white font-bold text-xs"
        >
          ঠিক আছে
        </button>
      </div>
    </div>
  );
}

/* 9. PIN Lock Verification Screen */
export function PinLockOverlay({
  pinHash,
  onUnlock,
}: {
  pinHash: string;
  onUnlock: () => void;
}) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hashed = await hashPin(pin);
    if (hashed === pinHash) {
      onUnlock();
    } else {
      setErr('ভুল পিন কোড, আবার চেষ্টা করুন');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[#0B2545] text-white flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-xs bg-white/10 backdrop-blur-md rounded-3xl p-6 text-center space-y-4 border border-white/15">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#0E8A44] flex items-center justify-center">
          <Lock className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-lg font-bold">নিজের ট্যালি লক করা আছে</h2>
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="৪ ডিজিটের পিন দিন"
          className="w-full px-4 py-3 rounded-xl bg-white text-[#0B2545] text-center text-xl font-bold tracking-widest"
        />
        {err && <p className="text-xs text-rose-300">{err}</p>}
        <button type="submit" className="w-full py-3 rounded-xl bg-[#0E8A44] font-bold text-sm">
          আনলক করুন
        </button>
      </form>
    </div>
  );
}
