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
  assert.match(s.append('run.completed', { ict: 'skill-tourniquet' }).uuid, /^[0-9a-f-]{36}$/);
});
test('newUuid without randomUUID', () => {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
  try { assert.match(newUuid(), V4); } finally { delete globalThis.crypto.randomUUID; }
  assert.match(newUuid(), V4);
});
test('ensureUuids fills legacy', () => {
  const s = fresh([{ id: 1, ts: 1000, type: 'run.completed', ict: 'skill-tourniquet' }]);
  assert.equal(s.ensureUuids(), 1);
  assert.equal(s.events[0].uuid, 'legacy:1000:run.completed:skill-tourniquet');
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
test('learner rank', () => {
  const s = fresh();
  assert.equal(s.learner.rank, '');
  s.setLearner({ rank: 'SPC' });
  assert.equal(s.learner.rank, 'SPC');
});

// ---------- sync engine ----------
const { createSync, SYNC_KEY, RETRY_DELAYS_MS } = await import('../engine/src/sync.js');
const mkApi = (o = {}) => { const a = { calls: [], pushed: [], pulls: [],
  refresh: async () => { a.calls.push('refresh'); return o.refresh ?? true; },
  pushEvents: async (u, rows) => { a.calls.push('push'); if (o.throws) throw new Error('boom'); a.pushed.push(rows); },
  pullEvents: async (u, since) => { a.calls.push('pull'); a.pulls.push(since); return { rows: o.rows || [] }; } }; return a; };
const mkSync = (store, api, extra = {}) => { const timers = [], events = [];
  const sync = createSync({ store, api, storage: localStorage, setTimer: (fn, ms) => timers.push({ fn, ms }), isOnline: () => true, emit: (n, s) => events.push([n, s]), ...extra });
  return { sync, timers, events }; };
const two = (s) => { s.append('run.completed', { ict: 'a' }); s.append('run.completed', { ict: 'b' }); };

test('sync push sends queued rows once', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = mkSync(s, api); sync.setUser('A');
  assert.equal(await sync.push(), 'ok');
  assert.equal(api.pushed[0].length, 2);
  const r = api.pushed[0][0];
  assert.ok(r.client_uuid && r.event_type && typeof r.payload.ts === 'number' && r.ict_id === 'a' && r.ts === r.payload.ts);
  assert.equal(await sync.push(), 'nothing');
  assert.equal(api.pushed.length, 1);
  assert.equal(sync.status.state, 'idle'); assert.equal(sync.status.queued, 0); assert.ok(sync.status.lastSync);
});
test('sync offline skips without api', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = mkSync(s, api, { isOnline: () => false }); sync.setUser('A');
  assert.equal(await sync.push(), 'offline');
  assert.equal(api.calls.length, 0); assert.equal(sync.status.queued, 2); assert.equal(sync.status.state, 'offline');
});
test('sync refresh failure skips', async () => {
  const s = fresh(); two(s); const api = mkApi({ refresh: false }); const { sync } = mkSync(s, api); sync.setUser('A');
  assert.equal(await sync.push(), 'offline');
  assert.ok(!api.calls.includes('push'));
});
test('sync retry schedule and cap', async () => {
  const s = fresh(); two(s); const api = mkApi({ throws: true }); const { sync, timers } = mkSync(s, api); sync.setUser('A');
  assert.equal(await sync.push(), 'failed'); assert.equal(sync.status.state, 'error');
  assert.equal(timers[0].ms, 5000);
  for (let i = 0; i < 3; i++) { await timers[i].fn(); }
  assert.deepEqual(timers.map((t) => t.ms), RETRY_DELAYS_MS);
  assert.equal(await sync.push(), 'failed');
  assert.equal(timers.length, 3); assert.equal(sync.status.retriesLeft, 0); assert.equal(sync.status.queued, 2);
});
test('sync binds to first user', async () => {
  const s = fresh(); two(s); const a1 = mkApi(); const x = mkSync(s, a1); x.sync.setUser('A');
  assert.equal(await x.sync.push(), 'ok');
  const a2 = mkApi(); const y = mkSync(s, a2); y.sync.setUser('B');
  assert.equal(y.sync.status.state, 'paused-other-account');
  assert.equal(await y.sync.push(), 'paused'); assert.equal(await y.sync.pull(), 0); assert.equal(a2.calls.length, 0);
  y.sync.rebind();
  assert.notEqual(y.sync.status.state, 'paused-other-account');
  const st = JSON.parse(ls.get(SYNC_KEY)); assert.equal(st.userId, 'B'); assert.deepEqual(st.pushed, []);
});
test('sync pull merges and advances cursor', async () => {
  const s = fresh(); const mk = (ts, c) => ({ payload: { id: 1, ts, type: 'run.completed', ict: 'a', uuid: newUuid() }, created_at: c });
  const api = mkApi({ rows: [mk(1000, '2026-12-11T10:00:00Z'), mk(2000, '2026-12-11T11:00:00Z')] });
  const { sync } = mkSync(s, api); sync.setUser('A');
  assert.equal(await sync.pull(), 2); assert.equal(s.events.length, 2);
  await sync.pull(); assert.equal(api.pulls[1], '2026-12-11T11:00:00Z');
  assert.equal(await sync.push(), 'nothing');
});
test('sync no user does nothing; concurrent push coalesces', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = mkSync(s, api);
  assert.equal(await sync.push(), 'nothing'); assert.equal(await sync.pull(), 0); assert.equal(api.calls.length, 0);
  sync.setUser('A'); const p1 = sync.push(), p2 = sync.push();
  assert.equal(p1, p2); await p1; assert.equal(api.pushed.length, 1);
});
test('sync tolerates corrupt storage', async () => {
  const s = fresh(); two(s); ls.set(SYNC_KEY, '{nope'); const api = mkApi(); const { sync } = mkSync(s, api); sync.setUser('A');
  assert.equal(await sync.push(), 'ok');
});

// ---------- sync engine: mid-flight guards ----------
const gate = () => { let r; const p = new Promise((res) => { r = res; }); return { p, r }; };
const bound = (s, api, uid = 'A') => { const x = mkSync(s, api); x.sync.setUser(uid); return x; };

test('sync account switch during refresh (push) sends nothing to B', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = bound(s, api);
  api.refresh = async () => { api.calls.push('refresh'); sync.setUser('B'); return true; };
  assert.equal(await sync.push(), 'paused');
  assert.ok(!api.calls.includes('push')); assert.deepEqual(JSON.parse(ls.get(SYNC_KEY)).pushed, []);
});
test('sync account switch during pushEvents does not record pushed', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = bound(s, api); const g = gate();
  api.pushEvents = async (u, rows) => { api.calls.push('push:' + u); await g.p; };
  const p = sync.push(); await Promise.resolve(); await Promise.resolve(); sync.setUser('B'); g.r();
  assert.equal(await p, 'paused'); assert.deepEqual(api.calls.filter((c) => c === 'push:B'), []);
  const st = JSON.parse(ls.get(SYNC_KEY)); assert.deepEqual(st.pushed, []); assert.equal(st.lastSync, null);
});
test('sync account switch during refresh (pull) merges nothing', async () => {
  const s = fresh(); const api = mkApi({ rows: [{ payload: { ts: 1, type: 'x', uuid: newUuid() }, created_at: '2026-12-11T10:00:00Z' }] });
  const { sync } = bound(s, api);
  api.refresh = async () => { sync.setUser('B'); return true; };
  assert.equal(await sync.pull(), 0); assert.equal(s.events.length, 0); assert.ok(!api.calls.includes('pull'));
});
test('sync account switch during pullEvents merges nothing', async () => {
  const s = fresh(); const api = mkApi(); const { sync } = bound(s, api); const g = gate();
  api.pullEvents = async () => { await g.p; return { rows: [{ payload: { ts: 1, type: 'x', uuid: newUuid() }, created_at: '2026-12-11T10:00:00Z' }] }; };
  const p = sync.pull(); await Promise.resolve(); await Promise.resolve(); sync.setUser('B'); g.r();
  assert.equal(await p, 0); assert.equal(s.events.length, 0);
  const st = JSON.parse(ls.get(SYNC_KEY)); assert.deepEqual(st.pushed, []); assert.equal(st.cursor, null);
});
test('sync concurrent push and pull keep both pushed sets (both orders)', async () => {
  for (const pushFirst of [true, false]) {
    const s = fresh(); two(s); const api = mkApi(); const { sync } = bound(s, api); const gp = gate(), gl = gate();
    api.pushEvents = async (u, rows) => { api.pushed.push(rows); await gp.p; };
    const pulled = { ts: 5, type: 'x', uuid: newUuid() };
    api.pullEvents = async () => { await gl.p; return { rows: [{ payload: pulled, created_at: '2026-12-11T10:00:00Z' }] }; };
    const a = sync.push(), b = sync.pull(); await new Promise((r) => setTimeout(r, 0));
    if (pushFirst) { gp.r(); await a; gl.r(); await b; } else { gl.r(); await b; gp.r(); await a; }
    const st = JSON.parse(ls.get(SYNC_KEY)); assert.equal(st.pushed.length, 3); assert.ok(st.pushed.includes(pulled.uuid));
    assert.equal(await sync.push(), 'nothing');
  }
});
test('sync rebind during in-flight push leaves fresh state clean', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = bound(s, api); const g = gate();
  api.pushEvents = async () => { await g.p; };
  const p = sync.push(); await new Promise((r) => setTimeout(r, 0)); sync.rebind(); g.r(); await p;
  const st = JSON.parse(ls.get(SYNC_KEY)); assert.deepEqual(st.pushed, []); assert.equal(st.lastSync, null); assert.equal(st.userId, 'A');
});

test('setUser(null) during in-flight push settles state (no stuck syncing)', async () => {
  const s = fresh(); two(s); const api = mkApi(); const { sync } = bound(s, api); const g = gate();
  api.pushEvents = async () => { await g.p; };
  const p = sync.push(); await new Promise((r) => setTimeout(r, 0)); assert.equal(sync.status.state, 'syncing');
  sync.setUser(null); g.r(); await p; assert.notEqual(sync.status.state, 'syncing');
});

const { syncText } = await import('../engine/src/sync.js');
const { fmtAgo } = await import('../engine/src/engine/util.js');
test('syncText idle just synced', () => assert.equal(syncText({ state: 'idle', queued: 0, lastSync: new Date().toISOString(), retriesLeft: 3 }, fmtAgo), 'Synced just now'));
test('syncText idle never synced waiting', () => assert.equal(syncText({ state: 'idle', queued: 2, lastSync: null, retriesLeft: 3 }, fmtAgo), 'Not yet synced · 2 waiting'));
test('syncText offline', () => assert.equal(syncText({ state: 'offline', queued: 3, lastSync: null, retriesLeft: 3 }, fmtAgo), 'No connection — 3 record(s) will save to your account when you reconnect'));
test('syncText error no retries', () => assert.equal(syncText({ state: 'error', queued: 1, lastSync: null, retriesLeft: 0 }, fmtAgo), 'Sync failed — will retry next session'));

const { fetchAllPages } = await import('../engine/src/paging.js');
const pager = (n, failOn = -1) => { const calls = []; const f = async (from, to) => { calls.push([from, to]); if (calls.length - 1 === failOn) return { data: null, error: { message: 'boom' } }; return { data: Array.from({ length: Math.max(0, Math.min(to + 1, n) - from) }, (_, i) => from + i), error: null }; }; f.calls = calls; return f; };
test('fetchAllPages 2500 rows -> 3 calls', async () => { const f = pager(2500); const r = await fetchAllPages(f, 1000); assert.equal(f.calls.length, 3); assert.equal(r.length, 2500); assert.deepEqual(f.calls[1], [1000, 1999]); });
test('fetchAllPages exact multiple 2000 -> 3 calls', async () => { const f = pager(2000); const r = await fetchAllPages(f, 1000); assert.equal(f.calls.length, 3); assert.equal(r.length, 2000); });
test('fetchAllPages error on page 2 throws', async () => { await assert.rejects(fetchAllPages(pager(2500, 1), 1000), /boom/); });

const { mergeProfile } = await import('../engine/src/profile.js');
test('mergeProfile null profile keeps local', () => { const m = mergeProfile(null, { name: 'A', unit: 'U', rank: '' }, { mos: '68W' }); assert.equal(m.changed, false); assert.equal(m.learner.name, 'A'); assert.equal(m.mos, '68W'); });
test('mergeProfile server wins when non-empty', () => { const m = mergeProfile({ full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: 'HHC' }, { name: '', unit: '', rank: '' }, { mos: '' }); assert.equal(m.changed, true); assert.deepEqual(m.learner, { name: 'SPC Doe', unit: 'HHC', rank: 'SPC' }); assert.equal(m.mos, '68W'); });
test('mergeProfile empty server fields keep local', () => { const m = mergeProfile({ full_name: '', rank: '  ', mos: '', unit: '' }, { name: 'SSG X', unit: 'U', rank: 'SSG' }, { mos: '91B' }); assert.equal(m.learner.name, 'SSG X'); assert.equal(m.learner.rank, 'SSG'); assert.equal(m.mos, '91B'); assert.equal(m.changed, false); });
const { signupFill } = await import('../engine/src/profile.js');
test('signupFill fills a profile never saved, except what this device has', () => { const out = signupFill({ full_name: '', rank: '', mos: '', unit: '' }, { full_name: ' SPC Doe ', rank: 'SPC', mos: '68W', unit: 'HHC' }, { name: '', unit: 'Local', rank: '' }, ''); assert.deepEqual(out, { full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: 'Local' }); });
test('signupFill never brings back an emptied unit or MOS; a name and rank cannot be emptied, so blank ones are filled', () => { const meta = { full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: 'HHC' }; assert.equal(signupFill({ full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: '' }, meta, {}, ''), null); assert.deepEqual(signupFill({ full_name: '', rank: 'SPC', mos: '', unit: '' }, meta, {}, ''), { full_name: 'SPC Doe', rank: 'SPC', mos: '', unit: '' }); assert.deepEqual(signupFill({ full_name: 'SPC Doe', rank: '', mos: '68W', unit: '' }, meta, {}, ''), { full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: '' }); });
test('sign-up details never push out a value only this device has', () => { const L = { name: '', unit: 'Local', rank: '' }, row = signupFill({ full_name: '', rank: '', mos: '', unit: '' }, { full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: 'HHC' }, L, ''); assert.deepEqual(mergeProfile(row, L, { mos: '' }).learner, { name: 'SPC Doe', unit: 'Local', rank: 'SPC' }); });
test('mergeProfile: a detail emptied on the account is emptied here too', () => { const m = mergeProfile({ full_name: 'SPC Doe', rank: '', mos: '68W', unit: '' }, { name: 'SPC Doe', unit: 'HHC', rank: 'SPC' }, { mos: '68W' }); assert.equal(m.changed, true); assert.deepEqual(m.learner, { name: 'SPC Doe', unit: '', rank: 'SPC' }); });
test('signupFill: unread row, no metadata or nothing blank gives null', () => { assert.equal(signupFill(null, { full_name: 'A' }, {}, ''), null); assert.equal(signupFill({ full_name: '' }, undefined, {}, ''), null); assert.equal(signupFill({ full_name: 'B', rank: 'x', mos: 'x', unit: 'x' }, { full_name: 'A' }, {}, ''), null); });

const { profilePayload } = await import('../engine/src/profile.js');
const { emptiedFields } = await import('../engine/src/profile.js');
test('emptiedFields: only a detail that was shown and is now blank', () => { assert.deepEqual(emptiedFields({ full_name: 'A', mos: '68W', unit: 'U' }, { full_name: 'A', mos: '', unit: '' }), ['mos', 'unit']); assert.deepEqual(emptiedFields({ full_name: '', mos: '', unit: '' }, { full_name: 'A', mos: '', unit: '' }), []); });
test('a name of only spaces never blanks the name on the account', () => { assert.deepEqual(emptiedFields({ full_name: 'A', mos: '', unit: '' }, { full_name: '  ', mos: '', unit: '' }), []); assert.equal(mergeProfile({ full_name: '', rank: 'SPC', mos: '68W', unit: 'U' }, { name: 'A', unit: 'U', rank: 'SPC' }, { mos: '68W' }).learner.name, 'A'); });
test('profilePayload sends a blank only for an emptied detail', () => { assert.deepEqual(profilePayload({ name: 'A', unit: '', rank: '' }, '', ['unit']), { full_name: 'A', unit: '' }); assert.deepEqual(profilePayload({ name: 'A', unit: 'New', rank: '' }, '', ['unit']), { full_name: 'A', unit: 'New' }); });
test('profilePayload omits empty rank', () => assert.deepEqual(profilePayload({ name: 'A', unit: 'U', rank: '' }, '68W'), { full_name: 'A', unit: 'U', mos: '68W' }));
test('profilePayload all empty -> {}', () => assert.deepEqual(profilePayload({ name: ' ', unit: '', rank: '' }, ''), {}));
test('profilePayload full maps all four', () => assert.deepEqual(profilePayload({ name: 'SPC Doe', unit: 'HHC', rank: 'SPC' }, '68W'), { full_name: 'SPC Doe', rank: 'SPC', mos: '68W', unit: 'HHC' }));

const { parseRecovery } = await import('../engine/src/recovery.js');
test('parseRecovery query', () => assert.deepEqual(parseRecovery('https://x/vital/?type=recovery&access_token=a&refresh_token=r'), { isRecovery: true, access_token: 'a', refresh_token: 'r' }));
test('parseRecovery fragment', () => { const r = parseRecovery('https://x/vital/#access_token=a&refresh_token=r&type=recovery'); assert.equal(r.isRecovery, true); assert.equal(r.access_token, 'a'); });
test('parseRecovery normal', () => assert.equal(parseRecovery('https://x/vital/#dashboard').isRecovery, false));
test('parseRecovery fragment error', () => { const r = parseRecovery('https://x/vital/#error=access_denied&error_code=otp_expired&error_description=x'); assert.equal(r.isRecovery, false); assert.equal(r.error, 'otp_expired'); });
test('parseRecovery query error', () => assert.equal(parseRecovery('https://x/vital/?error=access_denied&error_code=otp_expired').error, 'otp_expired'));

// ---------- final-review fixes ----------
const syncMod = await import('../engine/src/sync.js');
test('syncText paused names the Start fresh control', () => {
  const t = syncText({ state: 'paused-other-account', queued: 2, lastSync: null, retriesLeft: 3 }, fmtAgo);
  assert.equal(t, 'Cloud sync paused: this device\'s training record belongs to a different account. Use "Start fresh for this account" below to sync with your account.');
});
test('resetText same account: synced records come back', () => {
  const t = syncMod.resetText({ state: 'idle', queued: 3 });
  assert.match(t, /download again on the next sync/); assert.match(t, /3 record\(s\) not yet synced/); assert.doesNotMatch(t, /backup/);
});
test('resetText same account nothing queued', () => { const t = syncMod.resetText({ state: 'idle', queued: 0 }); assert.match(t, /download again/); assert.doesNotMatch(t, /not yet synced/); });
test('resetText paused: queued records belong to another account', () => {
  const t = syncMod.resetText({ state: 'paused-other-account', queued: 4 });
  assert.match(t, /4 record\(s\)/); assert.match(t, /another account/); assert.match(t, /never synced/); assert.doesNotMatch(t, /backup/i);
});
test('erase then rebind then pull brings synced records back (same account)', async () => {
  const s = fresh(); two(s); const server = [];
  const api = mkApi(); api.pushEvents = async (u, rows) => { rows.forEach((r, i) => server.push({ payload: r.payload, created_at: new Date(Date.UTC(2026, 11, 11, 10, server.length + i)).toISOString() })); };
  api.pullEvents = async () => ({ rows: server.map((r) => ({ ...r, payload: { ...r.payload } })) });
  const { sync } = bound(s, api);
  assert.equal(await sync.push(), 'ok'); assert.equal(server.length, 2);
  s.reset(); sync.rebind(); assert.equal(s.events.length, 0);
  assert.equal(await sync.pull(), 2); assert.equal(s.events.length, 2); assert.equal(await sync.push(), 'nothing');
});
test('push chunks 1200 rows into 500/500/200', async () => {
  assert.equal(syncMod.PUSH_BATCH, 500);
  const s = fresh(); for (let i = 0; i < 1200; i++) s.append('run.completed', { ict: 'a' });
  const api = mkApi(); const { sync } = bound(s, api);
  assert.equal(await sync.push(), 'ok'); assert.deepEqual(api.pushed.map((r) => r.length), [500, 500, 200]);
  assert.equal(sync.status.queued, 0);
});
test('push chunk 2 failure keeps first 500 pushed, rest queued', async () => {
  const s = fresh(); for (let i = 0; i < 1200; i++) s.append('run.completed', { ict: 'a' });
  const api = mkApi(); let n = 0; api.pushEvents = async (u, rows) => { if (++n === 2) throw new Error('boom'); api.pushed.push(rows); };
  const { sync } = bound(s, api);
  assert.equal(await sync.push(), 'failed');
  const st = JSON.parse(ls.get(SYNC_KEY)); assert.equal(st.pushed.length, 500); assert.equal(sync.status.queued, 700);
  assert.deepEqual(st.pushed, s.events.slice(0, 500).map((e) => e.uuid));
});
test('push stale between chunks stops sending', async () => {
  const s = fresh(); for (let i = 0; i < 1200; i++) s.append('run.completed', { ict: 'a' });
  const api = mkApi(); const { sync } = bound(s, api);
  api.pushEvents = async (u, rows) => { api.pushed.push(rows); sync.setUser('B'); };
  assert.equal(await sync.push(), 'paused'); assert.equal(api.pushed.length, 1);
  assert.deepEqual(JSON.parse(ls.get(SYNC_KEY)).pushed, []);
});

const profMod = await import('../engine/src/profile.js');
test('hydrateAction paused -> skip (even if dirty)', () => { assert.equal(profMod.hydrateAction({ paused: true, dirty: false }), 'skip'); assert.equal(profMod.hydrateAction({ paused: true, dirty: true }), 'skip'); });
test('hydrateAction dirty -> push, clean -> merge', () => { assert.equal(profMod.hydrateAction({ paused: false, dirty: true }), 'push'); assert.equal(profMod.hydrateAction({ paused: false, dirty: false }), 'merge'); });
test('profileDirtyFor matches only the owning user', () => {
  assert.equal(profMod.profileDirtyFor({ profileDirty: 'A' }, 'A'), true);
  assert.equal(profMod.profileDirtyFor({ profileDirty: 'A' }, 'B'), false);
  assert.equal(profMod.profileDirtyFor({ profileDirty: '' }, 'A'), false);
  assert.equal(profMod.profileDirtyFor({}, 'A'), false);
});

test('parseRecovery classifies recovery errors', () => {
  assert.equal(parseRecovery('https://x/vital/#error=access_denied&error_code=otp_expired&error_description=x').recoveryError, true);
  assert.equal(parseRecovery('https://x/vital/#error=access_denied&error_code=otp_expired&type=recovery').recoveryError, true);
  assert.equal(parseRecovery('https://x/vital/?error=server_error&type=recovery').recoveryError, true);
  const sig = parseRecovery('https://x/vital/#error=access_denied&error_code=otp_expired&type=signup');
  assert.equal(sig.isRecovery, false); assert.equal(sig.error, 'otp_expired'); assert.equal(sig.recoveryError, false);
  assert.equal(parseRecovery('https://x/vital/?error=access_denied&error_code=bad_oauth_state').recoveryError, false);
  assert.equal(parseRecovery('https://x/vital/#error=server_error').recoveryError, false);
});
const { resetFormState } = await import('../engine/src/recovery.js');
test('resetFormState enables only during an active recovery', () => {
  assert.equal(resetFormState({ session: true, recoveryActive: true, recoveryFailed: false }).enabled, true);
  assert.equal(resetFormState({ session: true, recoveryActive: true, recoveryFailed: false }).msg, '');
  const ord = resetFormState({ session: true, recoveryActive: false, recoveryFailed: false });
  assert.equal(ord.enabled, false); assert.match(ord.msg, /Forgot password\?/);
  const none = resetFormState({ session: false, recoveryActive: false, recoveryFailed: false });
  assert.equal(none.enabled, false); assert.match(none.msg, /Forgot password\?/);
  const exp = resetFormState({ session: true, recoveryActive: true, recoveryFailed: true });
  assert.equal(exp.enabled, false); assert.match(exp.msg, /expired/);
  assert.equal(resetFormState({ session: false, recoveryActive: true, recoveryFailed: false }).enabled, false);
});

const { shouldMarkDirty, eraseProfileReset } = await import('../engine/src/profile.js');
test('shouldMarkDirty is false while paused', () => { assert.equal(shouldMarkDirty(true), false); assert.equal(shouldMarkDirty(false), true); });
test('eraseProfileReset: paused clears learner + dirty', () => assert.deepEqual(eraseProfileReset(true), { clearLearner: true, clearDirty: true, clearMos: true }));
test('eraseProfileReset: not paused keeps learner, clears dirty', () => assert.deepEqual(eraseProfileReset(false), { clearLearner: false, clearDirty: true, clearMos: false }));

let failures = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('PASS ' + name); } catch (e) { failures++; console.log('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
console.log(`\n${tests.length - failures}/${tests.length} passed`);
process.exit(failures ? 1 : 0);
