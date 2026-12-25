// trauma_physiology_unit.mjs — casualty model of trauma lane 1: tests 1 to 36 of content/trauma-lane-01-physiology.md §6.
// Run: node ict-sim-engine/tests/trauma_physiology_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const P = await import('../engine/src/trauma/physiology.js');
const S = await import('../engine/src/trauma/state.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// [t, type, fields] rows applied in time order (rows at the same time keep their order).
function run(rows) {
  let state = S.newState(); const seen = [];
  for (const [t, type, f] of [...rows].sort((a, b) => a[0] - b[0])) {
    const r = S.apply(state, { type, ...f }, t); state = r.state; seen.push(...r.findings);
  }
  return { log: state.log, findings: seen };
}
const down = (t = 90) => [t, 'setDown'];
const seal = (t, wound, f = {}) => [t, 'seal', { wound, wiped: true, offCm: 0.2, onExhale: true, ...f }];
const off = (t, wound) => [t, 'sealOff', { wound }];
const burp = (t) => [t, 'burp', { wound: 1 }];
const GOOD = { side: 'L', site: 'AAL5', offCm: 0.5, medial: false, gauge: 14, lengthIn: 3.25, newUnit: true, overTopOfRib: true, straight: true, toHub: true };
const needle = (hub, out, f = {}, left = true) => [[hub, 'needleHub', { ...GOOD, ...f }], [out, 'needleOut', { catheterLeft: left }]];
const base = (...more) => [down(), seal(200, 1), seal(260, 2), ...more];

const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 0.01, `${what}: got ${got}, want ${want}`);
function at(log, t, id, nums = {}, words = {}) {
  const v = P.vitalsAt(log, t);
  if (id) assert.equal(v.id, id, `t=${t} state`);
  for (const [k, x] of Object.entries(nums)) near(v[k], x, `t=${t} ${k}`);
  for (const [k, x] of Object.entries(words)) assert.equal(v[k], x, `t=${t} ${k}`);
}
const n = (rr, spo2, hr, sys, dia) => Object.fromEntries(Object.entries({ rr, spo2, hr, sys, dia }).filter(([, x]) => x != null));
const count = (log, t, sec) => (P.counted(log, t - sec, t) * 60) / sec;
const hisses = (findings) => findings.filter((f) => f.value === 'Hiss of air.').length;

test('1: nothing done', () => {
  const { log } = run([down()]);
  at(log, 90, 'O0', n(20, 94, 104, 126, 80), { strength: 'strong' }); at(log, 269, 'O0'); at(log, 270, 'O1', n(24, 92, 110, 124, 80));
  at(log, 449, 'O1'); at(log, 450, 'O2', n(28, 89, 116, 122, 78)); at(log, 1800, 'O2');
});
test('2: set down at 200, or never moved and swept at 200', () => {
  for (const rows of [[down(200)], [[200, 'sweep', { area: 'neck' }]]]) { const { log } = run(rows); at(log, 199, 'ARR'); at(log, 379, 'O0'); at(log, 380, 'O1'); }
});
test('3 and 4: one seal only holds 2 minutes, never tension', () => {
  for (const w of [1, 2]) {
    const { log } = run([down(), seal(200, w)]);
    at(log, 389, 'O0'); at(log, 390, 'O1'); at(log, 569, 'O1'); at(log, 570, 'O2'); at(log, 1800, 'O2', {}, { tension: false, leftSounds: 'present' });
  }
});
function baseCourse(log) {
  at(log, 290, 'SET', n(19, 94.5, 102, 127, 79), { speech: 'pauses' });
  at(log, 320, 'S', n(18, 95, 100, 128, 78), { speech: 'full' }); at(log, 379, 'S'); at(log, 380, 'E'); at(log, 559, 'E', n(20));
  at(log, 560, 'T1', n(26, 91, 112, 122, 80), { leftSounds: 'markedly decreased' });
}
function lateCourse(log) {
  at(log, 650, 'T1', n(29, 88.5, 119, 115, 76)); at(log, 740, 'T2', n(32, 86, 126, 108, 72), { leftSounds: 'absent' });
  at(log, 890, 'T2', n(34, 83.5, 132, 93, 61), { strength: 'strong' }); at(log, 1040, 'T3', n(36, 81, 138, 78, 50), { strength: 'weak', avpu: 'V' });
  at(log, 3000, 'T3', n(36, 81, 138, 78, 50));
}
test('5 and 6: base course to shock', () => { const { log } = run(base()); baseCourse(log); lateCourse(log); });
test('7: wound order does not matter', () => { const { log } = run([down(), seal(200, 2), seal(260, 1)]); baseCourse(log); lateCourse(log); });
test('8: both seals at 500', () => {
  const { log } = run([down(), seal(500, 1), seal(500, 2)]);
  at(log, 500, null, n(28, 89)); at(log, 530, 'SET', n(23, 92, 108, 125, 78)); at(log, 560, 'S'); at(log, 620, 'E'); at(log, 800, 'T1');
});
function paused(log) {
  for (const t of [640, 670, 700]) at(log, t, 'T1', n(28.67, 88.78));
  at(log, 710, 'T1', n(29, 88.5)); at(log, 799, 'T1'); at(log, 800, 'T2'); at(log, 1100, 'T3');
}
test('9 and 10: one burp pause, a second adds nothing', () => { paused(run(base(burp(640))).log); paused(run(base(burp(640), burp(720))).log); });
test('11: a burp before tension does not use the pause', () => {
  const a = run(base(burp(500))).log; at(a, 560, 'T1'); at(a, 740, 'T2');
  const b = run(base(burp(500), burp(640))).log; at(b, 560, 'T1'); at(b, 799, 'T1'); at(b, 800, 'T2');
});
test('12: good needle in T1', () => {
  const { log, findings } = run(base(burp(640), ...needle(710, 717)));
  assert.equal(hisses(findings), 1);
  at(log, 746, 'R', {}, { speech: 'short' }); at(log, 747, 'R', n(29, 90), { speech: 'pauses' });
  at(log, 777, 'R', n(26, 91.5, 114, 118, 76.67), { leftSounds: 'present' });
  at(log, 837, 'P', n(20, 94, 104, 124, 78), { speech: 'full' }); at(log, 3000, 'P', n(20, 94, 104, 124, 78));
});
test('13: good needle in T2', () => {
  const { log } = run(base(...needle(860, 867)));
  at(log, 860, 'T2', n(33.6, 84, 130.8, 96, 63.2)); at(log, 987, 'P', n(20, 90, 104, 124, 78)); at(log, 1067, 'P', n(null, 94));
});
test('14: good needle in shock', () => {
  const { log } = run(base(...needle(1100, 1107)));
  at(log, 1137, 'R', {}, { speech: 'few', avpu: 'V' });
  at(log, 1167, 'R', n(30.67, 84, 126.67, 88.67, 56.67), { strength: 'strong', leftSounds: 'present' });
  at(log, 1227, 'R', n(20, 87, 104, 110, 70), { avpu: 'A' }); at(log, 1287, 'R', n(null, 90, null, 114.67, 72.67)); at(log, 1407, 'P', n(null, 94, null, 124, 78));
});
test('15: each single needle fault gives no hiss and no relief', () => {
  for (const fault of [{ side: 'R' }, { offCm: 4 }, { medial: true }, { gauge: 18 }, { newUnit: false }, { overTopOfRib: false }, { straight: false }, { toHub: false }]) {
    const { log, findings } = run(base(...needle(710, 717, fault)));
    assert.equal(hisses(findings), 0, JSON.stringify(fault)); at(log, 740, 'T2'); at(log, 1040, 'T3');
  }
});
test('16: held 4 s: hiss but no relief', () => {
  const { log, findings } = run(base(...needle(710, 714)));
  assert.equal(hisses(findings), 1); at(log, 743, 'T1'); at(log, 744, 'T2');
});
test('17a: a needle that hissed but was held too short: the same site works next', () => {
  const { log, findings } = run(base(...needle(650, 653), ...needle(700, 707)));
  assert.equal(hisses(findings), 2); at(log, 737, 'R', {}, { speech: 'pauses' }); at(log, 827, 'P', n(20, null, 104));
});
test('17b: no hiss blocks that site; the other works', () => {
  const { log, findings } = run(base(...needle(650, 653, { straight: false }), ...needle(700, 707), ...needle(760, 767, { site: 'MCL2' })));
  assert.equal(hisses(findings), 1); at(log, 797, 'R', {}, { speech: 'short' }); at(log, 887, 'P', n(20, null, 104));
});
test('18: a needle before tension does nothing and prevents nothing', () => {
  const { log, findings } = run(base(...needle(400, 407), ...needle(650, 657)));
  assert.equal(hisses(findings), 1); at(log, 560, 'T1', n(26, 91)); at(log, 777, 'P', n(20));
});
test('19: needle with the back wound open changes nothing and is noted', () => {
  const rows = [down(), seal(200, 1), [420, 'countBreaths', { sec: 15 }], ...needle(510, 517)];
  const { log, findings } = run(rows), plain = run([down(), seal(200, 1)]).log;
  assert.equal(findings[0].value, 24);
  for (let t = 90; t <= 900; t += 10) assert.deepEqual(P.vitalsAt(log, t), P.vitalsAt(plain, t));
  const hub = log.find((e) => e.type === 'needleHub').result; assert.deepEqual(hub.notes, ['TL1-N-OPEN']); assert.deepEqual(hub.errors, []);
});
test('20: a seal pulled off before tension and put back', () => {
  const { log } = run(base(off(350, 2), seal(440, 2)));
  at(log, 350, 'O0', n(20, 94)); at(log, 460, 'SET', n(19.33, 94.33)); at(log, 470, 'SET', n(20, 94)); at(log, 500, 'E'); at(log, 649, 'E'); at(log, 650, 'T1');
});
test('21: never put back, 60 s of hold were left', () => { const { log } = run(base(off(350, 2))); at(log, 589, 'O0'); at(log, 590, 'O1'); });
test('22: a seal lost in tension acts like a burp', () => { const { log } = run(base(off(600, 1))); at(log, 660, 'T1', n(27.33)); at(log, 800, 'T2'); });
test('23: unwiped seal lifts from 15 s and never counts', () => {
  const rows = [down(), seal(200, 1, { wiped: false }), seal(260, 2), [214, 'inspect', { wound: 1 }], [215, 'inspect', { wound: 1 }]];
  const { log, findings } = run(rows);
  assert.deepEqual(findings.map((f) => f.value), ['Seal stuck, vents', 'Edge lifting']);
  at(log, 389, 'O0'); at(log, 390, 'O1'); at(log, 1800, 'O2', {}, { tension: false });
});
test('24: a seal pulled off after relief', () => {
  const { log } = run(base(...needle(710, 717), off(900, 1)));
  at(log, 1139, 'P'); at(log, 1140, 'P', n(24, 92, 110, 124, 78), { speech: 'short' });
});
test('25: treatments and positions change no vital sign', () => {
  const extras = [300, 600, 1050].flatMap((t) => [
    [t, 'med', { drug: 'txa', dose: 2, unit: 'g', route: 'IV', slow: true }], [t, 'access', { kind: 'lock' }], [t, 'med', { drug: 'hextend', dose: 500, unit: 'mL', route: 'IV' }],
    [t, 'med', { drug: 'ketamine', dose: 50, unit: 'mg', route: 'IN' }], [t, 'med', { drug: 'meloxicam', dose: 15, unit: 'mg', route: 'PO' }],
    [t, 'med', { drug: 'cefadroxil', dose: 1, unit: 'g', route: 'PO' }], [t, 'warm', { step: 'heat', overCloth: true }], ...['sit', 'back', 'recovery', 'comfort'].map((pos) => [t, 'position', { pos }])]);
  const a = run(base()).log, b = run(base(...extras)).log;
  for (let t = 0; t <= 1400; t++) assert.deepEqual(P.vitalsAt(b, t), P.vitalsAt(a, t), `t=${t}`);
  assert.equal(P.painAt(b, 539), 7); assert.equal(P.painAt(b, 540), 3); assert.equal(P.painAt(a, 3000), 7);
});
test('26: breath counts', () => {
  const { log } = run(base());
  for (const [from, sec, want] of [[320, 30, 18], [320, 15, 20], [345, 15, 16], [480, 30, 20], [600, 15, 28]]) assert.equal(count(log, from + sec, sec), want, `from ${from}, ${sec} s`);
});
test('27: breath counts and the needle clock', () => {
  const c = (t, sec) => { const r = run(base([t, 'countBreaths', { sec }])); return [r.findings.at(-1).value, S.facts(r.log).sign]; };
  assert.deepEqual(c(562, 60), [20, null]); assert.deepEqual(c(571, 15), [24, 571]); assert.deepEqual(c(575, 15), [28, 575]);
});
test('28: an open wound never starts the needle clock', () => {
  const r = run([down(), seal(200, 1), [435, 'countBreaths', { sec: 15 }], [600, 'oxOn'], [610, 'oxRead']]);
  assert.deepEqual(r.findings.map((f) => f.value), [24, 89]); assert.equal(S.facts(r.log).sign, null);
});
test('29: the oximeter runs 30 s behind', () => {
  const read = [309, 310, 350, 589, 590, 644, 645];
  const r = run(base([300, 'oxOn'], ...read.map((t) => [t, 'oxRead'])));
  assert.deepEqual(r.findings.map((f) => f.value), [null, 94, 95, 94, 91, 90, 89]); assert.equal(S.facts(r.log).sign, 645);
});
test('30: right side always present', () => {
  const r = run(base(...[100, 300, 600, 900, 1200].map((t) => [t, 'listen', { side: 'R' }])));
  assert.ok(r.findings.every((f) => f.value === 'present' && f.side === 'R'));
});
test('31: one wrist in shock', () => {
  const r = run(base([1050, 'wrist', { side: 'L' }]));
  assert.deepEqual(r.findings, [{ t: 1050, type: 'wrist', side: 'L', value: 'weak' }]); assert.equal(S.facts(r.log).sign, 1050);
});
test('32: nothing is shown unless checked', () => {
  const r = run(base([400, 'position', { pos: 'sit' }], [1100, 'position', { pos: 'back' }]));
  assert.deepEqual(r.findings, []); assert.equal(S.facts(r.log).sign, null);
});
test('33: the same log gives the same casualty at any frame rate', () => {
  const rows = base(burp(640), ...needle(710, 717));
  assert.deepEqual(run(rows).log, run(rows).log);
  const sample = (fps) => { const { log } = run(rows), out = []; for (let f = 0; f <= 1000 * fps; f += fps * 25) out.push(P.vitalsAt(log, f / fps)); return out; };
  assert.deepEqual(sample(10), sample(60));
});
test('34: Simulation Guide time is not run time', () => { const { log } = run(base([400, 'guide', { sec: 60 }])); at(log, 559, 'E'); at(log, 560, 'T1'); });
test('35: without a second seal or a working needle he never improves', () => {
  const rows = [down(), seal(200, 1), seal(260, 2, { wiped: false }), burp(300), ...needle(500, 507), off(600, 1), seal(700, 1), ...needle(800, 807, { gauge: 18 })];
  const { log } = run(rows);
  for (let t = 91, p = P.vitalsAt(log, 90); t <= 1200; t++) { const v = P.vitalsAt(log, t); assert.ok(v.rr >= p.rr && v.spo2 <= p.spo2, `t=${t}`); p = v; }
});
test('36: faulty needles, burps, drugs and positions only run him late', () => {
  const rows = base(burp(600), ...needle(650, 653), ...needle(700, 707, { toHub: false }), burp(720), ...needle(800, 807, { side: 'R' }), [820, 'position', { pos: 'sit' }],
    [830, 'med', { drug: 'ketamine', dose: 50, unit: 'mg', route: 'IN' }]);
  const a = run(base()).log, b = run(rows).log, late = 60 + 3; // one burp pause, plus the seconds a needle that hissed was in
  for (let t = 561; t <= 1300; t++) {
    const v = P.vitalsAt(b, t), prev = P.vitalsAt(b, t - 1);
    assert.ok(v.x >= P.vitalsAt(a, t - late).x - 1e-6 && v.x <= P.vitalsAt(a, t).x + 1e-6, `t=${t} late`);
    assert.ok(v.rr >= prev.rr - 1e-6 && v.spo2 <= prev.spo2 + 1e-6, `t=${t} improved`);
  }
});
test('seal margin: 2 inches past the edge, 0.25 inch allowed [SIM]', () => {
  assert.equal(P.sealWorking({ wiped: true, offCm: 1.3 }), true); assert.equal(P.sealWorking({ wiped: true, offCm: 1.31 }), false);
});
test('apply never changes its input; an action broken off earns nothing', () => {
  const s0 = S.newState(), a = { type: 'countBreaths', sec: 15 }, s1 = S.apply(s0, { type: 'setDown' }, 90).state, copy = structuredClone(s1);
  S.apply(s1, a, 200); assert.deepEqual(s1, copy); assert.deepEqual(s0, S.newState()); assert.deepEqual(a, { type: 'countBreaths', sec: 15 });
  assert.equal(S.apply(s1, { ...a, done: false }, 200).state, s1); assert.throws(() => S.apply(s1, a, 50));
});

let failed = 0;
for (const [name, fn] of tests) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }
console.log(`${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
