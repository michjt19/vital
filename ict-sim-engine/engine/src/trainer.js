// trainer.js — Phase 2.2–2.4 projections over section Soldiers' training records. Pure: no DOM, no network.
// Status rules are the Soldier's own (engine/progress.js), so trainer and Soldier never disagree.
import { progressFrom } from './engine/progress.js';

const DAY = 86400000;
export const WEAK_MIN_SOLDIERS = 3; // below this, weak spots carry a "may not be representative" footnote (spec 2.4)
export const RED_NOGO_STREAK = 2;   // ≥2 consecutive evaluation NO-GOs turns a heat-map cell red (spec 2.3)

export const displayName = (p) => [p?.rank, p?.full_name].filter(Boolean).join(' ') || 'No name on profile';

// Group rows ({ user_id, payload }) into Map(uid → events oldest-first). Rows lacking a payload are skipped.
export function groupEvents(rows) {
  const m = new Map();
  for (const r of rows || []) { if (!r || !r.payload) continue; if (!m.has(r.user_id)) m.set(r.user_id, []); m.get(r.user_id).push(r.payload); }
  for (const l of m.values()) l.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  return m;
}

// 2.2 roster. members: [{ user_id, unit_id, profile }]. One row per Soldier.
export function rosterRows(members, evsByUser, ictIds, now = Date.now()) {
  return (members || []).map((m) => {
    const evs = evsByUser.get(m.user_id) || [], ps = ictIds.map((id) => progressFrom(evs, id, now));
    const n = (s) => ps.filter((p) => p.status === s).length;
    const last = evs.reduce((t, e) => (e.type !== 'ict.opened' && e.ts > t ? e.ts : t), 0);
    return {
      uid: m.user_id, unitId: m.unit_id, name: displayName(m.profile), rank: m.profile?.rank || '', mos: m.profile?.mos || '',
      current: n('complete') + n('due'), due: n('due'), overdue: n('overdue'), notStarted: n('not-started'), lastActive: last || null,
    };
  });
}

export function sortRows(rows, key, dir = 1) {
  const v = (r) => r[key] ?? (typeof rows[0]?.[key] === 'string' ? '' : -Infinity);
  return [...rows].sort((a, b) => { const x = v(a), y = v(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || a.name.localeCompare(b.name); });
}

// errorLog entries are from synced records: keep only well-formed { step, code } objects.
const logOf = (r) => (Array.isArray(r.errorLog) ? r.errorLog.filter((x) => x && typeof x === 'object' && typeof x.step === 'string') : []);

// Most frequent step id in the error logs of the given runs (ties → first seen), or null.
function mostMissed(runs) {
  const c = new Map(); for (const r of runs) for (const e of logOf(r)) c.set(e.step, (c.get(e.step) || 0) + 1);
  let best = null, n = 0; for (const [k, v] of c) if (v > n) { best = k; n = v; } return best;
}

// 2.3 heat-map cell for one Soldier × ICT.
// cls: 'go' (GO, current) | 'due' (≤30 d to sustain) | 'red' (overdue, or ≥2 consecutive eval NO-GOs) | 'none' (no data) | 'progress' (training, not yet GO)
export function heatCell(evs, ictId, now = Date.now()) {
  const p = progressFrom(evs || [], ictId, now);
  const runs = (evs || []).filter((e) => e.ict === ictId && e.type === 'run.completed' && e.mode === 'evaluation');
  const tail = runs.slice(-RED_NOGO_STREAK), streak = tail.length === RED_NOGO_STREAK && tail.every((e) => !e.go);
  const cls = p.status === 'overdue' || streak ? 'red' : p.status === 'due' ? 'due' : p.status === 'complete' ? 'go' : p.touched ? 'progress' : 'none';
  return { cls, status: p.status, lastEval: runs.length ? runs[runs.length - 1].ts : null, go: runs.filter((e) => e.go).length, nogo: runs.filter((e) => !e.go).length, missedStep: mostMissed(runs), nogoStreak: streak };
}

// 2.4 weak spots over evaluation runs in the last `days` days.
// pkgs: Map(ictId → { STEPS, ERRORS }). Runs recorded before step tracking (no errorLog) are counted in `legacyRuns`
// and excluded from rates, so a rate is never diluted by runs that could not have recorded a miss.
export function weakSpots(evsByUser, pkgs, days, now = Date.now()) {
  const from = now - days * DAY, per = new Map(), soldiers = new Set(); let legacyRuns = 0;
  for (const [uid, evs] of evsByUser) for (const e of evs) {
    if (e.type !== 'run.completed' || e.mode !== 'evaluation' || !(e.ts >= from && e.ts <= now) || !pkgs.has(e.ict)) continue;
    if (!Array.isArray(e.errorLog)) { legacyRuns++; continue; }
    soldiers.add(uid);
    if (!per.has(e.ict)) per.set(e.ict, { runs: 0, steps: new Map() });
    const t = per.get(e.ict); t.runs++;
    const seen = new Set();
    for (const { step, code } of logOf(e)) {
      if (!t.steps.has(step)) t.steps.set(step, { misses: 0, critical: false, soldiers: new Set() });
      const s = t.steps.get(step);
      if (!seen.has(step)) { s.misses++; seen.add(step); }
      s.soldiers.add(uid); if (pkgs.get(e.ict).ERRORS?.[code]?.critical) s.critical = true;
    }
  }
  const rows = [];
  for (const [ict, t] of per) for (const [step, s] of t.steps) {
    const st = pkgs.get(ict).STEPS.find((x) => x.id === step);
    rows.push({ ict, step, title: st ? st.title : step, missRate: s.misses / t.runs, misses: s.misses, runs: t.runs, critical: s.critical, soldiers: s.soldiers.size });
  }
  rows.sort((a, b) => b.missRate - a.missRate || b.misses - a.misses || a.title.localeCompare(b.title));
  return { rows, soldiersWithData: soldiers.size, legacyRuns, thin: soldiers.size < WEAK_MIN_SOLDIERS };
}
