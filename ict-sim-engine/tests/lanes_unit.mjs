// lanes_unit.mjs — unit tests for src/lanes.js (practice lanes).
// Run from repo root: node ict-sim-engine/tests/lanes_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const L = await import('../engine/src/lanes.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const ok = { title: 'Lane A', tasks: ['tq', 'io'], timeLimitSec: null, randomize: false, source: 'self' };

test('validateLane: accepts a good lane; rejects each bad field', () => {
  assert.equal(L.validateLane(ok, ['tq', 'io', 'nd']), null);
  assert.match(L.validateLane({ ...ok, title: ' ' }), /Title/);
  assert.match(L.validateLane({ ...ok, title: 'x'.repeat(121) }), /Title/);
  assert.match(L.validateLane({ ...ok, tasks: [] }), /at least one/);
  assert.match(L.validateLane({ ...ok, tasks: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] }), /at most 8/);
  assert.match(L.validateLane({ ...ok, tasks: ['tq', 'tq'] }), /once/);
  assert.match(L.validateLane(ok, ['tq']), /not available/);
  assert.match(L.validateLane({ ...ok, timeLimitSec: 30 }), /Time limit/);
  assert.match(L.validateLane({ ...ok, timeLimitSec: 7201 }), /Time limit/);
  assert.match(L.validateLane({ ...ok, timeLimitSec: 90.5 }), /Time limit/);
  assert.equal(L.validateLane({ ...ok, timeLimitSec: 600 }), null);
  assert.match(L.validateLane({ ...ok, source: 'table' }), /source/);
  assert.match(L.validateLane({ ...ok, source: 'official' }), /citation/);
  assert.equal(L.validateLane({ ...ok, source: 'official', ref: 'Lane sheet X (Distribution A)' }), null);
});
test('validateLane: new lanes take ICTs only; Additional skills rejected with their own message (D4 addendum, D12)', () => {
  assert.equal(L.validateLane({ ...ok, tasks: ['io'] }, ['io'], ['skill-tourniquet']), null);
  assert.equal(L.validateLane({ ...ok, tasks: ['io', 'skill-tourniquet'] }, ['io'], ['skill-tourniquet']), L.LANE_SKILL_MSG);
  assert.equal(L.validateLane({ ...ok, tasks: ['tq-tfc'] }, ['io-0238'], ['skill-tourniquet']), L.LANE_SKILL_MSG); // legacy id: alias test
  assert.equal(L.validateLane({ ...ok, tasks: ['io-0237'] }, ['io-0238'], ['skill-tourniquet']), null); // legacy id: alias test
});
test('stored lanes that include skills still load: result and history are read as recorded', () => {
  const ev = [{ type: 'lane.started', session: 'old', order: ['skill-tourniquet', 'io-0238'], limit: null, ts: 1 },
    { type: 'run.completed', ict: 'skill-tourniquet', mode: 'evaluation', lane: 'old', go: true, time: 60, errors: 0, ts: 2 },
    { type: 'run.completed', ict: 'io-0238', mode: 'evaluation', lane: 'old', go: true, time: 90, errors: 0, ts: 3 }];
  const r = L.laneResult(ev, 'old'); assert.ok(r.complete && r.go); assert.deepEqual(r.order, ['skill-tourniquet', 'io-0238']);
  assert.equal(L.laneHistory(ev)[0].session, 'old');
});
test('no official lanes ship without source documents', () => assert.deepEqual(L.OFFICIAL_LANES, []));
test('limitFromMinutes', () => assert.deepEqual([L.limitFromMinutes(''), L.limitFromMinutes(null), L.limitFromMinutes('10'), L.limitFromMinutes(1.5)], [null, null, 600, 90]));
test('laneOrder: as listed, or a reproducible shuffle of the same tasks', () => {
  const t = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(L.laneOrder(t, false, 1), t);
  const s1 = L.laneOrder(t, true, 42), s2 = L.laneOrder(t, true, 42);
  assert.deepEqual(s1, s2); assert.deepEqual([...s1].sort(), t); assert.deepEqual(t, ['a', 'b', 'c', 'd', 'e']); // input untouched
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8].some((seed) => L.laneOrder(t, true, seed).join() !== t.join()));
});
test('section lanes are gone: no unit source, no server-row or trainer helpers', () => {
  assert.match(L.validateLane({ ...ok, source: 'unit' }), /source/);
  assert.ok(!('fromRow' in L) && !('laneStats' in L));
});

const started = (o = {}) => ({ type: 'lane.started', ts: 1000, session: 'S', lane: 'L1', title: 'Lane A', order: ['tq', 'io'], limit: null, source: 'unit', ...o });
const run = (ict, go, time, o = {}) => ({ type: 'run.completed', ts: 2000, mode: 'evaluation', lane: 'S', ict, go, time, errors: go ? 0 : 2, uuid: 'r-' + ict, errorLog: go ? [] : [{ step: 'S1', code: 'X' }], ...o });
test('laneResult: GO only when every task GO', () => {
  const r = L.laneResult([started(), run('tq', true, 60), run('io', true, 90)], 'S');
  assert.equal(r.go, true); assert.equal(r.time, 150); assert.equal(r.complete, true); assert.deepEqual(r.tasks.map((t) => t.ict), ['tq', 'io']);
  const n = L.laneResult([started(), run('tq', true, 60), run('io', false, 90)], 'S');
  assert.equal(n.go, false); assert.equal(n.tasks[1].errorLog.length, 1);
});
test('laneResult: time limit is enforced on the summed time-on-task', () => {
  assert.equal(L.laneResult([started({ limit: 150 }), run('tq', true, 60), run('io', true, 90)], 'S').go, true);
  const r = L.laneResult([started({ limit: 149 }), run('tq', true, 60), run('io', true, 90)], 'S');
  assert.equal(r.overLimit, true); assert.equal(r.go, false);
});
test('laneResult: missing task → incomplete NO-GO; other sessions, practice runs and unknown sessions ignored', () => {
  const r = L.laneResult([started(), run('tq', true, 60), run('io', true, 30, { lane: 'OTHER' }), run('io', true, 30, { mode: 'instructional' })], 'S');
  assert.equal(r.complete, false); assert.equal(r.go, false); assert.equal(r.tasks[1].missing, true);
  assert.equal(L.laneResult([started()], 'nope'), null);
});
test('laneResult: junk numbers coerce to 0', () => {
  const r = L.laneResult([started({ order: ['tq'] }), run('tq', true, '<b>', { errors: 'x' })], 'S');
  assert.equal(r.time, 0); assert.equal(r.tasks[0].errors, 0);
});
test('completedRecord drops error logs', () => {
  const c = L.completedRecord(L.laneResult([started(), run('tq', false, 60), run('io', true, 90)], 'S'));
  assert.deepEqual(Object.keys(c).sort(), ['go', 'lane', 'limit', 'session', 'source', 'tasks', 'time', 'title']);
  assert.equal('errorLog' in c.tasks[0], false);
});
test('laneHistory: newest first; GO / NO-GO / abandoned / incomplete', () => {
  const ev = [started({ session: 'a', ts: 1 }), { type: 'lane.completed', session: 'a', go: true, time: 100, ts: 5 },
    started({ session: 'b', ts: 10 }), { type: 'lane.abandoned', session: 'b', ts: 11 },
    started({ session: 'c', ts: 20 }), started({ session: 'd', ts: 30 }), { type: 'lane.completed', session: 'd', go: false, time: 50, ts: 31 },
    { type: 'lane.completed', session: 'ghost', go: true, ts: 40 }];
  assert.deepEqual(L.laneHistory(ev).map((h) => `${h.session}:${h.status}`), ['d:nogo', 'c:incomplete', 'b:abandoned', 'a:go']);
});

let failed = 0;
for (const [n, f] of tests) { try { await f(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n  ' + (e.message || e)); } }
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(failed ? 1 : 0);
