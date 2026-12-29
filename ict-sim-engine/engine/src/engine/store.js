// store.js — event-sourced training record.
// Append-only events are the source of truth; progress, KPIs and activity are pure projections.
// Persisted to this device only (localStorage, with in-memory fallback). Exportable as xAPI statements.
import { isoDuration, newUuid } from './util.js';
import { progressFrom, DUE_SOON_DAYS } from './progress.js';
import { canonEvents } from './aliases.js';

const KEY = 'ictse.events.v1';
const SCHEMA = 1;
// Identity for events recorded before uuids existed; stable so every device derives the same key.
export const legacyUuid = (ev) => `legacy:${ev.ts}:${ev.type}:${ev.ict ?? ''}`;
export { DUE_SOON_DAYS };

// ---------- event validation (SECURITY_AUDIT.md VITAL-12, VITAL-05) ----------
// wellFormed: the structural check every record must pass before it can be sent.
// sendable: what the server accepts (mirrors the CHECK constraints in migration 20261213071601_events_integrity.sql);
// a record that is well-formed but not sendable stays on this device and is counted in the sync status, never dropped.
export const EVENT_TYPE_RE = /^[a-z][a-z0-9_.-]{0,47}$/;
export const EVENT_MAX_CHARS = 12000;          // server allows 16384 bytes of payload; margin for multi-byte text
export const SERVER_MIN_TS = 1577836800000;    // 2020-01-01, matches the server constraint
const str = (v, max) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
export function wellFormed(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  if (typeof e.type !== 'string' || !EVENT_TYPE_RE.test(e.type)) return false;
  if (typeof e.ts !== 'number' || !Number.isFinite(e.ts) || e.ts < 0) return false;
  if (!str(e.uuid, 80) || !str(e.ict, 64)) return false;
  try { return JSON.stringify(e).length <= EVENT_MAX_CHARS; } catch { return false; }
}
export const RECORD_NOTICE = 'Self-reported training-aid record (VITAL). Not an official record of ICT currency.';
export const sendable = (e) => wellFormed(e) && e.ts >= SERVER_MIN_TS && typeof e.uuid === 'string' && e.uuid.length > 0;

// opts.cycleDays(id): sustainment cycle in days for a package id, or null (Additional skills). main.js supplies it from the
// registry + ICTL SL1 data (progress.js sustainDaysFor); without it no task has a cycle.
export function createStore(bus, { cycleDays = () => null } = {}) {
  // Device-local learner id (VITAL-31): from the CSPRNG, not Math.random. Existing ids are kept (stable IDs). It also tells one record
  // from the next: a wiped or freshly started record gets a new one, so refresh() never mixes two soldiers' records.
  const newLearner = () => ({ id: 'L-' + newUuid().replace(/-/g, '').slice(0, 6).toUpperCase(), name: '', unit: '', rank: '' });
  let mem = { schema: SCHEMA, learner: newLearner(), events: [] }, persistent = true;
  let recovered = null; // never silently discard an unreadable or other-version record: keep a copy aside and say so
  let raw = null;       // the stored text as this tab last read it, also right after a save: storage that keeps nothing is not a wipe by another tab
  const save = () => { try { const text = JSON.stringify(mem); localStorage.setItem(KEY, text); raw = localStorage.getItem(KEY); if (raw !== text) persistent = false; } catch { persistent = false; } };
  // Read view (D4 id migration): the stored log (`events`, what syncs and backs up) is never rewritten; projections read
  // `view`, the same events with pre-D4 package ids mapped to current ones (aliases.js). Rebuilt after any change.
  let rev = 0, viewRev = -1, viewCache = [];
  const touch = () => { rev++; };
  const view = () => { if (viewRev !== rev) { viewCache = canonEvents(mem.events); viewRev = rev; } return viewCache; };
  const ident = (e) => e.uuid ?? legacyUuid(e);
  const inOrder = (list) => list.sort((x, y) => x.ts - y.ts).map((e, i) => ({ ...e, id: i + 1 }));

  // VITAL can be open in several tabs, all sharing one stored record. Every change starts here, so a tab never saves over what another
  // tab did: the same record (same learner id) is joined, so nobody's events are lost; a record that was wiped (sign-out) or belongs to
  // someone else replaces this tab's copy completely.
  function refresh() {
    let now, d = null; try { now = localStorage.getItem(KEY); } catch { persistent = false; return; }
    if (now === raw) return;
    raw = now;
    if (now) {
      try { d = JSON.parse(now); } catch { /* corrupt */ }
      if (!d || d.schema !== SCHEMA || !Array.isArray(d.events)) { // set a copy aside and carry on with what this tab has
        try { const bak = KEY + '.unreadable.' + Date.now(); localStorage.setItem(bak, now); recovered = bak; } catch { persistent = false; } return;
      }
    }
    const have = new Set((d?.events || []).map(ident)), mine = d?.learner?.id === mem.learner.id ? mem.events.filter((e) => !have.has(ident(e))) : [];
    mem = d || { schema: SCHEMA, learner: null, events: [] }; mem.learner ||= newLearner(); touch();
    if (mine.length) { mem.events = inOrder([...mem.events, ...mine]); save(); } // two tabs saved at the same moment: put the lost ones back
    bus.emit('store:reset');
  }
  refresh();

  function append(type, data = {}) {
    refresh();
    const ev = { id: mem.events.length + 1, ts: Date.now(), type, ...data, uuid: newUuid() };
    mem.events.push(ev); touch(); save(); bus.emit('store:append', ev); return ev;
  }

  function ensureUuids() { refresh(); let n = 0; for (const e of mem.events) if (!e.uuid) { e.uuid = legacyUuid(e); n++; } if (n) { touch(); save(); } return n; }
  // Add events not already present (by uuid, or legacy key for uuid-less); chronological order, ids renumbered.
  function mergeEvents(incoming) {
    refresh();
    const have = new Set(mem.events.map(ident));
    const add = (incoming || []).filter((e) => e && typeof e.ts === 'number' && typeof e.type === 'string' && !have.has(ident(e)) && have.add(ident(e)));
    if (!add.length) return 0; // nothing new: nothing to save or draw again
    mem.events = inOrder([...mem.events, ...add]);
    touch(); save(); bus.emit('store:reset'); return add.length;
  }

  // ---------- projections ----------
  const progress = (ictId) => progressFrom(view(), ictId, Date.now(), cycleDays(ictId));

  // ictIds: the ICT packages to report on. Every tile counts only events of those packages, so Additional skills
  // (D4) and the orientation never mix into ICT readiness, GO rate, knowledge-check rate or hands-on time.
  function kpis(ictIds) {
    const ps = ictIds.map(progress), mine = (e) => ictIds.includes(e.ict), ev = view().filter(mine);
    const runs = ev.filter((e) => e.type === 'run.completed' && e.mode === 'evaluation');
    const tests = ev.filter((e) => e.type === 'test.submitted');
    return {
      available: ictIds.length,
      // Ready = a GO that is still in date and is the latest graded result: a task missed since its GO does not count (as on Home).
      complete: ps.filter((p) => ['complete', 'due'].includes(p.status) && p.lastGraded?.go !== false).length,
      due: ps.filter((p) => p.status === 'due' || p.status === 'overdue').length,
      inProgress: ps.filter((p) => p.status === 'in-progress').length,
      goRate: runs.length ? Math.round((runs.filter((e) => e.go).length / runs.length) * 100) : null,
      evalRuns: runs.length,
      testPassRate: tests.length ? Math.round((tests.filter((e) => e.pass).length / tests.length) * 100) : null,
      minutes: Math.round(ev.filter((e) => e.type === 'run.completed').reduce((a, e) => a + (e.time || 0), 0) / 60),
    };
  }
  // Activity feeds (#dAct, #recAct): orientation.completed is not shown (D4 addendum); it stays stored and in the xAPI export.
  const activity = (n = 10) => view().filter((e) => ['run.completed', 'test.submitted', 'ict.completed', 'run.abandoned', 'practice.completed'].includes(e.type)).slice(-n).reverse();

  // ---------- xAPI export (ADL verbs) ----------
  const VERB = { 'run.started': 'initialized', 'run.abandoned': 'terminated', 'practice.completed': 'completed', 'ict.completed': 'completed', 'orientation.completed': 'completed' };
  // A scenario lane (lane.started with a kind) has its own address and is only ever started, completed or left early: a practice
  // GO is an extension, never "passed" and never `success`, so no reader can take it for a task result. Older lanes have no kind;
  // their tasks are in the list as runs already.
  const LANE_VERB = { 'lane.started': 'initialized', 'lane.completed': 'completed', 'lane.abandoned': 'terminated' };
  function laneStatement(e, st, actor) {
    const verb = LANE_VERB[e.type], ext = { 'urn:ictse:event': e.type, 'urn:ictse:schema': SCHEMA, 'urn:ictse:notice': RECORD_NOTICE };
    const result = e.type === 'lane.completed' ? { completion: true, duration: isoDuration(e.time || 0), extensions: { 'urn:vital:practice-result': e.go ? 'Practice GO' : 'Practice NO-GO', 'urn:ictse:errors': e.errors } } : null;
    return { actor, verb: { id: `http://adlnet.gov/expapi/verbs/${verb}`, display: { 'en-US': verb } },
      object: { objectType: 'Activity', id: `urn:vital:lane:${st.lane}`, definition: { name: { 'en-US': `${st.title || st.lane} (practice lane)` } } },
      ...(result ? { result } : {}), timestamp: new Date(e.ts).toISOString(), context: { extensions: ext } };
  }
  function toXapi(titles) {
    const actor = { objectType: 'Agent', name: mem.learner.name || mem.learner.id, account: { homePage: 'urn:vital', name: mem.learner.id } };
    const lanes = new Map(view().filter((e) => e.type === 'lane.started' && e.kind).map((e) => [e.session, e]));
    return view().filter((e) => (e.ict && e.type !== 'run.confidence') || (LANE_VERB[e.type] && lanes.has(e.session))).map((e) => { // confidence answers are survey data, not xAPI statements
      if (!e.ict) return laneStatement(e, lanes.get(e.session), actor);
      let verb = VERB[e.type] || 'experienced', result;
      if (e.type === 'run.completed') { verb = e.go ? 'passed' : e.mode === 'evaluation' ? 'failed' : 'completed'; result = { success: !!e.go, duration: isoDuration(e.time || 0), extensions: { 'urn:ictse:mode': e.mode, 'urn:ictse:errors': e.errors, 'urn:ictse:reason': e.reason || null } }; }
      if (e.type === 'test.submitted') { verb = e.pass ? 'passed' : 'failed'; result = { success: e.pass, score: { raw: e.correct, max: e.total, scaled: +(e.correct / e.total).toFixed(2) } }; }
      return { actor, verb: { id: `http://adlnet.gov/expapi/verbs/${verb}`, display: { 'en-US': verb } },
        object: { objectType: 'Activity', id: `urn:ictse:ict:${e.ict}${e.type === 'test.submitted' ? ':knowledge-check' : ''}`, definition: { name: { 'en-US': titles[e.ict] || e.ict } } },
        ...(result ? { result } : {}), timestamp: new Date(e.ts).toISOString(), context: { extensions: { 'urn:ictse:event': e.type, 'urn:ictse:schema': SCHEMA, 'urn:ictse:notice': RECORD_NOTICE } } };
    });
  }

  return {
    append, refresh, ensureUuids, mergeEvents, progress, kpis, activity, toXapi,
    get learner() { return mem.learner; }, setLearner(l) { refresh(); mem.learner = { ...mem.learner, ...l }; save(); bus.emit('store:learner', mem.learner); },
    get events() { return mem.events; }, get view() { return view(); }, get persistent() { return persistent; },
    // Start fresh for another account: a new record, so a new learner id (its name, unit and rank are cleared by the caller).
    reset() { refresh(); mem.learner = { ...mem.learner, id: newLearner().id }; mem.events = []; touch(); save(); bus.emit('store:reset'); },
    get recovered() { return recovered; },
  };
}
