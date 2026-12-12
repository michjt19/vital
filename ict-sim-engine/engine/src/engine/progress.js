// progress.js — per-ICT progress projection from an ordered event list (oldest first).
// Shared by the device store (a Soldier's own record) and the trainer views (records pulled from the server),
// so a trainer always sees exactly the status the Soldier sees.
export const SUSTAIN_DAYS = 365, DUE_SOON_DAYS = 30;
const DAY = 86400000;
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

export function progressFrom(events, ictId, now = Date.now()) {
  const evs = events.filter((e) => e.ict === ictId && e.type !== 'ict.opened'); // viewing an intro is not training
  let li = -1; for (let i = evs.length - 1; i >= 0; i--) if (evs[i].type === 'ict.completed') { li = i; break; }
  const lastDone = li >= 0 ? evs[li] : null;
  const since = evs.slice(li + 1);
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
  if (p.completedAt) p.status = now > p.dueAt ? 'overdue' : p.dueAt - now < DUE_SOON_DAYS * DAY ? 'due' : 'complete';
  else p.status = p.touched ? 'in-progress' : 'not-started';
  p.eligible = p.simGoPending && p.testPassPending;
  return p;
}
