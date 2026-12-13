// lanes.js — practice lanes (design 2026-12-12 §3). Pure: no DOM, no network.
// A lane runs several existing ICTs back to back in evaluation mode on one clock. Unit-built and quick lanes are
// practice only — never an official Medic Table. Official Tables load into OFFICIAL_LANES once the lane sheets
// (Distribution A) are in hand; each must carry a `ref` citation and passes the same validateLane().
import { mulberry32, shuffle } from './engine/util.js';

export const LANE_MAX_TASKS = 8;
export const LANE_LIMIT_MIN_SEC = 60, LANE_LIMIT_MAX_SEC = 7200; // optional time limit: 1 min – 2 h
export const LANE_SOURCES = ['unit', 'self', 'official'];
export const OFFICIAL_LANES = []; // { id, title, tasks, timeLimitSec, randomize, source: 'official', ref } — none until source documents arrive
export const QUICK_LANE_ID = 'quick';

// l: { title, tasks, timeLimitSec, randomize, source, ref }. available: ids that can run now. Returns an error string or null.
export function validateLane(l, available = null) {
  const t = String(l?.title ?? '').trim();
  if (!t || t.length > 120) return 'Title is required (120 characters max).';
  if (!Array.isArray(l.tasks) || !l.tasks.length) return 'Pick at least one task.';
  if (l.tasks.length > LANE_MAX_TASKS) return `A lane has at most ${LANE_MAX_TASKS} tasks.`;
  if (new Set(l.tasks).size !== l.tasks.length) return 'Each task can appear once per lane.';
  if (available && l.tasks.some((id) => !available.includes(id))) return 'A task in this lane is not available in this version.';
  const s = l.timeLimitSec;
  if (s != null && !(Number.isInteger(s) && s >= LANE_LIMIT_MIN_SEC && s <= LANE_LIMIT_MAX_SEC)) return 'Time limit must be 1–120 minutes, or none.';
  if (l.source && !LANE_SOURCES.includes(l.source)) return 'Unknown lane source.';
  if (l.source === 'official' && !String(l.ref || '').trim()) return 'An official lane needs its source citation.';
  return null;
}

// Minutes field → seconds (null when blank). Non-integers/out of range pass through for validateLane to reject.
export const limitFromMinutes = (v) => (v === '' || v == null ? null : Math.round(+v * 60));

// Run order: as listed, or shuffled with a recorded seed so the order is reproducible from the lane.started event.
export const laneOrder = (tasks, randomize, seed) => (randomize ? shuffle(tasks.slice(), mulberry32(seed)) : tasks.slice());

// Server row → lane definition.
export const fromRow = (r) => ({ id: r.id, unitId: r.unit_id, title: r.title, tasks: r.tasks || [], timeLimitSec: r.time_limit_sec ?? null, randomize: !!r.randomize, notes: r.notes || '', source: 'unit' });

// Result of one lane session from the event log. Lane clock = Σ time-on-task of the lane's runs (intros and debriefs
// excluded) — identical on every device. GO = every task GO and, when a limit is set, the clock within it.
export function laneResult(events, session) {
  const st = events.find((e) => e.type === 'lane.started' && e.session === session); if (!st) return null;
  const runs = new Map();
  for (const e of events) if (e.type === 'run.completed' && e.lane === session && e.mode === 'evaluation') runs.set(e.ict, e); // last run per task
  const order = Array.isArray(st.order) ? st.order : [];
  const tasks = order.map((ict) => { const r = runs.get(ict); return r ? { ict, run: r.uuid, go: !!r.go, time: Number.isFinite(+r.time) ? +r.time : 0, errors: Number.isFinite(+r.errors) ? +r.errors : 0, reason: r.reason || null, errorLog: Array.isArray(r.errorLog) ? r.errorLog : [] } : { ict, run: null, go: false, time: 0, errors: 0, reason: null, errorLog: [], missing: true }; });
  const time = tasks.reduce((a, t) => a + t.time, 0), limit = Number.isFinite(+st.limit) && st.limit > 0 ? +st.limit : null;
  const overLimit = limit != null && time > limit, complete = tasks.every((t) => !t.missing);
  return { session, lane: st.lane, title: st.title, source: st.source || 'unit', startedAt: st.ts, order, tasks, time, limit, overLimit, complete, go: complete && tasks.every((t) => t.go) && !overLimit };
}

// Compact record for the lane.completed event (no error logs: those stay on the run events).
export const completedRecord = (r) => ({ session: r.session, lane: r.lane, title: r.title, source: r.source, tasks: r.tasks.map(({ ict, run, go, time, errors }) => ({ ict, run, go, time, errors })), go: r.go, time: r.time, limit: r.limit });

// Lane sessions, newest first: { session, lane, title, ts, status: 'go'|'nogo'|'abandoned'|'incomplete', time, limit }.
export function laneHistory(events) {
  const by = new Map();
  for (const e of events) {
    if (e.type === 'lane.started') by.set(e.session, { session: e.session, lane: e.lane, title: e.title, ts: e.ts, status: 'incomplete', time: null, limit: e.limit ?? null, source: e.source || 'unit' });
    else if ((e.type === 'lane.completed' || e.type === 'lane.abandoned') && by.has(e.session)) {
      const h = by.get(e.session);
      if (e.type === 'lane.completed') Object.assign(h, { status: e.go ? 'go' : 'nogo', time: Number.isFinite(+e.time) ? +e.time : null, ts: e.ts });
      else if (h.status === 'incomplete') h.status = 'abandoned';
    }
  }
  return [...by.values()].sort((a, b) => b.ts - a.ts);
}

// Trainer view: per lane id over section Soldiers. evsByUser: Map(uid → events). Returns Map(laneId → { attempts, go, last: Map(uid → {go, time, ts}) }).
export function laneStats(evsByUser) {
  const out = new Map();
  for (const [uid, evs] of evsByUser) for (const e of evs) {
    if (e.type !== 'lane.completed' || typeof e.lane !== 'string') continue;
    if (!out.has(e.lane)) out.set(e.lane, { attempts: 0, go: 0, last: new Map() });
    const s = out.get(e.lane); s.attempts++; if (e.go === true) s.go++;
    const prev = s.last.get(uid); if (!prev || e.ts > prev.ts) s.last.set(uid, { go: e.go === true, time: Number.isFinite(+e.time) ? +e.time : null, ts: e.ts });
  }
  return out;
}
