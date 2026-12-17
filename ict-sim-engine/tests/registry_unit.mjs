// registry_unit.mjs — unit tests for registry validatePackage (TASK.equipment contract).
// Run from repo root: node ict-sim-engine/tests/registry_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const { validatePackage } = await import('../engine/src/engine/registry.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const step = (id) => ({ id, title: 't', instruction: 'i', camera: 'full', ref: 'r', stateChanges: [], apply: () => {}, remediation: { hints: ['h'] }, onTap: () => {}, tap: true });
const fake = (equipment) => ({
  id: 'fake', TASK: { title: 'T', number: '081-000-0238', ...(equipment === undefined ? {} : { equipment }) },
  // D17 L2/L4 ICT contract: measures, Evaluation continues after a critical miss, Instructional hides the run clock.
  MODES: { evaluation: { id: 'evaluation', showDistractors: true, continueAfterCritical: true }, instructional: { id: 'instructional', showDistractors: false, showTimer: false } },
  MEASURES: [{ id: 'M1', title: 'Measure 1' }], STEPS: [step('S1')], createScene() {}, newState() {}, TOOLS: [],
  QUESTION_BANK: Array.from({ length: 15 }, (_, i) => ({ id: `Q${i}`, step: 'S1', why: 'w', a: 0, c: ['x', 'y'] })),
});

test('minimal fake with equipment validates ok', () => { const v = validatePackage(fake(['Gloves'])); assert.deepEqual(v.issues, []); assert.equal(v.ok, true); });
test('missing equipment is an issue', () => { const v = validatePackage(fake()); assert.equal(v.ok, false); assert.ok(v.issues.includes('TASK.equipment missing')); });
test('empty equipment array is an issue', () => assert.ok(validatePackage(fake([])).issues.includes('TASK.equipment missing')));
test('non-array equipment is an issue', () => assert.ok(validatePackage(fake('Gloves')).issues.includes('TASK.equipment missing')));
test('orientation packages are exempt', () => { const p = { ...fake(), kind: 'orientation', QUESTION_BANK: [] }; p.STEPS = [{ ...step('S1'), control: 'c' }]; assert.ok(!validatePackage(p).issues.includes('TASK.equipment missing')); });
// D17 L2 / L4 ICT scoring contract (registry.js "Scoring frame for ICTs").
const has = (p, re) => validatePackage(p).issues.some((i) => re.test(i));
test('ICT: MEASURES required', () => { const p = fake(['Gloves']); delete p.MEASURES; assert.ok(has(p, /MEASURES missing/)); });
test('ICT: every critical error names a measure', () => { const p = { ...fake(['Gloves']), ERRORS: { X: { title: 'x', critical: true } } }; assert.ok(has(p, /Critical error X names no ICT measure/)); p.ERRORS.X.measure = 'M1'; assert.ok(!has(p, /Critical error X/)); });
test('ICT: Evaluation continues after a critical miss; Instructional hides the clock', () => {
  const p = fake(['Gloves']); p.MODES.evaluation.continueAfterCritical = false; p.MODES.instructional.showTimer = true;
  assert.ok(has(p, /continue after a critical miss/)); assert.ok(has(p, /hides the run clock/));
});
test('ICT: timers need a label, a limit and a critical error; steps may only name declared timers', () => {
  const p = { ...fake(['Gloves']), ERRORS: { OT: { title: 'o', critical: false } }, TIMERS: { io: { label: 'IO', limitSec: 180, code: 'OT' } } }; assert.ok(has(p, /Timer io/));
  p.ERRORS.OT = { title: 'o', critical: true, measure: 'M1' }; assert.ok(!has(p, /Timer io/));
  p.STEPS = [{ ...step('S1'), timerStart: 'nope' }]; assert.ok(has(p, /names unknown timer nope/));
});
test('skill packages are not held to the ICT scoring contract', () => { const p = { ...fake(['Gloves']), kind: 'skill', TASK: { title: 'T', equipment: ['Gloves'] } }; delete p.MEASURES; assert.deepEqual(validatePackage(p).issues, []); });
test('legacy step ids map to a current step or carry a title; skipCode must exist', () => {
  const p = { ...fake(['Gloves']), LEGACY_STEPS: { S9: { to: 'S1' }, S8: { title: 'Old' }, S7: { to: 'Z' } } }; assert.ok(has(p, /Legacy step S7/)); assert.ok(!has(p, /Legacy step S9|Legacy step S8/));
  p.STEPS = [{ ...step('S1'), skipCode: 'NOPE' }]; assert.ok(has(p, /unknown skipCode NOPE/));
});

let real = null;
try { real = { tq: (await import('../engine/src/ict/tq/index.js')).default, io: (await import('../engine/src/ict/io/index.js')).default, nd: (await import('../engine/src/ict/nd/index.js')).default }; } catch (e) { console.log('SKIP real packages (not importable in Node):', e.message); }
if (real) for (const k of ['tq', 'io', 'nd']) test(`real package ${k} validates ok with equipment`, () => {
  const p = real[k], v = validatePackage(p);
  assert.deepEqual(v.issues, []); assert.ok(Array.isArray(p.TASK.equipment) && p.TASK.equipment.length > 0 && p.TASK.equipment.every((s) => typeof s === 'string' && s));
  assert.equal(new Set(p.TASK.equipment).size, p.TASK.equipment.length, 'equipment entries must be unique');
  if (k !== 'tq') assert.ok(p.TASK.equipment.includes('Sharps container'));
});

let fail = 0;
for (const [n, fn] of tests) { try { await fn(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n     ', e.message.split('\n')[0]); } }
console.log(fail ? `${fail} FAILED` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
