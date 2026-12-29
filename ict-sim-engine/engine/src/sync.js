// sync.js — offline-first mirror of the local event log to the account backend (injected api; no DOM, no SDK).
// Local log stays the source of truth: push sends events not yet acknowledged, pull merges server rows in.
import { legacyUuid, sendable } from './engine/store.js';

export const SYNC_KEY = 'ictse.sync.v1';
export const RETRY_DELAYS_MS = [5000, 30000, 300000]; // spec §1.2: 5 s, 30 s, 5 min; max 3 retries per session
export const PUSH_BATCH = 500; // rows per pushEvents call; each chunk is marked pushed only after it succeeds

export function createSync({ store, api, storage = localStorage, setTimer = setTimeout, isOnline = () => navigator.onLine, emit = () => {} }) {
  const blank = () => ({ userId: null, pushed: [], cursor: null, lastSync: null });
  // Unreadable stored state starts fresh in memory (no binding); it is never an error to the learner.
  const stored = () => { try { const d = JSON.parse(storage.getItem(SYNC_KEY)); return d && typeof d === 'object' && Array.isArray(d.pushed) ? { ...blank(), ...d } : null; } catch { return null; /* corrupt or unavailable */ } };
  let st = stored() || blank(), onDisk = !!st.userId; // onDisk: storage holds this tab's binding, so finding it gone or changed means another tab did that
  let user = null, state = 'idle', retriesLeft = RETRY_DELAYS_MS.length, inPush = null, inPull = null, gen = 0, seq = 0;
  // Another tab signed out, or started the record fresh for another account: this tab's copy is no longer the device's record.
  const handedOver = () => { if (!onDisk) return false; try { const t = storage.getItem(SYNC_KEY); return t === null || (JSON.parse(t).userId ?? null) !== st.userId; } catch { return false; /* unreadable: not a hand-over */ } };
  // An in-flight call is stale once the user changed, the binding moved (here or in another tab), or rebind() replaced the state: it must write nothing.
  const stale = (uid, g) => user !== uid || st.userId !== uid || gen !== g || handedOver();

  const write = () => { try { const text = JSON.stringify(st); storage.setItem(SYNC_KEY, text); onDisk = storage.getItem(SYNC_KEY) === text; } catch { /* storage full or blocked: in-memory state still correct */ } };
  // What other tabs have sent for this account counts as sent here too.
  const join = () => { const d = stored(); if (d && d.userId === st.userId) st.pushed = [...new Set([...d.pushed, ...st.pushed])]; };
  const save = () => { join(); write(); };
  function refresh() { join(); emit('sync:status', status()); }
  const paused = () => !!(user && st.userId && st.userId !== user);
  // Not yet on the server: split into what the server will accept and what it would refuse (kept on this device only).
  const unsent = () => { const done = new Set(st.pushed); return store.events.filter((e) => !e.uuid || !done.has(e.uuid)); };
  const queued = () => unsent().filter((e) => !e.uuid || sendable(e)).length;
  const skipped = () => unsent().filter((e) => e.uuid && !sendable(e)).length;
  const status = () => ({ state: paused() ? 'paused-other-account' : state, queued: queued(), skipped: skipped(), lastSync: st.lastSync, retriesLeft });
  const set = (s) => { state = s; emit('sync:status', status()); };
  // A stale abort leaves 'syncing' behind; settle it unless a newer call (higher seq) has since started and owns the state.
  const settle = (mine) => { if (mine === seq && state === 'syncing') set('idle'); };

  function setUser(id) {
    const prev = user; user = id || null;
    if (prev !== user) state = 'idle';
    if (user && !st.userId) { st.userId = user; save(); }
    emit('sync:status', status());
  }
  function rebind() { gen++; st = { ...blank(), userId: user }; write(); state = 'idle'; emit('sync:status', status()); }

  async function doPush() {
    const uid = user, g = gen;
    store.ensureUuids();
    const done = new Set(st.pushed), todo = store.events.filter((e) => !done.has(e.uuid) && sendable(e)); // one bad record must not block a batch
    if (!todo.length) return 'nothing';
    if (!isOnline()) { set('offline'); return 'offline'; }
    set('syncing'); const my = ++seq;
    try {
      const ok = await api.refresh();
      if (stale(uid, g)) { settle(my); return 'paused'; }
      if (!ok) { set('offline'); return 'offline'; }
      for (let i = 0; i < todo.length; i += PUSH_BATCH) {
        const chunk = todo.slice(i, i + PUSH_BATCH);
        await api.pushEvents(uid, chunk.map((e) => ({ client_uuid: e.uuid, ict_id: e.ict ?? '', event_type: e.type, payload: e, ts: e.ts })));
        if (stale(uid, g)) { settle(my); return 'paused'; }
        st.pushed = [...new Set([...st.pushed, ...chunk.map((e) => e.uuid)])]; save();
      }
      st.lastSync = new Date().toISOString(); save(); set('idle'); return 'ok';
    } catch {
      if (stale(uid, g)) { settle(my); return 'paused'; }
      set('error');
      if (retriesLeft > 0) { const ms = RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - retriesLeft]; retriesLeft--; setTimer(() => push(), ms); }
      return 'failed';
    }
  }
  function push() {
    if (!user) return Promise.resolve('nothing');
    if (paused()) return Promise.resolve('paused');
    return inPush || (inPush = doPush().finally(() => { inPush = null; }));
  }

  async function doPull() {
    const uid = user, g = gen;
    if (!isOnline()) { set('offline'); return 0; }
    set('syncing'); const my = ++seq;
    try {
      const ok = await api.refresh();
      if (stale(uid, g)) { settle(my); return 0; }
      if (!ok) { set('offline'); return 0; }
      const { rows } = await api.pullEvents(uid, st.cursor);
      if (stale(uid, g)) { settle(my); return 0; }
      const payloads = rows.map((r) => r.payload).filter(Boolean);
      const added = store.mergeEvents(payloads);
      st.pushed = [...new Set([...st.pushed, ...payloads.map((p) => p.uuid ?? legacyUuid(p))])]; // already on the server; never re-push
      for (const r of rows) if (r.created_at && (!st.cursor || Date.parse(r.created_at) > Date.parse(st.cursor))) st.cursor = r.created_at;
      st.lastSync = new Date().toISOString(); save(); set('idle'); return added;
    } catch { if (stale(uid, g)) settle(my); else set('error'); return 0; }
  }
  function pull() {
    if (!user || paused()) return Promise.resolve(0);
    return inPull || (inPull = doPull().finally(() => { inPull = null; }));
  }

  return { setUser, push, pull, rebind, refresh, get status() { return status(); } };
}

// Status copy for Settings (pure; fmtAgo takes epoch ms, lastSync is an ISO string).
export function syncText(s, fmtAgo) {
  if (s.state === 'syncing') return 'Syncing…';
  if (s.state === 'offline') return `No connection — ${s.queued} record(s) will save to your account when you reconnect`;
  if (s.state === 'paused-other-account') return 'Cloud sync paused: this device\'s training record belongs to a different account. Use "Start fresh for this account" below to sync with your account.';
  if (s.state === 'error') return s.retriesLeft > 0 ? `Sync failed — will retry (${s.retriesLeft} left this session)` : 'Sync failed — will retry next session';
  return (s.lastSync ? `Synced ${fmtAgo(Date.parse(s.lastSync))}` : 'Not yet synced') + (s.queued > 0 ? ` · ${s.queued} waiting` : '') + (s.skipped > 0 ? ` · ${s.skipped} kept on this device only (cannot sync)` : '');
}

// Body copy for the "Start fresh" confirmation dialog (pure), offered only while sync is paused: the device's record is
// bound to another account and its queued records were never synced anywhere, so they are lost.
// The same-account wording is kept for completeness; the UI no longer offers a general erase.
export function resetText(s) {
  const n = (s && s.queued) || 0;
  if (s && s.state === 'paused-other-account') return `This device's training record belongs to another account. ${n} record(s) were never synced to that account and will be permanently deleted. After this, the device syncs with your account.`;
  return 'This clears every run, test and completion on this device. Records already synced to your VITAL account will download again on the next sync.' + (n > 0 ? ` ${n} record(s) not yet synced will be lost.` : '');
}
