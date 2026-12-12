// sync_unit.mjs — unit tests for account-sync building blocks (store uuids/merge, ...).
// Run from repo root: node ict-sim-engine/tests/sync_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const ls = new Map();
globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); }, clear: () => ls.clear() };

const { createStore, legacyUuid } = await import('../engine/src/engine/store.js');
const { createBus, newUuid } = await import('../engine/src/engine/util.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
// fresh store per call; optional seeded events (stored as-is, so they may lack uuid)
const fresh = (events = []) => { ls.clear(); if (events.length) ls.set('ictse.events.v1', JSON.stringify({ schema: 1, learner: null, events })); return createStore(createBus()); };

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('append assigns uuid', () => {
  const s = fresh();
  assert.match(s.append('run.completed', { ict: 'tq-tfc' }).uuid, /^[0-9a-f-]{36}$/);
});
test('newUuid without randomUUID', () => {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
  try { assert.match(newUuid(), V4); } finally { delete globalThis.crypto.randomUUID; }
  assert.match(newUuid(), V4);
});
test('ensureUuids fills legacy', () => {
  const s = fresh([{ id: 1, ts: 1000, type: 'run.completed', ict: 'tq-tfc' }]);
  assert.equal(s.ensureUuids(), 1);
  assert.equal(s.events[0].uuid, 'legacy:1000:run.completed:tq-tfc');
  assert.equal(s.ensureUuids(), 0);
});
test('mergeEvents dedups by uuid and renumbers', () => {
  const s = fresh();
  const a = s.append('x.a', {}); a.ts = 2000;
  const added = s.mergeEvents([{ ...a }, { id: 9, ts: 1000, type: 'x.b', uuid: newUuid() }]);
  assert.equal(added, 1);
  assert.deepEqual(s.events.map((e) => e.ts), [1000, 2000]);
  assert.deepEqual(s.events.map((e) => e.id), [1, 2]);
});
test('mergeEvents matches legacy against uuid-less', () => {
  const s = fresh([{ id: 1, ts: 3000, type: 'run.completed', ict: 'x' }]);
  assert.equal(s.mergeEvents([{ id: 1, ts: 3000, type: 'run.completed', ict: 'x', uuid: 'legacy:3000:run.completed:x' }]), 0);
});
test('mergeEvents rejects junk', () => {
  const s = fresh();
  assert.equal(s.mergeEvents([null, { ts: 'x', type: 'a' }, { ts: 1 }]), 0);
});
test('restore legacy backup then ensureUuids', () => {
  const s = fresh();
  assert.equal(s.restore({ format: 'ictse-backup', schema: 1, learner: { name: 'A' }, events: [{ id: 1, ts: 5, type: 'run.completed', ict: 'x' }] }), 1);
  assert.equal(s.ensureUuids(), 1);
});
test('learner rank', () => {
  const s = fresh();
  assert.equal(s.learner.rank, '');
  s.setLearner({ rank: 'SPC' });
  assert.equal(s.learner.rank, 'SPC');
});

let failures = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
console.log(`\n${tests.length - failures}/${tests.length} passed`);
process.exit(failures ? 1 : 0);
