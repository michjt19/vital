// trauma_clocks_unit.mjs — the 30 minute, 7 minute and 3 minute needle clocks of trauma lane 1 (scoring §2).
// Run: node ict-sim-engine/tests/trauma_clocks_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const C = await import('../engine/src/trauma/clocks.js');
const S = await import('../engine/src/trauma/state.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const marks = (m) => ({ start: 20, stop7: null, sign: null, hub: null, needleOut: null, handoff: null, guide: [], ...m });

test('exactly on the limit passes, over it fails', () => {
  assert.equal(C.clocks(marks({ handoff: 1820 }), 1820).lane30.over, false); assert.equal(C.clocks(marks({ handoff: 1821 }), 1821).lane30.over, true);
  assert.equal(C.clocks(marks({ stop7: 440 }), 900).lane7.over, false); assert.equal(C.clocks(marks({ stop7: 441 }), 900).lane7.over, true);
  assert.equal(C.clocks(marks({ sign: 615, hub: 795 }), 900).needle3.over, false); assert.equal(C.clocks(marks({ sign: 615, hub: 796 }), 900).needle3.over, true);
});
test('a clock that never started is left out', () => {
  assert.deepEqual(C.clocks(marks({ start: null }), 900), {}); assert.equal(C.clocks(marks({}), 900).needle3, undefined);
});
test('the 7 minutes are held from the first sign until the needle is out; the 30 minutes are not', () => {
  const c = C.clocks(marks({ sign: 426, hub: 540, needleOut: 547, stop7: 561, handoff: 1620 }), 1620);
  assert.deepEqual([c.lane7.active, c.lane7.held, c.lane7.done, c.needle3.active, c.lane30.active], [420, 121, true, 114, 1600]);
  assert.equal(C.deadline7(marks({ sign: 426, needleOut: 547 })), 561);
  assert.equal(C.deadline7(marks({ sign: 426 })), Infinity); assert.equal(C.deadline7(marks({ sign: 700 })), 440);
});
test('Simulation Guide time is reported as paused and is not in the active time', () => {
  const c = C.clocks(marks({ stop7: 370, sign: 615, hub: 710, needleOut: 717, handoff: 1420, guide: [{ t: 690, sec: 100 }] }), 1420);
  assert.deepEqual([c.needle3.active, c.needle3.paused, c.lane30.active, c.lane30.paused, c.lane7.paused], [95, 100, 1400, 100, 0]);
});
test('stored shape', () => {
  const c = C.clocks(marks({ sign: 100 }), 200);
  for (const id of ['lane30', 'lane7', 'needle3']) for (const k of ['active', 'paused', 'limit', 'over', 'done']) assert.ok(k in c[id], `${id}.${k}`);
  assert.deepEqual([c.lane30.limit, c.lane7.limit, c.needle3.limit], [1800, 420, 180]);
});
test('without step 8b the clocks start at first touch', () => {
  let s = S.newState(); s = S.apply(s, { type: 'limbCheck', limb: 'LA' }, 50).state; assert.equal(S.facts(s.log).start, null);
  s = S.apply(s, { type: 'approach' }, 60).state; assert.equal(S.facts(s.log).start, 60);
  s = S.apply(s, { type: 'order' }, 70).state; assert.equal(S.facts(s.log).start, 70);
});
test('a clock that runs out is a miss at that moment, reported once', () => {
  let s = S.newState(); const step = (a, t) => { const r = S.apply(s, a, t); s = r.state; return r.misses; };
  step({ type: 'fire' }, 5); step({ type: 'corner' }, 6); step({ type: 'order' }, 20);
  assert.deepEqual(step({ type: 'update' }, 440), []);
  assert.deepEqual(step({ type: 'update' }, 441), ['TL1-12A-SEAL']);
  assert.deepEqual(step({ type: 'update' }, 442), []);
  assert.deepEqual(step({ type: 'update' }, 1821), ['TL1-12G']);
});

let failed = 0;
for (const [name, fn] of tests) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }
console.log(`${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
