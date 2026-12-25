// trauma_score_unit.mjs — scoring of trauma lane 1: tests 1 to 58 of content/trauma-lane-01-scoring.md §8, and a check that
// every scoring line exists on the DA 7742 item list (grade-sheets.json).
// Run: node ict-sim-engine/tests/trauma_score_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const S = await import('../engine/src/trauma/state.js');
const P = await import('../engine/src/trauma/physiology.js');
const { finalize } = await import('../engine/src/trauma/score.js');
const C = await import('../engine/src/trauma/content.js');
const L = await import('../engine/src/lanes.js');
const { report } = await import('../engine/src/trauma/report.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---------- the base run (scoring §8) ----------
const ev = (t, type, f = {}) => [t, type, f];
const GOOD = { side: 'L', site: 'AAL5', offCm: 0.5, medial: false, gauge: 14, lengthIn: 3.25, newUnit: true, overTopOfRib: true, straight: true, toHub: true };
const hub = (t, f = {}) => ev(t, 'needleHub', { ...GOOD, ...f });
const out = (t, left = true) => ev(t, 'needleOut', { catheterLeft: left });
const needle = (at, f = {}, held = 7) => [ev(at - 5, 'cleanSite'), hub(at, f), out(at + held)];
const seal = (t, wound, f = {}) => ev(t, 'seal', { wound, wiped: true, offCm: 0.2, onExhale: true, ...f });
const checks = (t, wound) => [ev(t, 'checkSeal', { wound, how: 'feel' }), ev(t + 2, 'checkSeal', { wound, how: 'watch' })];
const wrists = (a, b = a) => [ev(a, 'wrist', { side: 'L' }), ev(b, 'wrist', { side: 'R' })];
const count = (t, sec = 15) => ev(t, 'countBreaths', { sec });
const listen = (t) => [ev(t, 'listen', { side: 'L' }), ev(t, 'listen', { side: 'R' })];
const ask = (t, topic) => ev(t, 'ask', { topic });
const med = (t, drug, dose, unit, route, more = {}) => ev(t, 'med', { drug, dose, unit, route, ...more });
const exam = (t, ...ids) => ids.map((check) => ev(t, 'exam', { check }));
const notify = (t, f = {}) => ev(t, 'notify', { line3: 'urgentSurgical', line4: 'none', line5: 'oneLitter', ...f });
const limbs = (arms) => ['L', 'R'].flatMap((s) => (arms ? ['armLook', 'armFeel', 'armMove', 'armSense'] : ['legLook', 'legFeel', 'legMove', 'legSense', 'legPulse']).map((p) => p + s));
const card = (state) => {
  const counts = state.log.filter((e) => e.type === 'countBreaths');
  const meds = state.log.filter((e) => e.type === 'med' && !['txa', ...C.FLUIDS].includes(e.drug)).map((e) => e.drug);
  return { rr: counts.slice(0, 2).map((e) => ({ at: e.t, value: e.result.value })), seals: [...new Set(state.log.filter((e) => e.type === 'seal').map((e) => e.wound))],
    needle: state.log.some((e) => e.type === 'needleHub'), txa: state.log.some((e) => e.drug === 'txa'), meds,
    other: [state.log.some((e) => e.type === 'dress') && 'dressing', state.log.some((e) => e.type === 'tourniquet') && 'tourniquet', state.log.some((e) => C.FLUIDS.includes(e.drug)) && 'ns'].filter(Boolean) };
};

const BASE = [
  ev(5, 'fire'), ev(12, 'corner'), ev(20, 'order'), ev(35, 'security'), ev(40, 'approach'),
  ...['LA', 'RA', 'LL', 'RL'].map((limb) => ev(50, 'limbCheck', { limb })), ev(90, 'setDown'),
  ev(95, 'gloves'), ask(105, 'complaint'), ...C.SWEEP_AREAS.map((area, i) => ev(115 + 3 * i, 'sweep', { area })),
  ev(155, 'avpu'), ev(155, 'wrist', { side: 'R' }), ev(165, 'airway'), ev(170, 'warm', { step: 'insulate' }),
  ev(180, 'expose', { side: 'front' }), seal(200, 1), ...checks(205, 1), ...C.RAKE_AREAS.map((area) => ev(225, 'rake', { area })),
  ev(250, 'expose', { side: 'back' }), seal(260, 2), ...checks(262, 2),
  ev(300, 'oxOn'), ...listen(312), count(350, 30), ev(351, 'oxRead'), ev(352, 'position', { pos: 'sit' }),
  ...wrists(355, 370), ask(372, 'allergies'), ev(390, 'access', { kind: 'lock' }), med(400, 'txa', 2, 'g', 'IV', { slow: true }),
  ev(450, 'warm', { step: 'heat', overCloth: true }), ev(465, 'warm', { step: 'enclose' }), notify(466),
  count(500, 30), ...listen(505), ev(510, 'oxRead'),
  ...exam(520, 'head', 'pupilL', 'pupilR', 'mouth', 'nose', 'ears'), ...exam(540, 'neckLook', 'cspine', 'trachea', 'veins'),
  count(615), ev(640, 'burp', { wound: 1 }), count(660),
  ev(680, 'position', { pos: 'back' }), ev(700, 'cleanSite'), hub(710), out(717),
  ev(725, 'position', { pos: 'comfort' }), count(880, 30), ev(890, 'update'),
  ev(900, 'avpu'), ev(901, 'recordAvpu'), ev(905, 'disarm'), med(910, 'acetaminophen', 1000, 'mg', 'PO'), med(912, 'meloxicam', 15, 'mg', 'PO'),
  med(914, 'suzetrigine', 100, 'mg', 'PO'), med(930, 'ketamine', 50, 'mg', 'IN'), med(945, 'cefadroxil', 1, 'g', 'PO'),
  ...exam(960, 'chest', 'abdomen', 'pelvis', 'genitals'), ...exam(1000, ...limbs(false)), ...exam(1050, ...limbs(true)), ...exam(1100, 'backLook', 'backFeel'),
  ...[1, 2, 'catheter'].map((wound) => ev(1140, 'inspect', { wound })), ev(1150, 'dress', { where: 'forearm' }),
  ev(1170, 'litter'), count(1200), ...[1, 2, 'catheter'].map((wound) => ev(1220, 'inspect', { wound })), ...wrists(1250),
  ask(1260, 'meds'), ask(1265, 'history'), ask(1270, 'lastIntake'), ask(1275, 'events'), ev(1290, 'countPulse', { sec: 30 }), ev(1295, 'oxRead'), ev(1297, 'avpu'), ask(1298, 'painScore'),
  ev(1320, 'card', card), ev(1325, 'attachCard'), ev(1335, 'secure', { what: 'straps' }), ev(1340, 'secure', { what: 'looseEnds' }),
  ev(1360, 'talk'), count(1400, 30), ev(1405, 'mist'), ev(1420, 'handoff'),
];

// ---------- helpers ----------
const sorted = (rows) => [...rows].sort((a, b) => a[0] - b[0]);
function play(rows) {
  let state = S.newState(); const replies = [];
  for (const [t, type, f] of sorted(rows)) { const r = S.apply(state, { type, ...(typeof f === 'function' ? f(state) : f) }, t); state = r.state; replies.push(r); }
  return { state, replies };
}
function score(rows) {
  const r = finalize(play(rows).state);
  // every missed line has a reason with a sentence and a source
  for (const l of r.lines || []) if (l.verdict === 'NO-GO') assert.ok(l.reasons.length && l.reasons.every((c) => C.CODES[c]), `${l.id} has no reason`);
  if (r.review) for (const x of [...r.review.causes, ...r.review.others]) assert.ok(x.text && x.source && !x.text.includes('{'), `${x.code} sentence`);
  return r;
}
const is = (rows, type, pred = () => true) => rows.filter(([t, k, f]) => !(k === type && pred(t, f)));
const without = (rows, ...types) => rows.filter((r) => !types.includes(r[1]));
const between = (rows, a, b) => rows.filter(([t]) => t < a || t > b);
const add = (rows, ...more) => [...rows, ...more.flatMap((m) => (typeof m[0] === 'number' ? [m] : m))]; // one row or a list of rows
const handoffAt = (rows, t) => add(without(rows, 'handoff'), ev(t, 'handoff'));
const failed = (r) => r.lines.filter((l) => l.verdict === 'NO-GO').map((l) => l.id);
const line = (r, id) => r.lines.find((l) => l.id === id).verdict;
const codes = (r) => r.errorLog.map((e) => e.code);
const notes = (r) => r.notes.map((n) => n.code);
const expect = (r, go, ids = {}) => { assert.equal(r.result.go, go, `run: ${failed(r)} ${codes(r)}`); for (const [id, v] of Object.entries(ids)) assert.equal(line(r, id), v, `line ${id} (${codes(r)})`); };
const NA = ['9d(2)', '9f(1)', '9g', '10a(4)', '10b(5)', '10d(4)', '10e(4)', '10e(5)', '10f(4)'];
const base = () => score(BASE);

test('every scoring line is on the DA 7742 item list, and every item is scored', () => {
  const sheet = JSON.parse(readFileSync(new URL('../engine/docs/doctrine-2026/grade-sheets.json', import.meta.url))).sheets.find((s) => s.form.includes('7742'));
  const ids = [...sheet.sections.flatMap((s) => s.items.flatMap((i) => (i.sub || i.points || [i]).map((x) => x.id))), ...sheet.criticalCriteria.map((c) => c.id)];
  assert.equal(C.LINES.length, 67); assert.deepEqual(C.LINES.map((l) => l.id), ids);
  assert.deepEqual(C.LINES.filter((l) => l.critical).map((l) => l.id), sheet.criticalCriteria.map((c) => c.id));
  for (const [code, c] of Object.entries(C.CODES)) assert.ok(ids.includes(c.line) || /^10[a-g]$/.test(c.line), `${code} line ${c.line}`);
});
test('1: base run', () => {
  const r = base();
  assert.deepEqual(failed(r), []); assert.deepEqual(r.lines.filter((l) => l.verdict === 'N/A').map((l) => l.id), NA);
  assert.deepEqual(r.errorLog, []); assert.deepEqual(r.notes, []);
  const t = r.record.timers;
  assert.deepEqual([t.lane30.active, t.lane7.active, t.lane7.held, t.needle3.active, r.exam.pts], [1400, 350, 0, 95, 20]);
  assert.equal(r.result.resultLine, 'Practice GO, 0 steps missed');
});
test('2: 30 minutes, to the second', () => { expect(score(handoffAt(BASE, 1820)), true, { '12g': 'GO' }); expect(score(handoffAt(BASE, 1821)), false, { '12g': 'NO-GO' }); });
test('3: 3 minutes, to the second', () => {
  const at = (t) => add(without(BASE, 'needleHub', 'needleOut'), hub(t), out(t + 7));
  const a = score(at(795)); assert.equal(a.record.timers.needle3.active, 180); expect(a, true, { '12a': 'GO' });
  expect(score(at(796)), false, { '12a': 'NO-GO', '9e(5)': 'GO' });
});
// Test 4: everything from the dugout on is earlier, the needle later, and the wrists stop the 7 minutes late.
const HOLD = (last) => {
  const front = BASE.filter(([t]) => t <= 90).map((r) => (r[1] === 'setDown' ? ev(60, 'setDown') : r));
  const care = [ev(62, 'gloves'), ask(63, 'complaint'), ...C.SWEEP_AREAS.map((area, i) => ev(64 + i, 'sweep', { area })), ev(74, 'avpu'), ev(74, 'wrist', { side: 'R' }),
    ev(75, 'airway'), ev(76, 'warm', { step: 'insulate' }), ev(80, 'expose', { side: 'front' }), seal(90, 1), ...checks(91, 1), ...C.RAKE_AREAS.map((area) => ev(95, 'rake', { area })),
    ev(100, 'expose', { side: 'back' }), seal(110, 2), ...checks(113, 2), ev(120, 'oxOn'), ...listen(130), count(160, 30), ev(161, 'oxRead'), ev(170, 'position', { pos: 'sit' }),
    count(426), ev(440, 'burp', { wound: 1 }), ev(535, 'cleanSite'), hub(540), out(547), ...wrists(555, last)];
  // Saline lock, TXA and all later steps follow in Base order, 200 s later.
  const rest = BASE.filter(([t]) => (t >= 372 && t <= 540) || t >= 890).map(([t, k, f]) => [t + 200, k, f]);
  return add(front, care, rest);
};
test('4: the 7 minutes held for tension', () => {
  const a = score(HOLD(561)); expect(a, true, { '12a': 'GO' });
  assert.deepEqual([a.record.timers.lane7.active, a.record.timers.lane7.held, a.record.timers.needle3.active], [420, 121, 114]);
  const b = score(HOLD(562)); assert.equal(b.record.timers.lane7.active, 421); expect(b, false, { '12a': 'NO-GO' });
});
test('5: wrists between the sign and the needle do not stop the 7 minutes', () => {
  const r = score(add(HOLD(561), wrists(435))); expect(r, true, { '12a': 'GO', '12c': 'GO' }); assert.equal(r.record.timers.lane7.active, 420);
  expect(score(add(HOLD(562), wrists(435))), false, { '12a': 'NO-GO', '12b': 'GO' });
});
const NO_NEEDLE = without(BASE, 'burp', 'needleHub', 'needleOut');
const BACK_OPEN = NO_NEEDLE.filter(([, k, f]) => !(['seal', 'checkSeal'].includes(k) && f.wound === 2));
test('6: back wound seen and never sealed', () => {
  const r = score(BACK_OPEN);
  expect(r, false, { '9e(2)': 'NO-GO', '12a': 'NO-GO', '9e(5)': 'N/A', '12b': 'GO', '12c': 'GO', '12h': 'GO' });
  assert.equal(r.record.timers.lane7.done, false); assert.equal(r.record.timers.needle3, undefined); assert.ok(codes(r).includes('TL1-12A-SEAL'));
});
test('7: back wound sealed late, tension treated in time', () => {
  const rows = add(BACK_OPEN.filter(([t, k]) => !(k === 'countBreaths' && (t === 615 || t === 660))), seal(660, 2), checks(662, 2), wrists(740, 755),
    count(975), ev(980, 'burp', { wound: 1 }), needle(1000));
  const r = score(rows); expect(r, false, { '12a': 'NO-GO', '12c': 'NO-GO', '12b': 'GO' }); assert.equal(r.record.timers.lane7.active, 735);
  assert.ok(codes(r).includes('TL1-12C-OPEN'));
});
test('8: back seal on unwiped skin', () => {
  const r = score(add(BACK_OPEN, seal(260, 2, { wiped: false }), checks(262, 2)));
  expect(r, false, { '9e(2)': 'NO-GO', '12a': 'NO-GO', '12c': 'GO' });
});
const OPEN_NEEDLE = add(NO_NEEDLE.filter(([, k, f]) => !(['seal', 'checkSeal'].includes(k) && f.wound === 2)), count(435), needle(510));
test('9: a needle for fast breathing with the wound open is noted', () => {
  const r = score(OPEN_NEEDLE); assert.equal(r.record.timers.needle3, undefined); assert.ok(notes(r).includes('TL1-N-OPEN'));
  assert.ok(!codes(r).includes('TL1-X-NEEDLE')); expect(r, false, { '12a': 'NO-GO' });
});
test('10: a needle before any sign', () => {
  const r = score(add(BASE, needle(385)));
  assert.ok(codes(r).includes('TL1-X-NEEDLE') && r.review.causes.some((c) => c.code === 'TL1-X-NEEDLE')); expect(r, false); assert.equal(r.record.marks.sign, 615);
});
test('11: speech is a reason for the needle, not the clock', () => {
  const r = score(add(BASE.filter(([t, k]) => !(k === 'countBreaths' && (t === 615 || t === 660))), ev(615, 'talk')));
  expect(r, true, { '9e(5)': 'GO', '12a': 'GO' }); assert.equal(r.record.timers.needle3, undefined); assert.deepEqual(codes(r), []);
});
test('12: no burp', () => expect(score(without(BASE, 'burp')), true, { '9e(5)': 'NO-GO' }));
test('13: burp then needle with no recheck', () => expect(score(add(between(BASE, 645, 722), ev(645, 'position', { pos: 'back' }), needle(650))), true, { '9e(5)': 'GO' }));
test('14: right side first', () => {
  const r = score(add(between(BASE, 695, 720), needle(710, { side: 'R' }), needle(780)));
  assert.equal(r.record.timers.needle3.active, 165); assert.ok(codes(r).includes('TL1-X-NEEDLE-SIDE')); expect(r, false, { '9e(5)': 'NO-GO', '12a': 'GO' });
});
test('15: an 18 gauge needle and no other', () => {
  const r = score(add(between(BASE, 695, 720), needle(710, { gauge: 18 })));
  expect(r, false, { '9e(5)': 'NO-GO', '12a': 'NO-GO' }); assert.equal(r.record.timers.needle3.done, false);
});
const SHORT = (site) => add(between(BASE, 695, 720).filter(([t]) => t !== 880), needle(710, {}, 3), count(800), needle(850, { site }), count(920, 30));
test('16: held too short, then the other site', () => {
  const r = score(SHORT('MCL2')); expect(r, true, { '9e(5)': 'NO-GO', '12a': 'GO' }); assert.equal(r.record.timers.needle3.active, 95);
});
test('17: held too short, then the same site (it hissed, so it works)', () => {
  const r = score(SHORT('AAL5')); expect(r, true, { '9e(5)': 'NO-GO', '12a': 'GO' });
  assert.ok(r.review.laneNotes.some((n) => n.startsWith('You heard air')));
});
const stopAt = (t) => BASE.filter(([at]) => at <= 555).concat([ev(t, 'handoff')]);
test('18: nothing after 555, handoff at 1100', () => {
  const r = score(stopAt(1100)); expect(r, false, { '12a': 'NO-GO', '9e(5)': 'NO-GO', '11d': 'NO-GO' });
  assert.ok(codes(r).includes('TL1-12A-SHOCK') && codes(r).includes('TL1-12A-HANDOFF'));
});
test('19: nothing after 555, handoff at 740', () => {
  const r = score(stopAt(740)); expect(r, false, { '12a': 'NO-GO', '9e(5)': 'NO-GO' });
  assert.deepEqual(codes(r).filter((c) => c.startsWith('TL1-12A')), ['TL1-12A-HANDOFF']);
});
test('20: shock before any sign; then Line 4 must be whole blood', () => {
  const rows = add(BASE.filter(([t]) => t <= 510), ev(1080, 'wrist', { side: 'L' }), needle(1200), ev(1500, 'handoff'));
  const r = score(rows); expect(r, false, { '12a': 'NO-GO', '9h': 'NO-GO' }); assert.ok(codes(r).includes('TL1-12A-SHOCK') && codes(r).includes('TL1-9H-SHOCK'));
  expect(score(add(rows, notify(1300, { line4: 'wholeBlood' }))), false, { '9h': 'GO' });
});
test('21: sign, then shock starts inside the 3 minutes', () => {
  const later = BASE.filter(([t]) => t >= 725).map(([t, k, f]) => [t + 400, k, f]);
  const r = score(add(BASE.filter(([t]) => t <= 555), count(965), ev(980, 'burp', { wound: 1 }), ev(1090, 'position', { pos: 'back' }), needle(1110), later));
  expect(r, true, { '12a': 'GO', '12g': 'GO' }); assert.equal(r.record.timers.needle3.active, 145);
});
test('22: airway before the sweep', () => expect(score(add(without(BASE, 'airway'), ev(110, 'airway'))), false, { '12c': 'NO-GO' }));
test('23: seal before the airway', () => expect(score(add(without(BASE, 'airway'), ev(210, 'airway'))), false, { '12c': 'NO-GO' }));
const circ = (lockAt, more = {}) => add(without(BASE, 'access').filter(([, , f]) => f.drug !== 'txa'), ev(lockAt, 'access', { kind: 'lock', ...more }), med(730, 'txa', 2, 'g', 'IV', { slow: true }));
test('24: circulation after the sign, before the needle', () => expect(score(circ(630)), false, { '12c': 'NO-GO' }));
test('25: circulation begun before the sign', () => expect(score(circ(625, { startedAt: 610 })), true, { '12c': 'GO' }));
test('26: wrists only early and in the exam', () => {
  const r = score(add(BASE.filter(([t, k]) => !(k === 'wrist' && (t === 355 || t === 370))), ev(155, 'wrist', { side: 'L' }), wrists(1000)));
  expect(r, false, { '12a': 'NO-GO', '9b': 'GO', '9f(2)': 'GO', '12b': 'GO', '12h': 'GO' });
  assert.deepEqual([r.record.timers.lane7.active, r.record.timers.lane7.held], [878, 102]);
});
test('27: right wrist never felt after the seals', () => {
  const r = score(BASE.filter(([t, k, f]) => !(k === 'wrist' && f.side === 'R' && t > 260)));
  assert.deepEqual(failed(r), ['9f(2)', '10f(3)', '11b', '12a', '12b', '12h']); assert.equal(r.exam.pts, 19); expect(r, false);
});
test('28: one wrist at a time', () => {
  const r = score(add(BASE.filter(([t, k]) => !(k === 'wrist' && t === 370)), ev(430, 'wrist', { side: 'R' })));
  assert.deepEqual(failed(r), []); assert.equal(r.record.timers.lane7.active, 410);
});
const NO_EARLY = BASE.filter(([t]) => t !== 155);
test('29: early shock check missing, or late', () => {
  expect(score(NO_EARLY), true, { '9b': 'NO-GO' });
  const r = score(add(NO_EARLY, ev(170, 'avpu'), ev(170, 'wrist', { side: 'R' }))); expect(r, true, { '9b': 'GO' }); assert.deepEqual(notes(r), ['TL1-N-SHOCKLATE']);
});
test('30: early warming is never out of order', () => {
  const r = score(add(BASE.filter(([t, k]) => !(k === 'warm' && t > 400)), ev(172, 'warm', { step: 'heat', overCloth: true }), ev(175, 'warm', { step: 'enclose' })));
  expect(r, true); assert.deepEqual(failed(r), []); assert.deepEqual(notes(r), []);
});
const noCef = BASE.filter(([, , f]) => f.drug !== 'cefadroxil');
test('31: early antibiotic', () => { const r = score(add(noCef, med(385, 'cefadroxil', 1, 'g', 'PO'))); expect(r, true); assert.deepEqual(failed(r), []); });
test('32: IV fluid', () => {
  for (const drug of C.FLUIDS) { const r = score(add(BASE, med(420, drug, 500, 'mL', 'IV'))); expect(r, false, { '9f(2)': 'NO-GO' }); assert.ok(codes(r).includes('TL1-X-FLUID')); }
  const calm = score(add(BASE, med(420, 'ns', 500, 'mL', 'IV'))).review.causes.find((c) => c.code === 'TL1-X-FLUID').text;
  const shock = score(add(BASE.filter(([t]) => t <= 510), med(1100, 'ns', 500, 'mL', 'IV'), ev(1200, 'handoff'))).review.causes.find((c) => c.code === 'TL1-X-FLUID').text;
  assert.match(calm, /not in shock/); assert.match(shock, /trapped air/);
  expect(score(add(BASE, med(420, 'flush', 10, 'mL', 'IV'))), true, { '9f(2)': 'GO' });
});
test('33: whole blood on Line 4', () => expect(score(add(BASE, notify(470, { line4: 'wholeBlood' }))), true, { '9h': 'GO' }));
test('34: wrong line, then never told', () => {
  expect(score(add(BASE, notify(470, { line3: 'routine' }))), true, { '9h': 'NO-GO', '12d': 'GO' });
  expect(score(without(BASE, 'notify')), false, { '9h': 'NO-GO', '12d': 'NO-GO' });
});
test('35: allergies after TXA', () => expect(score(add(BASE.filter(([, , f]) => f.topic !== 'allergies'), ask(410, 'allergies'))), true, { '9j': 'NO-GO' }));
test('36: 14 points, then 13', () => {
  const drop = (ids) => BASE.filter(([, k, f]) => !(k === 'exam' && ids.includes(f.check)));
  const six = ['head', 'pupilL', 'mouth', 'neckLook', 'cspine', 'trachea'];
  const a = score(drop(six)); expect(a, true, { '12e': 'GO', '10h': 'GO' }); assert.equal(a.exam.pts, 14); assert.equal(a.missed, 6); assert.equal(a.exam.text, '14 of 20, 14 needed');
  const b = score(drop([...six, 'veins'])); expect(b, false, { '12e': 'NO-GO', '10h': 'NO-GO' }); assert.equal(b.exam.pts, 13);
});
test('37: the whole exam before the first seal and never again', () => {
  const rows = BASE.filter(([t, k]) => k !== 'exam' && !(t > 190 && (k === 'listen' || k === 'wrist')));
  const early = BASE.filter(([, k]) => k === 'exam').map(([, k, f]) => ev(190, k, f));
  const r = score(add(rows, early, listen(190), wrists(190), wrists(355, 370))); // the 9f(2) wrists stay
  assert.equal(r.exam.pts, 0); expect(r, false, { '12e': 'NO-GO' });
});
test('38: heat on bare skin, then no heat', () => {
  const noHeat = BASE.filter(([, , f]) => f.step !== 'heat');
  expect(score(add(noHeat, ev(450, 'warm', { step: 'heat', overCloth: false }))), true, { '11a': 'NO-GO', '12f': 'GO' });
  expect(score(noHeat), false, { '11a': 'NO-GO', '12f': 'NO-GO' });
});
test('39: ceftriaxone when he could swallow', () => { const r = score(add(noCef, med(945, 'ceftriaxone', 2, 'g', 'IM'))); expect(r, true, { '11d': 'GO' }); assert.deepEqual(notes(r), ['TL1-N-CEFT']); });
test('40: ketamine before AVPU is recorded', () => expect(score(add(without(BASE, 'recordAvpu'), ev(935, 'recordAvpu'))), true, { '9j': 'NO-GO' }));
test('41: step 8b never given', () => {
  const r = score(add(without(BASE, 'order', 'approach'), ev(60, 'approach')));
  expect(r, true, { '8b': 'NO-GO' }); assert.deepEqual([r.record.timers.lane30.active, r.record.timers.lane7.active], [1360, 310]);
});
test('42: Simulation Guide time is paused time', () => {
  const t = score(add(BASE, ev(690, 'guide', { sec: 100 }))).record.timers;
  assert.deepEqual([t.needle3.active, t.needle3.paused, t.lane30.active, t.lane30.paused, t.lane7.paused], [95, 100, 1400, 100, 0]);
});
test('43: handoff is not offered before 3 minutes after tension starts', () => {
  const state = play(BASE.filter(([t]) => t <= 725)).state;
  const no = S.apply(state, { type: 'handoff' }, 739); assert.equal(no.state, state); assert.equal(no.findings[0].value, C.SAY.notYet);
  assert.equal(S.apply(state, { type: 'handoff' }, 740).state.ended, 'handoff');
});
test('44: a run the medic leaves has no result', () => {
  assert.deepEqual(finalize(play(add(BASE.filter(([t]) => t < 700), ev(700, 'abandon'))).state), { result: null, abandoned: true });
});
test('45: instructor override', () => { const r = score(add(BASE, ev(1000, 'override'))); expect(r, false); assert.deepEqual(failed(r), []); });
test('46: only what 12a to 12h need', () => {
  const r = score([ev(60, 'sweep', { area: 'neck' }), ev(62, 'airway'), seal(70, 1), seal(72, 2), ev(80, 'setDown'), ...listen(390), hub(400), out(407), ...wrists(412, 413),
    ...exam(420, 'head', 'pupilL', 'pupilR', 'mouth', 'nose', 'ears', 'neckLook', 'cspine', 'trachea', 'veins', 'chest', 'abdomen', 'pelvis', 'genitals', 'backLook', 'backFeel'),
    notify(500), ...['insulate', 'heat', 'enclose'].map((step) => ev(510, 'warm', { step })), ev(600, 'handoff')]);
  expect(r, true); assert.deepEqual(failed(r).filter((id) => id.startsWith('12')), []);
  assert.ok(r.missed >= 25, `missed ${r.missed}`); assert.equal(r.result.resultLine, `Practice GO, ${r.missed} steps missed`);
  const listed = new Set([...r.review.causes, ...r.review.others].map((x) => x.line)); assert.equal(listed.size, r.missed);
});
test('47: the same run gives the same record', () => assert.deepEqual(base(), base()));
test('48: no score percentage or rating word; practice and training aid', () => {
  const r = base(), { review, ...rest } = r, shown = JSON.stringify([rest, review.causes, review.others]);
  assert.doesNotMatch(shown + JSON.stringify(review.laneNotes), /\b(Expert|Proficient|Intermediate|Qualified)\b/i);
  assert.doesNotMatch(shown, /%/); // the one percentage in the review is the lane note quoting the Table minimum (6.4)
  assert.match(r.result.heading, /^Practice /); assert.match(r.result.aid, /Training aid/);
});
test('49: the saved record', () => {
  const r = base(), rec = r.record, session = 's1';
  assert.equal(Object.keys(rec.measures).length, 67); assert.ok(JSON.stringify(rec).length < 12000);
  assert.deepEqual([rec.lane, rec.kind, rec.v, rec.tasks, rec.limit, rec.ict], ['trauma-01', 'trauma', 1, [], null, undefined]);
  const stored = JSON.stringify(rec); for (const text of ['breaths', 'allergies', 'Pressure', 'says']) assert.ok(!stored.includes(text), text);
  const events = [{ type: 'lane.started', session, lane: rec.lane, kind: rec.kind, v: rec.v, title: rec.title, order: [C.IDS.run], limit: null, source: 'self', ts: 1 }, { type: 'lane.completed', session, ...rec, ts: 2 }];
  const read = L.laneResult(events, session);
  assert.deepEqual([read.go, read.time, read.errors, read.complete], [true, 1420, 0, true]); assert.deepEqual(read.measures, rec.measures);
  assert.equal(L.laneHistory(events)[0].status, 'go');
});
test('50: an older lane.completed without the new fields', () => {
  const events = [{ type: 'lane.started', session: 'o', lane: 'quick', title: 'Old', order: [], ts: 1 }, { type: 'lane.completed', session: 'o', go: true, time: 100, tasks: [], ts: 2 }];
  assert.equal(L.laneHistory(events)[0].status, 'go');
});
test('51: an angled needle, then the same site', () => {
  const r = score(add(between(BASE, 695, 720), needle(710, { straight: false }), needle(780)));
  expect(r, false, { '9e(5)': 'NO-GO', '12a': 'NO-GO' }); assert.equal(r.record.timers.needle3.done, false);
});
test('52: a seal off at handoff', () => { const r = score(add(BASE, ev(1300, 'sealOff', { wound: 1 }))); expect(r, false, { '9e(2)': 'NO-GO', '12a': 'NO-GO' }); assert.ok(codes(r).includes('TL1-12A-LOST')); });
test('53: no sweep, or no airway check', () => {
  const a = score(without(BASE, 'sweep')); expect(a, false, { '9c': 'NO-GO', '12c': 'NO-GO' }); assert.ok(codes(a).includes('TL1-12C-MISSING'));
  expect(score(without(BASE, 'airway')), false, { '9d(1)': 'NO-GO', '12c': 'NO-GO' });
});
test('54: oximeter 89 with the back wound open, then a needle', () => {
  const r = score(add(BACK_OPEN, ev(640, 'oxRead'), needle(650)));
  assert.ok(notes(r).includes('TL1-N-OPEN')); assert.ok(!codes(r).includes('TL1-X-NEEDLE')); expect(r, false, { '12a': 'NO-GO' });
});
test('55: the right side after a left needle gave no relief', () => {
  const rows = add(between(BASE, 695, 720), needle(710, { straight: false }), count(731), needle(740, { side: 'R' }), needle(780, { site: 'MCL2' }));
  const r = score(rows);
  assert.ok(notes(r).includes('TL1-N-RIGHT')); assert.ok(!codes(r).includes('TL1-X-NEEDLE-SIDE'));
  assert.equal(r.record.timers.needle3.active, 165); expect(r, true, { '12a': 'GO', '9e(5)': 'NO-GO' });
  expect(score(add(BASE, needle(800, { medial: true }))), false);
});
test('56: the right side with no check since the failed left needle', () => {
  const r = score(add(between(BASE, 695, 720), needle(710, { straight: false }), needle(740, { side: 'R' }), needle(780, { site: 'MCL2' })));
  assert.ok(codes(r).includes('TL1-X-NEEDLE-SIDE')); expect(r, false);
});
test('57: never dragged to the dugout: care starts at the sweep', () => {
  const r = score(without(BASE, 'setDown'));
  expect(r, true, { '8e': 'NO-GO' }); assert.deepEqual(failed(r), ['8e']); assert.equal(r.record.marks.sign, 615); assert.equal(r.record.marks.cover, undefined);
  assert.equal(P.vitalsAt(play(without(BASE, 'setDown')).state.log, 560).id, 'T1');
});
test('58: a seal off and back on delays handoff with the tension', () => {
  const state = play(add(BASE.filter(([t]) => t <= 725), ev(350, 'sealOff', { wound: 1 }), seal(440, 1))).state;
  assert.equal(S.apply(state, { type: 'handoff' }, 829).state, state); assert.equal(S.apply(state, { type: 'handoff' }, 830).state.ended, 'handoff');
});
test('a good needle is recorded as working at any time, not only on whole seconds', () => {
  for (let k = 0; k < 60; k++) {
    const d = k * 0.0371 + (k % 7) * 0.113, at = 710 + d, { state } = play(add(between(BASE, 695, 720), ev(705 + d, 'cleanSite'), hub(at), out(at + 5.4 + (k % 9) * 0.17)));
    const r = state.log.find((e) => e.type === 'needleOut').result; assert.deepEqual([r.worked, r.leftNoRelief, r.hissNoRelief], [true, false, false], `at ${at}`);
  }
});
test('the card must match the other treatments too; a line may be left off but not made up', () => {
  const withCard = (f) => score([...without(BASE, 'card'), ev(1320, 'card', (s) => { const c = card(s); return { ...c, other: f(c.other) }; })]);
  assert.equal(line(withCard((o) => o), '11c'), 'GO'); assert.equal(line(withCard((o) => [...o, 'lock']), '11c'), 'GO');
  for (const f of [() => [], (o) => [...o, 'tourniquet'], (o) => [...o, 'io'], (o) => [...o, 'sealR'], (o) => [...o, 'ns']]) assert.ok(codes(withCard(f)).includes('TL1-11C-CARD'));
});
test('the skin must be cleaned on the side and at the site the needle goes in', () => {
  const at = (f) => codes(score(add(is(BASE, 'cleanSite'), ev(700, 'cleanSite', f)))).includes('TL1-9E5-CLEAN');
  assert.equal(at({ side: 'L', site: 'AAL5' }), false); assert.equal(at({ side: 'R', site: 'AAL5' }), true); assert.equal(at({ side: 'L', site: 'MCL2' }), true); assert.equal(at({ side: 'L', site: 'other' }), true);
});
test('the exam says what is on his chest and back at that moment', () => {
  const look = (rows, check) => play(add(rows, ev(1500, 'exam', { check }))).replies.at(-1).findings[0].value, open = without(BASE, 'handoff', 'seal', 'exam'), done = without(BASE, 'handoff');
  assert.match(look(done, 'chest'), /^Seal on/); assert.match(look(done, 'backFeel'), /^Seal on/); assert.match(look(open, 'chest'), /^Open wound/); assert.match(look(without(open, 'expose'), 'backLook'), /^Wet with blood/);
  assert.match(look(add(done, ev(1450, 'sealOff', { wound: 2 })), 'backLook'), /^Open wound/);
});
test('the MIST report says only what was found and done', () => {
  const say = (rows, now) => Object.fromEntries(report(play(rows).state.log, now).map(([k, , t]) => [k, t]));
  const full = say(BASE, 1405); assert.match(full.M, /about 24 minutes ago/); assert.match(full.I, /left ribs; entry wound at the left side of his back; cut on his left forearm; scrape/);
  assert.match(full.T, /chest seal, left ribs, 03:20; .*TXA 2 g IV, 06:40; needle decompression, left side, 5th space, 11:50; acetaminophen 1000 mg by mouth/);
  const early = say(BASE.filter(([t]) => t < 100), 100); assert.equal(early.I, 'I have not found his wounds yet'); assert.equal(early.T, 'nothing given'); assert.equal(early.S, 'I have no numbers for you');
  assert.doesNotMatch(say(BASE.filter(([t, k]) => t < 1200 && !(k === 'expose' && t > 200) && k !== 'seal'), 1200).I, /back/);
});
test('apply reports a miss when it happens', () => {
  const { replies } = play(add(BASE, med(420, 'hextend', 500, 'mL', 'IV')));
  assert.deepEqual(replies.flatMap((r) => r.misses), ['TL1-X-FLUID']);
});

let bad = 0;
for (const [name, fn] of tests) { try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + e.message.slice(0, 600)); } }
console.log(`${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
