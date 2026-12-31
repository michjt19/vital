// casekit_unit.mjs — what the sick-call tasks share: the grading helpers (src/engine/casekit.js) and the words and codes each
// task must hand the shared player (src/engine/caseplayer.js). Run: node ict-sim-engine/tests/casekit_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const K = await import('../engine/src/engine/casekit.js');
const derm = (await import('../engine/src/ict/derm/index.js')).default;
const gyn = (await import('../engine/src/ict/gyn/index.js')).default;
const tele = (await import('../engine/src/ict/tele/index.js')).default;
const dental = (await import('../engine/src/ict/dental/index.js')).default;
const gi = (await import('../engine/src/ict/gi/index.js')).default;
const TASKS = [derm, gyn, tele, dental, gi];
const steps = (pkg, c) => pkg.forCase(pkg.CONTENT.FLOW, c); // the coached steps this patient has

test('the shared player names no task', () => {
  const src = readFileSync(new URL('../engine/src/engine/caseplayer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /DERM_|GYN_|TELE_|DENT_|GI_|ADVISOR|PACE|tooth|teeth|dental|skin complaint|Two patients/);
});

test('the skin task supplies what the player needs, in its old words', () => {
  const { CODES, COPY } = derm.CONTENT;
  assert.deepEqual(CODES, { wrongTool: 'DERM_WRONG_TOOL', docMissing: 'DERM_DOC_MISSING', intervalNote: 'DERM_INTERVAL_5', summary: ['DERM_RED_FLAG_MISSED', 'DERM_TREATMENT'] });
  assert.equal(COPY.evalComplaint, 'a skin complaint');
  assert.equal(COPY.patientsNote, 'Two patients, two different skin complaints.');
});

for (const pkg of TASKS) {
  const C = pkg.CONTENT;
  test(`${pkg.id}: codes the player uses exist, and the wrong-item code never fails a measure`, () => {
    for (const code of [C.CODES.wrongTool, C.CODES.docMissing, ...C.CODES.summary]) assert.ok(pkg.ERRORS[code], code);
    assert.equal(pkg.ERRORS[C.CODES.wrongTool].critical, false);
  });
  test(`${pkg.id}: every coached step says how, why and what it means, for every patient`, () => {
    for (const f of C.FLOW) {
      assert.ok(f.how.length > 20, `${f.id} how`);
      for (const c of pkg.CASES.filter((x) => steps(pkg, x).includes(f))) {
        const why = C.CARE[c.protocol].whyBy?.[f.id] || f.why;
        assert.ok(why && why.length > 30 && why.length < 260, `${c.id} ${f.id} why`);
        assert.ok(C.CARE[c.protocol].means[f.id]?.length > 15, `${c.id} ${f.id} means`);
      }
    }
  });
  test(`${pkg.id}: a locked step always says what is left, and a finished one says nothing`, () => {
    for (const c of pkg.CASES) for (const f of steps(pkg, c)) {
      const left = pkg.remaining(f.id, c, pkg.newAnswers());
      assert.ok(left.length > 0 && left.every((x) => typeof x === 'string' && x.length > 3), `${c.id} ${f.id}`);
      assert.equal(pkg.stepDone(f.id, c, pkg.newAnswers()), false);
    }
  });
  test(`${pkg.id}: what is left never gives away a graded answer`, () => {
    for (const c of pkg.CASES) {
      const said = steps(pkg, c).flatMap((f) => pkg.remaining(f.id, c, pkg.newAnswers())).join(' | ');
      const answer = (list, v) => list.find((o) => o.v === v).t;
      const secrets = pkg === tele ? [c.protocol, answer(C.LINES, c.line), answer(C.SPECIALTIES, c.specialty), ...c.advised.map((v) => answer(C.TREATMENTS, v)), answer(C.SIGS, c.sig), answer(C.EVACS, c.evac), answer(C.FOLLOWUPS, c.followup), ...['limits', 'readbacks', 'answers'].map((k) => c.consult[k].find((o) => o.ok).t)]
        : pkg === dental ? [c.protocol, ...c.problems.map((v) => answer(C.PROBLEMS, v)), ...C.TREATMENTS.map((t) => t.t), answer(C.POSITIONS, 'lean'), answer(C.EVACS, c.evac), answer(C.SIGS, 'prn6'), answer(C.ABSIGS, 'q8'), ...C.FILL.map((x) => x.t), ...C.STORES.map((x) => x.t), C.ESCORTS.find((x) => x.v === 'medic').t, 'antibiotic']
        : [c.protocol, answer(C.TREATMENTS, c.treatment), answer(C.DISPOSITIONS, c.disposition)];
      for (const secret of secrets) assert.ok(!said.includes(secret), `${c.id} gives away "${secret}"`);
    }
  });
  test(`${pkg.id}: the order list names milestones the grading really stamps`, () => {
    const keys = Object.keys(pkg.milestones(pkg.newAnswers(), pkg.CASES[0]));
    for (const o of C.ORDER) { assert.ok(keys.includes(o.key), o.key); assert.ok(o.label); assert.ok(o.step >= 1 && o.step <= pkg.STEPS.length, o.key); }
    for (const [code, key] of Object.entries(C.ORDER_CODES)) { assert.ok(pkg.ERRORS[code], code); assert.ok(C.ORDER.some((o) => o.key === (key.late || key)), code); }
  });
}

test('recheckMiss says why a recheck does not count', () => {
  const a = (order, rechecked = true) => ({ rechecked, order });
  assert.equal(K.recheckMiss(a({}, false), true), '');
  assert.equal(K.recheckMiss(a({ recheck: 1, treatment: 2 }), true), 'done before treatment');
  assert.equal(K.recheckMiss(a({ recheck: 1, vitals: 2 }), true), 'done before the first vital signs');
  assert.equal(K.recheckMiss(a({ disposition: 1, recheck: 2, treatment: 3 }), false), null); // referred, then rechecked while waiting (D27)
  assert.equal(K.recheckMiss(a({ recheck: 1, disposition: 2 }), false), 'done before you acted on the red flag');
  assert.equal(K.recheckMiss(a({ vitals: 1, treatment: 2, recheck: 3 }), true), null);
});

test('orderReview lists what was done in the order it was done, beside its TE&O step', () => {
  const ORDER = [{ key: 'protocol', label: 'Protocol', step: 1 }, { key: 'treatment', label: 'Treatment', step: 2 }, { key: 'note', label: 'Note', step: 4 }];
  const codes = { X_NOTE: 'note' };
  assert.deepEqual(K.orderReview(ORDER, { protocol: 1, note: 3, treatment: 5 }, [], codes), [
    { label: 'Protocol', step: 1, broke: false }, { label: 'Note', step: 4, broke: false }, { label: 'Treatment', step: 2, broke: false }]);
  assert.deepEqual(K.orderReview(ORDER, { note: 1, protocol: 2 }, [{ code: 'X_NOTE' }], codes).map((x) => [x.label, x.broke]), [['Note', true], ['Protocol', false]]);
  assert.deepEqual(K.orderReview(ORDER, {}, [{ code: 'X_NOTE' }], codes), []);
});
test('orderReview: something never done does not put another step out of order; something done late does', () => {
  const ORDER = [{ key: 'treatment', label: 'Treatment', step: 2 }], codes = { X_ASK: { late: 'treatment' } }, broke = (e) => K.orderReview(ORDER, { treatment: 1 }, [e], codes)[0].broke;
  assert.equal(broke({ code: 'X_ASK' }), false); assert.equal(broke({ code: 'X_ASK', detail: 'asked after the medicine was given' }), true);
});
test('every task: "still to do" on the note names the button that is there', () => { for (const pkg of TASKS) assert.deepEqual(pkg.remaining('note', pkg.CASES[0], pkg.newAnswers()), ['fill in every field, then submit the entry'], pkg.id); });
test('every task: never asking about allergies is not an order mistake', () => {
  for (const [C, code, detail] of [[derm.CONTENT, 'DERM_NO_ALLERGY', 'asked after the medicine was given'], [gyn.CONTENT, 'GYN_NO_ALLERGY', 'asked after the medicine was given'], [gyn.CONTENT, 'GYN_NO_ORDER', 'told after the test'], [gyn.CONTENT, 'GYN_NO_NSAID_CHECK', 'asked after the medicine was given'], [tele.CONTENT, 'TELE_NO_ALLERGY', 'asked after the medicine was given'], [tele.CONTENT, 'TELE_NOT_SECURE', 'checked after the consult was started'], [dental.CONTENT, 'DENT_NO_ALLERGY', 'asked after the medicine was given'], [dental.CONTENT, 'DENT_NO_NSAID_CHECK', 'asked after the medicine was given'], [dental.CONTENT, 'DENT_NO_RECHECK', 'done before you acted on the red flag'], [gi.CONTENT, 'GI_NO_ALLERGY', 'asked after the medicine was given'], [gi.CONTENT, 'GI_NO_SALICYLATE', 'asked after the medicine was given']]) {
    const order = Object.fromEntries(C.ORDER.map((o, i) => [o.key, i + 1])), bad = (e) => K.orderReview(C.ORDER, order, [e], C.ORDER_CODES).filter((x) => x.broke).length;
    assert.equal(bad({ code }), 0, code); assert.equal(bad({ code, detail }), 1, code);
  }
});

test('decided: a red-flag patient sent to the provider with nothing given had treatment held (D27)', () => {
  const c = { treatment: 'refer' };
  assert.equal(K.decided(c, { treatment: '', given: [], disposition: 'provider' }), 'refer');
  assert.equal(K.decided(c, { treatment: '', given: ['x'], disposition: 'provider' }), '');
  assert.equal(K.decided(c, { treatment: 'x', given: ['x'], disposition: 'provider' }), 'x');
});

test('the results heading counts what was missed and says how much to fix', () => {
  const v = (...x) => x.map((verdict, i) => ({ id: `M${i + 1}`, verdict }));
  assert.deepEqual(K.resultHead(v('GO', 'NO-GO', 'GO', 'NO-GO'), 3), ['You missed 2 of 4 measures.', 'Fix these three things.']);
  assert.deepEqual(K.resultHead(v('GO', 'NO-GO', 'GO', 'GO'), 1), ['You missed 1 of 4 measures.', 'Fix this one thing.']);
  assert.deepEqual(K.resultHead(v('NO-GO', 'NO-GO', 'NO-GO', 'NO-GO'), 12), ['You missed all 4 measures.', 'Fix these 12 things.']);
  assert.deepEqual(K.resultHead(v('GO', 'GO', 'GO', 'GO'), 0), ['You got all 4 measures.']);
});

test('the start page promises the number of coached steps the patients really have', () => {
  const pkg = (...fors) => ({ CASES: fors.map((_, i) => ({ protocol: `p${i}` })), CONTENT: { FLOW: [{}, {}, ...fors.flatMap((n, i) => Array(n).fill({ for: [`p${i}`] }))] } });
  assert.equal(K.stepCount(pkg(0, 0)), '2'); assert.equal(K.stepCount(pkg(1, 0)), '2 or 3'); assert.equal(K.stepCount(pkg(3, 0, 1)), '2 to 5');
  for (const t of TASKS) { const n = t.CASES.map((c) => steps(t, c).length), said = K.stepCount(t).split(/ or | to /).map(Number); assert.deepEqual([said[0], said.at(-1)], [Math.min(...n), Math.max(...n)], t.id); }
});
