// nudge_unit.mjs — unit tests for src/nudge.js (dashboard nudge).
// Run from repo root: node ict-sim-engine/tests/nudge_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const N = await import('../engine/src/nudge.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const at = (iso, h = 12) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const run = (iso) => ({ type: 'run.completed', ict: 'tq', mode: 'instructional', ts: at(iso) });
const base = (o = {}) => ({ events: [], today: '2026-12-12', ids: ['tq', 'io'], goal: 3, dismissed: {}, name: (id) => id.toUpperCase(), status: () => 'complete', ...o });

test('nothing useful → null', () => assert.equal(N.nudge(base()), null));
test('no plan nudge exists any more (plans removed)', () => assert.ok(!('NUDGE_PLAN_DAYS' in N) && !('isInactive' in N)));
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

let failed = 0;
for (const [n, f] of tests) { try { await f(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n  ' + (e.message || e)); } }
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(failed ? 1 : 0);
