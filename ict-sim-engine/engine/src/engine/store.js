// store.js — event-sourced training record.
// Append-only events are the source of truth; progress, KPIs and activity are pure projections.
// Persisted to this device only (localStorage, with in-memory fallback). Exportable as xAPI statements.
import { isoDuration, newUuid } from './util.js';

const KEY = 'ictse.events.v1';
const SCHEMA = 1;
const DAY = 86400000;
// Identity for events recorded before uuids existed; stable so every device derives the same key.
export const legacyUuid = (ev) => `legacy:${ev.ts}:${ev.type}:${ev.ict ?? ''}`;
export const SUSTAIN_DAYS = 365, DUE_SOON_DAYS = 30;

export function createStore(bus) {
  let mem = { schema: SCHEMA, learner: null, events: [] }, persistent = true;
  let recovered = null; // never silently discard an unreadable or other-version record: keep a copy aside and say so
  try { const raw = localStorage.getItem(KEY); if (raw) { let d = null; try { d = JSON.parse(raw); } catch { /* corrupt */ }
      if (d && d.schema === SCHEMA && Array.isArray(d.events)) mem = d;
      else { const bak = KEY + '.unreadable.' + Date.now(); localStorage.setItem(bak, raw); recovered = bak; } } } catch { persistent = false; }
  if (!mem.learner) mem.learner = { id: 'L-' + Math.random().toString(36).slice(2, 8).toUpperCase(), name: '', unit: '', rank: '' };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { persistent = false; } };

  function append(type, data = {}) {
    const ev = { id: mem.events.length + 1, ts: Date.now(), type, ...data, uuid: newUuid() };
    mem.events.push(ev); save(); bus.emit('store:append', ev); return ev;
  }

  const ident = (e) => e.uuid ?? legacyUuid(e);
  function ensureUuids() { let n = 0; for (const e of mem.events) if (!e.uuid) { e.uuid = legacyUuid(e); n++; } if (n) save(); return n; }
  // Add events not already present (by uuid, or legacy key for uuid-less); chronological order, ids renumbered.
  function mergeEvents(incoming) {
    const have = new Set(mem.events.map(ident));
    const add = (incoming || []).filter((e) => e && typeof e.ts === 'number' && typeof e.type === 'string' && !have.has(ident(e)) && have.add(ident(e)));
    mem.events = [...mem.events, ...add].sort((x, y) => x.ts - y.ts).map((e, i) => ({ ...e, id: i + 1 }));
    save(); bus.emit('store:reset'); return add.length;
  }

  // ---------- projections ----------
  function progress(ictId) {
    const evs = mem.events.filter((e) => e.ict === ictId && e.type !== 'ict.opened'); // viewing an intro is not training
    const lastDone = [...evs].reverse().find((e) => e.type === 'ict.completed');
    const since = evs.filter((e) => !lastDone || e.id > lastDone.id);
    const evalRuns = evs.filter((e) => e.type === 'run.completed' && e.mode === 'evaluation');
    const tests = evs.filter((e) => e.type === 'test.submitted');
    const p = {
      ict: ictId, touched: evs.length > 0, lastPlayed: evs.length ? evs[evs.length - 1].ts : null,
      evalRuns: evalRuns.length, evalGo: evalRuns.filter((e) => e.go).length, lastEval: evalRuns[evalRuns.length - 1] || null,
      bestTime: evalRuns.filter((e) => e.go).reduce((m, e) => Math.min(m, e.time), Infinity),
      tests: tests.length, testsPassed: tests.filter((e) => e.pass).length,
      instrRuns: evs.filter((e) => e.type === 'run.completed' && e.mode === 'instructional').length,
      simGoPending: since.some((e) => e.type === 'run.completed' && e.mode === 'evaluation' && e.go),
      testPassPending: since.some((e) => e.type === 'test.submitted' && e.pass),
      completedAt: lastDone ? lastDone.ts : null, completions: evs.filter((e) => e.type === 'ict.completed').length,
    };
    p.dueAt = p.completedAt ? p.completedAt + SUSTAIN_DAYS * DAY : null;
    const now = Date.now();
    if (p.completedAt) p.status = now > p.dueAt ? 'overdue' : p.dueAt - now < DUE_SOON_DAYS * DAY ? 'due' : 'complete';
    else p.status = p.touched ? 'in-progress' : 'not-started';
    p.eligible = p.simGoPending && p.testPassPending;
    return p;
  }
  function kpis(ictIds) {
    const ps = ictIds.map(progress);
    const runs = mem.events.filter((e) => e.type === 'run.completed' && e.mode === 'evaluation');
    const tests = mem.events.filter((e) => e.type === 'test.submitted');
    return {
      available: ictIds.length,
      complete: ps.filter((p) => ['complete', 'due'].includes(p.status)).length,
      due: ps.filter((p) => p.status === 'due' || p.status === 'overdue').length,
      inProgress: ps.filter((p) => p.status === 'in-progress').length,
      goRate: runs.length ? Math.round((runs.filter((e) => e.go).length / runs.length) * 100) : null,
      evalRuns: runs.length,
      testPassRate: tests.length ? Math.round((tests.filter((e) => e.pass).length / tests.length) * 100) : null,
      minutes: Math.round(mem.events.filter((e) => e.type === 'run.completed').reduce((a, e) => a + (e.time || 0), 0) / 60),
    };
  }
  const activity = (n = 10) => mem.events.filter((e) => ['run.completed', 'test.submitted', 'ict.completed', 'run.abandoned', 'practice.completed', 'orientation.completed'].includes(e.type)).slice(-n).reverse();

  // ---------- xAPI export (ADL verbs) ----------
  const VERB = { 'run.started': 'initialized', 'run.abandoned': 'terminated', 'practice.completed': 'completed', 'ict.completed': 'completed', 'orientation.completed': 'completed' };
  function toXapi(titles) {
    const actor = { objectType: 'Agent', name: mem.learner.name || mem.learner.id, account: { homePage: 'urn:vital', name: mem.learner.id } };
    return mem.events.filter((e) => e.ict).map((e) => {
      let verb = VERB[e.type] || 'experienced', result;
      if (e.type === 'run.completed') { verb = e.go ? 'passed' : e.mode === 'evaluation' ? 'failed' : 'completed'; result = { success: !!e.go, duration: isoDuration(e.time || 0), extensions: { 'urn:ictse:mode': e.mode, 'urn:ictse:errors': e.errors, 'urn:ictse:reason': e.reason || null } }; }
      if (e.type === 'test.submitted') { verb = e.pass ? 'passed' : 'failed'; result = { success: e.pass, score: { raw: e.correct, max: e.total, scaled: +(e.correct / e.total).toFixed(2) } }; }
      return { actor, verb: { id: `http://adlnet.gov/expapi/verbs/${verb}`, display: { 'en-US': verb } },
        object: { objectType: 'Activity', id: `urn:ictse:ict:${e.ict}${e.type === 'test.submitted' ? ':knowledge-check' : ''}`, definition: { name: { 'en-US': titles[e.ict] || e.ict } } },
        ...(result ? { result } : {}), timestamp: new Date(e.ts).toISOString(), context: { extensions: { 'urn:ictse:event': e.type, 'urn:ictse:schema': SCHEMA } } };
    });
  }

  return {
    append, ensureUuids, mergeEvents, progress, kpis, activity, toXapi,
    get learner() { return mem.learner; }, setLearner(l) { mem.learner = { ...mem.learner, ...l }; save(); bus.emit('store:learner', mem.learner); },
    get events() { return mem.events; }, get persistent() { return persistent; },
    reset() { mem.events = []; save(); bus.emit('store:reset'); },
    get recovered() { return recovered; },
    backup() { return { format: 'ictse-backup', schema: SCHEMA, exported: new Date().toISOString(), learner: mem.learner, events: mem.events }; },
    // Merge a backup into this device: de-duplicates by uuid (legacy key for old events), keeps chronological order, renumbers ids.
    restore(b) {
      if (!b || b.format !== 'ictse-backup' || b.schema !== SCHEMA || !Array.isArray(b.events)) throw new Error('Not a VITAL backup (or from an incompatible version).');
      const added = mergeEvents(b.events);
      if (!mem.learner.name && b.learner?.name) mem.learner = { ...mem.learner, name: b.learner.name, unit: b.learner.unit || '' };
      save(); bus.emit('store:learner'); return added;
    },
  };
}
