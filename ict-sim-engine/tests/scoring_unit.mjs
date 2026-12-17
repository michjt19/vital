// scoring_unit.mjs — engine scoring / scenario helpers (D17 L2, L4) and the IO 081-000-0238 decision logic.
// Run: node ict-sim-engine/tests/scoring_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const SC = await import('../engine/src/engine/scoring.js');
const SN = await import('../engine/src/engine/scenario.js');
const DOC = await import('../engine/src/engine/docentry.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const ERR = { A: { measure: 'M1', critical: true }, B: { measure: 'M2', critical: true }, C: { measure: 'M2', critical: false } };
const MEAS = [{ id: 'M1', title: 'm1' }, { id: 'M2', title: 'm2' }];

test('timer: exactly the limit passes, anything over fails', () => {
  assert.equal(SC.overLimit(180, 180), false); assert.equal(SC.overLimit(179.99, 180), false); assert.equal(SC.overLimit(180.01, 180), true);
  assert.equal(SC.overLimit(NaN, 180), false);
});
test('measures: only logged CRITICAL errors fail their measure; non-critical never do', () => {
  const v = SC.measureVerdicts(MEAS, [{ code: 'C', critical: false }, { code: 'A', critical: true }], ERR);
  assert.deepEqual(v.map((x) => x.verdict), ['NO-GO', 'GO']); assert.deepEqual(v[0].codes, ['A']);
  assert.equal(SC.runGo(v), false); assert.equal(SC.runGo(SC.measureVerdicts(MEAS, [{ code: 'C', critical: false }], ERR)), true);
});
test('measures: logged critical flag wins (older entries without the flag do not fail a measure)', () => {
  assert.equal(SC.measureVerdicts(MEAS, [{ code: 'B' }], ERR)[1].verdict, 'GO');
});
test('measures: N/A and not-done statuses; decision-only and overrides are never GO', () => {
  const v = SC.measureVerdicts(MEAS, [], ERR, { M2: 'na' }); assert.equal(v[1].verdict, 'N/A'); assert.equal(SC.runGo(v), true);
  assert.equal(SC.runGo(v, { decisionOnly: true }), false); assert.equal(SC.runGo(v, { overrides: 1 }), false);
  assert.equal(SC.measureVerdicts(MEAS, [], ERR, { M2: 'notdone' })[1].verdict, 'NO-GO');
  assert.equal(SC.runGo(SC.measureVerdicts(MEAS, [], ERR, { M1: 'na', M2: 'na' })), false);
});
test('stored step ids always render: current, legacy-mapped, legacy-titled, unknown', () => {
  const pkg = { STEPS: [{ id: 'HU1', title: 'Position' }], LEGACY_STEPS: { S2: { to: 'HU1' }, S1: { title: 'Don BSI (retired)' } } };
  assert.equal(SC.stepTitle(pkg, 'HU1'), 'Position'); assert.equal(SC.stepTitle(pkg, 'S2'), 'Position (former step S2)');
  assert.equal(SC.stepTitle(pkg, 'S1'), 'Don BSI (retired)'); assert.equal(SC.stepTitle(pkg, 'S99'), 'S99');
  assert.equal(SC.errorTitle(pkg, 'OLD'), 'OLD'); assert.equal(SC.evalRunLabel(1), 'First Evaluation run'); assert.equal(SC.evalRunLabel(3), 'Repeat Evaluation run 3');
});
test('scenario: seeded rng is deterministic; contraindications leave at least one site clean', () => {
  const a = SN.rngFor(42, 1), b = SN.rngFor(42, 1); assert.equal(a(), b());
  for (let s = 0; s < 300; s++) { const c = SN.seedContraindications(SN.rngFor(s, 2), ['a', 'b', 'c', 'd'], ['x', 'y']); assert.ok(Object.keys(c).length <= 3); }
});
test('physiology: a transition fires once at its time unless the cancel flag is set', () => {
  const T = { states: { V: { hr: 1 } }, transitions: [{ id: 't', at: 10, variants: ['V'], unless: 'ok', set: { hr: 2 } }] };
  const S = { simTime: 9 }; SN.physioTick(T, S, 'V'); assert.equal(SN.physioNow(T, S, 'V').hr, 1);
  S.simTime = 10; S.ok = true; SN.physioTick(T, S, 'V'); assert.equal(SN.physioNow(T, S, 'V').hr, 1);
  S.ok = false; SN.physioTick(T, S, 'V'); assert.equal(SN.physioNow(T, S, 'V').hr, 2);
});
test('documentation entry: required fields reported by label', () => {
  const f = [{ id: 'site', label: 'Site', required: true }, { id: 'given', label: 'What was given', required: true }, { id: 'n', label: 'N' }];
  assert.deepEqual(DOC.missingFields({ site: 'R_HU', given: [] }, f), ['What was given']);
  assert.match(DOC.PRACTICE_ENTRY_LABEL, /training aid/);
});

// ---------- IO 081-000-0238 decision logic (pure parts of the package) ----------
let io = null;
try { io = (await import('../engine/src/ict/io/index.js')).default; } catch (e) { console.log('SKIP io package (not importable in Node):', e.message); }
if (io) {
  const st = (id) => io.STEPS.find((s) => s.id === id);
  const base = (variant, extra = {}) => ({ ...io.newState(7, { variant, contra: {} }), errorLog: [], completed: {}, mode: 'evaluation', simTime: 0, ...extra });
  test('IO: variant and contraindication seeds are deterministic per seed; setup overrides the draw', () => {
    assert.deepEqual(io.newState(123), io.newState(123)); assert.equal(io.newState(1, { variant: 'V5' }).variant, 'V5');
    assert.equal(io.newState(1, { variant: 'V1' }).blood, true); assert.equal(io.newState(1, { variant: 'V2' }).blood, false);
  });
  test('IO N4: correct decision after the checks → no misses; missing checks → NEED_UNASSESSED', () => {
    const s = base('V1', { completed: { N1: {}, N3: {} } }); assert.deepEqual(st('N4').onDecision('io', s).misses, []);
    const r = st('N4').onDecision('io', base('V1', { completed: { N2: {} } })); assert.deepEqual(r.misses.map((m) => m.code), ['NEED_UNASSESSED']); assert.match(r.misses[0].detail.missing, /vein check/);
  });
  test('IO N4: wrong decisions map to the §8B.6 codes', () => {
    const c = { completed: { N1: {}, N3: {} } }, code = (v, ch) => st('N4').onDecision(ch, base(v, c)).misses.map((m) => m.code);
    assert.deepEqual(code('V1', 'none'), ['NEED_MISSED']); assert.deepEqual(code('V1', 'iv'), ['NEED_MISSED']);
    assert.deepEqual(code('V5', 'io'), ['NO_INDICATION']); assert.deepEqual(code('V6', 'io'), ['IV_OBTAINABLE']); assert.deepEqual(code('V6', 'none'), ['NEED_MISSED']);
  });
  test('IO plan: M1 only until "Establish IO"; site branch after the site is chosen; DOC3 only with the DD 1380', () => {
    const s = base('V1'); assert.deepEqual(io.plan(s), ['N1', 'N2', 'N3', 'N4']);
    s.decision = 'io'; assert.deepEqual(io.plan(s).slice(4), ['P1', 'P2', 'P3', 'X1', 'X2']);
    s.site = 'R_PT'; const p = io.plan(s); assert.ok(p.includes('PT1') && !p.includes('HU1') && p.at(-1) === 'DOC2');
    s.form = 'dd1380'; assert.equal(io.plan(s).at(-1), 'DOC3');
    s.site = 'L_HU'; s.infilFound = true; assert.ok(io.plan(s).includes('HU16') && !io.plan(s).includes('HU17'));
  });
  test('IO measures: V5/V6 no IO → M2/M3 N/A and a decision-only result; IO-indicated without IO → not done', () => {
    assert.deepEqual(io.measureStatus(base('V5', { decision: 'none' })), { M2: 'na', M3: 'na' });
    assert.deepEqual(io.measureStatus(base('V1', { decision: 'none' })), { M2: 'notdone', M3: 'notdone' });
    assert.equal(io.decisionOnly(base('V5', { decision: 'none' })), true); assert.equal(io.decisionOnly(base('V6', { decision: 'iv' })), true);
    assert.equal(io.decisionOnly(base('V6', { decision: 'iv', errorLog: [{ code: 'NEED_UNASSESSED', critical: true }] })), false);
    assert.equal(io.decisionOnly(base('V1', { decision: 'io' })), false);
  });
  test('IO HU17: crystalloid run in hemorrhagic shock is CRYSTALLOID_SHOCK; V3 run is correct', () => {
    assert.deepEqual(st('HU17').onDecision('run', base('V2')).misses.map((m) => m.code), ['CRYSTALLOID_SHOCK']);
    assert.deepEqual(st('HU17').onDecision('run', base('V3')).misses, []);
  });
  test('IO flush: accepted at 10 mL, not below (same in both modes)', () => {
    for (const mode of ['evaluation', 'instructional']) {
      assert.equal(st('HU15').onHandleEnd({}, base('V1', { mode, flushMl: 10 }))?.ok, true);
      assert.notEqual(st('HU15').onHandleEnd({}, base('V1', { mode, flushMl: 9.5 }))?.ok, true);
    }
  });
  test('IO registry: critical codes name measures; timer is 180 s IO access', () => {
    assert.deepEqual(io.TIMERS.io, { label: 'IO access', limitSec: 180, code: 'OVER_TIME' });
    assert.equal(io.MODES.evaluation.continueAfterCritical, true); assert.equal(io.MODES.instructional.showTimer, false);
    for (const [c, e] of Object.entries(io.ERRORS)) if (e.critical) assert.ok(['M1', 'M2', 'M3'].includes(e.measure), c);
  });
  test('IO quiz: 25 items, retired ids Q01/Q07/Q16/Q18/Q20 never reused, every item names a current step', () => {
    const ids = io.QUESTION_BANK.map((q) => q.id); assert.equal(ids.length, 25); assert.equal(new Set(ids).size, 25);
    ['Q01', 'Q07', 'Q16', 'Q18', 'Q20'].forEach((r) => assert.ok(!ids.includes(r)));
    io.QUESTION_BANK.forEach((q) => assert.ok(io.STEPS.some((s) => s.id === q.step), q.id));
  });
}

let fail = 0;
for (const [n, fn] of tests) { try { await fn(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n     ', e.message.split('\n')[0]); } }
console.log(fail ? `${fail} FAILED` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
