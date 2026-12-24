// derm_unit.mjs — grading rules for 081-68W-0125 (src/ict/derm). Run: node ict-sim-engine/tests/derm_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/derm/index.js')).default;
const S = await import('../engine/src/engine/scoring.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');

const [A, B] = pkg.CASES;
const common = ['where', 'pain', 'fever', 'meds', 'allergies'], flagsA = ['diabetes', 'immune'], flagsB = ['antibiotics', 'spread', 'device'];
const base = { gloves: true, vitals: true, looked: true, rechecked: true, interval: '15' };
const goodA = () => ({ ...pkg.newAnswers(), ...base, boots: true, socks: true, asked: [...common, ...flagsA], protocol: 'J-6', treatment: 'antifungal', sig: 'bid7', relief: ['dry', 'socks', 'shoes', 'powder', 'public', 'noshare'], disposition: 'rtd', review: 'nco', returnIf: ['noresponse', 'worse', 'new'], activity: 'none',
  doc: { complaint: 'feet', vitals: 'base', findings: [...A.findings], protocol: 'J-6', treatment: 'antifungal', disposition: 'rtd' } });
const goodB = () => ({ ...pkg.newAnswers(), ...base, dressing: true, asked: [...common, ...flagsB], protocol: 'J-9', treatment: 'refer', disposition: 'provider',
  doc: { complaint: 'lump', vitals: 'base', findings: [...B.findings], protocol: 'J-9', treatment: 'refer', disposition: 'provider' } });
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('clean runs are GO for both patients', () => { for (const [c, a] of [[A, goodA()], [B, goodB()]]) { assert.deepEqual(pkg.allErrors(c, a), []); assert.ok(S.runGo(verdicts(c, a))); } });
test('the two patients share no complaint, protocol, exam site, finding or reading (D26)', () => {
  for (const k of ['complaint', 'noteComplaint', 'protocol', 'site', 'look', 'treatment', 'disposition']) assert.notEqual(A[k], B[k], k);
  assert.deepEqual(A.findings.filter((f) => B.findings.includes(f)), []);
  assert.deepEqual(A.expose.filter((x) => B.expose.includes(x)), []);
  for (const t of pkg.CONTENT.VITAL_TOOLS) assert.notEqual(A.readings[t][0], B.readings[t][0], t);
  for (const q of Object.keys(A.answers)) if (B.answers[q]) assert.notEqual(A.answers[q], B.answers[q], q);
});
test('each patient answers every question they can be asked, and the shared lists hold everything they need', () => {
  const C = pkg.CONTENT;
  for (const c of pkg.CASES) {
    const has = (list, v) => pkg.forCase(list, c).some((x) => (x.v ?? x.id) === v);
    for (const q of pkg.forCase(C.QUESTIONS, c)) assert.ok(c.answers[q.id], `${c.id} ${q.id}`);
    assert.deepEqual(Object.keys(c.answers).filter((id) => !has(C.QUESTIONS, id)), [], 'no answer without its question');
    for (const f of c.findings) assert.ok(has(C.FINDINGS, f), `${c.id} ${f}`);
    for (const x of c.expose) assert.ok(has(C.REMOVALS, x), `${c.id} ${x}`);
    assert.ok(has(C.COMPLAINTS, c.noteComplaint) && has(C.TREATMENTS, c.treatment) && has(C.DISPOSITIONS, c.disposition) && has(C.INTERVALS, c.interval) && has(C.PROTOCOLS, c.protocol));
    assert.ok(!c.sig || has(C.SIGS, c.sig)); assert.ok(C.CARE[c.protocol]);
    for (const code of Object.keys(C.CARE[c.protocol].coach)) assert.ok(pkg.ERRORS[code], code);
  }
});
test('simulated vital signs are inside the ADTMC screening ranges, and the note offers them exactly once', () => {
  for (const c of pkg.CASES) {
    for (const i of [0, 1]) { // Pam 40-7-21 p. 13: an abnormal reading would itself mean Provider Now
      const [sys, dia] = c.readings.cuff[i].match(/\d+/g).map(Number), [hr, , ox] = c.readings.spo2[i].match(/\d+/g).map(Number), temp = Number(c.readings.thermo[i].match(/[\d.]+/)[0]), rr = Number(c.readings.watch[i].match(/\d+/)[0]);
      assert.ok(sys < 130 && dia < 80 && sys > 100 && dia > 60, c.readings.cuff[i]); assert.ok(hr >= 60 && hr <= 90 && ox >= 95, c.readings.spo2[i]);
      assert.ok(temp > 97 && temp < 100.4, String(temp)); assert.ok(rr > 8 && rr <= 20, String(rr));
    }
    const base = c.vitalsNote.filter((o) => o.v === 'base'); assert.equal(base.length, 1);
    for (const n of Object.values(c.readings).flatMap((r) => r[0].replace('SpO2', '').match(/[\d.]+/g))) assert.ok(base[0].t.replace('SpO2', '').match(/[\d.]+/g).includes(n), `${c.id} ${n}`);
    assert.equal(new Set(c.vitalsNote.map((o) => o.t)).size, c.vitalsNote.length);
  }
});
test('the boil over a joint: every self-care answer is NO-GO even with normal vital signs (J-9 red flag)', () => {
  const doc = (o) => ({ ...goodB().doc, ...o });
  assert.deepEqual(failed(B, { ...goodB(), treatment: 'compress', sig: 'q4h', doc: doc({ treatment: 'compress' }) }), ['M2']);
  assert.deepEqual(failed(B, { ...goodB(), treatment: 'antibiotic', doc: doc({ treatment: 'antibiotic' }) }), ['M2']);
  assert.deepEqual(failed(B, { ...goodB(), disposition: 'rtd', review: 'nco', returnIf: ['noresponse', 'worse', 'new'], activity: 'none', doc: doc({ disposition: 'rtd' }) }), ['M3']);
  assert.deepEqual(failed(B, { ...goodB(), disposition: 'evac', doc: doc({ disposition: 'evac' }) }), ['M3']);
  assert.deepEqual(failed(B, { ...goodB(), protocol: 'J-6', doc: doc({ protocol: 'J-6' }) }), ['M1']);
  assert.ok(/over a joint/.test(pkg.judge('treatment', 'compress', B, goodB()).why)); assert.ok(/over a joint/.test(pkg.judge('disposition', 'rtd', B, goodB()).why));
  assert.equal(pkg.judge('treatment', 'refer', B, goodB()), null); assert.equal(pkg.judge('disposition', 'provider', B, goodB()), null);
});
test("each patient's own red-flag questions are required, and only those", () => {
  for (const q of flagsB) assert.deepEqual(failed(B, { ...goodB(), asked: goodB().asked.filter((x) => x !== q) }), ['M1'], q);
  assert.deepEqual(pkg.forCase(pkg.CONTENT.QUESTIONS, A).filter((q) => q.need === 'flag').map((q) => q.id), flagsA);
  assert.deepEqual(pkg.forCase(pkg.CONTENT.QUESTIONS, B).filter((q) => q.need === 'flag').map((q) => q.id), flagsB);
});
test('what comes off and where a cream goes follow the patient', () => {
  const bad = (k, v, c, part) => pkg.judge(k, v, c, pkg.newAnswers(), part);
  assert.equal(bad('remove', 'boots', A), null); assert.ok(bad('remove', 'socks', A), 'socks before boots'); assert.equal(pkg.judge('remove', 'socks', A, { ...pkg.newAnswers(), boots: true }), null);
  assert.equal(bad('remove', 'dressing', B), null); for (const x of ['boots', 'socks', 'top', 'shorts']) assert.ok(/knee complaint/.test(bad('remove', x, B).why), x);
  assert.equal(bad('tool', 'steroid', A, 'foot'), null); assert.ok(/feet/.test(bad('tool', 'steroid', A, 'knee').right));
  assert.equal(bad('tool', 'steroid', B, 'knee'), null); assert.ok(/knee/.test(bad('tool', 'steroid', B, 'foot').right));
});
test('review wording belongs to the patient that was seen', () => {
  assert.ok(/J-6/.test(pkg.coachText('DERM_TREATMENT', A)) && !/J-9/.test(pkg.coachText('DERM_TREATMENT', A)));
  assert.ok(/J-9/.test(pkg.coachText('DERM_TREATMENT', B)) && !/J-6|antifungal/.test(pkg.coachText('DERM_TREATMENT', B)));
  assert.equal(pkg.coachText('DERM_NO_ALLERGY', B), pkg.ERRORS.DERM_NO_ALLERGY.coach);
  for (const [code, e] of Object.entries(pkg.ERRORS)) assert.ok(!/J-\d|foot|feet|knee/.test(e.title + e.coach), `${code}: the general wording must fit either patient`);
});
test('the ADTMC pages: every protocol has both page images, in pamphlet order (D28)', () => {
  const P = pkg.CONTENT.ADTMC_PAGES, file = (src) => new URL(`../engine/src/${src}`, import.meta.url);
  assert.deepEqual(P.map((p) => p.v), pkg.CONTENT.PROTOCOLS.map((p) => p.v));
  P.forEach((p, i) => { assert.equal(p.instructions.page, 112 + 2 * i); assert.equal(p.algorithm.page, 113 + 2 * i);
    for (const k of ['algorithm', 'instructions']) { assert.equal(p[k].src, `assets/adtmc/${p.v.toLowerCase()}-${k}.webp`); assert.equal(readFileSync(file(p[k].src)).subarray(8, 12).toString(), 'WEBP'); } });
});
test('gloves come before the dressing is touched; late gloves are noted, never NO-GO', () => {
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), dressing: true }, B).exam, true);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), boots: true, socks: true }, A).exam, false);
  const late = { ...goodB(), order: { exam: 1, gloves: 2 } };
  assert.deepEqual(pkg.allErrors(B, late).map((e) => [e.code, e.detail]), [['DERM_NO_GLOVES', 'put on after the exam started']]); assert.deepEqual(failed(B, late), []);
});
test('the note records the vital signs that were taken (D26)', () => {
  const v = (vitals, a = goodA()) => ({ ...a, doc: { ...a.doc, vitals } });
  assert.deepEqual(pkg.allErrors(A, v('')).map((e) => e.code), ['DERM_DOC_MISSING']);
  assert.deepEqual(pkg.allErrors(A, v('hot')).map((e) => [e.code, e.detail]), [['DERM_DOC_WRONG', 'vital signs']]);
  const none = { ...goodA(), vitals: false };
  assert.deepEqual(failed(A, v('none', none)), ['M1'], 'an honest "not taken" is not failed twice'); assert.deepEqual(failed(A, v('base', none)), ['M1', 'M4'], 'readings never taken cannot be recorded');
});
test('a wrong treatment fails M2 only: the note may name anything that was really given (D33)', () => {
  const n = (c, a, given, entry) => failed(c, { ...a, given, doc: { ...a.doc, treatment: entry } });
  assert.deepEqual(n(A, goodA(), ['steroid', 'antifungal'], 'steroid'), ['M2']); assert.deepEqual(n(A, goodA(), ['steroid', 'antifungal'], 'antifungal'), ['M2']);
  assert.deepEqual(n(B, goodB(), ['antifungal'], 'antifungal'), ['M2']); assert.deepEqual(n(A, goodA(), ['antifungal'], 'steroid'), ['M4'], 'never given');
});
test('a self-care patient sent higher is noted, never NO-GO; evacuated without telling a provider is NO-GO (D34)', () => {
  const sent = (v) => ({ ...goodA(), disposition: v, review: '', returnIf: [], activity: '', doc: { ...goodA().doc, disposition: v } }), codes = (v) => pkg.allErrors(A, sent(v)).map((e) => e.code);
  assert.deepEqual(codes('provider'), ['DERM_SENT_HIGHER']); assert.deepEqual(failed(A, sent('provider')), []);
  assert.deepEqual(codes('evac'), ['DERM_DISPOSITION']); assert.deepEqual(failed(A, sent('evac')), ['M3']);
  assert.equal(pkg.judge('disposition', 'provider', A, goodA()).code, 'DERM_SENT_HIGHER'); assert.equal(pkg.judge('disposition', 'provider', A, goodA()).graded, true, 'reported once, at the end');
  assert.equal(pkg.judge('disposition', 'evac', A, goodA()).code, 'DERM_DISPOSITION'); assert.match(pkg.coachText('DERM_SENT_HIGHER', A), /J-6.*send a patient higher/);
});
test('findings follow what was asked and seen: location and allergy come from questions', () => {
  const seen = (o) => pkg.revealed(B, { ...pkg.newAnswers(), ...o });
  assert.deepEqual(seen({ looked: true, asked: [] }), ['lump', 'joint', 'noeschar']);
  assert.deepEqual(seen({ asked: ['where', 'allergies'] }), ['joint', 'allergy']);
  assert.deepEqual(seen({}), []);
});
test('not asking about diabetes fails the assessment even when the answer was no', () => assert.deepEqual(failed(A, { ...goodA(), asked: ['where', 'pain', 'fever', 'meds', 'allergies', 'immune'] }), ['M1']));
test('gloves are noted but never fail a measure', () => { const a = { ...goodA(), gloves: false }; assert.equal(pkg.allErrors(A, a).length, 1); assert.deepEqual(failed(A, a), []); });
test('no first vital signs = NO-GO for either patient (Pam p. 14 note 10, p. 225; D27)', () => {
  for (const [c, good] of [[A, goodA()], [B, goodB()]]) { const a = { ...good, vitals: false, doc: { ...good.doc, vitals: 'none' } }; assert.deepEqual(failed(c, a), ['M1'], c.id); assert.deepEqual(pkg.allErrors(c, a).map((e) => e.code), ['DERM_NO_VITALS'], c.id); }
  assert.ok(/fever/.test(pkg.coachText('DERM_NO_VITALS', B)));
});
test('every 5 minutes is allowed by TE&O 2c: noted, never NO-GO (D27)', () => {
  for (const [c, good] of [[A, goodA()], [B, goodB()]]) {
    assert.deepEqual(pkg.allErrors(c, { ...good, interval: '5' }).map((e) => [e.code, e.critical]), [['DERM_INTERVAL_5', false]], c.id);
    assert.equal(pkg.judge('interval', '5', c, good), null); assert.equal(pkg.stepDone('recheck', c, { ...good, interval: '5' }), true);
    for (const v of ['60', 'none', '']) { assert.deepEqual(failed(c, { ...good, interval: v }), ['M2'], `${c.id} ${v}`); assert.equal(pkg.stepDone('recheck', c, { ...good, interval: v }), false); }
  }
});
test('allergies never asked and no medicine given: noted, never NO-GO (D27)', () => {
  const b = { ...goodB(), asked: goodB().asked.filter((q) => q !== 'allergies') }; b.doc = { ...b.doc, findings: B.findings.filter((f) => f !== 'allergy') };
  assert.deepEqual(pkg.allErrors(B, b).map((e) => [e.code, e.critical]), [['DERM_ALLERGY_NOTED', false]]);
  const a = { ...goodA(), asked: goodA().asked.filter((q) => q !== 'allergies') };
  assert.deepEqual(pkg.allErrors(A, a).map((e) => e.code), ['DERM_NO_ALLERGY'], 'with a medicine it is the NO-GO, listed once');
});
test('what was given stays given: a wrong item cannot be undone by a later pick (D27)', () => {
  const list = (c, a) => pkg.allErrors(c, a).filter((e) => e.critical).map((e) => [e.code, e.detail]);
  assert.deepEqual(list(B, { ...goodB(), given: ['antibiotic'] }), [['DERM_TREATMENT', 'Antibiotic by mouth was also given']], 'pills, then hold');
  assert.deepEqual(list(A, { ...goodA(), given: ['antibiotic', 'antifungal'] }), [['DERM_TREATMENT', 'Antibiotic by mouth was also given']], 'pills, then the right cream');
  assert.deepEqual(list(A, { ...goodA(), given: ['antifungal'] }), []);
  const b = { ...goodB(), given: ['antibiotic'], asked: goodB().asked.filter((q) => q !== 'allergies') }; b.doc = { ...b.doc, findings: B.findings.filter((f) => f !== 'allergy') };
  assert.ok(list(B, b).some(([code]) => code === 'DERM_NO_ALLERGY'), 'the allergy rule covers it too');
  const late = { ...goodB(), given: ['antibiotic'], order: { protocol: 1, redFlag: 2, treatment: 3, flags: 4, vitals: 5, disposition: 6 } };
  assert.ok(list(B, late).some(([code]) => code === 'DERM_ORDER_TREAT'), 'the early hold is only for a patient given nothing');
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'refer', given: ['antibiotic'] }, B).medicine, true);
});
test('the required questions are a milestone; a red-flag patient can still be held before the rest are asked (D27)', () => {
  for (const c of pkg.CASES) for (const q of ['where', 'pain', 'fever', 'meds']) assert.equal(pkg.milestones({ ...pkg.newAnswers(), asked: ['where', 'pain', 'fever', 'meds'].filter((x) => x !== q) }, c).questions, false, q);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), asked: ['where', 'pain', 'fever', 'meds'] }, A).questions, true);
  assert.deepEqual(failed(B, { ...goodB(), order: { protocol: 1, redFlag: 2, treatment: 3, disposition: 4, questions: 5, vitals: 6, flags: 7, recheck: 8, note: 9 } }), []);
});
test('sent to the provider with nothing given counts as treatment held (D27)', () => {
  const b = { ...goodB(), treatment: '' }; assert.deepEqual(failed(B, b), []);
  assert.deepEqual(failed(B, { ...b, doc: { ...b.doc, treatment: 'antibiotic' } }), ['M4'], 'the note must say treatment was held');
  assert.deepEqual(failed(B, { ...b, given: ['compress'] }), ['M2']);
  assert.deepEqual(failed(B, { ...b, disposition: 'rtd', review: 'nco', returnIf: ['noresponse', 'worse', 'new'], activity: 'none', doc: { ...b.doc, disposition: 'rtd' } }), ['M2', 'M3']);
  assert.deepEqual(failed(A, { ...goodA(), treatment: '', sig: '' }), ['M2'], 'a self-care patient still needs the treatment');
  assert.deepEqual(failed(B, { ...b, order: { protocol: 1, redFlag: 2, vitals: 3, recheck: 4, disposition: 5 } }), ['M2'], 'a recheck before acting on the red flag does not count');
});
test('a red flag goes to the provider at once (D27): early hold and early referral are GO once the red flag is found', () => {
  const ok = { protocol: 1, redFlag: 2, treatment: 3, disposition: 4, vitals: 5, flags: 6, recheck: 7, note: 8 }, run = (order) => failed(B, { ...goodB(), order: { ...ok, ...order } });
  assert.deepEqual(run({}), [], 'held and referred before the vital signs and the last questions');
  assert.deepEqual(run({ disposition: 2.5 }), [], 'provider first, then hold');
  assert.deepEqual(run({ disposition: 2.5, recheck: 5.5, treatment: 7.5 }), [], 'a recheck while waiting for the provider counts');
  assert.deepEqual(run({ treatment: 1.5 }), ['M2'], 'held before any red flag was found'); assert.deepEqual(run({ disposition: 1.5 }), ['M3'], 'referred before any red flag was found');
  assert.deepEqual(run({ protocol: 3.5 }), ['M2'], 'the protocol still comes before the treatment decision');
  assert.deepEqual(run({ recheck: 4.5 }), ['M2'], 'a recheck before the first set is not a recheck'); assert.deepEqual(run({ note: 3.5 }), ['M4']);
  const cream = { ...goodB(), treatment: 'compress', doc: { ...goodB().doc, treatment: 'compress' }, order: ok };
  assert.ok(pkg.allErrors(B, cream).some((e) => e.code === 'DERM_ORDER_TREAT'), 'only holding treatment may come early');
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), asked: ['where'] }, B).redFlag, true); assert.equal(pkg.milestones({ ...pkg.newAnswers(), looked: true }, B).redFlag, true);
  assert.equal(pkg.milestones(pkg.newAnswers(), B).redFlag, false); assert.equal(pkg.milestones({ ...goodA() }, A).redFlag, false);
});
test('each missed performance step fails its own measure', () => {
  assert.deepEqual(failed(A, { ...goodA(), looked: false }), ['M1', 'M4']); // the note lists findings never seen
  assert.deepEqual(failed(A, { ...goodA(), rechecked: false }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), interval: '60' }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), relief: ['dry'] }), ['M2']);
  assert.deepEqual(failed(A, { ...goodA(), returnIf: ['worse'] }), ['M3']);
  assert.deepEqual(failed(A, { ...goodA(), doc: {} }), ['M4']);
});
test('a wrong protocol recorded honestly fails M1 only; a record that differs from what was done fails M4', () => {
  const a = goodA(); a.protocol = 'J-13'; a.doc.protocol = 'J-13'; assert.deepEqual(failed(A, a), ['M1']);
  const b = goodA(); b.doc.disposition = 'provider'; assert.deepEqual(failed(A, b), ['M4']);
});
test('the note is graded on what this learner uncovered and did, never twice', () => {
  const unasked = { ...goodB(), asked: goodB().asked.filter((q) => q !== 'allergies') }; unasked.doc = { ...unasked.doc, findings: ['lump', 'joint', 'noeschar'] };
  assert.deepEqual(failed(B, unasked), [], 'an allergy never asked about is not missing from the note');
  const unlooked = { ...goodA(), looked: false }; unlooked.doc = { ...unlooked.doc, findings: [] };
  assert.deepEqual(failed(A, unlooked), ['M1']);
  assert.deepEqual(failed(A, { ...goodA(), treatment: '' }), ['M2']);
});
test('harmful advice fails treatment for the referred patient too', () => assert.deepEqual(failed(B, { ...goodB(), relief: ['squeeze'] }), ['M2']));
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
  const a = { ...goodA(), asked: [...common] };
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
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, vitals: 4, treatment: 3 } }), ['M2']); // treated before the vital signs (D27)
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, questions: 3.5 } }), ['M2']); // treated before the required questions, current medication included (Pam p. 14 note 5)
  const early = pkg.allErrors(A, { ...goodA(), order: { ...ok, recheck: 2.5 } });
  assert.deepEqual(early.map((e) => [e.code, e.detail]), [['DERM_NO_RECHECK', 'done before treatment']]);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, disposition: 2.5 } }), ['M3']);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, note: 4.5 } }), ['M4']);
  assert.deepEqual(failed(A, { ...goodA(), order: { protocol: 1 } }), [], 'a milestone never stamped is judged by its own rule only');
  const late = pkg.allErrors(A, { ...goodA(), order: { ...ok, exam: 1, gloves: 2 } }); // gloves on after the foot exam: noted only
  assert.deepEqual(late.map((e) => [e.code, e.detail, e.critical]), [['DERM_NO_GLOVES', 'put on after the exam started', false]]);
  assert.deepEqual(failed(A, { ...goodA(), order: { ...ok, gloves: 1, exam: 2 } }), []);
});
test('allergies are checked before any medicine (D25)', () => {
  const noAsk = goodA().asked.filter((q) => q !== 'allergies'), codes = (c, a) => pkg.allErrors(c, a).map((e) => [e.code, e.detail]);
  assert.deepEqual(failed(A, { ...goodA(), asked: noAsk }), ['M2']);
  assert.deepEqual(codes(A, { ...goodA(), asked: noAsk }), [['DERM_NO_ALLERGY', undefined]]);
  const ok = { protocol: 1, flags: 2, allergies: 3, medicine: 4, treatment: 5, recheck: 6, disposition: 7, note: 8 };
  assert.deepEqual(codes(A, { ...goodA(), order: ok }), []);
  assert.deepEqual(codes(A, { ...goodA(), order: { ...ok, allergies: 5.5 } }), [['DERM_NO_ALLERGY', 'asked after the medicine was given']]);
  const b = { ...goodB(), asked: goodB().asked.filter((q) => q !== 'allergies') }; b.doc = { ...b.doc, findings: B.findings.filter((f) => f !== 'allergy') };
  assert.deepEqual(failed(B, b), [], 'no medicine given, so not judged');
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'compress' }, B).medicine, false, 'a compress is not a medicine');
  // Referral picked first, allergies asked, then a medicine: only the medicine has to wait for the answer.
  assert.deepEqual(codes(A, { ...goodA(), order: { ...ok, treatment: 2.5 } }), []);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'refer' }, A).medicine, false);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), treatment: 'steroid' }, A).medicine, true);
});
test('a self-care patient is reviewed with the supervising NCO (D25)', () => {
  for (const review of ['', 'leader', 'none']) assert.deepEqual(failed(A, { ...goodA(), review }), ['M3'], review);
  assert.deepEqual(failed(B, { ...goodB(), review: '' }), [], 'Provider Now is not judged on it');
  assert.ok(pkg.judge('review', 'none', A, goodA())); assert.equal(pkg.judge('review', 'nco', A, goodA()), null);
  assert.ok(!pkg.stepDone('disposition', A, { ...goodA(), review: '' }));
});
test('milestones follow the answers', () => {
  const m = pkg.milestones({ ...pkg.newAnswers(), asked: ['diabetes', 'immune'], looked: true, doc: { complaint: 'feet' } }, A);
  assert.equal(pkg.milestones({ ...pkg.newAnswers(), asked: ['diabetes', 'immune'], looked: true }, B).flags, false, 'the other patient\'s questions do not count');
  assert.deepEqual(m, { gloves: false, exam: true, protocol: false, questions: false, flags: true, redFlag: false, vitals: false, allergies: false, medicine: false, treatment: false, recheck: false, disposition: false, note: true });
});
test('every instruction step is done for a correct run', () => {
  for (const [c, a] of [[A, goodA()], [B, goodB()]]) {
    Object.assign(a, { taken: [...pkg.CONTENT.VITAL_TOOLS], noteOk: true });
    for (const f of pkg.CONTENT.FLOW) assert.ok(pkg.stepDone(f.id, c, a), `${c.id} ${f.id}`);
  }
});
