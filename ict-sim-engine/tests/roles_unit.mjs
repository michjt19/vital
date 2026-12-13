// roles_unit.mjs — unit tests for src/roles.js (admin is the only granted role).
// Run from repo root: node ict-sim-engine/tests/roles_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const R = await import('../engine/src/roles.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('null rows → not loaded, not admin', () => assert.deepEqual(R.rolesState(null), { loaded: false, isAdmin: false }));
test('empty rows → loaded Soldier (no extra role)', () => assert.deepEqual(R.rolesState([]), { loaded: true, isAdmin: false }));
test('admin row → admin', () => assert.deepEqual(R.rolesState([{ role: 'admin' }]), { loaded: true, isAdmin: true }));
test('legacy trainer/leadership/soldier rows grant nothing', () =>
  assert.deepEqual(R.rolesState([{ role: 'trainer', unit_id: 's1' }, { role: 'leadership', unit_id: 'u1' }, { role: 'soldier', unit_id: 's1' }]), { loaded: true, isAdmin: false }));
test('navVisibility: only the admin link is role-gated', () => {
  assert.deepEqual(R.navVisibility(R.rolesState([{ role: 'admin' }])), { admin: true, viewSwitch: true, soldierView: false });
  assert.deepEqual(R.navVisibility(R.rolesState(null)), { admin: false, viewSwitch: false, soldierView: false });
});
test('view as Soldier: admin hides admin tools, keeps the switch', () => {
  const adm = R.rolesState([{ role: 'admin' }]);
  assert.deepEqual(R.navVisibility(adm, 'soldier'), { admin: false, viewSwitch: true, soldierView: true });
  assert.deepEqual(R.navVisibility(adm, 'admin'), { admin: true, viewSwitch: true, soldierView: false });
  assert.deepEqual(R.navVisibility(adm, 'bogus'), { admin: true, viewSwitch: true, soldierView: false });
  assert.deepEqual(R.VIEW_AS, ['admin', 'soldier']);
});
test('view as Soldier means nothing to a non-admin', () => {
  for (const st of [R.rolesState([]), R.rolesState(null)]) assert.deepEqual(R.navVisibility(st, 'soldier'), { admin: false, viewSwitch: false, soldierView: false });
});
test('trainer, section and request helpers are gone', () => {
  for (const k of ['REQUESTABLE', 'ROLE_LABEL', 'KIND_LABEL', 'unitPath', 'sectionOptions', 'unitOptions', 'metricScopeUnits', 'unitTree', 'PARENT_KIND', 'validateNewUnit', 'requestStatus']) assert.ok(!(k in R), k);
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
