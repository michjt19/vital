// validation_unit.mjs — unit tests for src/validation.js (Phase 3.5).
// Run from repo root: node ict-sim-engine/tests/validation_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const V = await import('../engine/src/validation.js');
const { MOS } = await import('../engine/src/catalog.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const T = '2026-12-12';

test('valStatus: expired / soon (≤30 d) / ok / none', () => {
  assert.equal(V.valStatus({ expiration_date: '2026-12-11' }, T), 'expired');
  assert.equal(V.valStatus({ expiration_date: T }, T), 'soon');
  assert.equal(V.valStatus({ expiration_date: '2027-01-11' }, T), 'soon');
  assert.equal(V.valStatus({ expiration_date: '2027-01-12' }, T), 'ok');
  assert.equal(V.valStatus({ validated_date: T }, T), 'none');
});
test('upcomingExpiries: expired + within 60 days, soonest first', () => {
  const e = [{ id: 1, expiration_date: '2027-03-01' }, { id: 2, expiration_date: '2027-01-20' }, { id: 3, expiration_date: '2026-11-01' }, { id: 4 }];
  assert.deepEqual(V.upcomingExpiries(e, T).map((x) => x.id), [3, 2]);
  assert.deepEqual(V.upcomingExpiries(null, T), []);
});
test('nextExpiryByUser: earliest per Soldier', () => {
  const m = V.nextExpiryByUser([{ user_id: 'a', expiration_date: '2027-05-01', ict_id: 'x' }, { user_id: 'a', expiration_date: '2027-02-01', ict_id: 'y' }, { user_id: 'b', expiration_date: null }]);
  assert.equal(m.get('a').ict_id, 'y'); assert.equal(m.has('b'), false);
});
test('taskOptions: every catalog task once; playable keep pkg id; planned get cat: ids', () => {
  const o = V.taskOptions(MOS);
  assert.equal(o.filter((x) => x.id === 'tq-tfc').length, 1);
  assert.ok(o.some((x) => x.id.startsWith('cat:') && x.label === 'Insert a nasopharyngeal airway'));
  assert.equal(new Set(o.map((x) => x.id)).size, o.length);
  assert.ok(o.every((x) => x.id.length <= 120));
  assert.equal(V.taskLabel(o, 'tq-tfc'), 'Apply a limb tourniquet (two-handed windlass, TFC)');
  assert.equal(V.taskLabel(o, 'gone'), 'gone');
});
test('validateEntry', () => {
  assert.equal(V.validateEntry({ ict_id: '' }), 'Choose a task.');
  assert.match(V.validateEntry({ ict_id: 'x' }), /validation date, an expiration date/);
  assert.equal(V.validateEntry({ ict_id: 'x', expiration_date: '2020-01-01' }), null); // past allowed — shows Expired
  assert.match(V.validateEntry({ ict_id: 'x', expiration_date: '01/02/2027' }), /YYYY-MM-DD/);
  assert.match(V.validateEntry({ ict_id: 'x', validated_date: T, note: 'n'.repeat(301) }), /300/);
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
