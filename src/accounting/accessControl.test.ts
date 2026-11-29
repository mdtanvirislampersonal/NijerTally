import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUEST_LOGIN_PROMPT_BN,
  canManageBusinessSettings,
  canManageTeam,
  canMutateWorkspace,
  canReverseTransactions,
  getRoleLabelBn,
  normalizeInviteEmail,
  resolveUserRoleInWorkspace,
  validateInviteEmail,
} from './accessControl.ts';

test('Guest view blocks all mutations with First login with Google prompt', () => {
  const res = canMutateWorkspace(true, 'owner');
  assert.equal(res.allowed, false);
  assert.equal(res.requiresLogin, true);
  assert.equal(res.reason, GUEST_LOGIN_PROMPT_BN);
  assert.equal(canManageTeam(true, 'owner'), false);
  assert.equal(canManageBusinessSettings(true, 'admin'), false);
  assert.equal(canReverseTransactions(true, 'owner'), false);
});

test('Authenticated Owner, Admin, and Staff permissions follow RBAC', () => {
  assert.equal(canMutateWorkspace(false, 'owner').allowed, true);
  assert.equal(canMutateWorkspace(false, 'admin').allowed, true);
  assert.equal(canMutateWorkspace(false, 'staff').allowed, true);
  assert.equal(canMutateWorkspace(false, 'viewer').allowed, false);

  assert.equal(canManageTeam(false, 'owner'), true);
  assert.equal(canManageTeam(false, 'admin'), true);
  assert.equal(canManageTeam(false, 'staff'), false);

  assert.equal(canManageBusinessSettings(false, 'admin'), true);
  assert.equal(canManageBusinessSettings(false, 'staff'), false);

  assert.equal(canReverseTransactions(false, 'admin'), true);
  assert.equal(canReverseTransactions(false, 'accountant'), true);
  assert.equal(canReverseTransactions(false, 'staff'), false);
});

test('Email normalization and validation works cleanly for Google invites', () => {
  assert.equal(normalizeInviteEmail('  Tanvir.Staff@Gmail.COM '), 'tanvir.staff@gmail.com');
  assert.equal(validateInviteEmail('staff@gmail.com'), true);
  assert.equal(validateInviteEmail('invalid-email'), false);
  assert.equal(validateInviteEmail(''), false);
});

test('Role resolution matches active member record before owner fallback', () => {
  const members = [
    {
      uid: 'u_owner',
      fullName: 'Owner',
      email: 'owner@gmail.com',
      phoneNumber: '',
      role: 'owner' as const,
      permissions: ['all'],
      memberStatus: 'active' as const,
      invitedBy: 'u_owner',
      joinedAt: '2026-01-01T00:00:00Z',
    },
    {
      uid: 'u_admin',
      fullName: 'Admin User',
      email: 'admin@gmail.com',
      phoneNumber: '',
      role: 'admin' as const,
      permissions: [],
      memberStatus: 'active' as const,
      invitedBy: 'u_owner',
      joinedAt: '2026-01-02T00:00:00Z',
    },
    {
      uid: 'u_staff',
      fullName: 'Staff User',
      email: 'staff@gmail.com',
      phoneNumber: '',
      role: 'staff' as const,
      permissions: [],
      memberStatus: 'active' as const,
      invitedBy: 'u_owner',
      joinedAt: '2026-01-03T00:00:00Z',
    },
  ];
  assert.equal(resolveUserRoleInWorkspace('u_owner', 'u_owner', members), 'owner');
  assert.equal(resolveUserRoleInWorkspace('u_admin', 'u_owner', members), 'admin');
  assert.equal(resolveUserRoleInWorkspace('u_staff', 'u_owner', members), 'staff');
  assert.equal(getRoleLabelBn('admin'), 'অ্যাডমিন (Admin)');
  assert.equal(getRoleLabelBn('staff'), 'স্টাফ (Staff)');
});
