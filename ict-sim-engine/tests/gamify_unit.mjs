// gamify_unit.mjs — unit tests for src/gamify.js (Phase 3.3).
// Run from repo root: node ict-sim-engine/tests/gamify_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const G = await import('../engine/src/gamify.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const at = (iso, h = 12) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const run = (iso, extra = {}) => ({ type: 'run.completed', ict: 'tq', mode: 'instructional', ts: at(iso), ...extra });
const ev = (iso, go = true, ict = 'tq') => run(iso, { mode: 'evaluation', go, ict });

test('streak: ends today, or yesterday when nothing yet today; gaps break it', () => {
  const e = [run('2026-12-08'), run('2026-12-09'), run('2026-12-10'), run('2026-12-11')];
  assert.equal(G.streak(e, '2026-12-11'), 4);
  assert.equal(G.streak(e, '2026-12-12'), 4);  // no run yet today — still alive
  assert.equal(G.streak(e, '2026-12-13'), 0);  // missed yesterday
  assert.equal(G.streak([...e, run('2026-12-12')], '2026-12-12'), 5);
  assert.equal(G.streak([run('2026-12-10'), run('2026-12-12')], '2026-12-12'), 1);
});
test('streak: ignores non-run events; month and year boundaries', () => {
  assert.equal(G.streak([{ type: 'ict.opened', ts: at('2026-12-12') }], '2026-12-12'), 0);
  assert.equal(G.streak([run('2026-12-31'), run('2027-01-01')], '2027-01-01'), 2);
  assert.equal(G.streak([{ type: 'practice.completed', ts: at('2026-12-12') }], '2026-12-12'), 1);
});
test('longestStreak', () => assert.equal(G.longestStreak([run('2026-11-01'), run('2026-11-02'), run('2026-11-03'), run('2026-12-01'), run('2026-12-01')]), 3));
test('weekProgress: Monday–Sunday, counts runs', () => {
  // 2026-12-12 is a Saturday → week Mon 07 … Sun 13
  const w = G.weekProgress([run('2026-12-06'), run('2026-12-07'), run('2026-12-07'), run('2026-12-13'), run('2026-12-14')], '2026-12-12', 3);
  assert.deepEqual(w, { done: 3, goal: 3, start: '2026-12-07', end: '2026-12-13' });
  assert.equal(G.weekProgress([], '2026-12-14').start, '2026-12-14'); // Monday starts its own week
  assert.equal(G.weekProgress([], '2026-12-13').start, '2026-12-07'); // Sunday belongs to the week before
});
test('clampGoal: 1–7, default 3 on junk', () => {
  assert.deepEqual([G.clampGoal(0), G.clampGoal(9), G.clampGoal('4'), G.clampGoal('x')], [1, 7, 4, 3]);
});
test('badges: each trigger', () => {
  const ctx = { ids68W: ['tq', 'io'], ictIds: ['tq', 'io'], now: at('2026-12-12') };
  const get = (events) => Object.fromEntries(G.badges(events, ctx).map((b) => [b.id, b.earned]));
  assert.deepEqual(Object.values(get([])).filter(Boolean), []);
  const b = get([run('2026-12-01'), ev('2026-12-02', false), ev('2026-12-03'), ev('2026-12-04'), ev('2026-12-05'), { type: 'orientation.completed', ts: at('2026-12-01') }]);
  assert.equal(b['first-run'], true); assert.equal(b['first-go'], true); assert.equal(b.orientation, true);
  assert.equal(b['streak-5'], true); assert.equal(b.sharpshooter, true); assert.equal(b['active-30'], false); assert.equal(b['task-complete'], false);
  assert.equal(get([ev('2026-12-01'), ev('2026-12-02', true, 'io'), ev('2026-12-03')]).sharpshooter, false); // not the same ICT
  assert.equal(get([ev('2026-12-01'), ev('2026-12-02'), ev('2026-12-03', false), ev('2026-12-04')]).sharpshooter, false); // NO-GO breaks it
  const days = Array.from({ length: 30 }, (_, i) => run(`2026-10-${String(i + 1).padStart(2, '0')}`));
  assert.equal(get(days)['active-30'], true);
  const done = (ict) => ({ type: 'ict.completed', ict, ts: at('2026-12-10') });
  assert.equal(get([done('tq')])['task-complete'], true); assert.equal(get([done('tq')])['all-68w'], false);
  assert.equal(get([done('tq'), done('io')])['all-68w'], true);
  assert.equal(G.badges([done('tq')], { ids68W: [], now: ctx.now }).find((x) => x.id === 'all-68w').earned, false);
});
test('badges: ICT-named badges (First ICT Checked Off, Sharpshooter) count ICTs only; habit badges count all practice (D4 addendum)', () => {
  const ctx = { ids68W: ['io'], ictIds: ['io'], now: at('2026-12-12') };
  const get = (events) => Object.fromEntries(G.badges(events, ctx).map((b) => [b.id, b.earned]));
  const sk = [ev('2026-12-01', true, 'skill'), ev('2026-12-02', true, 'skill'), ev('2026-12-03', true, 'skill'), { type: 'ict.completed', ict: 'skill', ts: at('2026-12-03') }];
  const b = get(sk);
  assert.equal(b.sharpshooter, false, 'three skill GOs are not an ICT streak'); assert.equal(b['task-complete'], false, 'a skill completion is not an ICT');
  assert.equal(b['first-run'], true); assert.equal(b['first-go'], true, 'habit badges still count skills');
  const ic = get([ev('2026-12-01', true, 'io'), ev('2026-12-02', true, 'skill'), ev('2026-12-03', true, 'io'), ev('2026-12-04', true, 'io'), { type: 'ict.completed', ict: 'io', ts: at('2026-12-04') }]);
  assert.equal(ic.sharpshooter, true, 'a skill run between ICT GOs does not break the ICT streak'); assert.equal(ic['task-complete'], true);
});
test('newlyEarned: only badges not yet announced', () => {
  const ctx = { ids68W: [], now: Date.now() };
  const events = [run('2026-12-01'), { type: 'achievement.earned', badge: 'first-run', ts: at('2026-12-01') }, ev('2026-12-02')];
  assert.deepEqual(G.newlyEarned(G.badges(events, ctx), events).map((b) => b.id), ['first-go']);
  assert.equal(G.badges(events, ctx).find((b) => b.id === 'first-run').earnedAt, at('2026-12-01'));
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
