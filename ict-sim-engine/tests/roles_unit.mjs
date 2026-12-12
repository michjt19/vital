// roles_unit.mjs — unit tests for src/roles.js (Phase 2.1 roles & org helpers).
// Run from repo root: node ict-sim-engine/tests/roles_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const R = await import('../engine/src/roles.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

const units = [
  { id: 'm1', parent_id: null, name: 'BACH', kind: 'mtf' },
  { id: 'u1', parent_id: 'm1', name: 'HESD', kind: 'unit' },
  { id: 's2', parent_id: 'u1', name: 'Section B', kind: 'section' },
  { id: 's1', parent_id: 'u1', name: 'Section A', kind: 'section' },
  { id: 'm0', parent_id: null, name: 'Alpha MTF', kind: 'mtf' },
];

test('rolesState: null rows = not loaded, no roles', () => {
  const s = R.rolesState(null);
  assert.equal(s.loaded, false); assert.equal(s.isAdmin, false); assert.equal(s.soldierUnit, null);
  assert.deepEqual(R.navVisibility(s), { trainer: false, admin: false });
});
test('rolesState: soldier + trainer', () => {
  const s = R.rolesState([{ role: 'soldier', unit_id: 's1' }, { role: 'trainer', unit_id: 's1' }, { role: 'trainer', unit_id: 's2' }]);
  assert.equal(s.loaded, true); assert.equal(s.soldierUnit, 's1'); assert.deepEqual(s.trainerUnits, ['s1', 's2']);
  assert.deepEqual(R.navVisibility(s), { trainer: true, admin: false });
});
test('navVisibility: admin sees trainer and admin', () => assert.deepEqual(R.navVisibility(R.rolesState([{ role: 'admin', unit_id: null }])), { trainer: true, admin: true }));
test('navVisibility: leadership alone sees neither (until Phase 2 leadership views exist)', () => assert.deepEqual(R.navVisibility(R.rolesState([{ role: 'leadership', unit_id: 'u1' }])), { trainer: false, admin: false }));

test('unitPath builds MTF › Unit › Section', () => assert.equal(R.unitPath(units, 's1'), 'BACH › HESD › Section A'));
test('unitPath: unknown id is empty; cycle terminates', () => {
  assert.equal(R.unitPath(units, 'nope'), '');
  assert.equal(R.unitPath([{ id: 'a', parent_id: 'b', name: 'A' }, { id: 'b', parent_id: 'a', name: 'B' }], 'a'), 'B › A');
});
test('sectionOptions: sections only, sorted by path', () => assert.deepEqual(R.sectionOptions(units).map((o) => o.label), ['BACH › HESD › Section A', 'BACH › HESD › Section B']));
test('unitTree: depth-first, siblings by name, orphans at root', () => {
  const t = R.unitTree([...units, { id: 'o1', parent_id: 'gone', name: 'Orphan', kind: 'unit' }]);
  assert.deepEqual(t.map((u) => `${u.depth}:${u.name}`), ['0:Alpha MTF', '0:BACH', '1:HESD', '2:Section A', '2:Section B', '0:Orphan']);
});

test('validateNewUnit: hierarchy rules', () => {
  assert.equal(R.validateNewUnit({ name: 'X', kind: 'mtf', parent_id: null }, units), null);
  assert.match(R.validateNewUnit({ name: 'X', kind: 'mtf', parent_id: 'm1' }, units), /no parent/);
  assert.equal(R.validateNewUnit({ name: 'X', kind: 'unit', parent_id: 'm1' }, units), null);
  assert.match(R.validateNewUnit({ name: 'X', kind: 'unit', parent_id: 'u1' }, units), /under an MTF/);
  assert.equal(R.validateNewUnit({ name: 'X', kind: 'section', parent_id: 'u1' }, units), null);
  assert.match(R.validateNewUnit({ name: 'X', kind: 'section', parent_id: null }, units), /under a Unit/);
  assert.match(R.validateNewUnit({ name: '   ', kind: 'mtf' }, units), /required/);
  assert.match(R.validateNewUnit({ name: 'x'.repeat(81), kind: 'mtf' }, units), /80/);
  assert.match(R.validateNewUnit({ name: 'X', kind: 'platoon' }, units), /level/);
});

test('requestStatus: none → can request', () => assert.deepEqual(R.requestStatus([], R.rolesState([])), { canRequest: true, text: '' }));
test('requestStatus: pending blocks', () => assert.equal(R.requestStatus([{ role: 'trainer', status: 'pending' }], R.rolesState([])).canRequest, false));
test('requestStatus: denied allows retry with message', () => {
  const s = R.requestStatus([{ role: 'trainer', status: 'denied' }], R.rolesState([]));
  assert.equal(s.canRequest, true); assert.match(s.text, /not approved/);
});
test('requestStatus: newest row wins (rows are newest-first)', () => assert.equal(R.requestStatus([{ role: 'trainer', status: 'pending' }, { role: 'trainer', status: 'denied' }], R.rolesState([])).canRequest, false));
test('requestStatus: already trainer', () => {
  const s = R.requestStatus([], R.rolesState([{ role: 'trainer', unit_id: 's1' }]));
  assert.equal(s.canRequest, false); assert.match(s.text, /have trainer access/);
});
test('REQUESTABLE excludes admin (matches role_requests check constraint)', () => assert.deepEqual(R.REQUESTABLE, ['trainer', 'leadership']));

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
