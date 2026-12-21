// derm_unit.mjs — grading rules for 081-68W-0125 (src/ict/derm). Run: node ict-sim-engine/tests/derm_unit.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/derm/index.js')).default;
const S = await import('../engine/src/engine/scoring.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');

const [A, B] = pkg.CASES;
const base = { gloves: true, vitals: true, looked: true, asked: ['where', 'pain', 'fever', 'meds', 'allergies', 'diabetes', 'immune'], protocol: 'J-6', rechecked: true, interval: '15' };
const goodA = () => ({ ...pkg.newAnswers(), ...base, treatment: 'antifungal', sig: 'bid7', relief: ['dry', 'socks', 'shoes', 'powder', 'public', 'noshare'], disposition: 'rtd', review: 'nco', returnIf: ['noresponse', 'worse', 'new'], activity: 'none',
  doc: { complaint: 'feet', findings: [...A.findings], protocol: 'J-6', treatment: 'antifungal', disposition: 'rtd' } });
const goodB = () => ({ ...pkg.newAnswers(), ...base, treatment: 'refer', disposition: 'provider', doc: { complaint: 'feet', findings: [...B.findings], protocol: 'J-6', treatment: 'refer', disposition: 'provider' } });
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('clean runs are GO for both patients', () => { for (const [c, a] of [[A, goodA()], [B, goodB()]]) { assert.deepEqual(pkg.allErrors(c, a), []); assert.ok(S.runGo(verdicts(c, a))); } });
test('diabetic patient treated as self-care is NO-GO on treatment and disposition', () => assert.deepEqual(failed(B, { ...goodA(), doc: { ...goodA().doc, findings: [...B.findings] } }), ['M2', 'M3']));
test('not asking about diabetes fails the assessment even when the answer was no', () => assert.deepEqual(failed(A, { ...goodA(), asked: ['where', 'pain', 'fever', 'meds', 'allergies', 'immune'] }), ['M1']));
test('gloves and vitals are noted but never fail a measure', () => { const a = { ...goodA(), gloves: false, vitals: false }; assert.equal(pkg.allErrors(A, a).length, 2); assert.deepEqual(failed(A, a), []); });
test('each missed performance step fails its own measure', () => {
  assert.deepEqual(failed(A, { ...goodA(), looked: false }), ['M1', 'M4']); // the note lists findings never seen
  assert.deepEqual(failed(A, { ...goodA(), rechecked: false }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), interval: '5' }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), relief: ['dry'] }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), returnIf: ['worse'] }), ['M3']);
  assert.deepEqual(failed(A, { ...goodA(), doc: {} }), ['M4']);
});
test('a wrong protocol recorded honestly fails M1 only; a record that differs from what was done fails M4', () => {
  const a = goodA(); a.protocol = 'J-13'; a.doc.protocol = 'J-13'; assert.deepEqual(failed(A, a), ['M1']);
  const b = goodA(); b.doc.disposition = 'provider'; assert.deepEqual(failed(A, b), ['M4']);
});
test('the note is graded on what this learner uncovered and did, never twice', () => {
  const unasked = { ...goodB(), asked: ['where', 'pain', 'fever', 'meds', 'immune'] }; unasked.doc = { ...unasked.doc, findings: A.findings };
  assert.deepEqual(failed(B, unasked), ['M1']);
  const unlooked = { ...goodA(), looked: false }; unlooked.doc = { ...unlooked.doc, findings: [] };
  assert.deepEqual(failed(A, unlooked), ['M1']);
  assert.deepEqual(failed(A, { ...goodA(), treatment: '' }), ['M2']);
});
test('harmful advice fails treatment for the referred patient too', () => assert.deepEqual(failed(B, { ...goodB(), relief: ['wrap'] }), ['M2']));
test('the wrong dosing schedule fails treatment', () => assert.deepEqual(failed(A, { ...goodA(), sig: 'once' }), ['M2']));
test('wrong questions, items and removals are flagged but never fail a measure', () => {
  const a = goodA();
  for (const [kind, v, part] of [['ask', 'ears'], ['recheckAsk', 'weekend'], ['remove', 'top'], ['tool', 'tourniquet', 'arm'], ['tool', 'cuff', 'head']]) {
    const w = pkg.judge(kind, v, A, a, part); assert.ok(w, `${kind} ${v}`); assert.equal(pkg.ERRORS[w.code].critical, false, w.code);
  }
  assert.equal(pkg.judge('tool', 'cuff', A, a, 'arm'), null);
});
test('steps follow TE&O 1a then 1b: complaint, protocol, gloves, red flags, vitals', () => {
  assert.deepEqual(pkg.CONTENT.FLOW.map((f) => f.id), ['ask', 'protocol', 'gloves', 'look', 'vitals', 'treat', 'recheck', 'disposition', 'note']);
  assert.deepEqual(pkg.CONTENT.FLOW.map((f) => f.stage), [0, 0, 0, 0, 0, 1, 1, 2, 3]);
});
test('the complaint questions finish the first step; the red-flag questions belong to the red-flag step', () => {
  const a = { ...goodA(), boots: true, socks: true, asked: ['where', 'pain', 'fever', 'meds', 'allergies'] };
  assert.ok(pkg.stepDone('ask', A, a));
  assert.ok(!pkg.stepDone('ask', A, { ...a, asked: ['where', 'pain', 'fever', 'meds'] }), 'ask needs the allergy question');
  assert.ok(!pkg.stepDone('look', A, a), 'look needs the red-flag questions');
  assert.ok(pkg.stepDone('look', A, { ...a, asked: [...a.asked, 'diabetes', 'immune'] }));
  assert.ok(!pkg.stepDone('look', A, { ...a, asked: [...a.asked, 'diabetes', 'immune'], looked: false }), 'look needs the foot examined');
});
test('order rules: TE&O steps 1 → 2 → 3 → 4, each out-of-order milestone fails its own measure', () => {
  const ok = { protocol: 1, flags: 2, treatment: 3, recheck: 4, disposition: 5, note: 6 };
  assert.deepEqual(failed(A, { ...goodA(), order: ok }), []);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, protocol: 4, treatment: 3 } }), ['M2']); // treated before the protocol
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, flags: 4, treatment: 3 } }), ['M2']); // treated before the red flags
  const early = pkg.allErrors(A, { ...goodA(), order: { ...ok, recheck: 2.5 } });
  assert.deepEqual(early.map((e) => [e.code, e.detail]), [['DERM_NO_RECHECK', 'done before treatment']]);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, disposition: 2.5 } }), ['M3']);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, note: 4.5 } }), ['M4']);
  assert.deepEqual(failed(A, { ...goodA(), order: { protocol: 1 } }), [], 'a milestone never stamped is judged by its own rule only');
  const late = pkg.allErrors(A, { ...goodA(), order: { ...ok, exam: 1, gloves: 2 } }); // gloves on after the foot exam: noted only
  assert.deepEqual(late.map((e) => [e.code, e.detail, e.critical]), [['DERM_NO_GLOVES', 'put on after the exam', false]]);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, gloves: 1, exam: 2 } }), []);
});
test('allergies are checked before any medicine (D25)', () => {
  const noAsk = goodA().asked.filter((q) => q !== 'allergies'), codes = (c, a) => pkg.allErrors(c, a).map((e) => [e.code, e.detail]);
  assert.deepEqual(failed(A, { ...goodA(), asked: noAsk }), ['M2']);
  assert.deepEqual(codes(A, { ...goodA(), asked: noAsk }), [['DERM_NO_ALLERGY', undefined]]);
  const ok = { protocol: 1, flags: 2, allergies: 3, medicine: 4, treatment: 5, recheck: 6, disposition: 7, note: 8 };
  assert.deepEqual(codes(A, { ...goodA(), order: ok }), []);
  assert.deepEqual(codes(A, { ...goodA(), order: { ...ok, allergies: 5.5 } }), [['DERM_NO_ALLERGY', 'asked after the medicine was given']]);
  assert.deepEqual(failed(B, { ...goodB(), asked: noAsk }), [], 'no medicine given, so not judged');
  // Referral picked first, allergies asked, then a medicine: only the medicine has to wait for the answer.
  assert.deepEqual(codes(A, { ...goodA(), order: { ...ok, treatment: 2.5 } }), []);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'refer' }).medicine, false);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'steroid' }).medicine, true);
});
test('a self-care patient is reviewed with the supervising NCO (D25)', () => {
  for (const review of ['', 'leader', 'none']) assert.deepEqual(failed(A, { ...goodA(), review }), ['M3'], review);
  assert.deepEqual(failed(B, { ...goodB(), review: '' }), [], 'Provider Now is not judged on it');
  assert.ok(pkg.judge('review', 'none', A, goodA())); assert.equal(pkg.judge('review', 'nco', A, goodA()), null);
  assert.ok(!pkg.stepDone('disposition', A, { ...goodA(), review: '' }));
});
test('milestones follow the answers', () => {
  const m = pkg.milestones({ ...pkg.newAnswers(), asked: ['diabetes', 'immune'], looked: true, doc: { complaint: 'feet' } });
  assert.deepEqual(m, { gloves: false, exam: true, protocol: false, flags: true, allergies: false, medicine: false, treatment: false, recheck: false, disposition: false, note: true });
});
test('every instruction step is done for a correct run', () => {
  for (const [c, a] of [[A, goodA()], [B, goodB()]]) {
    Object.assign(a, { boots: true, socks: true, taken: [...pkg.CONTENT.VITAL_TOOLS], noteOk: true });
    for (const f of pkg.CONTENT.FLOW) assert.ok(pkg.stepDone(f.id, c, a), `${c.id} ${f.id}`);
  }
});
