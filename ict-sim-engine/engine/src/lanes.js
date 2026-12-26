// lanes.js — practice lanes (design 2026-12-12 §3). Pure: no DOM, no network.
// A lane runs several existing ICT scenarios back to back in evaluation mode on one clock (D12). New lanes take ICTs only;
// Additional skills are practised on their own (D4 addendum). Lanes stored before that rule may contain skills: their records
// (laneResult / laneHistory) still load and display, but they cannot be started again. Quick lanes are
// practice only — never an official Medic Table. Official Tables load into OFFICIAL_LANES once the lane sheets
// (Distribution A) are in hand; each must carry a `ref` citation and passes the same validateLane().
import { mulberry32, shuffle } from './engine/util.js';
import { canonId, canonEvents } from './engine/aliases.js';

export const LANE_MAX_TASKS = 8;
export const LANE_LIMIT_MIN_SEC = 60, LANE_LIMIT_MAX_SEC = 7200; // optional time limit: 1 min – 2 h
// Sources a new lane may have. Older records may also carry 'unit' (section lanes, since removed); they still read back.
export const LANE_SOURCES = ['self', 'official'];
export const OFFICIAL_LANES = []; // { id, title, tasks, timeLimitSec, randomize, source: 'official', ref } — none until source documents arrive
export const QUICK_LANE_ID = 'quick';

// l: { title, tasks, timeLimitSec, randomize, source, ref }. available: ICT ids that can run now. skills: Additional-skill ids,
// rejected with their own message (lanes are built from ICTs only — D4 addendum, D12). Returns an error string or null.
// Task ids are checked after the D4 id migration (aliases.js), so a lane saved with pre-D4 ICT ids still validates and runs.
export const LANE_SKILL_MSG = 'Lanes are built from ICTs only. Additional skills are practised on their own.';
export function validateLane(l, available = null, skills = []) {
  const t = String(l?.title ?? '').trim();
  if (!t || t.length > 120) return 'Title is required (120 characters max).';
  if (!Array.isArray(l.tasks) || !l.tasks.length) return 'Pick at least one task.';
  if (l.tasks.length > LANE_MAX_TASKS) return `A lane has at most ${LANE_MAX_TASKS} tasks.`;
  const ids = l.tasks.map(canonId);
  if (new Set(ids).size !== ids.length) return 'Each task can appear once per lane.';
  if (ids.some((id) => skills.includes(id))) return LANE_SKILL_MSG;
  if (available && ids.some((id) => !available.includes(id))) return 'A task in this lane is not available in this version.';
  const s = l.timeLimitSec;
  if (s != null && !(Number.isInteger(s) && s >= LANE_LIMIT_MIN_SEC && s <= LANE_LIMIT_MAX_SEC)) return 'Time limit must be 1–120 minutes, or none.';
  if (l.source && !LANE_SOURCES.includes(l.source)) return 'Unknown lane source.';
  if (l.source === 'official' && !String(l.ref || '').trim()) return 'An official lane needs its source citation.';
  return null;
}

// Minutes field → seconds (null when blank). Non-integers/out of range pass through for validateLane to reject.
export const limitFromMinutes = (v) => (v === '' || v == null ? null : Math.round(+v * 60));

// Run order: as listed, or shuffled with a recorded seed so the order is reproducible from the lane.started event.
// Ids are mapped to current ones first (D4), so a re-run of an old lane records and launches the current packages.
export const laneOrder = (tasks, randomize, seed) => { const t = tasks.map(canonId); return randomize ? shuffle(t, mulberry32(seed)) : t; };

// Result of one lane session from the event log. Lane clock = Σ time-on-task of the lane's runs (intros and debriefs
// excluded) — identical on every device. GO = every task GO and, when a limit is set, the clock within it.
// Time with the Simulation Guide open is not on the clock (the run's sim clock is paused); it is reported separately
// as `paused` (run.completed guidePausedSec; older runs lack it and count 0).
export function laneResult(events0, session) {
  const events = canonEvents(events0); // D4: pre-D4 ids map to current packages
  const st = events.find((e) => e.type === 'lane.started' && e.session === session); if (!st) return null;
  if (st.kind === 'trauma' || st.kind === 'medical') return patientLaneResult(events, st);
  const runs = new Map();
  for (const e of events) if (e.type === 'run.completed' && e.lane === session && e.mode === 'evaluation') runs.set(e.ict, e); // last run per task
  const order = Array.isArray(st.order) ? st.order : [];
  const num = (v) => (Number.isFinite(+v) && v !== null ? +v : 0);
  const tasks = order.map((ict) => { const r = runs.get(ict); return r ? { ict, run: r.uuid, go: !!r.go, time: num(r.time), errors: num(r.errors), paused: num(r.guidePausedSec), reason: r.reason || null, errorLog: Array.isArray(r.errorLog) ? r.errorLog : [] } : { ict, run: null, go: false, time: 0, errors: 0, paused: 0, reason: null, errorLog: [], missing: true }; });
  const time = tasks.reduce((a, t) => a + t.time, 0), limit = Number.isFinite(+st.limit) && st.limit > 0 ? +st.limit : null;
  const paused = tasks.reduce((a, t) => a + t.paused, 0);
  const overLimit = limit != null && time > limit, complete = tasks.every((t) => !t.missing);
  return { session, lane: st.lane, title: st.title, source: st.source || 'unit', startedAt: st.ts, order, tasks, time, paused, limit, overLimit, complete, go: complete && tasks.every((t) => t.go) && !overLimit };
}

// A trauma or medical lane writes no run.* events: its whole result is in its lane.completed. `complete` is false until that exists.
function patientLaneResult(events, st) {
  const done = events.find((e) => e.type === 'lane.completed' && e.session === st.session);
  const num = (v) => (Number.isFinite(+v) && v !== null ? +v : 0);
  return { session: st.session, lane: st.lane, title: st.title, source: st.source || 'self', startedAt: st.ts, order: Array.isArray(st.order) ? st.order : [], tasks: [],
    kind: st.kind, time: num(done?.time), paused: num(done?.guidePausedSec), guidePausedSec: num(done?.guidePausedSec), limit: null, overLimit: false, complete: !!done, go: !!done?.go,
    errors: num(done?.errors), errorLog: Array.isArray(done?.errorLog) ? done.errorLog : [], measures: done?.measures || {}, timers: done?.timers || {}, exam: done?.exam || null, marks: done?.marks || {} };
}

// Compact record for the lane.completed event (no error logs: those stay on the run events).
export const completedRecord = (r) => ({ session: r.session, lane: r.lane, title: r.title, source: r.source, tasks: r.tasks.map(({ ict, run, go, time, errors }) => ({ ict, run, go, time, errors })), go: r.go, time: r.time, limit: r.limit });

// Lane sessions, newest first: { session, lane, title, ts, status: 'go'|'nogo'|'abandoned'|'incomplete', time, limit }.
export function laneHistory(events0) {
  const events = canonEvents(events0);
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
