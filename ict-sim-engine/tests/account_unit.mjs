// account_unit.mjs — pure tests for src/account.js (account-approval gate). Run: node ict-sim-engine/tests/account_unit.mjs
import assert from 'node:assert/strict';
import { accountGate, nextCache, accountActions } from '../engine/src/account.js';

let n = 0; const t = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const U = 'u-1';

t('server answer wins', () => {
  assert.equal(accountGate(U, 'pending', { uid: U, status: 'approved' }), 'pending');
  assert.equal(accountGate(U, 'approved', { uid: U, status: 'pending' }), 'allow');
  assert.equal(accountGate(U, 'denied', null), 'denied');
});
t('unknown server answer falls back to this user\'s cache', () => {
  assert.equal(accountGate(U, null, { uid: U, status: 'pending' }), 'pending');
  assert.equal(accountGate(U, null, { uid: U, status: 'denied' }), 'denied');
  assert.equal(accountGate(U, null, { uid: U, status: 'approved' }), 'allow');
});
t('another user\'s cache is ignored', () => assert.equal(accountGate(U, null, { uid: 'u-2', status: 'denied' }), 'allow'));
t('unknown and never seen → allow (server still denies data)', () => {
  assert.equal(accountGate(U, null, null), 'allow');
  assert.equal(accountGate(U, 'garbage', null), 'allow');
  assert.equal(accountGate(null, 'pending', null), 'allow');
});
t('cache updates only on a real answer', () => {
  assert.deepEqual(nextCache(U, 'approved', null), { uid: U, status: 'approved' });
  assert.deepEqual(nextCache(U, null, { uid: U, status: 'pending' }), { uid: U, status: 'pending' });
  assert.equal(nextCache(U, null, null), null);
});
t('admin actions per status; never on self', () => {
  assert.deepEqual(accountActions({ user_id: 'x', status: 'pending' }, U), ['approve', 'deny']);
  assert.deepEqual(accountActions({ user_id: 'x', status: 'approved' }, U), ['suspend']);
  assert.deepEqual(accountActions({ user_id: 'x', status: 'denied' }, U), ['approve']);
  assert.deepEqual(accountActions({ user_id: U, status: 'pending' }, U), []);
});
console.log(`account_unit: ${n} passed`);
