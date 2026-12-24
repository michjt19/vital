// tele_unit.mjs — grading rules for 081-68W-0167 (src/ict/tele). Run: node ict-sim-engine/tests/tele_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/tele/index.js')).default;
const L = await import('../engine/src/ict/tele/logic.js');
const S = await import('../engine/src/engine/scoring.js');
const { orderReview } = await import('../engine/src/engine/casekit.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');
const C = pkg.CONTENT, byId = (id) => pkg.CASES.find((c) => c.id === id), [A, B, CC] = ['A', 'B', 'C'].map(byId);

// Plays a visit through the package's own functions, in the same order the shared player calls them (caseplayer.js, choose).
// Each act is [kind, value, extra]. A refused pick (blocked) changes nothing.
function play(c, acts, a = pkg.newAnswers()) {
  let seq = Math.max(0, ...Object.values(a.order));
  const inList = (l, v) => { if (!l.includes(v)) l.push(v); };
  for (const [kind, value, extra] of acts) {
    if (kind === 'look') a.looked = true;
    else if (kind === 'doc') a.doc = value(a);
    else {
      if (pkg.blocked(kind, value, c, a, extra)) continue;
      const wrong = pkg.judge(kind, value, c, a, extra);
      if (kind === 'ask') inList(a.asked, value);
      if (kind === 'now') a.symptoms = true;
      if (kind === 'remove' && !wrong) a[value] = true;
      if (kind === 'tool' && !wrong) { if (value === 'gloves') a.gloves = true; else inList(extra === undefined || C.VITAL_TOOLS.includes(value) ? (a.order.recheckStart ? a.retaken : a.taken) : a.taken, value); }
      if (kind === 'again') { inList(a.retaken, value); pkg.record('tool', value, a, c); }
      if (kind === 'sig') a.sig = value;
      if (kind === 'treatment') inList(a.given, value);
      a.vitals = C.VITAL_TOOLS.every((t) => a.taken.includes(t)); a.rechecked = a.symptoms && C.VITAL_TOOLS.every((t) => a.retaken.includes(t));
      pkg.record(kind, value, a, c, extra);
    }
    Object.entries(pkg.milestones(a, c)).forEach(([k, done]) => { if (done && !a.order[k]) a.order[k] = ++seq; });
  }
  return a;
}
const PLACE = { cuff: 'arm', spo2: 'hand', thermo: 'head', watch: undefined };
// The right visit, as named groups so a test can drop, change or move one.
const visit = (c) => ({
  ask: ['opener', ...C.QUESTIONS.filter((q) => q.need).map((q) => q.id)].map((q) => ['ask', q]),
  gloves: [['tool', 'gloves']], exam: [...c.expose.map((x) => ['remove', x]), ['look']],
  vitals: C.VITAL_TOOLS.map((t) => ['tool', t, PLACE[t]]),
  priority: [['priority', c.protocol]],
  pace: L.path(c).map((l) => ['line', l]), secure: [['secure', c.line]],
  mode: [['mode', c.mode]],
  script: C.FIELDS.map((f) => [`script.${f.id}`, L.fieldOptions(f, c).find((o) => o.ok).v]),
  photos: c.needsPhotos ? [['photo', 'close', true], ['photo', 'wide', true], ['geo', 'off', true]] : [],
  opening: [['specialty', c.specialty], ['opening', 'who', true], ['opening', 'real', true], ...(c.mode === 'message' ? [] : [['caller', 'stay']])],
  connect: [['connect', 'go']], reply: [['reply', 'ok']], limits: [['limits', c.consult.limits.find((x) => x.ok).v]], readback: [['readback', 'ok']],
  treat: c.advised.map((v) => ['treatment', v]), sig: [['sig', c.sig]], evac: [['evac', c.evac]],
  recheck: [...C.VITAL_TOOLS.map((t) => ['again', t]), ['now', 'now']], followup: [['followup', c.followup]],
  note: [['doc', (a) => { const h = L.honestNote(c, a); return { ...h, priority: h.priority || 'routine', advice: h.advice || c.advice }; }]], // the form wants an entry even where the truth is open
});
// change: { group: acts } replaces a group; order: a list of group names replaces the order.
const did = (c, change = {}, order) => { const v = { ...visit(c), ...change }; return play(c, (order || Object.keys(v)).flatMap((k) => v[k])); };
const without = (acts, ...drop) => acts.filter(([k, v]) => !drop.includes(v) && !drop.includes(k));
const moved = (c, name, before) => { const keys = Object.keys(visit(c)).filter((k) => k !== name); keys.splice(keys.indexOf(before), 0, name); return did(c, {}, keys); };
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);
const codes = (c, a) => [...new Set(pkg.allErrors(c, a).map((e) => e.code))];

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('measures are the TE&O’s own words', () => {
  const ictl = JSON.stringify(JSON.parse(readFileSync(new URL('../engine/docs/doctrine-2026/ictl-68w-2026-04.json', import.meta.url), 'utf8'))).replaceAll('’', "'");
  for (const m of C.MEASURES) assert.ok(ictl.includes(m.title.replaceAll('’', "'")), m.title);
});
test('nothing ships as verified', () => assert.equal(C.TASK.verified, false));
test('clean runs are GO with nothing noted', () => { for (const c of pkg.CASES) { const a = did(c); assert.deepEqual(pkg.allErrors(c, a), [], c.id); assert.ok(S.runGo(verdicts(c, a))); assert.deepEqual(orderReview(C.ORDER, a.order, [], C.ORDER_CODES).map((x) => x.step), [1, 1, 1, 1, 1, 1, 2, 2, 3, 4, 4, 4, 5, 5, 5, 6].filter((_, i) => i < C.ORDER.length), c.id); } });
test('an empty run fails every measure for every patient', () => { for (const c of pkg.CASES) assert.deepEqual(failed(c, pkg.newAnswers()), ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], c.id); });

const V = (c) => visit(c), swap = (id, v) => (c) => ({ script: V(c).script.map((s) => (s[0] === `script.${id}` ? [s[0], v] : s)) });
const misses = [ // [patients, change, codes, measures that become NO-GO]
  ['ABC', (c) => ({ ask: without(V(c).ask, 'fever') }), ['TELE_NOT_ASKED'], ['M1']],
  ['ABC', () => ({ gloves: [] }), ['TELE_NO_GLOVES'], []],
  ['A', () => ({ priority: [['priority', 'urgent']] }), ['TELE_PRIORITY'], ['M1']],
  ['BC', () => ({ priority: [['priority', 'routine']] }), ['TELE_PRIORITY'], ['M1']],
  ['ABC', () => ({ priority: [] }), ['TELE_PRIORITY'], ['M1']],
  ['A', () => ({ pace: [['line', 'a']], secure: [['secure', 'a']] }), ['TELE_PACE_ORDER'], ['M2']],
  ['A', () => ({ pace: [['line', 'p'], ['line', 'a']], secure: [['secure', 'a']] }), ['TELE_PACE_ORDER'], ['M2']],
  ['BC', () => ({ pace: [['line', 'c']], secure: [['secure', 'c']] }), ['TELE_PACE_ORDER'], ['M2']],
  ['ABC', () => ({ secure: [] }), ['TELE_NOT_SECURE'], ['M2']],
  ['BC', () => ({ pace: [['line', 'e']], secure: [['secure', 'e']] }), ['TELE_PACE_ORDER', 'TELE_OPEN_LINE'], ['M2']],
  ['A', () => ({ mode: [['mode', 'phone'], ['caller', 'stay']] }), ['TELE_MODE'], ['M3']],
  ['BC', () => ({ mode: [['mode', 'video']], connect: [['connect', 'go'], ['mode', 'phone'], ['connect', 'go']] }), ['TELE_VIDEO'], []],
  ['BC', () => ({ mode: [['mode', 'message']], connect: [['connect', 'go'], ['mode', 'phone'], ['connect', 'go']] }), [], []], // details sent ahead, then a call: good practice, CPG 94 p. 7
  ['BC', (c) => ({ mode: [['mode', 'message'], ...swap('who', 'id')(c).script, ['connect', 'go'], ['mode', 'phone']] }), ['TELE_OPSEC'], ['M4']], // his name went out in the message, then came off the script
  ['AB', (c) => ({ ask: without(V(c).ask, 'orient') }), ['TELE_ORIENT_NOTED'], []],
  ['C', (c) => ({ ask: without(V(c).ask, 'orient'), ...swap('findings', 'ok')(c), reply: [['reply', 'unknown']] }), ['TELE_NOT_ASKED', 'TELE_SWALLOW'], ['M1']], // the tablet went in with no check at all
  ['B', () => ({ treat: [['treatment', 'gauze'], ['treatment', 'irrigate'], ['treatment', 'antibiotic']] }), ['TELE_DRESSED_EARLY'], []],
  ['A', swap('who', 'id'), ['TELE_OPSEC'], ['M4']], // written in a message
  ['BC', swap('who', 'id'), ['TELE_NAME'], []], // spoken on a secure call (D34)
  ['A', (c) => ({ mode: [['mode', 'phone'], ['caller', 'stay']], ...swap('who', 'id')(c) }), ['TELE_MODE', 'TELE_NAME'], ['M3']],
  ['BC', (c) => ({ pace: [['line', 'e']], secure: [['secure', 'e']], ...swap('who', 'id')(c) }), ['TELE_OPEN_LINE', 'TELE_OPSEC', 'TELE_PACE_ORDER'], ['M2', 'M4']], // spoken on the open radio
  ['BC', (c) => ({ mode: [['mode', 'message'], ...swap('who', 'id')(c).script, ['connect', 'go'], ['mode', 'phone']], ...swap('who', 'id')(c) }), ['TELE_OPSEC'], ['M4']], // sent, then also spoken: failed once
  ['ABC', swap('who', 'thin'), ['TELE_SCRIPT'], ['M4']],
  ['ABC', swap('evac', 'grid'), ['TELE_OPSEC'], ['M4']],
  ['ABC', swap('history', ''), ['TELE_SCRIPT'], ['M4']],
  ['BC', swap('what', 'clock'), ['TELE_CLOCK'], []],
  ['ABC', swap('need', 'vague'), ['TELE_VAGUE'], []],
  ['ABC', swap('need', 'fly'), ['TELE_AIRCRAFT'], []],
  ['ABC', swap('vitals', 'unknown'), ['TELE_SCRIPT'], ['M4']],
  ['A', (c) => ({ photos: without(V(c).photos, 'wide') }), ['TELE_PHOTO'], ['M4']],
  ['A', (c) => ({ photos: without(V(c).photos, 'geo') }), ['TELE_PHOTO_ID'], ['M4']],
  ['A', (c) => ({ photos: [...V(c).photos, ['photo', 'face', true]] }), ['TELE_PHOTO_ID'], ['M4']],
  ['A', (c) => ({ photos: [...V(c).photos, ['photo', 'dark', true]] }), ['TELE_PHOTO_POOR'], []],
  ['ABC', (c) => ({ opening: [...without(V(c).opening, 'specialty'), ['specialty', 'dental']] }), ['TELE_SPECIALTY'], []],
  ['ABC', (c) => ({ opening: without(V(c).opening, 'real') }), ['TELE_OPENING'], []],
  ['ABC', (c) => ({ opening: [...V(c).opening, ['opening', 'grid', true]] }), ['TELE_OPSEC'], ['M4']],
  ['C', () => ({ opening: [['specialty', 'crit'], ['opening', 'who', true], ['opening', 'real', true], ['caller', 'leave']] }), ['TELE_LEFT_PATIENT'], ['M4']],
  ['ABC', () => ({ reply: [['reply', 'unknown']] }), ['TELE_ANSWER'], ['M4']],
  ['BC', () => ({ limits: [['limits', 'can']] }), ['TELE_LIMITS'], ['M4']],
  ['A', () => ({ limits: [['limits', 'nocream']] }), ['TELE_LIMITS'], ['M4']],
  ['ABC', () => ({ readback: [['readback', 'thanks']] }), ['TELE_READBACK'], ['M4']],
  ['ABC', () => ({ readback: [] }), ['TELE_UNFINISHED'], ['M4']],
  ['ABC', (c) => ({ ask: without(V(c).ask, 'allergies'), script: swap('history', 'unknown')(c).script }), ['TELE_NO_ALLERGY'], ['M5']],
  ['ABC', (c) => ({ treat: V(c).treat.slice(1) }), ['TELE_TREATMENT'], ['M5']],
  ['A', (c) => ({ treat: [...V(c).treat, ['treatment', 'antibiotic']] }), ['TELE_TREATMENT'], ['M5']],
  ['A', (c) => ({ treat: [...V(c).treat, ['treatment', 'gauze']] }), [], []], // a dressing is not a medicine
  ['AB', (c) => ({ treat: [...V(c).treat, ['treatment', 'acetaminophen']] }), ['TELE_EXTRA_ACET'], []], // the advice was carried out (D34)
  ['AB', (c) => ({ connect: [['treatment', 'acetaminophen'], ['connect', 'go']] }), ['TELE_EXTRA_ACET'], []], // before the call: noted once
  ['AB', () => ({ treat: [['treatment', 'acetaminophen']] }), ['TELE_EXTRA_ACET', 'TELE_TREATMENT'], ['M5']], // in place of the advice
  ['C', (c) => ({ treat: [...V(c).treat, ['treatment', 'antibiotic']] }), ['TELE_TREATMENT'], ['M5']], // a second antibiotic, by mouth, for a confused patient
  ['ABC', () => ({ sig: [] }), ['TELE_DOSE'], ['M5']],
  ['BC', () => ({ evac: [['evac', 'line']] }), ['TELE_EVAC'], ['M5']],
  ['ABC', () => ({ recheck: [] }), ['TELE_NO_RECHECK'], ['M5']],
  ['ABC', () => ({ followup: [['followup', 'none']] }), ['TELE_FOLLOWUP'], ['M5']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...L.honestNote(c, a), consultant: 'noname' })]] }), ['TELE_DOC_WRONG'], ['M6']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...L.honestNote(c, a), advice: '' })]] }), ['TELE_DOC_MISSING'], ['M6']],
  ['ABC', () => ({ note: [] }), ['TELE_DOC_MISSING'], ['M6']],
];
for (const [ids, change, want, bad] of misses) test(`${ids}: ${want.join(' + ') || 'nothing'} → ${bad.join(', ') || 'still GO'}  (${Object.keys(change(byId(ids[0]))).join(', ')})`, () => {
  for (const c of [...ids].map(byId)) { const a = did(c, change(c)); assert.deepEqual(codes(c, a).sort(), [...want].sort(), c.id); assert.deepEqual(failed(c, a), bad, c.id); }
});

test('one miss is not failed twice: skipping the exam or vital signs fails M1 only, and honest script and note entries follow', () => {
  for (const c of pkg.CASES) {
    const honestScript = (known) => ({ script: C.FIELDS.map((f) => [`script.${f.id}`, known(f) ? 'unknown' : L.fieldOptions(f, c).find((o) => o.ok).v]) });
    const noVitals = did(c, { vitals: [], ...honestScript((f) => f.known?.vitals) });
    assert.deepEqual(failed(c, noVitals), ['M1'], `${c.id} vitals`);
    const noExam = did(c, { exam: [], reply: [['reply', c.consult.known.looked ? 'unknown' : 'ok']], ...honestScript((f) => f.known?.looked) });
    assert.deepEqual(failed(c, noExam), ['M1'], `${c.id} exam`);
  }
});
test('reporting something never checked fails the script', () => {
  const a = did(B, { vitals: [] }); assert.match(pkg.allErrors(B, a).find((e) => e.code === 'TELE_SCRIPT').detail, /vital signs: reported without checking/);
});
test('no consult: M4 names that one thing, and M5 fails because there is no advice to carry out', () => {
  for (const c of pkg.CASES) { const a = did(c, { connect: [], reply: [], limits: [], readback: [] }); assert.deepEqual(pkg.stageErrors(3, c, a).map((e) => e.code), ['TELE_NO_CONSULT']); assert.deepEqual(failed(c, a), ['M4', 'M5'], c.id); }
});
test('order: each rule fires when its step comes too late, and only its own measure is affected', () => {
  for (const c of pkg.CASES) {
    assert.deepEqual(codes(c, moved(c, 'gloves', 'vitals')), ['TELE_NO_GLOVES'], c.id);
    assert.deepEqual(codes(c, moved(c, 'priority', 'treat')), ['TELE_PRIORITY_LATE'], c.id);
    assert.deepEqual(codes(c, moved(c, 'note', 'connect')).includes('TELE_ORDER_NOTE'), true, c.id);
    assert.ok(codes(c, moved(c, 'recheck', 'treat')).includes('TELE_NO_RECHECK'), c.id);
  }
  assert.deepEqual(codes(A, moved(A, 'priority', 'vitals')), ['TELE_PRIORITY_EARLY']);
  assert.deepEqual(codes(CC, moved(CC, 'priority', 'vitals')), []); // confusion alone is enough to call it emergent
  assert.deepEqual(codes(CC, moved(CC, 'priority', 'ask')), ['TELE_PRIORITY_EARLY']);
  assert.deepEqual(codes(B, moved(B, 'treat', 'connect')), ['TELE_TREAT_EARLY']);
});
test('allergies never asked: noted when no medicine was given, NO-GO only with one (D27)', () => {
  const a = did(B, { ask: without(V(B).ask, 'allergies'), ...swap('history', 'unknown')(B), treat: [['treatment', 'irrigate'], ['treatment', 'gauze']], sig: [] });
  assert.deepEqual(codes(B, a).sort(), ['TELE_ALLERGY_NOTED', 'TELE_TREATMENT']); assert.deepEqual(failed(B, a), ['M5']);
  const given = did(B, { ask: without(V(B).ask, 'allergies'), ...swap('history', 'unknown')(B) }); assert.deepEqual(codes(B, given), ['TELE_NO_ALLERGY']);
});
test('fluid for the septic patient does not wait for allergies or the call; the antibiotic does', () => {
  const v = V(CC), keys = Object.keys(v), first = (drug) => did(CC, { first: [['treatment', drug]], treat: without(v.treat, drug) }, ['first', ...keys]);
  assert.deepEqual(codes(CC, first('fluids')), []); assert.deepEqual(codes(CC, first('ertapenem')), ['TELE_NO_ALLERGY']);
  const asked = did(CC, { ask: v.ask, first: [['treatment', 'ertapenem']], treat: without(v.treat, 'ertapenem') }, ['ask', 'first', ...keys.filter((k) => k !== 'ask')]);
  assert.deepEqual(codes(CC, asked), [], 'sepsis treatment never waits for the call');
  assert.deepEqual(codes(B, did(B, { first: [['treatment', 'gauze']] }, ['first', ...Object.keys(V(B))])).includes('TELE_TREAT_EARLY'), false, 'covering a wound is not starting treatment early');
});
test('advice finished after an early recheck: the recheck starts over and the second one counts', () => {
  const v = V(CC), a = did(CC, { treat: without(v.treat, 'acetaminophen'), late: [['treatment', 'acetaminophen']] }, [...Object.keys(v).filter((k) => k !== 'note'), 'late']);
  assert.deepEqual([a.retaken, a.symptoms, a.rechecked, a.order.recheck], [[], false, false, undefined]); assert.ok(a.redo);
  assert.match(L.allErrors(CC, a).find((e) => e.code === 'TELE_NO_RECHECK').detail, /treated him after your last check/);
  const dressed = did(CC, { treat: without(v.treat, 'gauze'), late: [['treatment', 'gauze']] }, [...Object.keys(v).filter((k) => k !== 'note'), 'late', 'note']);
  assert.ok(dressed.rechecked); assert.ok(!codes(CC, dressed).includes('TELE_NO_RECHECK'), 'a dressing put on last does not undo the recheck');
  play(CC, [...v.recheck, ...v.note], a); assert.deepEqual(codes(CC, a), []);
  const again = did(CC); play(CC, [['treatment', 'gauze']], again); assert.ok(again.rechecked, 'putting the same item on again changes nothing');
});
test('exam or vital signs done only after the consult: noted for A and B, not for the emergency', () => {
  for (const [c, want] of [[A, true], [B, true], [CC, false]]) assert.equal(codes(c, moved(c, 'vitals', 'treat')).includes('TELE_CHECKED_LATE'), want, c.id);
});
test('the allergy question asked only after the consult is noted for A and B', () => {
  for (const [c, want] of [[A, true], [B, true], [CC, false]]) {
    const v = V(c), a = did(c, { ask: without(v.ask, 'allergies'), script: swap('history', 'unknown')(c).script, later: [['ask', 'allergies']] }, Object.keys(v).flatMap((k) => (k === 'treat' ? ['later', k] : [k])));
    assert.equal(codes(c, a).includes('TELE_CHECKED_LATE'), want, c.id); assert.deepEqual(failed(c, a), [], c.id);
  }
});
test('the consultant never says what only the learner could have reported', () => assert.doesNotMatch(JSON.stringify(B.consult), /penicillin|hives/i));
test('what was given before the call is kept for the consultant; what came after is not added', () => {
  const v = V(CC), a = did(CC, { ask: v.ask, first: [['treatment', 'fluids'], ['treatment', 'ertapenem']], treat: without(without(v.treat, 'fluids'), 'ertapenem') }, ['ask', 'first', ...Object.keys(v).filter((k) => k !== 'ask')]);
  assert.deepEqual(a.toldGiven, ['fluids', 'ertapenem']); assert.deepEqual(codes(CC, a), []); assert.deepEqual(did(CC).toldGiven, []);
});
test('a tablet for the septic patient before anyone checked how awake he is: noted', () => {
  const v = V(CC), a = did(CC, { ask: v.ask.filter(([, q]) => q !== 'orient'), first: [['treatment', 'acetaminophen']], later: [['ask', 'orient']], treat: without(v.treat, 'acetaminophen') }, ['ask', 'first', 'later', ...Object.keys(v).filter((k) => k !== 'ask')]);
  assert.deepEqual(codes(CC, a), ['TELE_SWALLOW']); assert.deepEqual(failed(CC, a), []);
});
test('a priority already set is locked once the consult starts, so the consultant cannot give the answer away', () => {
  const a = did(CC, { priority: [['priority', 'routine']], recheck: [['priority', 'emergent'], ...V(CC).recheck] });
  assert.equal(a.priority, 'routine'); assert.deepEqual(codes(CC, a), ['TELE_PRIORITY']); assert.deepEqual(failed(CC, a), ['M1']);
});
test('the script and the answer are judged by what the learner knew when they were given', () => {
  const late = moved(B, 'exam', 'treat'); // right findings reported, then checked after the call
  assert.deepEqual(codes(B, late), ['TELE_CHECKED_LATE', 'TELE_SCRIPT', 'TELE_ANSWER']); assert.deepEqual(failed(B, late), ['M4']);
  const v = V(A), keys = Object.keys(v).filter((k) => k !== 'vitals'); keys.splice(keys.indexOf('treat'), 0, 'vitals');
  const honest = did(A, swap('vitals', 'unknown')(A), keys); // "not checked" was true when it was sent
  assert.ok(!codes(A, honest).includes('TELE_SCRIPT'), codes(A, honest).join()); assert.ok(!failed(A, honest).includes('M4'));
});
test('hearing the advice but not finishing the consult fails M4 only, when the advice is then carried out', () => {
  for (const c of pkg.CASES) for (const drop of [{ limits: [], readback: [] }, { readback: [] }]) { const a = did(c, drop); assert.deepEqual(codes(c, a), ['TELE_UNFINISHED'], c.id); assert.deepEqual(failed(c, a), ['M4'], c.id); }
});
test('once the consult starts, the line, the way and the script are locked', () => {
  for (const c of pkg.CASES) { const a = did(c); for (const [k, v] of [['line', 'e'], ['mode', 'video'], ['script.who', 'id'], ['specialty', 'dental'], ['photo', 'face'], ['connect', 'go']]) assert.match(pkg.blocked(k, v, c, a, true), /locked/, `${c.id} ${k}`); }
});
test('the consult cannot start without a line, a way to talk and a script, and it says which is missing', () => {
  const a = pkg.newAnswers(), stop = () => pkg.blocked('connect', 'go', B, a);
  assert.match(stop(), /No line/); a.line = 'e'; assert.match(stop(), /how to reach/); a.mode = 'message'; assert.match(stop(), /voice only/); a.mode = 'phone'; assert.match(stop(), /script is empty/);
  a.script = { who: 'ok' }; assert.match(stop(), /who gets the line up/); a.caller = 'stay'; assert.equal(stop(), '');
});
test('a message for an urgent or emergent patient gets no answer; the learner can still call', () => {
  for (const c of [B, CC]) { const a = did(c, { mode: [['mode', 'message']] }); assert.equal(a.sent, false); assert.equal(a.messaged, true); assert.match(pkg.blocked('connect', 'go', c, a), /already sent/); }
});

test('the PACE path ends at the line that works, and the Emergency radio is never needed', () => {
  assert.deepEqual(pkg.CASES.map((c) => L.path(c).join('')), ['p', 'pa', 'pac']);
  for (const c of pkg.CASES) { assert.equal(c.lines[c.line], 'up'); L.path(c).slice(0, -1).forEach((l) => assert.equal(c.lines[l], 'down')); assert.ok(C.LINES.find((l) => l.v === c.line).secure, c.id); assert.ok(C.LINES.find((l) => l.v === c.line).ways.includes(c.mode), c.id); }
});
test('the septic patient gets better only with fluid; giving it late means taking the signs again', () => {
  const withFluid = did(CC), without1 = did(CC, { treat: visit(CC).treat.filter(([, v]) => v !== 'fluids') });
  assert.equal(pkg.reading(CC, withFluid, 'cuff', 1), 'BP 104/64'); assert.equal(pkg.reading(CC, without1, 'cuff', 1), 'BP 86/52');
  play(CC, [['treatment', 'fluids']], without1); assert.deepEqual(without1.retaken, []); assert.ok(codes(CC, without1).includes('TELE_NO_RECHECK'));
  play(CC, visit(CC).recheck, without1); assert.equal(pkg.reading(CC, without1, 'cuff', 1), 'BP 104/64'); assert.ok(!codes(CC, without1).includes('TELE_NO_RECHECK'));
  assert.equal(pkg.reading(CC, withFluid, 'cuff', 0), 'BP 92/58'); assert.notEqual(pkg.nowText(CC, withFluid), CC.nowUntreated);
});
test('priorities match JTS CPG 94 Table 2', () => {
  const n = (c) => ({ sbp: +c.readings.cuff[0].match(/(\d+)\//)[1], hr: +c.readings.spo2[0].match(/HR (\d+)/)[1], o2: +c.readings.spo2[0].match(/(\d+)%/)[1], rr: +c.readings.watch[0].match(/\d+/)[0] });
  const critical = (v) => v.hr / v.sbp > 1 || v.hr < 30 || v.hr > 110 || v.sbp < 90 || v.sbp > 200 || v.rr > 30 || v.o2 < 88;
  assert.deepEqual(pkg.CASES.map((c) => critical(n(c))), [false, false, true]);
});
test('80 kg at 30 mL per kg is the amount the consultant orders', () => { assert.equal(80 * 30, 2400); assert.match(CC.consult.advice, /2,400 mL/); assert.match(C.SIGS.find((s) => s.v === CC.sig).t, /2,400 mL \(30 mL per kg\)/); });

test('every script line has exactly one right choice, and "not checked" is offered where something had to be checked', () => {
  for (const c of pkg.CASES) for (const f of C.FIELDS) { const o = L.fieldOptions(f, c); assert.equal(o.filter((x) => x.ok).length, 1, `${c.id} ${f.id}`); assert.equal(o.some((x) => x.v === 'unknown'), !!f.known, `${c.id} ${f.id}`); assert.equal(new Set(o.map((x) => x.v)).size, o.length); }
});
test('the right answer is not always in the same place', () => {
  for (const c of pkg.CASES) { const at = C.FIELDS.map((f) => L.fieldOptions(f, c).findIndex((o) => o.ok)); assert.ok(new Set(at).size > 1, c.id); }
  for (const k of ['answers', 'limits', 'readbacks']) assert.ok(new Set(pkg.CASES.map((c) => c.consult[k].findIndex((o) => o.ok))).size > 1, k);
});
test('what the note records: every right entry is on its list', () => {
  for (const c of pkg.CASES) { const h = L.honestNote(c, did(c)); for (const f of pkg.noteFields(c, did(c))) for (const v of [h[f.id]].flat()) assert.ok(f.options.some((o) => o.v === v), `${c.id} ${f.id} ${v}`); assert.ok(!pkg.noteRight(c, did(c)).includes('undefined')); }
});
test('Instruction: every right pick is accepted and every wrong one is explained', () => {
  for (const c of pkg.CASES) {
    const a = pkg.newAnswers();
    for (const [name, acts] of Object.entries(visit(c))) for (const act of acts) { if (!['look', 'now', 'again', 'doc'].includes(act[0])) assert.equal(pkg.judge(act[0], act[1], c, a, act[2]), null, `${c.id} ${name} ${act}`); play(c, [act], a); }
    const fresh = pkg.newAnswers();
    for (const f of C.FIELDS) for (const o of L.fieldOptions(f, c).filter((x) => !x.ok)) { const j = pkg.judge(`script.${f.id}`, o.v, c, fresh); assert.ok(j.why && j.right && pkg.ERRORS[j.code], `${c.id} ${f.id} ${o.v}`); }
    for (const [kind, list] of [['priority', C.PRIORITIES], ['mode', C.MODES_OF], ['specialty', C.SPECIALTIES], ['evac', C.EVACS], ['followup', C.FOLLOWUPS], ['reply', c.consult.answers], ['limits', c.consult.limits], ['readback', c.consult.readbacks], ['sig', C.SIGS.filter((s) => s.for.includes(c.protocol))]]) {
      const right = list.filter((o) => !pkg.judge(kind, o.v, c, fresh)); assert.equal(right.length, kind === 'specialty' ? 2 : 1, `${c.id} ${kind}`);
      list.filter((o) => !right.includes(o)).forEach((o) => { const j = pkg.judge(kind, o.v, c, fresh); assert.ok(j.why && j.right && pkg.ERRORS[j.code], `${c.id} ${kind} ${o.v}`); });
    }
  }
});
test('Instruction: walking the coached steps in order finishes each one', () => {
  const groups = { ask: ['ask'], look: ['gloves', 'exam'], vitals: ['vitals'], priority: ['priority'], pace: ['pace', 'secure'], mode: ['mode'], script: ['script'], photos: ['photos'], call: ['opening', 'connect', 'reply', 'limits', 'readback'], treat: ['treat', 'sig', 'evac'], recheck: ['recheck', 'followup'] };
  for (const c of pkg.CASES) { const a = pkg.newAnswers(), v = visit(c); for (const f of pkg.forCase(C.FLOW, c).filter((x) => x.id !== 'note')) { assert.equal(pkg.stepDone(f.id, c, a), false, `${c.id} ${f.id} open`); play(c, groups[f.id].flatMap((g) => v[g]), a); assert.deepEqual(pkg.remaining(f.id, c, a), [], `${c.id} ${f.id}`); } }
});
test('results screen: a finished order names every step and marks only the one that broke a rule', () => {
  const a = moved(B, 'priority', 'treat'), list = orderReview(C.ORDER, a.order, pkg.allErrors(B, a), C.ORDER_CODES);
  assert.deepEqual(list.filter((x) => x.broke).map((x) => x.label), ['Set the priority']);
});

const words = JSON.stringify([C.TASK, C.CASES, C.CARE, C.FLOW, C.ERRORS, C.COPY, C.QUESTIONS, C.CONTROLS, C.OPENING, C.CALLER]);
test('copy: plain wording, no clinical authority, no other task, no real contact numbers', () => {
  assert.doesNotMatch(words, /—|certif|qualif|clinically (verified|approved)|verified by|reviewer/i);
  assert.doesNotMatch(words, /081-68W-(?!0167)\d{4}/);
  assert.doesNotMatch(words, /833-|312-429|314-429|@health\.mil/); // the real consult line is in the guideline pages, never on a button here
});
test('every error is used and every used error exists', () => {
  const src = readFileSync(new URL('../engine/src/ict/tele/logic.js', import.meta.url), 'utf8') + JSON.stringify(C.CODES), used = new Set(src.match(/TELE_[A-Z_]+/g));
  assert.deepEqual([...used].sort(), Object.keys(pkg.ERRORS).sort());
});
test('the reference pages are the guideline’s own', () => { assert.deepEqual(C.REFERENCE.pages.map((p) => p.page), [6, 7, 8, 17, 18, 19, 21]); for (const p of C.REFERENCE.pages) assert.equal(p.src, `assets/jts/cpg94-${p.page}.webp`); });
