// nudge_unit.mjs — unit tests for src/nudge.js (dashboard nudge).
// Run from repo root: node ict-sim-engine/tests/nudge_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const N = await import('../engine/src/nudge.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const at = (iso, h = 12) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const run = (iso) => ({ type: 'run.completed', ict: 'tq', mode: 'instructional', ts: at(iso) });
const base = (o = {}) => ({ events: [], today: '2026-12-12', plans: [], ids: ['tq', 'io'], goal: 3, dismissed: {}, name: (id) => id.toUpperCase(), status: () => 'complete', ...o });

test('nothing useful → null', () => assert.equal(N.nudge(base()), null));
test('plan within 3 days with a task not current → prep that task', () => {
  const n = N.nudge(base({ plans: [{ title: 'Sergeant\'s Time', event_date: '2026-12-13', tasks: ['tq', 'io'] }], status: (id) => (id === 'io' ? 'in-progress' : 'complete') }));
  assert.equal(n.kind, 'plan'); assert.equal(n.ict, 'io'); assert.match(n.text, /^Tomorrow: Sergeant's Time\. Prep IO now\.$/); assert.equal(n.mode, 'instructional');
});
test('plan: today wording; >3 days, all current, or unavailable task → no plan nudge', () => {
  assert.match(N.nudge(base({ plans: [{ title: 'P', event_date: '2026-12-12', tasks: ['io'] }], status: () => 'not-started' })).text, /^Today/);
  assert.equal(N.nudge(base({ plans: [{ title: 'P', event_date: '2026-12-16', tasks: ['io'] }], status: () => 'not-started', events: [run('2026-12-12')] }))?.kind, undefined);
  assert.equal(N.nudge(base({ plans: [{ title: 'P', event_date: '2026-12-13', tasks: ['io'] }] })), null);
  assert.equal(N.nudge(base({ plans: [{ title: 'P', event_date: '2026-12-13', tasks: ['npa'] }], status: () => 'not-started', events: [run('2026-12-12')] })), null);
});
test('overdue beats idle and goal', () => {
  const n = N.nudge(base({ status: (id) => (id === 'io' ? 'overdue' : 'complete'), events: [run('2026-11-01')] }));
  assert.equal(n.kind, 'overdue'); assert.equal(n.ict, 'io'); assert.equal(n.mode, 'evaluation');
});
test('idle: ≥7 days since last run, never for brand-new users', () => {
  const n = N.nudge(base({ events: [run('2026-12-05')], status: (id) => (id === 'tq' ? 'complete' : 'in-progress') }));
  assert.equal(n.kind, 'idle'); assert.match(n.text, /7 days/); assert.equal(n.ict, 'io');
  assert.equal(N.nudge(base({ events: [run('2026-12-06')] })), null);
  assert.equal(N.nudge(base({ events: [] })), null);
});
test('goal: exactly one run short this week', () => {
  // 2026-12-12 is Saturday; week Mon 07 – Sun 13
  assert.equal(N.nudge(base({ events: [run('2026-12-08'), run('2026-12-09')] })).kind, 'goal');
  assert.equal(N.nudge(base({ events: [run('2026-12-08')] })), null);
  assert.equal(N.nudge(base({ events: [run('2026-12-08'), run('2026-12-09'), run('2026-12-10')] })), null);
});
test('dismissed today skips that kind only', () => {
  const ctx = { status: (id) => (id === 'io' ? 'overdue' : 'complete'), events: [run('2026-12-08'), run('2026-12-09')] };
  assert.equal(N.nudge(base({ ...ctx, dismissed: { overdue: '2026-12-12' } })).kind, 'goal');
  assert.equal(N.nudge(base({ ...ctx, dismissed: { overdue: '2026-12-11' } })).kind, 'overdue'); // yesterday's dismissal expired
});
test('isInactive: 14 days, never for no activity', () => {
  const now = at('2026-12-12');
  assert.equal(N.isInactive(now - 14 * 86400000, now), true); assert.equal(N.isInactive(now - 13 * 86400000, now), false); assert.equal(N.isInactive(null, now), false);
});

let failed = 0;
for (const [n, f] of tests) { try { await f(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n  ' + (e.message || e)); } }
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(failed ? 1 : 0);
