// trainer_unit.mjs — unit tests for engine/progress.js and src/trainer.js (Phase 2.2–2.4).
// Run from repo root: node ict-sim-engine/tests/trainer_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const { progressFrom, SUSTAIN_DAYS, confidencePairs } = await import('../engine/src/engine/progress.js');
const T = await import('../engine/src/trainer.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const DAY = 86400000, NOW = Date.UTC(2026, 11, 12);
const ev = (type, ict, daysAgo, extra = {}) => ({ type, ict, ts: NOW - daysAgo * DAY, ...extra });
const evalRun = (ict, daysAgo, go, errorLog) => ev('run.completed', ict, daysAgo, { mode: 'evaluation', go, time: 60, errors: (errorLog || []).length, ...(errorLog ? { errorLog } : {}) });

// ---- progressFrom (same rules the device store used before the extraction) ----
test('progress: not started / in progress / opened-only', () => {
  assert.equal(progressFrom([], 'tq', NOW).status, 'not-started');
  assert.equal(progressFrom([ev('ict.opened', 'tq', 1)], 'tq', NOW).status, 'not-started');
  assert.equal(progressFrom([ev('run.started', 'tq', 1)], 'tq', NOW).status, 'in-progress');
});
test('progress: complete → due (≤30 d) → overdue (>365 d)', () => {
  assert.equal(progressFrom([ev('ict.completed', 'tq', 10)], 'tq', NOW).status, 'complete');
  assert.equal(progressFrom([ev('ict.completed', 'tq', SUSTAIN_DAYS - 10)], 'tq', NOW).status, 'due');
  assert.equal(progressFrom([ev('ict.completed', 'tq', SUSTAIN_DAYS + 1)], 'tq', NOW).status, 'overdue');
});
test('progress: eligibility counts only events after the last completion', () => {
  const evs = [evalRun('tq', 20, true), ev('test.submitted', 'tq', 19, { pass: true }), ev('ict.completed', 'tq', 18), evalRun('tq', 5, true)];
  const p = progressFrom(evs, 'tq', NOW);
  assert.equal(p.simGoPending, true); assert.equal(p.testPassPending, false); assert.equal(p.eligible, false);
  assert.equal(p.evalRuns, 2); assert.equal(p.evalGo, 2); assert.equal(p.completions, 1);
});
test('store.progress delegates to progressFrom (same result on the same events)', async () => {
  globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
  const { createStore } = await import('../engine/src/engine/store.js');
  const s = createStore({ emit() {}, on() {} });
  s.append('run.completed', { ict: 'tq', mode: 'evaluation', go: true, time: 50 }); s.append('test.submitted', { ict: 'tq', pass: true });
  const a = s.progress('tq'), b = progressFrom(s.events, 'tq');
  assert.deepEqual({ ...a, lastEval: null }, { ...b, lastEval: null }); assert.equal(a.eligible, true);
});

test('confidencePairs: pairs pre with post by run uuid; skips null/missing; per-ICT filter', () => {
  const evs = [
    { type: 'run.completed', mode: 'evaluation', ict: 'tq', uuid: 'r1', confidence_pre: 2 }, { type: 'run.confidence', ict: 'tq', run: 'r1', confidence_post: 4 },
    { type: 'run.completed', mode: 'evaluation', ict: 'tq', uuid: 'r2', confidence_pre: null }, { type: 'run.confidence', ict: 'tq', run: 'r2', confidence_post: 5 },
    { type: 'run.completed', mode: 'evaluation', ict: 'tq', uuid: 'r3', confidence_pre: 3 },
    { type: 'run.completed', mode: 'instructional', ict: 'tq', uuid: 'r4', confidence_pre: 1 }, { type: 'run.confidence', ict: 'tq', run: 'r4', confidence_post: 5 },
    { type: 'run.completed', mode: 'evaluation', ict: 'io', uuid: 'r5', confidence_pre: 4 }, { type: 'run.confidence', ict: 'io', run: 'r5', confidence_post: 3 },
  ];
  assert.deepEqual(confidencePairs(evs, 'tq'), { n: 1, avg: 2 });
  assert.deepEqual(confidencePairs(evs), { n: 2, avg: 0.5 });
  assert.deepEqual(confidencePairs([], 'tq'), { n: 0, avg: null });
});

// ---- grouping & roster ----
const rows = [
  { user_id: 'a', payload: ev('ict.completed', 'tq', 10) },
  { user_id: 'a', payload: ev('run.started', 'io', 2) },
  { user_id: 'b', payload: ev('ict.completed', 'tq', SUSTAIN_DAYS + 5) },
  { user_id: 'b', payload: ev('ict.completed', 'io', SUSTAIN_DAYS - 3) },
  { user_id: 'b', payload: ev('ict.opened', 'nd', 0) },
  { user_id: 'c', payload: null },
];
const members = [{ user_id: 'a', unit_id: 's1', profile: { rank: 'SPC', full_name: 'Able', mos: '68W' } }, { user_id: 'b', unit_id: 's1', profile: { rank: 'SGT', full_name: 'Baker' } }, { user_id: 'c', unit_id: 's1', profile: null }];
test('groupEvents: by user, sorted by ts, null payloads skipped', () => {
  const g = T.groupEvents([...rows].reverse());
  assert.deepEqual([...g.keys()].sort(), ['a', 'b']); assert.ok(g.get('a')[0].ts < g.get('a')[1].ts);
});
test('rosterRows: counts current/due/overdue/not-started and last active (ignores ict.opened)', () => {
  const r = T.rosterRows(members, T.groupEvents(rows), ['tq', 'io', 'nd'], NOW);
  const a = r.find((x) => x.uid === 'a'), b = r.find((x) => x.uid === 'b'), c = r.find((x) => x.uid === 'c');
  assert.deepEqual([a.current, a.due, a.overdue, a.notStarted], [1, 0, 0, 1]); assert.equal(a.lastActive, NOW - 2 * DAY); assert.equal(a.name, 'SPC Able');
  assert.deepEqual([b.current, b.due, b.overdue, b.notStarted], [1, 1, 1, 1]); assert.equal(b.lastActive, NOW - (SUSTAIN_DAYS - 3) * DAY);
  assert.deepEqual([c.current, c.lastActive, c.name], [0, null, 'No name on profile']);
});
test('sortRows: numeric and string keys, both directions, nulls last ascending-safe', () => {
  const r = T.rosterRows(members, T.groupEvents(rows), ['tq', 'io', 'nd'], NOW);
  assert.deepEqual(T.sortRows(r, 'overdue', -1).map((x) => x.uid)[0], 'b');
  assert.deepEqual(T.sortRows(r, 'name', 1).map((x) => x.uid), ['c', 'b', 'a']); // 'No name…' < 'SGT Baker' < 'SPC Able'
  assert.deepEqual(T.sortRows(r, 'lastActive', -1).map((x) => x.uid), ['a', 'b', 'c']);
});

// ---- heat map ----
test('heatCell: none / progress / go / due / red(overdue)', () => {
  assert.equal(T.heatCell([], 'tq', NOW).cls, 'none');
  assert.equal(T.heatCell([ev('run.started', 'tq', 1)], 'tq', NOW).cls, 'progress');
  assert.equal(T.heatCell([ev('ict.completed', 'tq', 1)], 'tq', NOW).cls, 'go');
  assert.equal(T.heatCell([ev('ict.completed', 'tq', SUSTAIN_DAYS - 1)], 'tq', NOW).cls, 'due');
  assert.equal(T.heatCell([ev('ict.completed', 'tq', SUSTAIN_DAYS + 1)], 'tq', NOW).cls, 'red');
});
test('heatCell: two consecutive eval NO-GOs → red even when current; a GO in between breaks the streak', () => {
  const base = [ev('ict.completed', 'tq', 30)];
  const c = T.heatCell([...base, evalRun('tq', 3, false, [{ step: 'S2', code: 'E1' }]), evalRun('tq', 1, false, [{ step: 'S2', code: 'E1' }, { step: 'S4', code: 'E2' }])], 'tq', NOW);
  assert.equal(c.cls, 'red'); assert.equal(c.nogoStreak, true); assert.equal(c.nogo, 2); assert.equal(c.missedStep, 'S2'); assert.equal(c.lastEval, NOW - DAY);
  assert.equal(T.heatCell([...base, evalRun('tq', 3, false), evalRun('tq', 2, true), evalRun('tq', 1, false)], 'tq', NOW).cls, 'go');
  assert.equal(T.heatCell([evalRun('tq', 1, false)], 'tq', NOW).cls, 'progress');
});

// ---- weak spots ----
const pkgs = new Map([['tq', { STEPS: [{ id: 'S1', title: 'Place high and tight' }, { id: 'S2', title: 'Tighten' }], ERRORS: { LOOSE: { critical: true }, SLOW: { critical: false } } }]]);
test('weakSpots: miss rate per run (not per error), critical flag, Soldiers affected, sorted', () => {
  const g = new Map([
    ['a', [evalRun('tq', 5, false, [{ step: 'S2', code: 'LOOSE' }, { step: 'S2', code: 'LOOSE' }]), evalRun('tq', 4, true, [])]],
    ['b', [evalRun('tq', 3, true, [{ step: 'S1', code: 'SLOW' }, { step: 'S2', code: 'SLOW' }])]],
  ]);
  const w = T.weakSpots(g, pkgs, 30, NOW);
  assert.deepEqual(w.rows.map((r) => [r.step, r.misses, r.runs, r.critical, r.soldiers]), [['S2', 2, 3, true, 2], ['S1', 1, 3, false, 1]]);
  assert.equal(w.rows[0].title, 'Tighten'); assert.ok(Math.abs(w.rows[0].missRate - 2 / 3) < 1e-9);
  assert.equal(w.soldiersWithData, 2); assert.equal(w.thin, true); assert.equal(w.legacyRuns, 0);
});
test('weakSpots: window, mode, unknown ICT and legacy runs', () => {
  const g = new Map([['a', [
    evalRun('tq', 40, false, [{ step: 'S1', code: 'SLOW' }]),               // outside 30 d
    ev('run.completed', 'tq', 1, { mode: 'instructional', go: true, errorLog: [{ step: 'S1', code: 'SLOW' }] }), // not evaluation
    evalRun('zz', 1, false, [{ step: 'S1', code: 'X' }]),                   // ICT not loaded
    evalRun('tq', 2, false),                                                // legacy: no errorLog
  ]]]);
  const w = T.weakSpots(g, pkgs, 30, NOW);
  assert.deepEqual(w.rows, []); assert.equal(w.legacyRuns, 1); assert.equal(w.soldiersWithData, 0);
  assert.equal(T.weakSpots(g, pkgs, 60, NOW).rows.length, 1);
});
test('weakSpots: ≥3 Soldiers is not thin', () => {
  const g = new Map(['a', 'b', 'c'].map((u) => [u, [evalRun('tq', 1, true, [])]]));
  assert.equal(T.weakSpots(g, pkgs, 30, NOW).thin, false);
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
