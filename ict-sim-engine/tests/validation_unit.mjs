// validation_unit.mjs — unit tests for src/validation.js (Phase 3.5).
// Run from repo root: node ict-sim-engine/tests/validation_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const V = await import('../engine/src/validation.js');
const { MOS, ADDITIONAL_SKILLS, RETIRED, SHELVED_MOS } = await import('../engine/src/catalog.js');
const { ICTL_SL1, DISPLAY_FIX, ictlTitle } = await import('../engine/src/ictl-sl1.js');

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
test('taskOptions: every catalog task once; playable keep pkg id; retired/shelved get cat: ids', () => {
  const o = V.taskOptions([...MOS, ADDITIONAL_SKILLS]);
  assert.equal(o.filter((x) => x.id === 'skill-tourniquet').length, 1);
  assert.equal(o.filter((x) => x.id === 'io-0238').length, 1);
  assert.ok(!o.some((x) => x.id.startsWith('cat:')), 'D4: no planned (cat:) entries offered for new validation entries');
  assert.equal(new Set(o.map((x) => x.id)).size, o.length);
  assert.ok(o.every((x) => x.id.length <= 120));
  assert.equal(V.taskLabel(o, 'skill-tourniquet'), 'Limb Tourniquet (Two-Handed Windlass)');
  assert.equal(V.taskLabel(o, 'gone'), 'gone');
});
test('taskLabel: older entries still show a name (retired cat: ids, pre-D4 package ids)', () => {
  const all = V.taskOptions([...MOS, ADDITIONAL_SKILLS, ...RETIRED, ...SHELVED_MOS]);
  assert.equal(V.taskLabel(all, 'cat:insert-a-nasopharyngeal-airway'), 'Insert a nasopharyngeal airway');
  assert.equal(V.taskLabel(all, 'cat:initiate-a-peripheral-intravenous-infusion'), 'Initiate a peripheral intravenous infusion');
  assert.equal(V.taskLabel(all, 'cat:apply-a-pelvic-binder'), 'Apply a pelvic binder');
  assert.equal(V.taskLabel(all, 'tq-tfc'), 'Limb Tourniquet (Two-Handed Windlass)'); // legacy id: alias test
  assert.equal(V.taskLabel(all, 'io-0237'), 'Place an Intraosseous Device'); // legacy id: alias test
  assert.equal(V.taskLabel(all, 'nd-ncd'), 'Needle Chest Decompression'); // legacy id: alias test
});
test('ictl-sl1.js: bundled list equals the 32 SL1 ICTs in ictl-68w-2026-04.json (number + title + sustainFreq, same order)', async () => {
  const fs = await import('node:fs'); const url = new URL('../engine/docs/doctrine-2026/ictl-68w-2026-04.json', import.meta.url);
  const json = JSON.parse(fs.readFileSync(url, 'utf8')).tasks.filter((t) => t.skillLevel === 1).map(({ number, title, sustainFreq }) => ({ number, title, sustainFreq }));
  assert.equal(json.length, 32); assert.deepEqual(ICTL_SL1.map((t) => ({ ...t })), json);
});
test('valTaskGroups: 32 ICTs (package id when packaged, ictl:<number> otherwise) + Additional skills', () => {
  const g = V.valTaskGroups(ICTL_SL1, [{ id: 'io-0238', number: '081-000-0238' }], V.taskOptions([ADDITIONAL_SKILLS]));
  assert.equal(g.icts.length, 32); assert.equal(new Set(g.icts.map((o) => o.id)).size, 32);
  assert.deepEqual(g.icts.find((o) => o.id === 'io-0238'), { id: 'io-0238', label: '081-000-0238 Place an Intraosseous Device' });
  assert.ok(!g.icts.some((o) => o.id === 'ictl:081-000-0238'), 'packaged ICT offered once, under its package id');
  assert.deepEqual(g.icts.find((o) => o.id === 'ictl:081-000-0125'), { id: 'ictl:081-000-0125', label: '081-000-0125 Treat Massive Hemorrhage' });
  assert.equal(g.icts.filter((o) => o.id.startsWith('ictl:')).length, 31);
  assert.deepEqual(g.skills.map((o) => o.id).sort(), ['skill-ncd', 'skill-tourniquet']);
  assert.ok([...g.icts, ...g.skills].every((o) => o.id.length <= 120));
});
test('valLabels + taskLabel resolve package ids, ictl: ids (also of packaged ICTs), cat: ids and pre-D4 aliases', () => {
  const g = V.valTaskGroups(ICTL_SL1, [{ id: 'io-0238', number: '081-000-0238' }], V.taskOptions([ADDITIONAL_SKILLS]));
  const lab = V.valLabels(g, ICTL_SL1, V.taskOptions([...MOS, ADDITIONAL_SKILLS, ...RETIRED, ...SHELVED_MOS]));
  assert.equal(V.taskLabel(lab, 'io-0238'), '081-000-0238 Place an Intraosseous Device');
  assert.equal(V.taskLabel(lab, 'ictl:081-000-0238'), '081-000-0238 Place an Intraosseous Device');
  assert.equal(V.taskLabel(lab, 'ictl:081-68W-0283'), '081-68W-0283 Conduct Patient Transfer');
  assert.equal(V.taskLabel(lab, 'io-0237'), '081-000-0238 Place an Intraosseous Device'); // legacy id: alias test
  assert.equal(V.taskLabel(lab, 'tq-tfc'), 'Limb Tourniquet (Two-Handed Windlass)'); // legacy id: alias test
  assert.equal(V.taskLabel(lab, 'cat:apply-a-pelvic-binder'), 'Apply a pelvic binder');
});
test('keptOption: editing keeps the stored id; ids no longer offered become a labelled kept option', () => {
  const g = V.valTaskGroups(ICTL_SL1, [{ id: 'io-0238', number: '081-000-0238' }], V.taskOptions([ADDITIONAL_SKILLS]));
  const offered = [...g.icts, ...g.skills].map((o) => o.id), lab = V.valLabels(g, ICTL_SL1, V.taskOptions([...MOS, ADDITIONAL_SKILLS, ...RETIRED, ...SHELVED_MOS]));
  assert.equal(V.keptOption(offered, lab, 'io-0238'), null); assert.equal(V.keptOption(offered, lab, 'ictl:081-000-0125'), null); assert.equal(V.keptOption(offered, lab, null), null);
  assert.deepEqual(V.keptOption(offered, lab, 'cat:apply-a-pelvic-binder'), { id: 'cat:apply-a-pelvic-binder', label: 'Apply a pelvic binder (saved entry — no longer offered)' });
  assert.equal(V.keptOption(offered, lab, 'tq-tfc').id, 'tq-tfc', 'alias kept, not rewritten'); // legacy id: alias test
});
test('validation-reminders (Deno) inline copy matches aliases.js, the SL1 list and the package names', async () => {
  const fs = await import('node:fs'); const { PKG_ALIASES } = await import('../engine/src/engine/aliases.js');
  const ts = fs.readFileSync(new URL('../../supabase/functions/validation-reminders/index.ts', import.meta.url), 'utf8');
  for (const [from, to] of Object.entries(PKG_ALIASES)) assert.ok(ts.includes(`'${from}': '${to}'`), `alias ${from}`);
  for (const t of ICTL_SL1) assert.ok(ts.includes(`"ictl:${t.number}": "${t.number} ${ictlTitle(t.title)}"`), t.number); // displayed titles (D15 map)
  for (const n of ["'io-0238': '081-000-0238 Place an Intraosseous Device'", "'mh-0125': '081-000-0125 Treat Massive Hemorrhage'", "'ci-0037': '081-000-0037 Treat a Patient With Chest Injury'", "'skill-tourniquet': 'Limb Tourniquet (Two-Handed Windlass)'", "'skill-ncd': 'Needle Chest Decompression'"]) assert.ok(ts.includes(n), n);
});
test('D15 display map: ICTL typos shown corrected wherever ICTL titles are listed; data keeps the ICTL spelling', () => {
  assert.deepEqual({ ...DISPLAY_FIX }, { Neuropsychatric: 'Neuropsychiatric', Cricothyriodotomy: 'Cricothyroidotomy' });
  assert.equal(ICTL_SL1.find((t) => t.number === '081-68W-1059').title, 'Treat a Patient With Neuropsychatric Complaint');
  assert.equal(ICTL_SL1.find((t) => t.number === '081-000-0122').title, 'Perform a Surgical Cricothyriodotomy');
  const g = V.valTaskGroups(ICTL_SL1, [], []), lab = V.valLabels(g, ICTL_SL1);
  assert.equal(g.icts.find((o) => o.id === 'ictl:081-68W-1059').label, '081-68W-1059 Treat a Patient With Neuropsychiatric Complaint');
  assert.equal(g.icts.find((o) => o.id === 'ictl:081-000-0122').label, '081-000-0122 Perform a Surgical Cricothyroidotomy');
  assert.equal(V.taskLabel(lab, 'ictl:081-000-0122'), '081-000-0122 Perform a Surgical Cricothyroidotomy');
  assert.ok(lab.every((o) => !/Neuropsychatric|Cricothyriodotomy/.test(o.label)), 'no typo reaches a label');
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
