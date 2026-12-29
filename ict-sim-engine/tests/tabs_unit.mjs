// tabs_unit.mjs — VITAL open in two browser tabs at once: neither tab may lose the other's records, and a tab left open after a
// sign-out may never put the last soldier's records back on the device or into the next soldier's account. Run from repo root.
import assert from 'node:assert/strict';

const ls = new Map(); let full = false, keeps = true; // full: a save fails. keeps = false: a save seems to work but nothing is stored
globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); if (keeps) ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); } };
const { createStore } = await import('../engine/src/engine/store.js');
const { createBus } = await import('../engine/src/engine/util.js');
const { createSync, SYNC_KEY } = await import('../engine/src/sync.js');
const { deviceHandedOver } = await import('../engine/src/signout.js');

const EVENTS_KEY = 'ictse.events.v1', tests = [], test = (name, fn) => tests.push([name, fn]);
const tab = () => createStore(createBus());                    // one browser tab: its own memory, the same storage
const saved = () => JSON.parse(ls.get(EVENTS_KEY));
const notes = (list) => list.map((e) => e.note).sort();
const run = (s, note) => s.append('run.completed', { ict: 'a', note });
const signOut = () => { ls.delete(EVENTS_KEY); ls.delete(SYNC_KEY); }; // what wipeLocal removes, done by another tab
const mkApi = (o = {}) => { const a = { sent: [], refresh: async () => true, pushEvents: async (u, rows) => { a.sent.push(...rows.map((r) => [u, r.payload.note])); }, pullEvents: async () => ({ rows: [] }), ...o }; return a; };
const mkSync = (store, api) => createSync({ store, api, storage: localStorage, setTimer: () => {}, isOnline: () => true });

// ---------- the record ----------
test('records made in two tabs are both kept', () => {
  const a = tab(), b = tab();
  run(b, 'in tab B'); run(a, 'in tab A');
  assert.deepEqual(notes(saved().events), ['in tab A', 'in tab B']);
  assert.deepEqual(saved().events.map((e) => e.id), [1, 2]);
});
test('a tab shows what another tab recorded once it reads the record again', () => {
  const a = tab(); run(a, 'first'); const b = tab(); run(b, 'in tab B');
  a.refresh();
  assert.deepEqual(notes(a.events), ['first', 'in tab B']); assert.equal(a.view.length, 2);
});
test('saving the profile in one tab keeps the other tab\'s records', () => {
  const a = tab(); run(a, 'first'); const b = tab(); run(b, 'in tab B');
  a.setLearner({ name: 'Soldier One' });
  assert.deepEqual(notes(saved().events), ['first', 'in tab B']); assert.equal(saved().learner.name, 'Soldier One');
});
test('records pulled from the account in one tab keep the other tab\'s records', () => {
  const a = tab(); run(a, 'first'); const b = tab(); run(b, 'in tab B');
  a.mergeEvents([{ ts: 1, type: 'run.completed', uuid: 'from-server', note: 'from the account' }]);
  assert.deepEqual(notes(saved().events), ['first', 'from the account', 'in tab B']);
});
test('a record lost when two tabs save at the same moment is put back', () => {
  const a = tab(); run(a, 'first'); const before = ls.get(EVENTS_KEY); const b = tab();
  run(a, 'in tab A'); const other = JSON.parse(before); other.events.push({ id: 2, ts: Date.now(), type: 'run.completed', uuid: 'b-1', note: 'in tab B' });
  ls.set(EVENTS_KEY, JSON.stringify(other)); // tab B had not seen tab A's record yet and saved over it
  a.refresh(); b.refresh();
  assert.deepEqual(notes(saved().events), ['first', 'in tab A', 'in tab B']);
});
test('after a sign-out in another tab, the last soldier\'s records and name do not come back', () => {
  const a = tab(); a.setLearner({ name: 'Soldier One', unit: 'Unit One' }); run(a, 'soldier one'); const b = tab(); const id = b.learner.id;
  signOut(); b.append('ict.opened', { note: 'after sign-out' });
  assert.deepEqual(notes(saved().events), ['after sign-out']);
  assert.equal(saved().learner.name, ''); assert.equal(saved().learner.unit, ''); assert.notEqual(saved().learner.id, id);
});
test('a tab left open never adds the last soldier\'s records to the next soldier\'s record', () => {
  const a = tab(); a.setLearner({ name: 'Soldier One' }); run(a, 'soldier one'); const b = tab();
  signOut(); const a2 = tab(); a2.setLearner({ name: 'Soldier Two' }); run(a2, 'soldier two');
  b.refresh(); assert.deepEqual(notes(b.events), ['soldier two']);
  run(b, 'in tab B'); assert.deepEqual(notes(saved().events), ['in tab B', 'soldier two']); assert.equal(saved().learner.name, 'Soldier Two');
});
test('Start fresh in one tab is not undone by another', () => {
  const a = tab(); a.setLearner({ name: 'Soldier One' }); run(a, 'soldier one'); const b = tab();
  a.reset(); a.setLearner({ name: '' });
  b.append('ict.opened', { note: 'later' });
  assert.deepEqual(notes(saved().events), ['later']); assert.equal(saved().learner.name, '');
});
test('full storage: the tab keeps its own records', () => {
  const a = tab(); run(a, 'first'); full = true;
  try { run(a, 'second'); run(a, 'third'); assert.deepEqual(notes(a.events), ['first', 'second', 'third']); assert.equal(a.persistent, false); } finally { full = false; }
  run(a, 'fourth'); assert.deepEqual(notes(saved().events), ['first', 'fourth', 'second', 'third']);
});
test('storage that keeps nothing: the tab keeps its own records', () => {
  keeps = false; try { const a = tab(); a.setLearner({ name: 'Soldier One' }); run(a, 'first'); run(a, 'second'); assert.deepEqual(notes(a.events), ['first', 'second']); assert.equal(a.learner.name, 'Soldier One'); assert.equal(a.persistent, false); } finally { keeps = true; }
});
test('a record that becomes unreadable is set aside and this tab\'s copy is kept', () => {
  const a = tab(); run(a, 'first'); ls.set(EVENTS_KEY, '{nope'); run(a, 'second');
  assert.deepEqual(notes(saved().events), ['first', 'second']); assert.ok(a.recovered); assert.equal(ls.get(a.recovered), '{nope');
});

// ---------- sync ----------
test('sync sends what another tab recorded', async () => {
  const a = tab(), b = tab(), api = mkApi(), sync = mkSync(a, api); sync.setUser('one');
  run(b, 'in tab B'); await sync.push();
  assert.deepEqual(api.sent, [['one', 'in tab B']]);
});
test('records another tab already sent are not counted as waiting', async () => {
  const a = tab(), b = tab(), sa = mkSync(a, mkApi()); sa.setUser('one'); const sb = mkSync(b, mkApi()); sb.setUser('one');
  run(b, 'in tab B'); await sb.push(); a.refresh(); sa.refresh();
  assert.equal(sa.status.queued, 0);
});
test('two tabs keep one list of what was sent', async () => {
  const a = tab(), b = tab(), sa = mkSync(a, mkApi()); sa.setUser('one'); const sb = mkSync(b, mkApi()); sb.setUser('one');
  const x = run(a, 'in tab A'); await sa.push(); const y = run(b, 'in tab B'); await sb.push();
  assert.deepEqual(JSON.parse(ls.get(SYNC_KEY)).pushed.sort(), [x.uuid, y.uuid].sort());
});
for (const [what, then] of [['signed out', () => signOut()], ['handed to another account', () => ls.set(SYNC_KEY, JSON.stringify({ userId: 'two', pushed: [], cursor: null, lastSync: null }))]]) {
  test(`a reply that arrives after the device was ${what} writes nothing`, async () => {
    const s = tab(); run(s, 'soldier one'); const api = mkApi(), sync = mkSync(s, api); sync.setUser('one');
    api.pullEvents = async () => { then(); return { rows: [{ payload: { ts: 1, type: 'run.completed', uuid: 'late', note: 'late reply' }, created_at: '2026-12-11T10:00:00Z' }] }; };
    const before = () => [ls.get(SYNC_KEY) ?? null, ls.get(EVENTS_KEY) ?? null]; let at; const pull = api.pullEvents; api.pullEvents = async () => { const r = await pull(); at = before(); return r; };
    assert.equal(await sync.pull(), 0); assert.deepEqual(before(), at);
    assert.notEqual(await sync.push(), 'ok'); assert.deepEqual(api.sent, []); assert.deepEqual(before(), at);
  });
}
test('full storage does not stop sync', async () => {
  const s = tab(); full = true; try { run(s, 'x'); const api = mkApi(), sync = mkSync(s, api); sync.setUser('one'); assert.equal(await sync.push(), 'ok'); assert.equal(api.sent.length, 1); } finally { full = false; }
});

test('storage that keeps nothing does not stop sync', async () => {
  const s = tab(); keeps = false; try { run(s, 'x'); const api = mkApi(), sync = mkSync(s, api); sync.setUser('one'); assert.equal(await sync.push(), 'ok'); assert.equal(api.sent.length, 1); } finally { keeps = true; }
});

// ---------- when an open tab must start again ----------
const bind = (u) => JSON.stringify({ userId: u, pushed: [], cursor: null, lastSync: null });
test('a tab starts again when the record it shows is no longer this device\'s', () => {
  assert.equal(deviceHandedOver({ key: EVENTS_KEY, oldValue: '{}', newValue: null }), true, 'signed out, or account deleted');
  assert.equal(deviceHandedOver({ key: SYNC_KEY, oldValue: bind('one'), newValue: null }), true, 'signed out, no record yet');
  assert.equal(deviceHandedOver({ key: SYNC_KEY, oldValue: bind('one'), newValue: bind('two') }), true, 'Start fresh');
  assert.equal(deviceHandedOver({ key: null, oldValue: null, newValue: null }), true, 'browser data cleared');
});
test('a tab carries on through everyday changes in another tab', () => {
  assert.equal(deviceHandedOver({ key: EVENTS_KEY, oldValue: null, newValue: '{}' }), false, 'first record');
  assert.equal(deviceHandedOver({ key: EVENTS_KEY, oldValue: '{}', newValue: '{"a":1}' }), false, 'another record');
  assert.equal(deviceHandedOver({ key: SYNC_KEY, oldValue: null, newValue: bind('one') }), false, 'first sign-in');
  assert.equal(deviceHandedOver({ key: SYNC_KEY, oldValue: bind('one'), newValue: bind('one') }), false, 'synced');
  assert.equal(deviceHandedOver({ key: SYNC_KEY, oldValue: '{nope', newValue: bind('one') }), false, 'unreadable before');
  assert.equal(deviceHandedOver({ key: 'ictse.prefs.v1', oldValue: '{}', newValue: null }), false, 'something else');
});

let fail = 0;
for (const [name, fn] of tests) { ls.clear(); try { await fn(); } catch (e) { fail++; console.error(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 12).join('\n     ')}`); } }
console.log(fail ? `tabs_unit: ${fail} of ${tests.length} failed` : `tabs_unit: all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
