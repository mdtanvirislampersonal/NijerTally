import React, { useState } from 'react';
import {
  ChevronRight,
  Crown,
  Settings,
  Smartphone,
  Shield,
  CloudUpload,
  HelpCircle,
  Info,
  LogIn,
  LogOut,
  Mail,
  Trash2,
  X,
} from 'lucide-react';
import {
  Business,
  BusinessInvite,
  BusinessMember,
  BusinessSettings,
  MemberRole,
  SecuritySettings,
  UserProfile,
} from '../types/ledger';
import { hashPin } from '../firebase/auth';
import { canManageTeam, getRoleLabelBn, validateInviteEmail } from '../accounting/accessControl';

interface ProfileViewProps {
  profile: UserProfile;
  business: Business;
  settings: BusinessSettings;
  security: SecuritySettings;
  members: BusinessMember[];
  pendingInvites: BusinessInvite[];
  currentRole: MemberRole;
  isCloudSignedIn: boolean;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onRequireLogin: () => void;
  onUpdateProfile: (fullName: string, phoneNumber: string) => void;
  onUpdateSettings: (next: BusinessSettings) => void;
  onUpdateSecurity: (next: SecuritySettings) => void;
  onInviteMember: (
    fullName: string,
    email: string,
    phoneNumber: string,
    role: Exclude<MemberRole, 'owner'>
  ) => void;
  onRevokeInvite: (inviteId: string) => void;
  onUpdateMemberRole: (uid: string, role: MemberRole) => void;
  onOpenBackup: () => void;
  onOpenSubscription: () => void;
}

type ProfileModal = 'general' | 'profile_edit' | 'security' | 'team' | 'support' | 'about' | null;

export function ProfileView({
  profile,
  business,
  settings,
  security,
  members,
  pendingInvites,
  currentRole,
  isCloudSignedIn,
  onGoogleLogin,
  onGoogleLogout,
  onRequireLogin,
  onUpdateProfile,
  onUpdateSettings,
  onUpdateSecurity,
  onInviteMember,
  onRevokeInvite,
  onUpdateMemberRole,
  onOpenBackup,
  onOpenSubscription,
}: ProfileViewProps) {
  const [modal, setModal] = useState<ProfileModal>(null);
  const [nameInput, setNameInput] = useState(profile.fullName);
  const [phoneInput, setPhoneInput] = useState(profile.phoneNumber);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Invite team member state
  const [memName, setMemName] = useState('');
  const [memEmail, setMemEmail] = useState('');
  const [memPhone, setMemPhone] = useState('');
  const [memRole, setMemRole] = useState<Exclude<MemberRole, 'owner'>>('staff');
  const [inviteError, setInviteError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const isGuest = !isCloudSignedIn;
  const allowTeamManage = canManageTeam(isGuest, currentRole);
  const avatarInitial = (profile.fullName || 'N').trim().charAt(0).toUpperCase();

  const menuRows = [
    {
      id: 'general',
      title: 'সাধারণ সেটিংস',
      subtitle: '(Decimal, Notification)',
      icon: Settings,
      color: 'bg-sky-50 text-[#1565C0]',
      onClick: () => {
        if (isGuest) {
          onRequireLogin();
          return;
        }
        setModal('general');
      },
    },
    {
      id: 'profile_edit',
      title: 'প্রোফাইল সেটিংস',
      subtitle: '(Mobile Change)',
      icon: Smartphone,
      color: 'bg-blue-50 text-[#1D4ED8]',
      onClick: () => {
        if (isGuest) {
          onRequireLogin();
          return;
        }
        setNameInput(profile.fullName);
        setPhoneInput(profile.phoneNumber);
        setModal('profile_edit');
      },
    },
    {
      id: 'security',
      title: 'অ্যাপ সিকিউরিটি',
      subtitle: '(PIN Lock)',
      icon: Shield,
      color: 'bg-indigo-50 text-[#2563EB]',
      onClick: () => {
        if (isGuest) {
          onRequireLogin();
          return;
        }
        setPinInput('');
        setPinError('');
        setModal('security');
      },
    },
    {
      id: 'backup_team',
      title: 'ক্লাউড ব্যাকআপ ও টিম',
      subtitle: '(Admin / Staff Invite & Roles)',
      icon: CloudUpload,
      color: 'bg-emerald-50 text-[#0E8A44]',
      onClick: () => {
        setInviteError('');
        setModal('team');
      },
    },
    {
      id: 'support',
      title: 'রেফার ও বোনাস',
      subtitle: '(Help & Support)',
      icon: HelpCircle,
      color: 'bg-purple-50 text-[#7C3AED]',
      onClick: () => setModal('support'),
    },
    {
      id: 'about',
      title: 'অ্যাপ সম্পর্কে',
      subtitle: '(About App)',
      icon: Info,
      color: 'bg-violet-50 text-[#6D28D9]',
      onClick: () => setModal('about'),
    },
  ];

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      onRequireLogin();
      return;
    }
    setPinError('');
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('৪ ডিজিটের সংখ্যা পিন দিন');
      return;
    }
    const pinHash = await hashPin(pinInput);
    onUpdateSecurity({
      ...security,
      pinEnabled: true,
      pinHash,
      updatedAt: new Date().toISOString(),
    });
    setPinInput('');
    setModal(null);
  };

  return (
    <div className="space-y-4">
      {/* User Header Card */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-emerald-200 bg-[#E8F8EE] flex items-center justify-center shrink-0">
            {profile.photoURL && !imgFailed ? (
              <img
                src={profile.photoURL}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-extrabold text-[#0E8A44]">{avatarInitial}</span>
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2545] truncate">
              {profile.fullName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 truncate">
              {isGuest ? 'গেস্ট ভিউ (শুধু দেখার জন্য)' : profile.email || profile.phoneNumber || 'গুগল অ্যাকাউন্ট'}
            </p>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onOpenSubscription}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5B731] text-[#0B2545] text-xs font-bold"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Gold Trial</span>
              </button>
              {!isGuest && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#EBF9F1] text-[#0E8A44] text-xs font-bold">
                  {getRoleLabelBn(currentRole)}
                </span>
              )}
              {isGuest && (
                <span className="text-xs font-medium text-amber-700">
                  ডাটা সিঙ্ক করতে লগইন করুন
                </span>
              )}
            </div>
          </div>
        </div>

        <div>
          {isCloudSignedIn ? (
            <button
              type="button"
              onClick={onGoogleLogout}
              className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 font-bold text-xs flex items-center gap-1.5 hover:bg-rose-100"
            >
              <LogOut className="w-4 h-4" />
              <span>সাইন আউট</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoogleLogin}
              className="px-4 py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-xs flex items-center gap-1.5 hover:bg-[#0B7338]"
            >
              <LogIn className="w-4 h-4" />
              <span>গুগল দিয়ে লগইন করুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Settings List — 2-column on desktop so all options including Refer & About stay visible */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {menuRows.map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full text-left px-4 py-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs flex items-center gap-3.5 hover:bg-[#F4FBF7] hover:border-emerald-200 transition-colors"
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${row.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm sm:text-base font-bold text-[#0B2545]">{row.title}</p>
                <p className="text-xs text-slate-500">{row.subtitle}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* General Settings Modal */}
      {modal === 'general' && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">সাধারণ সেটিংস</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            {[
              { key: 'decimalEnabled', label: 'দশমিক (পয়সা) দেখান' },
              { key: 'notificationSoundEnabled', label: 'নোটিফিকেশন সাউন্ড' },
              { key: 'voiceNotificationEnabled', label: 'ভয়েস অ্যালার্ট' },
              { key: 'lowStockAlertEnabled', label: 'কম স্টক সতর্কতা' },
              { key: 'autoBackupEnabled', label: 'স্বয়ংক্রিয় ব্যাকআপ' },
            ].map((item) => {
              const checked = Boolean((settings as unknown as Record<string, unknown>)[item.key]);
              return (
                <label key={item.key} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 cursor-pointer">
                  <span className="text-sm font-semibold text-[#0B2545]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        [item.key]: e.target.checked,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-5 h-5 accent-[#0E8A44]"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Profile Edit Modal */}
      {modal === 'profile_edit' && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">প্রোফাইল সম্পাদনা</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameInput.trim()) {
                  onUpdateProfile(nameInput.trim(), phoneInput.trim());
                  setModal(null);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">আপনার নাম</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">মোবাইল নম্বর</label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-sm">
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Security PIN Modal */}
      {modal === 'security' && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">অ্যাপ সিকিউরিটি (PIN Lock)</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              পিন কখনো প্লেইন-টেক্সটে সংরক্ষণ করা হয় না (SHA-256 হ্যাশড সিকিউরিটি)।
            </p>
            <form onSubmit={handleSavePin} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="নতুন ৪ ডিজিটের পিন দিন"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-center text-lg tracking-widest font-bold"
              />
              {pinError && <p className="text-xs text-rose-600">{pinError}</p>}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-sm">
                  পিন চালু করুন
                </button>
                {security.pinEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSecurity({ ...security, pinEnabled: false, updatedAt: new Date().toISOString() });
                      setModal(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold text-sm"
                  >
                    বন্ধ করুন
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team RBAC & Cloud Backup Modal */}
      {modal === 'team' && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0B2545]">ব্যবসার মেম্বার ও ক্লাউড ব্যাকআপ</h3>
                <p className="text-xs text-slate-500">{business.businessName}</p>
              </div>
              <button type="button" onClick={() => setModal(null)} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setModal(null);
                onOpenBackup();
              }}
              className="w-full py-2.5 rounded-xl bg-[#0B2545] text-white font-bold text-xs"
            >
              ডাটা ব্যাকআপ ও রিস্টোর পেজে যান
            </button>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500">বর্তমান মেম্বারবৃন্দ ({members.length})</p>
              {members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B2545] truncate">{m.fullName}</p>
                    <p className="text-slate-500 truncate">{m.email || m.phoneNumber}</p>
                  </div>
                  {m.role === 'owner' || !allowTeamManage ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#F5B731]/30 text-[#0B2545] font-bold shrink-0">
                      {getRoleLabelBn(m.role)}
                    </span>
                  ) : (
                    <select
                      value={m.role}
                      onChange={(e) => onUpdateMemberRole(m.uid, e.target.value as MemberRole)}
                      className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold shrink-0"
                    >
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="accountant">Accountant</option>
                      <option value="staff">Staff</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  )}
                </div>
              ))}
            </div>

            {pendingInvites.filter((inv) => inv.status === 'pending').length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500">অপেক্ষমাণ আমন্ত্রণ (Pending Invites)</p>
                {pendingInvites
                  .filter((inv) => inv.status === 'pending')
                  .map((inv) => (
                    <div key={inv.inviteId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B2545] truncate">
                          {inv.invitedName} · {getRoleLabelBn(inv.role)}
                        </p>
                        <p className="text-slate-600 truncate flex items-center gap-1">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>{inv.invitedEmail}</span>
                        </p>
                      </div>
                      {allowTeamManage && (
                        <button
                          type="button"
                          onClick={() => onRevokeInvite(inv.inviteId)}
                          aria-label="আমন্ত্রণ বাতিল করুন"
                          className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}

            {isGuest ? (
              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-center space-y-2">
                <p className="text-xs font-bold text-[#0B2545]">
                  প্রথমে গুগল দিয়ে লগইন করুন
                </p>
                <p className="text-[11px] text-slate-600">
                  টিমে অ্যাডমিন বা স্টাফ যোগ করতে গুগল অ্যাকাউন্ট দিয়ে লগইন করতে হবে।
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    onRequireLogin();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0E8A44] text-white font-bold text-xs"
                >
                  গুগল দিয়ে লগইন করুন
                </button>
              </div>
            ) : allowTeamManage ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setInviteError('');
                  if (!memName.trim()) {
                    setInviteError('মেম্বারের নাম লিখুন');
                    return;
                  }
                  if (!validateInviteEmail(memEmail)) {
                    setInviteError('সঠিক গুগল (Gmail) ইমেইল দিন');
                    return;
                  }
                  onInviteMember(memName.trim(), memEmail.trim(), memPhone.trim(), memRole);
                  setMemName('');
                  setMemEmail('');
                  setMemPhone('');
                }}
                className="bg-[#F4FBF7] p-3.5 rounded-2xl border border-emerald-100 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#0B2545]">
                  অ্যাডমিন / স্টাফ আমন্ত্রণ করুন (Google Email)
                </p>
                <p className="text-[11px] text-slate-600">
                  যাকে যোগ করবেন তিনি ওই গুগল ইমেইল দিয়ে লগইন করলেই স্বয়ংক্রিয়ভাবে ব্যবসাটি পরিচালনা করতে পারবেন।
                </p>
                <input
                  type="text"
                  value={memName}
                  onChange={(e) => setMemName(e.target.value)}
                  placeholder="নাম *"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                />
                <input
                  type="email"
                  value={memEmail}
                  onChange={(e) => setMemEmail(e.target.value)}
                  placeholder="গুগল ইমেইল * (example@gmail.com)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={memPhone}
                    onChange={(e) => setMemPhone(e.target.value)}
                    placeholder="ফোন নম্বর (ঐচ্ছিক)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                  />
                  <select
                    value={memRole}
                    onChange={(e) => setMemRole(e.target.value as Exclude<MemberRole, 'owner'>)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                  >
                    <option value="admin">Admin</option>
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="accountant">Accountant</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                {inviteError && <p className="text-xs text-rose-600 font-medium">{inviteError}</p>}
                <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0E8A44] text-white font-bold text-xs">
                  আমন্ত্রণ পাঠান
                </button>
              </form>
            ) : (
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl text-xs text-slate-600">
                আপনি বর্তমানে <strong>{getRoleLabelBn(currentRole)}</strong> হিসেবে যুক্ত আছেন। শুধুমাত্র Owner বা Admin নতুন মেম্বার আমন্ত্রণ করতে পারেন।
              </div>
            )}
          </div>
        </div>
      )}

      {/* Support / About Modals */}
      {(modal === 'support' || modal === 'about') && (
        <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B2545]">
                {modal === 'support' ? 'রেফার ও হেল্প সাপোর্ট' : 'নিজের ট্যালি সম্পর্কে'}
              </h3>
              <button type="button" onClick={() => setModal(null)} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            {modal === 'support' ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-[#F4FBF7] border border-emerald-200 space-y-1">
                  <p className="text-xs font-semibold text-slate-600">আপনার রেফারেল কোড</p>
                  <p className="text-lg font-extrabold tracking-wider text-[#0E8A44]">
                    TALLY-{profile.uid.slice(-6).toUpperCase()}
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  আপনার ব্যবসায়ী বন্ধুদের নিজের ট্যালি রেফার করে গোল্ড প্ল্যানে বিশেষ ছাড় ও ৩০ দিন ফ্রি বোনাস পান।
                </p>
                <div className="p-3 rounded-xl bg-slate-50 text-xs text-slate-600 space-y-1">
                  <p className="font-bold text-[#0B2545]">হেল্প ও সাপোর্ট যোগাযোগ</p>
                  <p>ইমেইল: support@nijertally.app</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  নিজের ট্যালি (NijerTally) বাংলাদেশের ক্ষুদ্র ও মাঝারি ব্যবসায়ীদের জন্য নির্মিত আধুনিক বাংলা ডিজিটাল হিসাব খাতা ও মাল্টি-বিজনেস ম্যানেজমেন্ট অ্যাপ।
                </p>
                <div className="p-3 rounded-2xl bg-slate-50 text-xs space-y-1">
                  <p className="font-bold text-[#0B2545]">অ্যাপের মূল সুবিধাসমূহ</p>
                  <p>• কাস্টমার ও সাপ্লায়ার বাকি হিসাব (পাবো / দিবো)</p>
                  <p>• দৈনিক ক্যাশ বক্স, স্টক ও বেচা-কেনা ব্যবস্থাপনা</p>
                  <p>• গুগল অ্যাকাউন্ট দিয়ে নিরাপদ ক্লাউড সিঙ্ক ও টিম রোল</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
