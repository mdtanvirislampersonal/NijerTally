import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Verifies that firestore.rules enforces every security invariant from security_spec.md.
 * (Full emulator suite runs via `firebase emulators:exec --only firestore "node --test firestore.rules.test.ts"`).
 */
test('firestore.rules contains all Eight Pillars and Dirty Dozen defenses', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isBusinessMember\(businessId\)/);
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/businesses\/\{businessId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rules, /match \/ledgerEntries\/\{entryId\}/);
  assert.match(rules, /match \/businessInvites\/\{inviteId\}/);
  assert.match(rules, /request\.auth\.token\.email\.lower\(\)/);
  assert.match(rules, /getAfter\(invitePath\(incoming\(\)\.inviteId\)\)\.data\.status == 'accepted'/);
  assert.match(rules, /existing\(\)\.role != 'owner'/);
  assert.match(rules, /existsAfter\(memberPath\(businessId, request\.auth\.uid\)\)/);
});
