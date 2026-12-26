// progress.js — per-ICT progress projection from an ordered event list (oldest first).
// Used by the device store for a Soldier's own record.
import { ICTL_SL1 } from '../ictl-sl1.js';
export const DUE_SOON_DAYS = 30;
const DAY = 86400000;
// "Sustain by" (decisions.md D15) follows each ICT's ICTL sustainment frequency, not a fixed year. It is a practice prompt,
// never a qualification date. ICTL codes (ictl-68w-2026-04.json freqLegend) → days: annual 12 months, semiannual 6 months,
// quarterly 3 months (exactly the three freqLegend codes). An unmapped code never defaults: it fails package registration
// (registry.js) and tests/d4_unit.mjs (every SL1 sustainFreq must be one of these keys).
export const SUSTAIN_FREQ_DAYS = Object.freeze({ AN: 365, SA: 182, QT: 91 });
const FREQ_BY_NUMBER = new Map(ICTL_SL1.map((t) => [t.number, t.sustainFreq]));
// Days in the sustainment cycle for an ICT task number (from the bundled ICTL SL1 list), or null if it has none.
export const sustainDaysFor = (number) => (FREQ_BY_NUMBER.has(number) ? SUSTAIN_FREQ_DAYS[FREQ_BY_NUMBER.get(number)] ?? null : null);
export const CONF_MIN_TASK = 3, CONF_MIN_DASH = 5; // spec 3.2: task delta shown from 3 paired runs; dashboard tile from 5

// Phase 3.2 confidence pairs: evaluation runs with a numeric confidence_pre and a run.confidence post for the same run.
// Skipped answers (null / no post event) are excluded, never counted as zero. Returns { n, avg } (avg null when n = 0).
export function confidencePairs(events, ictId = null) {
  const post = new Map();
  for (const e of events) if (e.type === 'run.confidence' && Number.isFinite(e.confidence_post) && (!ictId || e.ict === ictId)) post.set(e.run, e.confidence_post);
  const d = [];
  for (const e of events) if (e.type === 'run.completed' && e.mode === 'evaluation' && (!ictId || e.ict === ictId) && Number.isFinite(e.confidence_pre) && post.has(e.uuid)) d.push(post.get(e.uuid) - e.confidence_pre);
  return { n: d.length, avg: d.length ? d.reduce((a, b) => a + b, 0) / d.length : null };
}

// cycleDays: the package's sustainment cycle in days (sustainDaysFor its ICT number), or null for no cycle — Additional
// skills (D4 addendum) and tests that only count runs. With no cycle a completed task stays 'complete' and dueAt is null.
export function progressFrom(events, ictId, now = Date.now(), cycleDays = null) {
  const evs = events.filter((e) => e.ict === ictId && e.type !== 'ict.opened'); // viewing an intro is not training
  let li = -1; for (let i = evs.length - 1; i >= 0; i--) if (evs[i].type === 'ict.completed') { li = i; break; }
  const lastDone = li >= 0 ? evs[li] : null;
  const since = evs.slice(li + 1);
  const evalRuns = evs.filter((e) => e.type === 'run.completed' && e.mode === 'evaluation');
  const tests = evs.filter((e) => e.type === 'test.submitted');
  const graded = evalRuns.filter((e) => e.result !== 'decision-only'); // a decision-only run is practice: never GO or NO-GO
  const drills = evs.filter((e) => e.type === 'practice.completed' || (e.type === 'run.completed' && !graded.includes(e)));
  const p = {
    ict: ictId, touched: evs.length > 0, lastPlayed: evs.length ? evs[evs.length - 1].ts : null,
    evalRuns: evalRuns.length, evalGo: evalRuns.filter((e) => e.go).length, lastEval: evalRuns[evalRuns.length - 1] || null,
    lastGraded: graded[graded.length - 1] || null, lastPractice: drills.length ? drills[drills.length - 1].ts : null, // Home (home.js)
    bestTime: evalRuns.filter((e) => e.go).reduce((m, e) => Math.min(m, e.time), Infinity),
    tests: tests.length, testsPassed: tests.filter((e) => e.pass).length,
    instrRuns: evs.filter((e) => e.type === 'run.completed' && e.mode === 'instructional').length,
    simGoPending: since.some((e) => e.type === 'run.completed' && e.mode === 'evaluation' && e.go),
    testPassPending: since.some((e) => e.type === 'test.submitted' && e.pass),
    completedAt: lastDone ? lastDone.ts : null, completions: evs.filter((e) => e.type === 'ict.completed').length,
  };
  p.cycleDays = cycleDays;
  p.dueAt = p.completedAt && cycleDays ? p.completedAt + cycleDays * DAY : null;
  if (p.completedAt) p.status = p.dueAt == null ? 'complete' : now > p.dueAt ? 'overdue' : p.dueAt - now < DUE_SOON_DAYS * DAY ? 'due' : 'complete';
  else p.status = p.touched ? 'in-progress' : 'not-started';
  p.eligible = p.simGoPending && p.testPassPending;
  return p;
}
