// registry_unit.mjs — unit tests for registry validatePackage (TASK.equipment contract).
// Run from repo root: node ict-sim-engine/tests/registry_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const { validatePackage } = await import('../engine/src/engine/registry.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const step = (id) => ({ id, title: 't', instruction: 'i', camera: 'full', ref: 'r', stateChanges: [], apply: () => {}, remediation: { hints: ['h'] }, onTap: () => {}, tap: true });
const fake = (equipment) => ({
  id: 'fake', TASK: { title: 'T', number: '081-000-0238', ...(equipment === undefined ? {} : { equipment }) },
  MODES: { evaluation: { id: 'evaluation', showDistractors: true }, instructional: { id: 'instructional', showDistractors: false } },
  STEPS: [step('S1')], createScene() {}, newState() {}, TOOLS: [],
  QUESTION_BANK: Array.from({ length: 15 }, (_, i) => ({ id: `Q${i}`, step: 'S1', why: 'w', a: 0, c: ['x', 'y'] })),
});

test('minimal fake with equipment validates ok', () => { const v = validatePackage(fake(['Gloves'])); assert.deepEqual(v.issues, []); assert.equal(v.ok, true); });
test('missing equipment is an issue', () => { const v = validatePackage(fake()); assert.equal(v.ok, false); assert.ok(v.issues.includes('TASK.equipment missing')); });
test('empty equipment array is an issue', () => assert.ok(validatePackage(fake([])).issues.includes('TASK.equipment missing')));
test('non-array equipment is an issue', () => assert.ok(validatePackage(fake('Gloves')).issues.includes('TASK.equipment missing')));
test('orientation packages are exempt', () => { const p = { ...fake(), kind: 'orientation', QUESTION_BANK: [] }; p.STEPS = [{ ...step('S1'), control: 'c' }]; assert.ok(!validatePackage(p).issues.includes('TASK.equipment missing')); });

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
