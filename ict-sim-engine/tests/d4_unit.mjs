// d4_unit.mjs — decisions.md D4 (scope and catalog): package-id migration (aliases), package kinds and task numbers,
// catalog groups, orientation decoupling and the Simulation Guide pause clock.
// Run from repo root: node ict-sim-engine/tests/d4_unit.mjs  (exit code = result)
// Old ids (tq-tfc, io-0237, nd-ncd) throughout this file are intentional. // legacy id: alias test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ls = new Map();
globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); }, clear: () => ls.clear() };

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../engine/src');
const { PKG_ALIASES, canonId, canonEvent, canonEvents, canonFlags } = await import('../engine/src/engine/aliases.js');
const { validatePackage, createRegistry, kindOf, taskNumberLabel } = await import('../engine/src/engine/registry.js');
const { createStore } = await import('../engine/src/engine/store.js');
const { createBus } = await import('../engine/src/engine/util.js');
const { progressFrom, sustainDaysFor, SUSTAIN_FREQ_DAYS } = await import('../engine/src/engine/progress.js');
const { ICTL_SL1 } = await import('../engine/src/ictl-sl1.js');
const V = await import('../engine/src/validation.js');
const L = await import('../engine/src/lanes.js');
const G = await import('../engine/src/gamify.js');
const { MOS, ADDITIONAL_SKILLS, RETIRED } = await import('../engine/src/catalog.js');
const { createPauseClock, pausedRec, pausedText, GUIDE_CONTROLS } = await import('../engine/src/engine/guide.js');
const { TOUR_STEPS, TOUR_STOPS, finishCopy } = await import('../engine/src/tour.js');
const { onboardDue } = await import('../engine/src/onboarding.js');
const { mmss } = await import('../engine/src/engine/util.js');

let pk = null;
try {
  pk = { io: (await import('../engine/src/ict/io/index.js')).default, tq: (await import('../engine/src/ict/tq/index.js')).default,
    nd: (await import('../engine/src/ict/nd/index.js')).default, orient: (await import('../engine/src/ict/orient/index.js')).default };
} catch (e) { console.log('SKIP real packages (not importable in Node):', e.message); }

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const fresh = (events = []) => { ls.clear(); if (events.length) ls.set('ictse.events.v1', JSON.stringify({ schema: 1, learner: null, events })); return createStore(createBus()); };
const NOW = Date.UTC(2026, 11, 14, 12);
const evt = (n, type, ict, extra = {}) => ({ id: n, ts: NOW - (100 - n) * 60000, type, ict, uuid: `u-${n}`, ...extra });

// ---------- alias table ----------
test('alias table: exactly the three D4 renames', () => {
  assert.deepEqual({ ...PKG_ALIASES }, { 'io-0237': 'io-0238', 'tq-tfc': 'skill-tourniquet', 'nd-ncd': 'skill-ncd' });
  assert.ok(Object.isFrozen(PKG_ALIASES));
  assert.equal(canonId('tq-tfc'), 'skill-tourniquet'); assert.equal(canonId('io-0238'), 'io-0238'); assert.equal(canonId('x'), 'x');
  assert.equal(canonId('constructor'), 'constructor'); assert.equal(canonId(undefined), undefined);
});
test('canonEvent: maps ict / lane order / lane tasks; never mutates the stored event', () => {
  const e = { type: 'run.completed', ict: 'nd-ncd', uuid: 'a' }, c = canonEvent(e);
  assert.equal(c.ict, 'skill-ncd'); assert.equal(e.ict, 'nd-ncd', 'stored event untouched'); assert.notEqual(c, e);
  const same = { type: 'run.completed', ict: 'io-0238' }; assert.equal(canonEvent(same), same, 'unchanged events are not copied');
  const ls0 = { type: 'lane.started', order: ['tq-tfc', 'io-0237'] }; assert.deepEqual(canonEvent(ls0).order, ['skill-tourniquet', 'io-0238']); assert.deepEqual(ls0.order, ['tq-tfc', 'io-0237']);
  const lc = { type: 'lane.completed', tasks: [{ ict: 'nd-ncd', go: true }] }; assert.equal(canonEvent(lc).tasks[0].ict, 'skill-ncd'); assert.equal(lc.tasks[0].ict, 'nd-ncd');
  assert.deepEqual(canonEvents(null), []);
});
test('canonFlags: rows under the current id win over rows under a pre-D4 id', () => {
  assert.deepEqual(canonFlags([{ ict_id: 'tq-tfc', under_review: true }]), { 'skill-tourniquet': true });
  assert.deepEqual(canonFlags([{ ict_id: 'skill-tourniquet', under_review: false }, { ict_id: 'tq-tfc', under_review: true }]), { 'skill-tourniquet': false });
});

// ---------- store: old-id events show under the new package; stored/synced log untouched ----------
test('store: progress / activity / kpis attribute pre-D4 events to the renamed packages', () => {
  const s = fresh([
    evt(1, 'run.completed', 'tq-tfc', { mode: 'evaluation', go: true, time: 60, errors: 0 }),
    evt(2, 'test.submitted', 'tq-tfc', { correct: 10, total: 10, pass: true }),
    evt(3, 'ict.completed', 'tq-tfc', { version: '1.0.0' }),
    evt(4, 'run.completed', 'io-0237', { mode: 'evaluation', go: false, time: 90, errors: 2, reason: 'X' }),
  ]);
  assert.equal(s.progress('skill-tourniquet').status, 'complete');
  assert.equal(s.progress('skill-tourniquet').evalGo, 1);
  assert.equal(s.progress('io-0238').evalRuns, 1);
  assert.equal(s.progress('tq-tfc').touched, false, 'nothing is reported under the retired id');
  assert.ok(s.activity(10).every((e) => !(e.ict in PKG_ALIASES)));
  assert.deepEqual(s.events.map((e) => e.ict), ['tq-tfc', 'tq-tfc', 'tq-tfc', 'io-0237'], 'stored (synced) log is never rewritten');
  const x = s.toXapi({}); assert.ok(x.every((st) => !/tq-tfc|io-0237/.test(st.object.id)));
});
test('store: ICT KPIs exclude Additional skills (D4)', () => {
  const s = fresh([evt(1, 'run.completed', 'tq-tfc', { mode: 'evaluation', go: true, time: 600, errors: 0 }), evt(2, 'run.completed', 'io-0237', { mode: 'evaluation', go: false, time: 120, errors: 1 })]);
  const k = s.kpis(['io-0238']);
  assert.equal(k.available, 1); assert.equal(k.evalRuns, 1); assert.equal(k.goRate, 0); assert.equal(k.minutes, 2);
});
test('store: a task missed after a GO is not counted as ready; the next GO counts again', () => {
  const ev = (n, go) => ({ ...evt(n, 'run.completed', 'io-0238', { mode: 'evaluation', go, time: 60, errors: go ? 0 : 1 }), ts: Date.now() - (10 - n) * 60000 });
  const done = { ...evt(2, 'ict.completed', 'io-0238', { version: '1.0.0' }), ts: Date.now() - 8 * 60000 }, ready = (...l) => fresh(l).kpis(['io-0238']).complete;
  assert.equal(ready(ev(1, true), done), 1);
  assert.equal(ready(ev(1, true), done, ev(3, false)), 0);
  assert.equal(ready(ev(1, true), done, ev(3, false), ev(4, true)), 1);
  assert.ok(fresh([ev(1, true), done, ev(3, false)]).progress('io-0238').completedAt, 'the earlier GO stays on the record');
});
test('store: new events use the ids they are given (the runner writes pkg.id), view refreshes after append', () => {
  const s = fresh([evt(1, 'run.completed', 'nd-ncd', { mode: 'instructional', go: false, time: 10, errors: 0 })]);
  assert.equal(s.view.length, 1);
  const e = s.append('run.completed', { ict: 'skill-ncd', mode: 'evaluation', go: true, time: 50, errors: 0 });
  assert.equal(e.ict, 'skill-ncd'); assert.equal(s.view.length, 2);
  assert.equal(s.progress('skill-ncd').instrRuns, 1); assert.equal(s.progress('skill-ncd').evalGo, 1);
});
if (pk) test('packages: new ids, kinds; no package id is a retired alias', () => {
  assert.equal(pk.io.id, 'io-0238'); assert.equal(kindOf(pk.io), 'ict');
  assert.equal(pk.tq.id, 'skill-tourniquet'); assert.equal(kindOf(pk.tq), 'skill');
  assert.equal(pk.nd.id, 'skill-ncd'); assert.equal(kindOf(pk.nd), 'skill');
  assert.equal(pk.orient.id, 'orient-101'); assert.equal(kindOf(pk.orient), 'orientation');
  for (const p of Object.values(pk)) assert.ok(!(p.id in PKG_ALIASES));
});
if (pk) test('registry.get resolves pre-D4 ids to the renamed package', () => {
  const r = createRegistry(); [pk.io, pk.tq, pk.nd].forEach((p) => r.register(p));
  assert.equal(r.get('tq-tfc').pkg.id, 'skill-tourniquet'); assert.equal(r.get('io-0237').pkg.id, 'io-0238'); assert.equal(r.get('nd-ncd').pkg.id, 'skill-ncd');
  assert.deepEqual(r.ids(), ['io-0238', 'skill-tourniquet', 'skill-ncd']);
});

// ---------- lanes ----------
test('lanes: a lane saved with pre-D4 ids validates against current ids and re-runs as current packages', () => {
  const avail = ['io-0238', 'skill-tourniquet', 'skill-ncd'];
  assert.equal(L.validateLane({ title: 'Old lane', tasks: ['tq-tfc', 'nd-ncd'], source: 'self' }, avail), null);
  assert.match(L.validateLane({ title: 'Dup', tasks: ['tq-tfc', 'skill-tourniquet'] }, avail), /once/);
  assert.deepEqual(L.laneOrder(['tq-tfc', 'io-0237'], false, 1), ['skill-tourniquet', 'io-0238']);
});
test('lanes: result and history of a lane recorded under pre-D4 ids', () => {
  const ev = [
    { type: 'lane.started', session: 's1', lane: 'quick', title: 'Q', order: ['tq-tfc', 'nd-ncd'], limit: 600, ts: 1 },
    { type: 'run.completed', ict: 'tq-tfc', mode: 'evaluation', lane: 's1', go: true, time: 60, errors: 0, uuid: 'r1', ts: 2 },
    { type: 'run.completed', ict: 'nd-ncd', mode: 'evaluation', lane: 's1', go: true, time: 70, errors: 0, uuid: 'r2', ts: 3, guidePausedSec: 12.5 },
  ];
  const r = L.laneResult(ev, 's1');
  assert.deepEqual(r.order, ['skill-tourniquet', 'skill-ncd']); assert.ok(r.complete && r.go); assert.equal(r.time, 130);
  assert.equal(r.paused, 12.5, 'guide paused time is reported, not added to the lane clock'); assert.equal(r.tasks[0].paused, 0);
  assert.equal(L.laneHistory(ev)[0].session, 's1');
});

// ---------- gamify ----------
test('gamify: old- and new-id GO runs of the same ICT count as one task (Sharpshooter)', () => {
  const s = fresh([
    evt(1, 'run.completed', 'io-0237', { mode: 'evaluation', go: true, time: 60, errors: 0 }), // legacy id: alias test
    evt(2, 'run.completed', 'io-0237', { mode: 'evaluation', go: true, time: 60, errors: 0 }), // legacy id: alias test
    evt(3, 'run.completed', 'io-0238', { mode: 'evaluation', go: true, time: 60, errors: 0 }),
  ]);
  const ctx = { ids68W: ['io-0238'], ictIds: ['io-0238'], now: NOW };
  const b = Object.fromEntries(G.badges(s.view, ctx).map((x) => [x.id, x.earned]));
  assert.equal(b.sharpshooter, true);
  assert.equal(G.badges(s.events, ctx).find((x) => x.id === 'sharpshooter').earned, false, 'raw log would split them');
  assert.equal(progressFrom(s.view, 'io-0238').evalGo, 3);
});
test('gamify: pre-D4 tourniquet GOs (now an Additional skill) do not earn ICT badges; habit badges kept', () => {
  const s = fresh([1, 2, 3].map((n) => evt(n, 'run.completed', 'tq-tfc', { mode: 'evaluation', go: true, time: 60, errors: 0 })).concat([evt(4, 'ict.completed', 'tq-tfc')])); // legacy id: alias test
  const b = Object.fromEntries(G.badges(s.view, { ids68W: ['io-0238'], ictIds: ['io-0238'], now: NOW }).map((x) => [x.id, x.earned]));
  assert.equal(b.sharpshooter, false); assert.equal(b['task-complete'], false); assert.equal(b['first-go'], true); assert.equal(b['first-run'], true);
});

// ---------- kinds and task numbers ----------
const step = (id) => ({ id, title: 't', instruction: 'i', camera: 'full', ref: 'r', stateChanges: [], apply: () => {}, remediation: { hints: ['h'] }, onTap: () => {}, tap: true });
const fake = (kind, number) => ({ id: 'fake', ...(kind ? { kind } : {}), TASK: { title: 'T', ...(number === undefined ? {} : { number }), equipment: ['Gloves'] },
  // D17 L2/L4 ICT contract: measures, Evaluation continues after a critical miss, Instructional hides the run clock.
  MODES: { evaluation: { id: 'evaluation', showDistractors: true, continueAfterCritical: true }, instructional: { id: 'instructional', showDistractors: false, showTimer: false } },
  MEASURES: [{ id: 'M1', title: 'Measure 1' }], STEPS: [step('S1')], createScene() {}, newState() {}, TOOLS: [],
  QUESTION_BANK: Array.from({ length: 15 }, (_, i) => ({ id: `Q${i}`, step: 'S1', why: 'w', a: 0, c: ['x', 'y'] })) });
test('registry: ICTs require a task number; Additional skills must not carry one', () => {
  assert.equal(validatePackage(fake(undefined, '081-000-0238')).ok, true);
  assert.equal(validatePackage(fake('ict', '081-000-0238')).ok, true);
  assert.ok(validatePackage(fake('ict')).issues.includes('TASK id/title/number missing'));
  assert.equal(validatePackage(fake('skill')).ok, true);
  assert.ok(validatePackage(fake('skill', 'X-1')).issues.includes('Additional skills carry no task number (D4)'));
  assert.ok(validatePackage(fake('mystery', '1')).issues.some((i) => /Unknown package kind/.test(i)));
});
test('taskNumberLabel: ICT number; "Additional skill" / "Orientation" instead of a number', () => {
  assert.equal(taskNumberLabel({ TASK: { number: '081-000-0238' } }), '081-000-0238');
  assert.equal(taskNumberLabel({ kind: 'skill', TASK: {} }), 'Additional skill');
  assert.equal(taskNumberLabel({ kind: 'orientation', TASK: {} }), 'Orientation');
});
if (pk) test('real packages: IO is ICT 081-000-0238; skills have no number; all validate', () => {
  assert.equal(pk.io.TASK.number, '081-000-0238'); assert.equal(pk.io.TASK.title, 'Place an Intraosseous Device'); assert.equal(pk.io.TASK.verified, false);
  assert.equal(pk.tq.TASK.number, undefined); assert.equal(pk.tq.TASK.title, 'Limb Tourniquet (Two-Handed Windlass)');
  assert.equal(pk.nd.TASK.number, undefined); assert.equal(pk.nd.TASK.title, 'Needle Chest Decompression');
  for (const p of [pk.io, pk.tq, pk.nd, pk.orient]) assert.deepEqual(validatePackage(p).issues, [], p.id);
  const txt = JSON.stringify([pk.io.TASK.refs, pk.io.STEPS.map((s) => s.ref), pk.tq.TASK.refs, pk.tq.STEPS.map((s) => s.ref), pk.nd.TASK.refs, pk.nd.STEPS.map((s) => s.ref)]);
  assert.ok(!/081-68W-0237|2D step|17-02|CLS card|STP 8-68W|skill sheet/.test(txt), 'stale citations removed');
});

// ---------- catalog ----------
test('catalog: 68W lists only packaged SL1 ICTs; skills are a separate group; retired names kept for lookup', () => {
  const w = MOS.find((m) => m.code === '68W');
  assert.deepEqual(w.items.map((i) => i.pkg), ['derm-0125', 'gyn-0165', 'tele-0167', 'dental-0168', 'gi-0239', 'io-0238', 'mh-0125', 'ci-0037']);
  assert.ok(w.items.every((i) => i.pkg), 'no planned (package-less) entries');
  assert.equal(ADDITIONAL_SKILLS.name, 'Additional skills (Non-ICTs)');
  assert.deepEqual(ADDITIONAL_SKILLS.items.map((i) => i.pkg), ['skill-tourniquet', 'skill-ncd']);
  assert.deepEqual(RETIRED.flatMap((g) => g.items.map((i) => i.title)), ['Insert a nasopharyngeal airway', 'Initiate a peripheral intravenous infusion', 'Apply a pelvic binder']);
  assert.ok(RETIRED.every((g) => g.items.every((i) => !i.pkg)));
});

// ---------- orientation (D4: one-time onboarding, decoupled from the tourniquet skill) ----------
test('orientation: own copy of the scene; nothing in src/ict/orient imports the tourniquet package', () => {
  const dir = path.join(SRC, 'ict/orient');
  for (const f of fs.readdirSync(dir)) assert.ok(!/from\s+['"]\.\.\/tq\//.test(fs.readFileSync(path.join(dir, f), 'utf8')), f);
  for (const f of ['base.js', 'scene.js', 'config.js', 'anatomy.js']) assert.ok(fs.existsSync(path.join(dir, f)), f);
});
test('orientation copy: no fake task number, retired id or old citations anywhere in src/ict/orient', () => {
  const dir = path.join(SRC, 'ict/orient');
  for (const f of fs.readdirSync(dir)) {
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const bad of ['DEMO-TQ-TFC', '0237', 'TCCC-CLS', 'EFMB', 'STP 8-68W10', 'Change 17-02']) assert.ok(!txt.includes(bad), `${f} contains ${bad}`);
  }
  if (pk) { assert.equal(pk.orient.TASK.number, undefined); assert.equal(pk.orient.QUESTION_BANK.length, 0); assert.ok(pk.orient.STEPS.every((s) => /^Orientation — /.test(s.ref)), 'step refs name the control'); }
});
test('orientation: not in the catalog, not on an ICT-style route, no entry points in the shell', () => {
  const all = [...MOS.flatMap((m) => m.items), ...ADDITIONAL_SKILLS.items].map((i) => i.pkg);
  assert.ok(!all.includes('orient-101'));
  const tpl = fs.readFileSync(path.join(SRC, '../template.html'), 'utf8'), main = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8');
  assert.ok(!/ict-orient|dOrient/.test(tpl), 'no Help link / dashboard card'); assert.ok(!/ict-orient|dOrient|orientDone/.test(main), 'no route or records row');
  assert.ok(/\[io, mh, ci, tq, nd\]\.forEach\(\(p\) => registry\.register\(p\)\)/.test(main), 'orientation is not registered as a package');
});
test('onboarding: the orientation route never triggers the tour', () => {
  const base = { signedIn: true, gate: 'allow', syncState: 'idle', lastSync: 'x', events: [] };
  assert.equal(onboardDue({ ...base, hash: '#orientation' }), false);
  assert.equal(onboardDue({ ...base, hash: '#dashboard' }), true);
});
test('tour: orientation offered only on the first run; help copy no longer promises a replay', () => {
  assert.match(finishCopy(true), /orientation, offered once/);
  assert.ok(!/orientation/i.test(finishCopy(false)), 'replay finish card does not mention the orientation');
  const help = TOUR_STEPS.find((s) => s.id === 'help');
  assert.ok(!/orientation/i.test(help.body({})), help.body({}));
  assert.equal(help.target, '#helpTour');
  assert.ok(!TOUR_STOPS.some((s) => /orientation/i.test(s.blurb)));
});

// ---------- Simulation Guide ----------
test('pause clock: counts only while open; accumulates across openings; reset per run', () => {
  let t = 0; const c = createPauseClock(() => t);
  assert.equal(c.total, 0); c.open(); t = 5000; assert.equal(c.isOpen, true); assert.equal(c.total, 5);
  assert.equal(c.close(), 5); t = 9000; assert.equal(c.total, 5, 'closed: not counting');
  c.open(); c.open(); t = 11500; assert.equal(c.close(), 2.5); assert.equal(c.total, 7.5);
  assert.equal(c.close(), 0, 'close when closed is a no-op'); c.reset(); assert.equal(c.total, 0);
});
test('pause record + AAR text', () => {
  assert.equal(pausedRec(42.04), 42); assert.equal(pausedRec(-1), 0); assert.equal(pausedRec(NaN), 0); assert.equal(pausedRec(0.06), 0.1);
  assert.equal(pausedText(42, mmss), 'Simulation Guide open: 00:42 (clock paused)');
  assert.equal(pausedText(0, mmss), 'Simulation Guide: not opened');
});
test('guide content: only controls the simulator has (same set Help teaches)', () => {
  const terms = GUIDE_CONTROLS.map((r) => r[0]);
  for (const t of ['Orbit', 'Zoom', 'Recenter', 'Use kit', 'Tap', 'Handles', 'Hold']) assert.ok(terms.includes(t), t);
  const keys = GUIDE_CONTROLS.flatMap((r) => r.slice(1).filter(Array.isArray).flat());
  assert.deepEqual([...new Set(keys)].sort(), ['D', 'R', 'Space']);
  const tpl = fs.readFileSync(path.join(SRC, '../template.html'), 'utf8');
  assert.ok(/<button id="simGuideBtn"[^>]*>Simulation Guide<\/button>/.test(tpl), 'button label is exactly "Simulation Guide"');
  for (const id of ['simGuideDlg', 'sgClose', 'sgList', 'sgTask', 'sgNote', 'sgKicker']) assert.equal(tpl.split(`id="${id}"`).length, 2, `${id} unique`);
  for (const t of ['Hints', 'Exit']) assert.ok(terms.includes(t), t);
  assert.ok(/<dl class="ctl" id="helpCtl">/.test(tpl) && !/<dt>Orbit<\/dt>/.test(tpl), 'Help controls are not hand-copied in the template');
  const main = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8'), run = fs.readFileSync(path.join(SRC, 'engine/runner.js'), 'utf8');
  assert.ok(/\$\('#helpCtl'\)\.innerHTML = controlsHtml\(esc\)/.test(main) && /\$\('#sgList'\)\.innerHTML = controlsHtml\(esc\)/.test(run), 'Help and the guide render the same list');
  assert.ok(!/Orientation<\/b> \(3 min/.test(tpl), 'Help has no orientation description');
});
test('older run.completed records without guidePausedSec still load', () => {
  const r = L.laneResult([{ type: 'lane.started', session: 's', order: ['io-0238'], ts: 1 }, { type: 'run.completed', ict: 'io-0237', mode: 'evaluation', lane: 's', go: true, time: 30, errors: 0, ts: 2 }], 's');
  assert.equal(r.paused, 0); assert.equal(r.tasks[0].paused, 0); assert.ok(r.go);
});

// ---------- D15 (D4 re-review rulings) ----------
test('D15 sustain cycle: per ICT from the ICTL frequency (AN 365, SA 182, QT 91); every SL1 ICT has one; skills none', () => {
  assert.deepEqual({ ...SUSTAIN_FREQ_DAYS }, { AN: 365, SA: 182, QT: 91 });
  for (const t of ICTL_SL1) assert.ok(Object.hasOwn(SUSTAIN_FREQ_DAYS, t.sustainFreq) && sustainDaysFor(t.number) > 0, `${t.number}: unknown sustainFreq ${t.sustainFreq}`);
  assert.equal(sustainDaysFor('081-000-0238'), 182); assert.equal(sustainDaysFor('081-000-0049'), 91); assert.equal(sustainDaysFor('081-000-1653'), 365);
  assert.equal(sustainDaysFor('N-1'), null);
  const DAY = 86400000, done = NOW - 10 * DAY;
  const ev = [{ type: 'ict.completed', ict: 'io-0238', ts: done }];
  const p = progressFrom(ev, 'io-0238', NOW, sustainDaysFor('081-000-0238'));
  assert.equal(p.dueAt, done + 182 * DAY); assert.equal(p.status, 'complete');
  assert.equal(progressFrom(ev, 'io-0238', done + 160 * DAY, 182).status, 'due');
  assert.equal(progressFrom(ev, 'io-0238', done + 183 * DAY, 182).status, 'overdue');
  const sk = progressFrom([{ type: 'ict.completed', ict: 'skill-ncd', ts: done }], 'skill-ncd', done + 999 * DAY, null);
  assert.equal(sk.dueAt, null); assert.equal(sk.status, 'complete');
});
test('D15 sustain cycle: store uses the supplied per-package cycle; registry rejects an ICT with no ICTL frequency', () => {
  ls.clear(); ls.set('ictse.events.v1', JSON.stringify({ schema: 1, learner: null, events: [evt(1, 'ict.completed', 'io-0237')] })); // legacy id: alias test
  const s = createStore(createBus(), { cycleDays: (id) => (id === 'io-0238' ? 182 : null) });
  const p = s.progress('io-0238'); assert.equal(p.dueAt, p.completedAt + 182 * 86400000);
  assert.ok(validatePackage(fake('ict', 'N-1')).issues.includes('ICT N-1 has no ICTL SL1 sustainment frequency'));
});
test('D15 validation tracker: skill entries (and pre-D4 aliases) carry no expiry, never on the Home card', () => {
  const T = '2026-12-14';
  assert.deepEqual([...V.VAL_SKILL_IDS], ['skill-tourniquet', 'skill-ncd']);
  for (const id of ['skill-tourniquet', 'skill-ncd', 'tq-tfc', 'nd-ncd']) { // legacy id: alias test
    assert.equal(V.isSkillEntry(id), true, id);
    assert.equal(V.valStatus({ ict_id: id, expiration_date: '2026-12-01' }, T), 'skill', id);
  }
  assert.equal(V.isSkillEntry('io-0238'), false); assert.equal(V.valStatus({ ict_id: 'io-0238', expiration_date: '2026-12-01' }, T), 'expired');
  const list = [{ id: 1, ict_id: 'tq-tfc', expiration_date: '2026-12-20' }, { id: 2, ict_id: 'skill-ncd', expiration_date: '2026-12-01' }, { id: 3, ict_id: 'ictl:081-000-0125', expiration_date: '2026-12-20' }]; // legacy id: alias test
  assert.deepEqual(V.upcomingExpiries(list, T).map((e) => e.id), [3]);
  assert.match(V.validateEntry({ ict_id: 'skill-ncd' }), /date observed/);
  assert.equal(V.validateEntry({ ict_id: 'skill-ncd', validated_date: T }), null);
});
test('D15 reminders: skill entries are filtered out; subject/body wording', () => {
  const ts = fs.readFileSync(path.join(SRC, '../../../supabase/functions/validation-reminders/index.ts'), 'utf8');
  assert.ok(ts.includes(`const SKILL_IDS = [${V.VAL_SKILL_IDS.map((i) => `'${i}'`).join(', ')}];`), 'inline SKILL_IDS matches validation.js');
  assert.ok(/\(rows \?\? \[\]\)\.filter\(\(x\) => !isSkill\(x\.ict_id\)\)/.test(ts), 'rows filtered before grouping');
  assert.ok(ts.includes("subject: 'VITAL reminder: ICT validation date coming up'") && ts.includes('These ICT validation expiration dates'));
});
test('D15 NCD: the unsourced "secure the hub" (tape) step is not scored; other step ids unchanged', () => {
  if (!pk) return;
  assert.deepEqual(pk.nd.STEPS.map((s) => s.id), ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S12', 'S13']);
  assert.ok(!pk.nd.TOOLS.some((t) => t.id === 'tape') && !pk.nd.QUESTION_BANK.some((q) => q.step === 'S11') && !pk.nd.TASK.equipment.includes('Tape'));
});
test('D14/D15 copy: no IFU citation or 1–2 cm / dwell content in IO; no CMC "above the original" in the tourniquet', () => {
  if (!pk) return;
  const io = JSON.stringify([pk.io.TASK, pk.io.STEPS.map((s) => [s.ref, s.instruction, s.remediation]), pk.io.QUESTION_BANK, pk.io.ERRORS]);
  assert.ok(!/IFU|1–2 cm|dwell|24 h\b/.test(io), 'IO learner text'); // "24 hours" (outline WARNING, same-site IO) is sourced; bare "24 h" dwell wording is not assert.ok(/#TCCC-CMC-09-01/.test(io) && /#TCCC-CMC-12-01/.test(io), 'IO cites CMC M10 instructions + checklist');
  assert.ok(/1 cm above the surgical neck/.test(io));
  const tq = JSON.stringify([pk.tq.TASK, pk.tq.STEPS.map((s) => [s.ref, s.remediation]), pk.tq.QUESTION_BANK]);
  assert.ok(!/above the original|proximal to the first/.test(tq) && /side-by-side with the first/.test(tq));
});

let fail = 0;
for (const [n, fn] of tests) { try { await fn(); console.log('ok   ', n); } catch (e) { fail++; console.log('FAIL ', n, '\n     ', e.message.split('\n')[0]); } }
console.log(fail ? `${fail} FAILED` : `d4_unit: all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
