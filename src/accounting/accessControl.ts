import { BusinessMember, MemberRole } from '../types/ledger';

export const GUEST_LOGIN_PROMPT_BN = 'প্রথমে গুগল দিয়ে লগইন করুন';

export interface MutationPermissionResult {
  allowed: boolean;
  reason?: string;
  requiresLogin?: boolean;
}

export function resolveUserRoleInWorkspace(
  uid: string,
  ownerId: string,
  members: BusinessMember[]
): MemberRole {
  const found = members.find((m) => m.uid === uid && m.memberStatus === 'active');
  if (found) return found.role;
  if (uid && ownerId && uid === ownerId) return 'owner';
  return 'viewer';
}

export function canMutateWorkspace(
  isGuest: boolean,
  role?: MemberRole
): MutationPermissionResult {
  if (isGuest) {
    return {
      allowed: false,
      requiresLogin: true,
      reason: GUEST_LOGIN_PROMPT_BN,
    };
  }
  if (role === 'viewer') {
    return {
      allowed: false,
      requiresLogin: false,
      reason: 'ভিউয়ার (Viewer) রোলে কোনো ডাটা যোগ বা পরিবর্তন করা যায় না',
    };
  }
  return { allowed: true };
}

export function canManageTeam(isGuest: boolean, role?: MemberRole): boolean {
  if (isGuest) return false;
  return role === 'owner' || role === 'admin';
}

export function canManageBusinessSettings(isGuest: boolean, role?: MemberRole): boolean {
  if (isGuest) return false;
  return role === 'owner' || role === 'admin';
}

export function canReverseTransactions(isGuest: boolean, role?: MemberRole): boolean {
  if (isGuest) return false;
  return role === 'owner' || role === 'admin' || role === 'manager' || role === 'accountant';
}

export function normalizeInviteEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateInviteEmail(email: string): boolean {
  const normalized = normalizeInviteEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function getRoleLabelBn(role?: MemberRole): string {
  switch (role) {
    case 'owner':
      return 'মালিক (Owner)';
    case 'admin':
      return 'অ্যাডমিন (Admin)';
    case 'manager':
      return 'ম্যানেজার (Manager)';
    case 'accountant':
      return 'হিসাবরক্ষক (Accountant)';
    case 'staff':
      return 'স্টাফ (Staff)';
    case 'viewer':
      return 'দর্শক (Viewer)';
    default:
      return 'মালিক (Owner)';
  }
}
