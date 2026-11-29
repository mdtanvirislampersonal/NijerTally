import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Verifies that firestore.rules enforces every security invariant from the Eight Pillars
 * and Phase 4/5 Red-Team hardening checklist.
 */
test('firestore.rules contains all Eight Pillars and Red-Team hardened defenses', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');

  // Pillar 0 & Auth Primitives
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isBusinessMember\(businessId\)/);

  // Strict standalone validation helpers for every subcollection
  assert.match(rules, /function isValidSaleItem\(data\)/);
  assert.match(rules, /function isValidPurchaseItem\(data\)/);
  assert.match(rules, /function isValidDailySummary\(data, date\)/);
  assert.match(rules, /function isValidBackup\(data, backupId\)/);
  assert.match(rules, /function isValidSubscription\(data\)/);

  // Pillar 5 array index-0 checks
  assert.match(rules, /data\.permissions\[0\] is string/);
  assert.match(rules, /isValidId\(data\.targetCustomerIds\[0\]\)/);

  // Collection isolation & immutability
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/businesses\/\{businessId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rules, /match \/ledgerEntries\/\{entryId\}[\s\S]*allow update:[\s\S]*isValidLedgerEntry\(incoming\(\), entryId\)/);
  assert.match(rules, /match \/cashTransactions\/\{transactionId\}[\s\S]*allow update:[\s\S]*isValidCashTransaction\(incoming\(\), transactionId\)/);

  // Invite rules: zero get()/exists() in allow list, atomic getAfter on member acceptance
  const inviteBlockMatch = rules.match(/match \/businessInvites\/\{inviteId\} \{([\s\S]*?)\n    \}/);
  assert.ok(inviteBlockMatch, 'businessInvites match block must exist');
  const allowListMatch = inviteBlockMatch[1].match(/allow list:[\s\S]*?allow create:/);
  assert.ok(allowListMatch, 'businessInvites allow list block must exist');
  assert.doesNotMatch(allowListMatch[0], /isBusinessAdmin|get\(|exists\(/);

  assert.match(rules, /request\.auth\.token\.email\.lower\(\)/);
  assert.match(rules, /getAfter\(invitePath\(incoming\(\)\.inviteId\)\)\.data\.status == 'accepted'/);
  assert.match(rules, /existing\(\)\.role != 'owner'/);
  assert.match(rules, /existsAfter\(memberPath\(businessId, request\.auth\.uid\)\)/);
  assert.match(rules, /match \/settings\/general[\s\S]*existsAfter\(memberPath\(businessId, request\.auth\.uid\)\)/);
});
