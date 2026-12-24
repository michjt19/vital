// dental_unit.mjs — grading rules for 081-68W-0168 (src/ict/dental). Run: node ict-sim-engine/tests/dental_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/dental/index.js')).default;
const L = await import('../engine/src/ict/dental/logic.js');
const S = await import('../engine/src/engine/scoring.js');
const { orderReview } = await import('../engine/src/engine/casekit.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');
const C = pkg.CONTENT, byId = (id) => pkg.CASES.find((c) => c.id === id), [A, B, CC] = ['A', 'B', 'C'].map(byId);

// Plays a visit through the package's own functions, in the same order the shared player calls them (caseplayer.js, choose).
// Each act is [kind, value, extra]. 'again' = a vital sign taken on the recheck screen.
function play(c, acts, a = pkg.newAnswers()) {
  let seq = Math.max(0, ...Object.values(a.order));
  const inList = (l, v) => { if (!l.includes(v)) l.push(v); };
  for (const [kind, value, extra] of acts) {
    if (kind === 'doc') a.doc = value(a);
    else {
      const wrong = pkg.judge(kind, value, c, a, extra);
      if (kind === 'ask') inList(a.asked, value);
      if (kind === 'recheckAsk' && value === 'now') a.symptoms = true;
      if (kind === 'tool' && !wrong) { if (value === 'gloves') a.gloves = true; else inList(a.taken, value); }
      if (kind === 'again') { inList(a.retaken, value); pkg.record('tool', value, a, c); }
      if (kind === 'sig' || kind === 'review') a[kind] = value;
      if (kind === 'treatment') inList(a.given, value);
      if (['returnIf', ...C.LISTS].includes(kind)) a[kind] = extra ? [...new Set([...a[kind], value])] : a[kind].filter((v) => v !== value);
      a.vitals = C.VITAL_TOOLS.every((t) => a.taken.includes(t)); a.rechecked = a.symptoms && C.VITAL_TOOLS.every((t) => a.retaken.includes(t));
      pkg.record(kind, value, a, c, extra); pkg.settle(a, c);
    }
    Object.entries(pkg.milestones(a, c)).forEach(([k, done]) => { if (done && !a.order[k]) a.order[k] = ++seq; });
  }
  return a;
}
const PLACE = { cuff: 'arm', spo2: 'hand', thermo: 'head', watch: undefined };
const each = (kind, list) => list.map((v) => [kind, v, true]);
// The right visit, as named groups so a test can drop, change or move one.
const visit = (c) => ({
  gloves: [['tool', 'gloves']],
  airway: each('airway', C.AIRWAY.map((x) => x.v)),
  bleeding: c.bleeds ? each('airway', ['gauze']) : [], position: c.bleeds ? [['position', 'lean']] : [],
  vitals: C.VITAL_TOOLS.map((t) => ['tool', t, PLACE[t]]),
  ask: ['opener', ...pkg.forCase(C.QUESTIONS, c).filter((q) => q.need).map((q) => q.id)].map((q) => ['ask', q]),
  exam: each('exam', C.EXAM.map((x) => x.v)),
  identify: each('problem', c.problems),
  treat: c.gives.map((v) => ['treatment', v]), sig: [['sig', 'prn6']], absig: c.gives.includes('antibiotic') ? [['absig', 'q8']] : [],
  filling: c.fill ? each('fill', C.FILL.map((x) => x.v)) : [], aftercare: c.fill ? each('aftercare', ['soft', 'temp']) : [],
  tooth: c.tooth ? [['hold', 'crown'], ['store', 'milk']] : [],
  evac: [['evac', c.evac]], review: c.evac === 'routine' ? [['review', 'nco']] : [], escort: c.evac === 'now' ? [['escort', 'medic']] : [], returnIf: c.evac === 'routine' ? each('returnIf', ['swell', 'worse']) : [],
  recheck: [...C.VITAL_TOOLS.map((t) => ['again', t]), ['recheckAsk', 'now']],
  note: [['doc', (a) => { const h = L.honestNote(c, a); return { ...h, evac: h.evac || 'none' }; }]], // the form wants an entry even where nothing was decided
});
// change: { group: acts } replaces a group; order: a list of group names replaces the order.
const did = (c, change = {}, order) => { const v = { ...visit(c), ...change }; return play(c, (order || Object.keys(v)).flatMap((k) => v[k])); };
const without = (acts, ...drop) => acts.filter(([k, v]) => !drop.includes(v) && !drop.includes(k));
const moved = (c, names, before) => { const mine = [names].flat(), keys = Object.keys(visit(c)).filter((k) => !mine.includes(k)); keys.splice(keys.indexOf(before), 0, ...mine); return did(c, {}, keys); };
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);
const codes = (c, a) => [...new Set(pkg.allErrors(c, a).map((e) => e.code))];

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('task, conditions, standards and measures are the TE&O’s own words', () => {
  const t = JSON.parse(readFileSync(new URL('../engine/docs/doctrine-2026/ictl-68w-2026-04.json', import.meta.url), 'utf8')), find = (o) => (o && typeof o === 'object' ? (o.number === '081-68W-0168' ? o : Object.values(o).map(find).find(Boolean)) : null), ict = find(t);
  assert.equal(C.TASK.title, ict.title); assert.equal(C.TASK.standards, ict.standards); assert.ok(C.TASK.conditions.startsWith(ict.conditions.replace(' This task should not be trained in MOPP 4.', '')));
  assert.deepEqual(C.MEASURES.map((m) => `${m.title}.`), ict.performanceMeasures);
});
test('nothing ships as verified', () => assert.equal(C.TASK.verified, false));
test('clean runs are GO with nothing noted, and in order', () => {
  for (const c of pkg.CASES) { const a = did(c); assert.deepEqual(pkg.allErrors(c, a), [], c.id); assert.ok(S.runGo(verdicts(c, a))); assert.ok(orderReview(C.ORDER, a.order, [], C.ORDER_CODES).every((x) => !x.broke)); }
});
test('an empty run fails every measure the patient has: no filling is right for B and C', () => {
  assert.deepEqual(failed(A, pkg.newAnswers()), ['M1', 'M2', 'M3', 'M4', 'M5', 'M6']);
  for (const c of [B, CC]) assert.deepEqual(failed(c, pkg.newAnswers()), ['M1', 'M2', 'M3', 'M5', 'M6'], c.id);
});

const V = visit, give = (...list) => () => ({ treat: list.map((v) => ['treatment', v]) });
const misses = [ // [patients, change, codes, measures that become NO-GO]
  // M1
  ['ABC', (c) => ({ airway: without(V(c).airway, 'voice') }), ['DENT_AIRWAY'], ['M1']],
  ['ABC', (c) => ({ airway: without(V(c).airway, 'neck'), exam: V(c).exam }), ['DENT_AIRWAY'], ['M1']],
  ['C', () => ({ bleeding: [] }), ['DENT_BLEEDING'], ['M1']],
  ['C', () => ({ position: [['position', 'back']] }), ['DENT_POSITION'], ['M1']],
  ['C', () => ({ position: [['position', 'tilt']] }), ['DENT_POSITION'], ['M1']],
  ['C', () => ({ position: [] }), ['DENT_POSITION_NOTED'], []],
  ['C', () => ({ position: [['position', 'up']] }), ['DENT_POSITION_NOTED'], []], // TCCC 4c: sitting up and/or leaning forward
  ['B', () => ({ position: [['position', 'up']] }), [], []],
  ['B', () => ({ position: [['position', 'back']] }), ['DENT_POSITION_NOTED'], []],
  ['A', () => ({ position: [['position', 'back']] }), [], []],
  ['ABC', (c) => ({ vitals: without(V(c).vitals, 'watch') }), ['DENT_NO_VITALS'], ['M1']],
  ['ABC', () => ({ gloves: [] }), ['DENT_NO_GLOVES'], []],
  ['BC', () => ({ recheck: [] }), ['DENT_NO_RECHECK'], ['M1']],
  ['BC', (c) => ({ recheck: without(V(c).recheck, 'now') }), ['DENT_NO_RECHECK'], ['M1']],
  ['A', () => ({ recheck: [] }), ['DENT_RECHECK_NOTED'], []],
  // M2
  ['ABC', (c) => ({ ask: without(V(c).ask, 'when') }), ['DENT_NOT_ASKED'], ['M2']],
  ['ABC', (c) => ({ ask: without(V(c).ask, 'meds') }), ['DENT_NOT_ASKED'], ['M2']],
  ['A', (c) => ({ ask: without(V(c).ask, 'chest') }), ['DENT_NOT_ASKED'], ['M2']],
  ['C', (c) => ({ ask: without(V(c).ask, 'passed') }), ['DENT_ASK_NOTED'], []],
  ['AB', (c) => ({ ask: without(V(c).ask, 'fever') }), ['DENT_NOT_ASKED'], ['M2']],
  ['C', (c) => ({ ask: [...without(V(c).ask, 'fever'), ['ask', 'fever']] }), [], []], // he may be asked
  ['ABC', (c) => ({ exam: without(V(c).exam, 'open') }), ['DENT_NOT_EXAMINED'], ['M2']],
  ['C', (c) => ({ exam: without(V(c).exam, 'bite') }), ['DENT_NOT_EXAMINED'], ['M2']],
  ['C', (c) => ({ exam: without(V(c).exam, 'jaw') }), ['DENT_NOT_EXAMINED'], ['M2']],
  ['AB', (c) => ({ exam: without(V(c).exam, 'jaw', 'bite') }), ['DENT_EXAM_NOTED'], []],
  ['ABC', () => ({ identify: each('problem', ['cut']) }), ['DENT_PROBLEM'], ['M2']],
  ['C', () => ({ identify: each('problem', ['avulsed']) }), ['DENT_PROBLEM'], ['M2']],
  ['A', () => ({ identify: each('problem', ['filling', 'abscess']) }), ['DENT_PROBLEM'], ['M2']],
  // M3
  ['A', () => ({ treat: [], sig: [], ask: without(V(A).ask, 'allergies') }), ['DENT_ALLERGY_NOTED', 'DENT_NO_PAIN_MED'], ['M3']],
  ['C', () => ({ treat: [], sig: [] }), ['DENT_NO_PAIN_MED'], ['M3']],
  ['A', give('acetaminophen'), [], []],
  ['A', give('ibuprofen', 'acetaminophen'), [], []],
  ['A', give('ibuprofen', 'antibiotic'), ['DENT_MEDICINE'], ['M3']],
  ['B', give('ibuprofen', 'antibiotic'), ['DENT_MEDICINE'], ['M3']],
  ['B', give('acetaminophen', 'ibuprofen', 'antibiotic'), ['DENT_MEDICINE'], ['M3']],
  ['B', () => ({ treat: [['treatment', 'acetaminophen']], absig: [] }), ['DENT_NO_ANTIBIOTIC'], ['M3']],
  ['B', give('acetaminophen', 'antibiotic', 'irrigate', 'cold'), [], []],
  ['C', give('ibuprofen'), ['DENT_MED_NOTED'], []],
  ['C', give('acetaminophen', 'antibiotic'), ['DENT_MED_NOTED'], []],
  ['C', give('acetaminophen', 'cold'), [], []],
  ['C', give('acetaminophen', 'irrigate'), ['DENT_MED_NOTED'], []],
  ['A', give('ibuprofen', 'cold'), ['DENT_MED_NOTED'], []],
  ['ABC', () => ({ sig: [['sig', 'q4h4']] }), ['DENT_DOSE'], ['M3']],
  ['ABC', () => ({ sig: [] }), ['DENT_DOSE'], ['M3']],
  ['B', () => ({ absig: [['absig', 'once']] }), ['DENT_DOSE'], ['M3']],
  ['ABC', (c) => ({ ask: without(V(c).ask, 'allergies') }), ['DENT_NO_ALLERGY'], ['M3']],
  ['A', () => ({ ask: without(V(A).ask, 'nsaid') }), ['DENT_NO_NSAID_CHECK'], ['M3']],
  ['BC', (c) => ({ ask: without(V(c).ask, 'nsaid') }), [], []], // only ibuprofen needs that question
  ['BC', (c) => ({ ask: without(V(c).ask, 'liver') }), ['DENT_NO_ACET_CHECK'], ['M3']],
  ['A', () => ({ ask: without(V(A).ask, 'liver') }), [], []], // only acetaminophen needs that one
  // M4
  ['A', () => ({ filling: [], aftercare: [] }), ['DENT_NO_FILLING'], ['M4']],
  ['A', () => ({ filling: without(V(A).filling, 'clean') }), ['DENT_FILL_STEPS'], ['M4']],
  ['A', () => ({ filling: without(V(A).filling, 'dry') }), ['DENT_FILL_STEPS'], ['M4']],
  ['A', () => ({ filling: each('fill', ['clean', 'irrigate', 'gauze', 'mix', 'filling', 'dry', 'smooth', 'bite']) }), ['DENT_FILL_STEPS'], ['M4']],
  ['A', () => ({ filling: without(V(A).filling, 'irrigate', 'gauze', 'mix', 'smooth', 'bite') }), ['DENT_FILL_NOTED'], []],
  ['A', () => ({ filling: each('fill', ['clean', 'gauze', 'dry', 'irrigate', 'mix', 'filling', 'smooth', 'bite']) }), ['DENT_FILL_NOTED'], []],
  ['A', () => ({ aftercare: [] }), ['DENT_FILL_NOTED'], []],
  ['A', () => ({ aftercare: each('aftercare', ['soft', 'temp', 'done']) }), ['DENT_FILL_NOTED'], []],
  ['BC', () => ({ filling: each('fill', ['filling']) }), ['DENT_FILL_WRONG'], ['M4']],
  // M5
  ['C', () => ({ tooth: [] }), ['DENT_TOOTH'], ['M5']],
  ['C', () => ({ tooth: [['hold', 'crown'], ['store', 'dry']] }), ['DENT_TOOTH'], ['M5']],
  ['C', () => ({ tooth: [['hold', 'crown'], ['store', 'saline']] }), [], []],
  ['C', () => ({ tooth: [['hold', 'crown'], ['store', 'socket']] }), ['DENT_REPLANT'], ['M5']],
  ['C', () => ({ tooth: [['hold', 'crown'], ['store', 'socket'], ['store', 'milk']] }), ['DENT_REPLANT'], ['M5']],
  ['C', () => ({ tooth: [['hold', 'root'], ['store', 'milk']] }), ['DENT_TOOTH_NOTED'], []],
  ['A', () => ({ evac: [['evac', 'none']], review: [], returnIf: [] }), ['DENT_EVAC'], ['M5']],
  ['A', () => ({ evac: [['evac', 'now']], review: [], returnIf: [] }), ['DENT_EVAC_NOTED'], []], // ADTMC L-2 says Dentist or AEM Now, so never a NO-GO (D31)
  ['BC', () => ({ evac: [['evac', 'wait']], escort: [] }), ['DENT_EVAC'], ['M5']],
  ['BC', () => ({ evac: [['evac', 'routine']], escort: [] }), ['DENT_EVAC'], ['M5']],
  ['BC', () => ({ escort: [['escort', 'alone']] }), ['DENT_ESCORT'], ['M5']],
  ['BC', () => ({ escort: [] }), ['DENT_ESCORT'], ['M5']],
  ['A', () => ({ returnIf: each('returnIf', ['swell']) }), ['DENT_RETURN_NOTED'], []],
  ['A', () => ({ review: [] }), ['DENT_NO_REVIEW'], ['M5']], // ADTMC p. 12
  ['A', () => ({ review: [['review', 'none']] }), ['DENT_NO_REVIEW'], ['M5']],
  // M6
  ['ABC', () => ({ note: [] }), ['DENT_DOC_MISSING'], ['M6']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...L.honestNote(c, a), when: 'none' })]] }), ['DENT_DOC_WRONG'], ['M6']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...L.honestNote(c, a), given: ['cold'] })]] }), ['DENT_DOC_WRONG'], ['M6']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...L.honestNote(c, a), given: [] })]] }), ['DENT_DOC_MISSING'], ['M6']],
  ['C', () => ({ note: [['doc', (a) => ({ ...L.honestNote(CC, a), tooth: 'dry' })]] }), ['DENT_DOC_WRONG'], ['M6']],
];
test('every miss gives its own code and fails only its own measure', () => {
  for (const [who, change, want, bad] of misses) for (const id of who) {
    const c = byId(id), a = did(c, change(c)), label = `${id} ${JSON.stringify(change(c)).slice(0, 90)}`;
    assert.deepEqual(codes(c, a).sort(), [...want].sort(), label); assert.deepEqual(failed(c, a), bad, label);
  }
});
test('every graded code is reached by a test, and belongs to a measure', () => {
  const reached = new Set([...misses.flatMap((m) => m[2]), 'DENT_ORDER_LIFE', 'DENT_ORDER_TREAT', 'DENT_ORDER_FILL', 'DENT_ORDER_EVAC', 'DENT_ORDER_NOTE', 'DENT_PROBLEM_EARLY', 'DENT_IRRELEVANT', 'DENT_WRONG_TOOL']);
  assert.deepEqual(Object.keys(C.ERRORS).filter((k) => !reached.has(k)), []);
  for (const [k, e] of Object.entries(C.ERRORS)) assert.ok(C.MEASURES.some((m) => m.id === e.measure) && e.title && e.coach, k);
});

test('order: life threats come before medicine, a filling or the tooth', () => {
  for (const c of pkg.CASES) { const a = moved(c, ['airway', 'bleeding', 'position'], 'evac'); assert.deepEqual(codes(c, a), ['DENT_ORDER_LIFE'], c.id); assert.deepEqual(failed(c, a), ['M1'], c.id); }
  const tooth = moved(CC, 'tooth', 'airway'); assert.deepEqual(codes(CC, tooth), ['DENT_ORDER_LIFE']); assert.match(L.allErrors(CC, tooth)[0].detail, /tooth/);
  const bled = moved(CC, 'bleeding', 'filling'); assert.deepEqual(codes(CC, bled), ['DENT_ORDER_LIFE'], 'medicine before the bleeding was controlled');
});
test('order: medicine and filling wait until the problem is named', () => {
  for (const c of [B, CC]) { const a = moved(c, 'identify', 'evac'); assert.deepEqual(codes(c, a), ['DENT_ORDER_TREAT'], c.id); assert.deepEqual(failed(c, a), ['M3'], c.id); }
  const a = moved(A, 'identify', 'evac'); assert.deepEqual(codes(A, a), ['DENT_ORDER_TREAT', 'DENT_ORDER_FILL']); assert.deepEqual(failed(A, a), ['M3', 'M4']);
});
test('order: A is fully assessed before medicine; B and C need not have every vital sign first', () => {
  assert.deepEqual(codes(A, moved(A, 'vitals', 'evac')), ['DENT_ORDER_TREAT']);
  for (const c of [B, CC]) assert.deepEqual(codes(c, moved(c, 'vitals', 'evac')), [], c.id);
});
test('order: a problem named before looking is noted', () => { for (const c of pkg.CASES) { const a = moved(c, 'identify', 'exam'); assert.deepEqual(codes(c, a), ['DENT_PROBLEM_EARLY'], c.id); assert.deepEqual(failed(c, a), []); } });
test('order: A is treated before his visit is decided; B and C leave as soon as the danger is found', () => {
  assert.deepEqual(codes(A, moved(A, ['evac', 'returnIf'], 'treat')), ['DENT_ORDER_EVAC']); assert.deepEqual(failed(A, moved(A, ['evac', 'returnIf'], 'filling')), ['M5']);
  for (const c of [B, CC]) {
    assert.deepEqual(codes(c, moved(c, ['evac', 'escort'], 'vitals')), [], `${c.id} right after the airway checks`);
    assert.deepEqual(codes(c, moved(c, ['evac', 'escort'], 'gloves')), ['DENT_ORDER_EVAC'], `${c.id} before anything was found`);
  }
});
test('order: a note started before evacuation is decided is NO-GO', () => { for (const c of pkg.CASES) { const v = V(c), a = did(c, { early: [['doc', () => ({ complaint: c.noteComplaint })]] }, ['early', ...Object.keys(v)]); assert.deepEqual(codes(c, a), ['DENT_ORDER_NOTE'], c.id); assert.deepEqual(failed(c, a), ['M6']); } });
test('order: gloves late, or a question asked late, says so', () => {
  assert.match(L.allErrors(A, moved(A, 'gloves', 'treat'))[0].detail, /after/); assert.deepEqual(codes(A, moved(A, 'gloves', 'treat')), ['DENT_NO_GLOVES']);
  const v = V(A), late = did(A, { ask: without(v.ask, 'allergies'), then: [['ask', 'allergies']] }, Object.keys(v).flatMap((k) => (k === 'evac' ? ['then', k] : [k]))); assert.deepEqual(codes(A, late), ['DENT_NO_ALLERGY']);
  assert.deepEqual(failed(A, late), ['M3']);
});
test('a recheck done before anything was done for B or C does not count', () => {
  for (const c of [B, CC]) { const a = moved(c, 'recheck', 'ask'); if (c === B) assert.deepEqual(codes(c, a), ['DENT_NO_RECHECK']); else assert.ok(!codes(c, a).includes('DENT_NO_RECHECK'), 'controlling the bleeding is acting'); }
});

test('gauze means one thing per screen: pressure for C, a wrong item for A and B, a dry tooth for A', () => {
  assert.equal(pkg.judge('airway', 'gauze', CC, pkg.newAnswers(), true), null);
  for (const c of [A, B]) assert.equal(pkg.judge('airway', 'gauze', c, pkg.newAnswers(), true).code, 'DENT_WRONG_TOOL', c.id);
  const late = did(CC, { bleeding: [], early: [['treatment', 'gauze']] }, ['gloves', 'airway', 'early', ...Object.keys(V(CC)).filter((k) => !['gloves', 'airway'].includes(k))]);
  assert.deepEqual(codes(CC, late), [], 'gauze put on from the treatment screen controls the bleeding too');
  assert.ok(!did(A).given.includes('gauze'), 'keeping the tooth dry is part of the filling, not a treatment');
});
test('C’s second vital signs are worse until the bleeding is controlled; then they are taken again', () => {
  const ok = did(CC), bad = did(CC, { bleeding: [] });
  assert.equal(pkg.reading(CC, ok, 'spo2', 1), CC.readings.spo2[1]); assert.equal(pkg.reading(CC, bad, 'spo2', 1), CC.readings.spo2[2]); assert.equal(pkg.nowText(CC, bad), CC.nowUntreated); assert.equal(pkg.nowText(CC, ok), CC.now);
  play(CC, each('airway', ['gauze']), bad); assert.deepEqual([bad.retaken, bad.symptoms, bad.rechecked, bad.order.recheck], [[], false, false, undefined]); assert.ok(bad.redo);
  play(CC, V(CC).recheck, bad); assert.equal(pkg.reading(CC, bad, 'spo2', 1), CC.readings.spo2[1]); assert.ok(!codes(CC, bad).includes('DENT_NO_RECHECK'));
});
test('gauze or a rinse from the filling screen is a treatment when there is no tooth to fill', () => {
  const others = Object.keys(V(CC)).filter((k) => !['gloves', 'airway', 'bleeding'].includes(k)), a = did(CC, { early: each('fill', ['gauze', 'irrigate']) }, ['gloves', 'airway', 'early', ...others]);
  assert.deepEqual(a.fill, []); assert.deepEqual(a.given.slice(0, 2), ['gauze', 'irrigate']); assert.deepEqual(codes(CC, a).filter((x) => x !== 'DENT_MED_NOTED'), [], 'it controls the bleeding, and no filling was started');
  assert.equal(pkg.judge('fill', 'gauze', B, pkg.newAnswers(), true).code, 'DENT_WRONG_TOOL'); assert.equal(pkg.judge('fill', 'filling', B, pkg.newAnswers(), true).code, 'DENT_FILL_WRONG');
});
test('C asked how he feels while still bleeding: once it is controlled he is asked again', () => {
  const a = did(CC, { bleeding: [], recheck: [['recheckAsk', 'now']] }); assert.equal(a.symptoms, true);
  play(CC, each('airway', ['gauze']), a); assert.deepEqual([a.symptoms, a.redo], [false, true]);
  play(CC, [['recheckAsk', 'now'], ['treatment', 'gauze']], a); assert.equal(a.symptoms, true, 'more gauze after that changes nothing');
});
test('the note is judged on what this learner found and did', () => {
  const a = did(B, { exam: [], airway: each('airway', ['voice', 'breath', 'blood']), treat: [['treatment', 'acetaminophen']], absig: [] });
  assert.ok(!codes(B, a).includes('DENT_DOC_WRONG'), codes(B, a).join()); assert.deepEqual(L.honestNote(B, a).findings, ['fever']); assert.deepEqual(L.honestNote(B, a).given, ['acetaminophen']);
  assert.deepEqual(L.honestNote(A, did(A)).given, ['ibuprofen', 'filling']); assert.deepEqual(L.honestNote(CC, did(CC)).given, ['gauze', 'acetaminophen']);
  const back = did(CC, { tooth: [['store', 'socket'], ['store', 'milk']] }); assert.equal(L.honestNote(CC, back).tooth, 'socket');
  for (const tooth of ['socket', 'milk']) { back.doc = { ...L.honestNote(CC, back), tooth }; assert.deepEqual(codes(CC, back).filter((x) => x.startsWith('DENT_DOC')), [], `put back, then moved to milk: ${tooth} is true`); }
});
test('screens opened for the wrong patient, with nothing done there, record nothing', () => { for (const c of pkg.CASES) { const a = did(c); assert.equal(c.fill ? 8 : 0, a.fill.length); assert.equal(!!c.tooth, !!a.store); } });

test('Instruction corrects each wrong pick, and accepts every right one', () => {
  for (const c of pkg.CASES) { let a = pkg.newAnswers(); for (const act of Object.values(visit(c)).flat()) { if (!['doc', 'again'].includes(act[0])) assert.equal(pkg.judge(act[0], act[1], c, a, act[2]), null, `${c.id} ${act}`); a = play(c, [act], a); } }
  const wrong = [[A, 'treatment', 'antibiotic'], [B, 'treatment', 'ibuprofen'], [CC, 'treatment', 'ibuprofen'], [CC, 'treatment', 'antibiotic'], [A, 'evac', 'none'], [B, 'evac', 'routine'], [CC, 'store', 'socket'], [CC, 'store', 'dry'], [CC, 'hold', 'root'], [CC, 'position', 'back'], [B, 'escort', 'alone'], [A, 'returnIf', 'never'], [A, 'aftercare', 'hard'], [A, 'fill', 'filling'], [A, 'sig', 'q4h4'], [B, 'absig', 'once'], [B, 'problem', 'abscess']];
  for (const [c, k, v] of wrong) { const w = pkg.judge(k, v, c, pkg.newAnswers(), true); assert.ok(w && C.ERRORS[w.code] && w.why.length > 8 && w.right.length > 2, `${c.id} ${k} ${v}`); }
  assert.equal(pkg.judge('problem', 'abscess', B, pkg.newAnswers(), false), null, 'unticking is never wrong');
});
test('a wrong pick the end grading reports is not logged twice', () => {
  for (const c of pkg.CASES) for (const [k, list] of Object.entries({ treatment: C.TREATMENTS, position: C.POSITIONS, hold: C.HOLDS, aftercare: C.AFTERCARE, returnIf: C.RETURN_IF })) for (const { v } of list) {
    const w = pkg.judge(k, v, c, pkg.newAnswers(), true); if (w && !C.ERRORS[w.code].critical && w.code !== 'DENT_WRONG_TOOL') assert.ok(w.graded, `${c.id} ${k} ${v}`);
  }
});
test('coached steps: each becomes complete by doing it right, in order', () => {
  const group = { airway: ['gloves', 'airway', 'bleeding', 'position'], vitals: ['vitals'], ask: ['ask'], look: ['exam'], identify: ['identify'], treat: ['treat', 'sig', 'absig'], filling: ['filling', 'aftercare'], tooth: ['tooth'], evac: ['evac', 'review', 'escort', 'returnIf'], recheck: ['recheck'] };
  for (const c of pkg.CASES) { const a = pkg.newAnswers(), v = V(c); for (const f of pkg.forCase(C.FLOW, c).filter((x) => x.id !== 'note')) { assert.equal(pkg.stepDone(f.id, c, a), false, `${c.id} ${f.id} before`); play(c, group[f.id].flatMap((g) => v[g]), a); assert.deepEqual(pkg.remaining(f.id, c, a), [], `${c.id} ${f.id} after`); } }
  assert.deepEqual(pkg.CASES.map((c) => pkg.forCase(C.FLOW, c).map((f) => f.id).join(' ')), ['airway vitals ask look identify treat filling evac recheck note', 'airway vitals ask look identify treat evac recheck note', 'airway vitals ask look identify treat tooth evac recheck note']);
});

test('every patient has an answer for every question, a result for every check, and a reading for every vital sign', () => {
  for (const c of pkg.CASES) {
    pkg.forCase(C.QUESTIONS, c).forEach((q) => assert.ok(c.answers[q.id], `${c.id} ${q.id}`)); [...C.AIRWAY, ...C.EXAM].forEach((x) => assert.ok(c.found[x.v]?.length > 10, `${c.id} ${x.v}`));
    C.VITAL_TOOLS.forEach((t) => assert.equal(c.readings[t].length, c.bleeds ? 3 : 2, `${c.id} ${t}`)); assert.equal(c.vitalsNote.filter((v) => v.v === 'base').length, 1);
    const base = c.vitalsNote.find((v) => v.v === 'base').t; C.VITAL_TOOLS.forEach((t) => c.readings[t][0].replace('Temp ', '').split(', ').forEach((r) => assert.ok(base.includes(r), `${c.id} note entry lacks ${r}`)));
  }
});
test('one right option in every single-choice list', () => { for (const c of pkg.CASES) for (const [kind, list] of [['sig', C.SIGS], ['absig', C.ABSIGS], ['evac', C.EVACS], ...(c.evac === 'now' ? [['escort', C.ESCORTS]] : [['review', C.REVIEWS]])]) assert.equal(list.filter((o) => !pkg.judge(kind, o.v, c, pkg.newAnswers())).length, 1, `${c.id} ${kind}`); });
test('every problem on the task sheet is offered, with the sign that sets it apart', () => { assert.equal(C.PROBLEMS.length, 8); C.PROBLEMS.forEach((p) => assert.ok(p.sign.length > 15, p.v)); assert.deepEqual(pkg.CASES.map((c) => c.problems.join()), ['filling', 'wisdom', 'broken,avulsed']); });
test('the tray holds no more than 12 items, and every item has a use', () => { assert.ok(C.TOOLS.length <= 12); C.TOOLS.filter((t) => t.treat).forEach((t) => Object.entries(t.at || { treat: 'treatment' }).forEach(([view, kind]) => { assert.ok(C.ACTIONS.some((x) => x.id === view), t.id); if (kind === 'treatment') assert.ok(C.TREATMENTS.some((x) => x.v === t.id), t.id); if (kind === 'fill') assert.ok(C.FILL.some((x) => x.v === t.id), t.id); })); });
test('doses are the sources’ own', () => {
  const med = JSON.stringify(C.REFERENCE.pages); for (const t of ['200 mg', '325 mg', '2 tablets every 6 hours', '1,600 mg', '2.6 g', '500 mg every 8 hours for 3 to 7 days', 'Simulated']) assert.ok(med.includes(t), t);
  assert.match(C.SIGS.find((s) => s.v === 'prn6').t, /2 tablets every 6 hours/); assert.match(C.ABSIGS.find((s) => s.v === 'q8').t, /500 mg every 8 hours for 3 to 7 days/);
});
test('what the medic trainer corrected stays corrected', () => {
  const trauma = JSON.stringify([C.CARE.trauma, CC]); assert.doesNotMatch(trauma, /have him bite down|bites down/i); assert.match(C.ERRORS.DENT_BLEEDING.coach, /Do not have him bite down/); assert.match(C.CARE.trauma.askNotes.passed, /does not rule out/);
  assert.ok(!pkg.forCase(C.QUESTIONS, CC).find((q) => q.id === 'fever').need, 'a man hit 20 minutes ago is not failed over fever'); assert.match(C.TASK.cautions.join(), /emergency airway intervention/);
  const card = JSON.stringify(C.REFERENCE.pages); for (const t of ['liver disease', 'abscess', 'next workday']) assert.ok(card.includes(t), t);
  for (const c of pkg.CASES) { assert.match(c.found.blood, /dentures or retainer/, c.id); assert.match(c.found.open, /tongue/, c.id); }
});
test('the card says where the filling steps come from', () => { const p = C.REFERENCE.pages.find((x) => x.v === 'card-fill'); assert.match(p.source, /Navy/); assert.match(p.source, /not current Army doctrine/); });
test('reference pages that are pictures are in the app’s own files', () => { for (const p of C.REFERENCE.pages.filter((x) => x.src)) { const f = readFileSync(new URL(`../engine/src/${p.src}`, import.meta.url)); assert.equal(f.toString('latin1', 0, 4) + f.toString('latin1', 8, 12), 'RIFFWEBP', p.src); } });
test('wording: no other ICT, no reviewer or clinical-authority words, training aid framing', () => {
  const said = JSON.stringify([C.TASK, C.CARE, C.FLOW, C.COPY, C.REFERENCE, C.ERRORS, C.CASES]);
  assert.doesNotMatch(said.replaceAll('081-68W-0168', ''), /081-(68W|000)-\d{4}/); assert.doesNotMatch(said, /medic trainer|approved by|clinically (proven|validated)|certif(y|ied)/i);
});
