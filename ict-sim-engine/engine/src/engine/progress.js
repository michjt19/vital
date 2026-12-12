// progress.js — per-ICT progress projection from an ordered event list (oldest first).
// Shared by the device store (a Soldier's own record) and the trainer views (records pulled from the server),
// so a trainer always sees exactly the status the Soldier sees.
export const SUSTAIN_DAYS = 365, DUE_SOON_DAYS = 30;
const DAY = 86400000;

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
