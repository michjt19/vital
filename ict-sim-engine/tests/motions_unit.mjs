// Unit tests for engine/src/engine/motions.js. Run: node tests/motions_unit.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('../engine/src/engine/motions.js');

const tests = [], test = (name, fn) => tests.push([name, fn]);
const path = (...pts) => pts.map((p, i) => ({ p, t: i }));
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const ring = (from, to, step, r = 1) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => { const a = ((from + i * step) * Math.PI) / 180; return { p: [r * Math.cos(a), r * Math.sin(a)], t: i }; });

test('coverage: a stroke covers what it passes, between samples too', () => {
  const t = [[0, 0], [5, 0], [10, 0], [5, 4]];
  const r = M.coverage(path([0, 0], [10, 0]), t, { radius: 1 }); near(r.frac, 0.75); assert.deepEqual(r.missed, [3]);
});
test('coverage: a lift does not join the two ends', () => {
  const s = [{ p: [0, 0], t: 0 }, { p: null, t: 1 }, { p: [10, 0], t: 2 }];
  assert.deepEqual(M.coverage(s, [[5, 0]], { radius: 1 }).missed, [0]);
  assert.deepEqual(M.coverage(path([0, 0], [10, 0]), [[5, 0]], { radius: 1, maxGapSec: 0.5 }).missed, [0]);
  assert.equal(M.coverage([], [[0, 0]], { radius: 1 }).frac, 0);
});
test('pressHold: held, and restarted by a lift or a slip', () => {
  const o = { at: [0, 0], radius: 1, minSec: 5, maxSec: 10 }, at = (t, x = 0) => ({ p: [x, 0], t });
  assert.ok(M.pressHold([at(0), at(3), at(6)], o).ok);
  const lifted = M.pressHold([at(0), at(4), { p: null, t: 4.5 }, at(5), at(8)], o); assert.deepEqual([lifted.ok, lifted.early, lifted.breaks, lifted.held, lifted.longest], [false, true, 1, 3, 4]);
  assert.equal(M.pressHold([at(0), at(4), at(5, 3)], o).down, false);
  assert.ok(M.pressHold([at(0), at(11)], o).long);
  assert.equal(M.pressHold([at(0), at(9)], { ...o, maxGapSec: 1 }).longest, 0);
});
test('breathingOut follows the breathing cycle', () => { assert.equal(M.breathingOut(1.5, 20, 0.2), true); assert.equal(M.breathingOut(0, 20, 0.2), false); assert.equal(M.breathingOut(0.6, 20, 0.2), true); });
test('dragPath: progress along the path; no skipping, no leaving it', () => {
  const line = [[0, 0], [10, 0], [10, 10]], o = { radius: 1, maxJump: 0.3 };
  near(M.dragPath(path([0, 0], [5, 0], [10, 0], [10, 5]), line, o).progress, 0.75);
  near(M.dragPath(path([0, 0], [10, 10]), line, o).progress, 0);
  const off = M.dragPath(path([2, 0], [4, 5]), line, o); near(off.progress, 0.1); assert.equal(off.offPath, 1);
});
test('axisPull, pullDistance and needleDepth', () => {
  const r = M.axisPull(path([0, 0], [8, 3], [6, 3]), { axis: [10, 0] }); near(r.frac, 0.6); near(r.peak, 0.8);
  assert.equal(M.axisPull(path([0, 0], [-5, 0]), { axis: [10, 0] }).frac, 0);
  near(M.pullDistance(path([0, 0], [3, 4]), { fullTravel: 10 }).frac, 0.5);
  assert.deepEqual(M.needleDepth(path([0, 0], [9, 0]), { axis: [10, 0], hubAt: 0.85 }), { depth: 1, hub: true });
  assert.deepEqual(M.needleDepth(path([0, 0], [5, 0]), { axis: [10, 0], hubAt: 0.85 }), { depth: 0.5, hub: false });
  near(M.needleDepth([], { axis: [10, 0], start: 0.4, hubAt: 0.85 }).depth, 0.4);
});
test('placementMargin: the narrowest side decides', () => {
  const o = { sealRadius: 6.2, woundRadius: 0.45, minMargin: 5.08, allow: 0.635 };
  near(M.placementMargin([0, 0], [0, 0], o).margin, 5.75);
  assert.ok(M.placementMargin([1.3, 0], [0, 0], o).ok); assert.ok(!M.placementMargin([1.31, 0], [0, 0], o).ok);
  assert.ok(!M.placementMargin([6, 0], [0, 0], o).covered);
});
test('needleAim: off square and lean toward the middle', () => {
  const n = [0, 0, 1], a = (d) => (d * Math.PI) / 180;
  near(M.needleAim([0, 0, -1], n, [1, 0, 0]).offDeg, 0);
  const r = M.needleAim([Math.sin(a(30)), 0, -Math.cos(a(30))], n, [1, 0, 0]); near(r.offDeg, 30, 1e-4); near(r.medialDeg, 30, 1e-4);
  near(M.needleAim([0, Math.sin(a(20)), -Math.cos(a(20))], n, [1, 0, 0]).medialDeg, 0, 1e-4);
});
test('turns: counted across the wrap point; back and forth nets out', () => {
  near(M.turns(ring(0, 720, 30), { centre: [0, 0] }).total, 2, 1e-9);
  const back = M.turns([...ring(0, 90, 30), ...ring(0, 90, 30).reverse()], { centre: [0, 0] }); near(back.total, 0.5, 1e-9); near(back.net, 0, 1e-9);
  near(M.turns([...ring(0, 90, 30), { p: null, t: 9 }, ...ring(180, 270, 30)], { centre: [0, 0] }).total, 0.5, 1e-9);
  near(M.turns(ring(0, 360, 45).map((s) => ({ t: s.t, p: [s.p[0], 0, s.p[1]] })), { centre: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] }).net, 1, 1e-9);
});
test('wrapResult', () => {
  const o = { turnsNeeded: 3, loose: 0.5, tight: 0.88 };
  assert.ok(M.wrapResult(3.2, 0.7, o).ok); assert.ok(M.wrapResult(2, 0.7, o).short); assert.ok(M.wrapResult(3, 0.4, o).loose); assert.ok(M.wrapResult(3, 0.9, o).tight);
});
test('slowPush: too fast, slow enough, and unfinished', () => {
  const run = (sec, to = 1) => M.slowPush([{ v: 0, t: 0 }, { v: to / 2, t: sec / 2 }, { v: to, t: sec }], { minSec: 60 });
  assert.deepEqual([run(10).done, run(10).tooFast, run(10).sec], [true, true, 10]); assert.equal(run(75).tooFast, false);
  assert.deepEqual([run(75, 0.6).done, run(75, 0.6).pushed], [false, 0.6]);
  near(M.slowPush([{ v: 0.8, t: 0 }, { v: 0.2, t: 1 }], { minSec: 1 }).pushed, 0.8);
  assert.equal(M.slowPush([{ v: 0, t: 0 }, { v: 0, t: 30 }, { v: 1, t: 40 }], { minSec: 60 }).sec, 10);
});
test('breathCount', () => {
  assert.deepEqual(M.breathCount([1, 3, 5, 7, 9, 40], { from: 0, to: 30, minSec: 30 }), { count: 5, sec: 30, perMin: 10, enough: true });
  assert.equal(M.breathCount([1], { from: 0, to: 5, minSec: 30 }).enough, false);
});
test('a tolerance left out is an error, never a default', () => {
  assert.throws(() => M.coverage([], [], {}), /radius/); assert.throws(() => M.pressHold([], { at: [0, 0], radius: 1 }), /minSec/);
  assert.throws(() => M.needleDepth([], { axis: [1, 0] }), /hubAt/);
});
test('pure: same input, same output; input untouched; no DOM, three.js or randomness', () => {
  const s = ring(0, 360, 45), copy = JSON.stringify(s);
  assert.deepEqual(M.turns(s, { centre: [0, 0] }), M.turns(s, { centre: [0, 0] })); M.coverage(s, [[1, 0]], { radius: 0.1 }); assert.equal(JSON.stringify(s), copy);
  const src = readFileSync(new URL('../engine/src/engine/motions.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/\b(document|window|THREE|Math\.random|Date|performance|import)\b/.test(src));
});

let bad = 0;
for (const [name, fn] of tests) { try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + e.message); } }
console.log(`\n${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
