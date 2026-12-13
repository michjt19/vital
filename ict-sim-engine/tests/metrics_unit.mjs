// metrics_unit.mjs — unit tests for src/metrics.js (fellowship measures).
// Run from repo root: node ict-sim-engine/tests/metrics_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const M = await import('../engine/src/metrics.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('buildTimer: counts only visible time', () => {
  let t = 0; const b = M.buildTimer(() => t);
  assert.equal(b.seconds(), null);
  b.start(false); t = 60000; assert.equal(b.seconds(), 60);
  b.visible(true); t = 600000; assert.equal(b.seconds(), 60);   // hidden 9 min: not counted
  b.visible(false); t = 630000; assert.equal(b.seconds(), 90);
  b.visible(false); assert.equal(b.seconds(), 90);              // repeat visible is a no-op
  assert.equal(b.stop(), 90); assert.equal(b.running, false); assert.equal(b.seconds(), null);
});
test('buildTimer: started while hidden waits for visible; restart resets', () => {
  let t = 0; const b = M.buildTimer(() => t);
  b.start(true); t = 5000; assert.equal(b.seconds(), 0); b.visible(false); t = 8000; assert.equal(b.seconds(), 3);
  b.start(false); t = 9000; assert.equal(b.seconds(), 1);
  b.stop(); b.visible(false); assert.equal(b.seconds(), null);  // visibility changes after stop do nothing
});
test('fmtDur', () => {
  assert.deepEqual([M.fmtDur(45), M.fmtDur(372), M.fmtDur(600), M.fmtDur(3780), M.fmtDur(null), M.fmtDur('x')], ['45 s', '6 min 12 s', '10 min', '1 h 3 min', '—', '—']);
});
const DATA = { enrolled: 10, sections: 2, months: [
  { month: '2026-11', active: 6, eval_runs: 20, eval_go: 12, conf_pairs: 4, conf_sum: 6, plans: 2, plan_sec_median: 700, plans_under_target: 1 },
  { month: '2026-12', active: 9, eval_runs: 0, eval_go: 0, conf_pairs: 0, conf_sum: 0, plans: 0, plan_sec_median: null, plans_under_target: 0 },
] };
test('summarize: rates, nulls where no data', () => {
  const s = M.summarize(DATA);
  assert.equal(s.enrolled, 10); assert.equal(s.thin, false);
  const [a, b] = s.months;
  assert.equal(a.mau, 0.6); assert.equal(a.goRate, 0.6); assert.equal(a.confAvg, 1.5); assert.equal(a.planMedian, 700); assert.equal(a.planUnder, 0.5);
  assert.equal(b.goRate, null); assert.equal(b.confAvg, null); assert.equal(b.planMedian, null); assert.equal(b.planUnder, null);
  assert.equal(s.current.month, '2026-12'); assert.equal(s.current.mau, 0.9);
});
test('summarize: thin below 3 Soldiers; zero enrolled → mau null; junk → null', () => {
  assert.equal(M.summarize({ ...DATA, enrolled: 2 }).thin, true);
  assert.equal(M.summarize({ enrolled: 0, months: [{ month: '2026-12', active: 0 }] }).months[0].mau, null);
  assert.equal(M.summarize(null), null); assert.equal(M.summarize({}), null);
});
test('summarize: untrusted strings coerce to numbers', () => {
  const s = M.summarize({ enrolled: '<b>4</b>', months: [{ month: '2026-12', active: 'x', eval_runs: '3', eval_go: 2 }] });
  assert.equal(s.enrolled, 0); assert.equal(s.months[0].active, 0); assert.equal(s.months[0].evalRuns, 3);
});
test('toCsv: header, note, one row per month, escapes', () => {
  const c = M.toCsv(M.summarize(DATA), 'BACH, "HESD"').trim().split('\n');
  assert.ok(c[0].startsWith('# VITAL unit metrics') && c[0].includes('not a measure of clinical competence'));
  assert.equal(c[1].split(',')[0], 'month'); assert.equal(c.length, 4);
  assert.equal(c[2], '2026-11,10,6,60.0,20,12,60.0,4,1.50,2,700,50.0');
  assert.equal(c[3], '2026-12,10,9,90.0,0,0,,0,,0,,');
  assert.equal(M.toCsv(M.summarize({ enrolled: 1, months: [{ month: 'a"b' }] })).split('\n')[2].split(',')[0], '"a""b"');
});
test('targets are the fellowship numbers', () => { assert.equal(M.PLAN_TARGET_SEC, 900); assert.equal(M.MAU_TARGET, 0.8); });

let failed = 0;
for (const [n, f] of tests) { try { await f(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n  ' + (e.message || e)); } }
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(failed ? 1 : 0);
