// gyn_unit.mjs — grading rules for 081-68W-0165 (src/ict/gyn). Run: node ict-sim-engine/tests/gyn_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/gyn/index.js')).default;
const S = await import('../engine/src/engine/scoring.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');
const C = pkg.CONTENT, byId = (id) => pkg.CASES.find((c) => c.id === id), [A, B, CC] = ['A', 'B', 'C'].map(byId);
const sorted = (l) => [...l].sort();

const FLAGS = { A: ['assault', 'injury', 'oneside', 'intercourse', 'bleeding', 'usual'], B: ['pelvic', 'ectopic', 'spotting'], C: ['discharge', 'sidepain', 'intercourse', 'iud', 'recurrent', 'sores'] };
// A complete, correct visit. The note is written by honest() below.
function good(c) {
  const a = { ...pkg.newAnswers(), gloves: true, vitals: true, rechecked: true, symptoms: true, noteOk: true, privacy: ['curtain', 'chaperone'], test: ['order', 'cup'], belly: ['ru', 'lu', 'rl', 'll'],
    taken: [...C.VITAL_TOOLS], retaken: [...C.VITAL_TOOLS], asked: ['opener', 'lmp', 'pain', 'fever', 'meds', 'allergies', ...(c.id === 'A' ? ['nsaid'] : []), ...FLAGS[c.id]], protocol: c.protocol, treatment: c.treatment, disposition: c.disposition };
  if (c.id === 'A') Object.assign(a, { given: ['ibuprofen'], sig: 'prn6', relief: ['food', 'max', 'stomach'], review: 'nco', activity: 'i3', returnIf: ['noresponse', 'worse', 'new'] });
  pkg.settle(a, c); a.doc = honest(c, a); return a;
}
// The note that truthfully records what this learner did, so a miss fails only its own measure.
const honest = (c, a) => ({ complaint: c.noteComplaint, lmp: a.asked.includes('lmp') ? c.lmp : 'none', hcg: a.test.includes('cup') ? c.hcg : 'none', vitals: pkg.vitalsEntry(a), findings: pkg.revealed(c, a), protocol: a.protocol, treatment: a.treatment || 'refer', disposition: a.disposition });
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);
const codes = (c, a) => pkg.allErrors(c, a).map((e) => e.code);

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('a wrong note entry is named the way the form writes it', () => {
  const c = byId('A'), a = good(c); a.doc = { ...honest(c, a), hcg: 'none', lmp: 'none' };
  assert.match(JSON.stringify(pkg.allErrors(c, a).find((e) => JSON.stringify(e).includes('GYN_DOC_WRONG'))), /last period, pregnancy test \(urine hCG\)/);
});
test('clean runs are GO with nothing noted', () => { for (const c of pkg.CASES) { assert.deepEqual(pkg.allErrors(c, good(c)), [], c.id); assert.ok(S.runGo(verdicts(c, good(c)))); } });
test('an empty run fails every measure for every patient', () => { for (const c of pkg.CASES) assert.deepEqual(failed(c, pkg.newAnswers()), ['M1', 'M2', 'M3', 'M4'], c.id); });

const drop = (k, v) => (a, c) => { a[k] = a[k].filter((x) => x !== v); pkg.settle(a, c); };
const miss = [ // [patients, what was missed, code, measures that become NO-GO]
  ['ABC', drop('test', 'cup'), 'GYN_NO_TEST', ['M1']],
  ['ABC', drop('asked', 'lmp'), 'GYN_LMP_NOT_ASKED', ['M1']],
  ['ABC', drop('asked', 'fever'), 'GYN_NOT_ASKED', ['M1']],
  ['ABC', drop('belly', 'rl'), 'GYN_BELLY_NOT_CHECKED', ['M1']],
  ['ABC', (a) => { a.vitals = false; a.taken = ['cuff']; }, 'GYN_NO_VITALS', ['M1']],
  ['ABC', (a) => { a.protocol = 'I-1'; }, 'GYN_PROTOCOL', ['M1']],
  ['A', drop('asked', 'assault'), 'GYN_RED_FLAG_MISSED', ['M1']],
  ['B', drop('asked', 'ectopic'), 'GYN_RED_FLAG_MISSED', ['M1']],
  ['C', drop('asked', 'intercourse'), 'GYN_RED_FLAG_MISSED', ['M1']],
  ['ABC', drop('privacy', 'chaperone'), 'GYN_NO_PRIVACY', []],
  ['ABC', drop('test', 'order'), 'GYN_NO_ORDER', []],
  ['ABC', (a) => { a.gloves = false; }, 'GYN_NO_GLOVES', []],
  ['BC', drop('asked', 'allergies'), 'GYN_ALLERGY_NOTED', []],
  ['A', drop('asked', 'allergies'), 'GYN_NO_ALLERGY', ['M2']],
  ['A', drop('asked', 'nsaid'), 'GYN_NO_NSAID_CHECK', ['M2']], // contraindications come before a medicine (Pam p. 14 note 5; ibuprofen's, p. 183)
  ['BC', (a) => { a.given = ['compress']; }, 'GYN_COMPRESS', []], // D29: a MEDICINE is NO-GO; a compress is not one
  ['B', (a) => { a.given = ['ibuprofen']; }, 'GYN_TREATMENT', ['M2']],
  ['C', (a) => { a.given = ['fluconazole']; }, 'GYN_TREATMENT', ['M2']],
  ['A', (a) => { a.sig = 'q4h4'; }, 'GYN_TREATMENT', ['M2']],
  ['A', drop('relief', 'food'), 'GYN_RELIEF', ['M2']],
  ['A', (a) => { a.relief.push('double'); }, 'GYN_RELIEF', ['M2']],
  ['B', (a) => { a.relief.push('motrin'); }, 'GYN_RELIEF', ['M2']],
  ['ABC', (a) => { a.rechecked = false; }, 'GYN_NO_RECHECK', ['M2']],
  ['B', (a) => { a.disposition = 'aem'; }, 'GYN_DISPOSITION', ['M3']],
  ['A', (a) => { a.disposition = 'aem'; }, 'GYN_SENT_HIGHER', []], // sending higher is allowed (D33)
  ['A', (a) => { a.disposition = 'provider'; }, 'GYN_SENT_HIGHER', []],
  ['A', (a) => { a.disposition = 'evac'; }, 'GYN_DISPOSITION', ['M3']],
  ['A', (a) => { a.given = ['fluconazole', 'ibuprofen']; return { treatment: 'fluconazole' }; }, 'GYN_TREATMENT', ['M2']], // a true note is not a second failure (D33)
  ['B', (a) => { a.given = ['ibuprofen']; return { treatment: 'ibuprofen' }; }, 'GYN_TREATMENT', ['M2']],
  ['A', () => ({ treatment: 'fluconazole' }), 'GYN_DOC_WRONG', ['M4']], // never given
  ['C', (a) => { a.disposition = 'rtd'; }, 'GYN_DISPOSITION', ['M3']],
  ['A', (a) => { a.activity = 'none'; }, 'GYN_RTD', ['M3']],
  ['A', drop('returnIf', 'new'), 'GYN_RTD', ['M3']],
  ['A', (a) => { a.review = 'leader'; }, 'GYN_NO_REVIEW', ['M3']],
  ['ABC', () => ({ lmp: 'none' }), 'GYN_DOC_WRONG', ['M4']], // a returned object is written into the note
  ['B', () => ({ hcg: 'negative' }), 'GYN_DOC_WRONG', ['M4']],
  ['C', () => ({ findings: ['discharge'] }), 'GYN_DOC_WRONG', ['M4']],
  ['ABC', () => ({ complaint: '' }), 'GYN_DOC_MISSING', ['M4']],
  ['ABC', () => ({ hcg: '' }), 'GYN_DOC_MISSING', ['M4']],
];
for (const [ids, change, code, want] of miss) for (const id of ids) test(`${id}: ${code} ${want.length ? `is NO-GO on ${want}` : 'is only noted'}`, () => {
  const c = byId(id), a = good(c), edit = change(a, c); a.doc = { ...honest(c, a), ...edit };
  assert.ok(codes(c, a).includes(code), `${codes(c, a)}`); assert.deepEqual(failed(c, a), want, `${codes(c, a)}`);
});

test('A: a warm compress is allowed, never required, never instead of ibuprofen', () => {
  assert.deepEqual(codes(A, { ...good(A), given: ['compress', 'ibuprofen'] }), []);
  assert.deepEqual(codes(A, { ...good(A), relief: [...good(A).relief, 'heat'] }), []);
  assert.equal(pkg.judge('treatment', 'compress', A, good(A)), null); assert.equal(pkg.judge('relief', 'heat', A, good(A)), null);
  assert.deepEqual(failed(A, { ...good(A), given: ['compress'], treatment: '' }), ['M2']);
  const no = pkg.judge('treatment', 'compress', B, good(B)); assert.equal(no.code, 'GYN_COMPRESS'); assert.ok(no.graded, 'the end grading notes it, once');
  assert.deepEqual(pkg.remaining('treat', A, { ...good(A), given: ['compress'], treatment: '' }), ['give the medicine I-3 lists (the compress is an extra)']);
});
test('B and C: a compress never stands for the treatment, so sending her to the provider still counts as held', () => {
  for (const c of [B, CC]) { const a = { ...good(c), given: ['compress'], treatment: '' }; assert.deepEqual(codes(c, a), ['GYN_COMPRESS'], c.id); assert.deepEqual(failed(c, a), []); }
  assert.ok(C.TREATMENTS.find((t) => t.v === 'compress').extra, 'the player keeps it apart from the treatment decision');
});
test('A: the ibuprofen question comes before the ibuprofen, and only she is asked it', () => {
  const late = pkg.allErrors(A, { ...good(A), order: { medicine: 1, nsaid: 2 } }); assert.deepEqual(late.map((e) => [e.code, e.detail]), [['GYN_NO_NSAID_CHECK', 'asked after the medicine was given']]);
  assert.deepEqual(codes(A, { ...good(A), asked: good(A).asked.filter((q) => q !== 'nsaid'), given: [], treatment: 'refer' }).filter((x) => x === 'GYN_NO_NSAID_CHECK'), [], 'no medicine, nothing to check');
  const q = C.QUESTIONS.find((x) => x.id === 'nsaid'); assert.match(q.label, /asthma.*stomach bleeding.*aspirin or ibuprofen/); assert.deepEqual(q.for, ['I-3']);
  assert.ok(pkg.remaining('ask', A, { ...good(A), asked: ['opener'] })[0].includes(q.topic)); assert.ok(!pkg.remaining('ask', B, { ...good(B), asked: ['opener'] })[0].includes(q.topic));
});
test('the measures are worded as the ICTL words them', () => {
  const ictl = JSON.parse(readFileSync(new URL('../engine/docs/doctrine-2026/ictl-68w-2026-04.json', import.meta.url), 'utf8')), t = (Array.isArray(ictl) ? ictl : ictl.tasks).find((x) => x.number === '081-68W-0165');
  assert.deepEqual(pkg.MEASURES.map((m) => `${m.title}.`), t.performanceMeasures); assert.equal(pkg.TASK.title, t.title);
});
test('Instruction leaves nothing open: when to tell the provider, what counts as abnormal, what to feel for, who sees her', () => {
  const [i3, i2, i4] = ['I-3', 'I-2', 'I-4'].map((k) => C.CARE[k]), why = (id) => C.FLOW.find((f) => f.id === id).why;
  for (const x of [i2.means.look, i4.means.look]) assert.match(x, /Tell the provider now.*while the provider is on the way/, 'a red flag does not wait (D27)');
  assert.match(i2.means.test, /report it to the provider/i);
  assert.match(i4.means.vitals, /100\.4.*over 90/); assert.match(why('vitals'), /100\.4.*97.*60.*90.*20.*93.*130\/80/, 'the ranges on Pam p. 13');
  assert.match(i3.means.ask, /5 or 6.*AEM.*7 or more.*provider/); assert.match(i3.means.look, /pad every 2 hours.*21.*35 days/);
  for (const x of [i3, i2, i4]) assert.match(x.lookHow, /hard instead of soft.*one spot or off to one side/);
  assert.match(why('disposition'), /Provider Now.*AEM Now.*self-care/);
  assert.ok(C.RELIEF.find((r) => r.v === 'stay').for.includes('I-2')); assert.match(i2.relief, /stay/i);
  assert.match(i3.means.privacy, /no to a chaperone/); for (const x of [i2, i4]) assert.match(x.means.privacy, /chaperone.*stays/);
  assert.match(i3.whyBy.treat, /NSAID.*with food.*7 days/); assert.match(i3.dispoWhy.aem, /always send a patient higher.*p\. 12/); assert.match(i3.dispoWhy.provider, /p\. 12/);
  assert.match(i3.coach.GYN_RED_FLAG_MISSED, /10 days when not on birth control/); assert.match(i3.dispoWhy.aem, /25.*21 or over 35 days.*worse/);
  for (const x of [i2, i4]) assert.match(x.order, /privacy.*gloves/i);
});
test('the brief says there is no private exam in the simulation', () => assert.match(pkg.TASK.conditions, /In this simulation you do not do a pelvic, genital or breast exam: a provider does that\. She stays in uniform\.$/));
test('Help for the other sick-call task does not mention a belly check', async () => { const g = await import('../engine/src/engine/guide.js'); assert.doesNotMatch(JSON.stringify(g.CASE_CONTROLS), /belly/i); assert.match(JSON.stringify(C.CONTROLS), /belly/i); });
test('A: the whole assessment comes before the ibuprofen, the test and the last period included', () => {
  const ok = { complaint: 1, questions: 2, protocol: 3, test: 4, flags: 5, vitals: 6, allergies: 2, treatment: 7, medicine: 7, recheck: 8, disposition: 9, note: 10 };
  const run = (order) => failed(A, { ...good(A), order: { ...ok, ...order } });
  assert.deepEqual(run({}), []);
  for (const k of ['questions', 'protocol', 'test', 'flags', 'vitals']) assert.deepEqual(run({ [k]: 7.5 }), ['M2'], `${k} after the medicine`);
  assert.deepEqual(run({ allergies: 7.5 }), ['M2']); assert.deepEqual(run({ recheck: 6.5 }), ['M2'], 'a recheck before treatment is not a recheck');
  assert.deepEqual(run({ disposition: 6.5 }), ['M3']); assert.deepEqual(run({ note: 8.5 }), ['M4']);
});
test('B and C may be held and referred as soon as the red flag is found, not before', () => {
  const early = { complaint: 1, protocol: 2, redFlag: 3, treatment: 4, disposition: 5, questions: 6, vitals: 7, recheck: 8, flags: 9, note: 10 };
  for (const c of [B, CC]) {
    const run = (order) => failed(c, { ...good(c), order: { ...early, ...order } });
    assert.deepEqual(codes(c, { ...good(c), order: early }), [], c.id);
    assert.deepEqual(run({ disposition: 3.5 }), [], 'provider first, then hold');
    assert.deepEqual(run({ treatment: 2.5 }), ['M2'], 'held on a guess'); assert.deepEqual(run({ disposition: 2.5 }), ['M3'], 'referred on a guess');
    assert.deepEqual(run({ recheck: 6.5 }), ['M2'], 'a recheck needs a first set'); assert.deepEqual(run({ note: 4.5 }), ['M4']);
  }
});
test('sent to the provider with nothing given counts as treatment held (D27)', () => { for (const c of [B, CC]) assert.deepEqual(failed(c, { ...good(c), treatment: '' }), []); });
test('what uncovers a red flag', () => {
  const flag = (c, a) => { const x = { ...pkg.newAnswers(), ...a }; pkg.settle(x, c); return pkg.milestones(x, c).redFlag; };
  assert.equal(flag(B, { test: ['cup'] }), false, 'a positive test alone is AEM Now, not a red flag');
  assert.equal(flag(B, { asked: ['pelvic'] }), false); assert.equal(flag(B, { asked: ['pain'] }), false);
  assert.equal(flag(B, { test: ['cup'], asked: ['pelvic'] }), true); assert.equal(flag(B, { test: ['cup'], belly: ['ll'] }), true); assert.equal(flag(B, { test: ['cup'], belly: ['ru'] }), false);
  assert.equal(flag(CC, { asked: ['fever'] }), false, 'she says no fever that she knows of');
  assert.equal(flag(CC, { taken: ['thermo'] }), true); assert.equal(flag(CC, { asked: ['discharge'] }), true);
  assert.equal(flag(A, good(A)), false);
});
test('gloves and privacy count only before the exam; late is noted, never NO-GO', () => {
  const late = (order) => pkg.allErrors(A, { ...good(A), order }).map((e) => [e.code, e.detail]);
  assert.deepEqual(late({ exam: 1, gloves: 2 }), [['GYN_NO_GLOVES', 'put on after the exam started']]);
  assert.deepEqual(late({ belly: 1, privacy: 2 }), [['GYN_NO_PRIVACY', 'offered after the exam started']]);
  assert.deepEqual(late({ test: 1, order: 2 }), [['GYN_NO_ORDER', 'told after the test']]);
  const m = (a) => pkg.milestones({ ...pkg.newAnswers(), ...a }, A);
  assert.equal(m({ test: ['cup'] }).exam, true); assert.equal(m({ belly: ['ru'] }).exam, true); assert.equal(m({ test: ['order'] }).exam, false);
});
test('a protocol picked before hearing the complaint is noted, never NO-GO (TE&O 1a)', () => {
  assert.deepEqual(pkg.allErrors(A, { ...good(A), order: { protocol: 1, complaint: 2 } }).map((e) => [e.code, e.critical]), [['GYN_ORDER_PROTOCOL', false]]);
});
test('no recheck interval is asked or graded: this TE&O gives none', () => assert.equal(C.INTERVALS, undefined));

test('vital signs: A and B are normal, C has a fever and a fast pulse, both times (Pam p. 13)', () => {
  for (const c of pkg.CASES) for (const i of [0, 1]) {
    const n = (t, re) => Number(c.readings[t][i].match(re)[1]), [, sys, dia] = c.readings.cuff[i].match(/BP (\d+)\/(\d+)/).map(Number);
    const hr = n('spo2', /HR (\d+)/), temp = n('thermo', /Temp ([\d.]+)/), rr = n('watch', /RR (\d+)/), ox = n('spo2', /SpO2 (\d+)/);
    assert.ok(sys > 100 && sys < 130 && dia > 60 && dia < 80 && rr >= 12 && rr <= 20 && ox >= 95, `${c.id} ${i}`);
    if (c.id === 'C') assert.ok(temp >= 100.4 && hr > 90, `${c.id} ${i}`); else assert.ok(temp >= 97.8 && temp <= 99 && hr >= 60 && hr <= 90, `${c.id} ${i}`);
  }
});
test('the note offers the readings that were really taken', () => {
  for (const c of pkg.CASES) { const base = c.vitalsNote.find((v) => v.v === 'base').t; for (const t of C.VITAL_TOOLS) for (const part of c.readings[t][0].replace('Temp ', '').split(', ')) assert.ok(base.includes(part), `${c.id} ${part}`); }
});
test('pain scores stay below moderate, so none needs the AEM for pain alone (Pam p. 13)', () => { for (const c of pkg.CASES) assert.ok(Number(c.answers.pain.match(/(\d+) out of 10/)[1]) <= 4, c.id); });
test('each patient answers every question they can be asked, and the shared lists hold everything they need', () => {
  for (const c of pkg.CASES) {
    const has = (list, v) => pkg.forCase(list, c).some((x) => (x.v ?? x.id) === v);
    for (const q of pkg.forCase(C.QUESTIONS, c)) assert.ok(c.answers[q.id], `${c.id} ${q.id}`);
    assert.deepEqual(Object.keys(c.answers).filter((id) => !has(C.QUESTIONS, id)), []);
    for (const f of c.findings) assert.ok(has(C.FINDINGS, f), `${c.id} ${f}`);
    for (const area of C.AREAS) assert.ok(c.belly[area.v], `${c.id} ${area.v}`); assert.ok(c.feel && c.chaperone, c.id);
    assert.ok(has(C.COMPLAINTS, c.noteComplaint) && has(C.TREATMENTS, c.treatment) && has(C.DISPOSITIONS, c.disposition) && has(C.PROTOCOLS, c.protocol) && has(C.LMP, c.lmp) && has(C.HCG, c.hcg));
    assert.ok(!c.sig || has(C.SIGS, c.sig)); assert.deepEqual(sorted(pkg.forCase(C.QUESTIONS, c).filter((q) => q.need === 'flag').map((q) => q.id)), sorted(FLAGS[c.id]));
    for (const code of Object.keys(C.CARE[c.protocol].coach)) assert.ok(pkg.ERRORS[code], code);
    assert.deepEqual(sorted(pkg.revealed(c, good(c))), sorted(c.findings), 'a full visit uncovers every finding');
  }
});
test('the three patients differ in what matters', () => { for (const k of ['complaint', 'noteComplaint', 'protocol', 'lmp']) assert.equal(new Set(pkg.CASES.map((c) => c[k])).size, 3, k); });
test('every instruction step is done for a correct run, and only then', () => {
  for (const c of pkg.CASES) for (const f of C.FLOW) { assert.ok(pkg.stepDone(f.id, c, good(c)), `${c.id} ${f.id}: ${pkg.remaining(f.id, c, good(c))}`); assert.equal(pkg.stepDone(f.id, c, pkg.newAnswers()), false, `${c.id} ${f.id}`); }
});
test('Instruction corrects each wrong pick with the reason for this patient', () => {
  const why = (k, v, c, extra) => pkg.judge(k, v, c, good(c), extra)?.why;
  assert.match(why('treatment', 'ibuprofen', B), /red flag/i); assert.match(why('treatment', 'fluconazole', CC), /red flag/i); assert.match(why('treatment', 'fluconazole', A), /I-3/);
  assert.match(why('disposition', 'aem', B), /no other symptoms/); assert.match(why('disposition', 'aem', A), /none of/); assert.match(why('disposition', 'rtd', B), /red flag/i);
  assert.match(pkg.judge('test', 'cup', A, pkg.newAnswers()).why, /provider/i); assert.equal(pkg.judge('test', 'cup', A, { ...pkg.newAnswers(), test: ['order'] }), null);
  assert.match(why('tool', 'cup', A, 'head'), /does not go there/); assert.equal(why('tool', 'cup', A, 'hand'), undefined);
  assert.ok(why('tool', 'tourniquet', A)); assert.ok(why('ask', 'ears', A)); assert.ok(why('activity', 'none', A));
});
test('the review speaks about the patient that was seen', () => {
  for (const c of pkg.CASES) { const others = pkg.CASES.filter((x) => x !== c).map((x) => x.protocol), said = Object.keys(pkg.ERRORS).map((code) => pkg.coachText(code, c)).join(' ') + JSON.stringify(C.CARE[c.protocol]);
    for (const p of others) assert.ok(!said.includes(p), `${c.id} mentions ${p}`); }
});
test('copy: no other ICT, no undressing, no reviewer wording, no crude words', () => {
  const text = JSON.stringify(C);
  assert.doesNotMatch(text, /081-68W-(?!0165)|081-000|undress|take off (her|your)|\bSME\b|verified by|reviewed by/i);
  assert.deepEqual(C.REMOVALS, []); assert.equal(pkg.TASK.verified, false);
  assert.equal(C.QUESTIONS.find((q) => q.id === 'assault').label, 'I ask everyone this: did someone hurt you, or was this from an assault?');
  assert.match(C.CARE['I-3'].askNotes.assault, /tell the provider at once.*do not leave her alone.*female medic or provider/i);
});
test('the ADTMC pages: every protocol has its page images, in pamphlet order (D28)', () => {
  const P = C.ADTMC_PAGES, file = (src) => new URL(`../engine/src/${src}`, import.meta.url);
  // I-5 and I-6 print the text and the chart on one page.
  assert.deepEqual(P.map((x) => [x.v, x.instructions.page, x.algorithm.page]), [['I-1', 102, 103], ['I-2', 104, 105], ['I-3', 106, 107], ['I-4', 108, 109], ['I-5', 110, 110], ['I-6', 111, 111]]);
  assert.deepEqual(P.map((x) => x.t), C.PROTOCOLS.map((x) => x.t));
  for (const p of P) for (const k of ['algorithm', 'instructions']) { const b = readFileSync(file(p[k].src)); assert.equal(b.toString('latin1', 8, 12), 'WEBP', p[k].src); assert.ok(b.length > 30000, p[k].src); }
  assert.match(C.ADTMC_SOURCE, /MEDCOM Pam 40-7-21/);
});
test('her 3D body: same skeleton and faces as the current one, its own shape, clothes and hair', async () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../engine/src/assets/${f}`, import.meta.url), 'utf8'));
  const { HUMAN_META, HUMAN_BUF } = await import('../engine/src/assets/human.js'), f = read('human-f.json'), t = read('patient-f.json'), names = HUMAN_META.bones.map((b) => b.name);
  assert.deepEqual(f.meta.bones.map((b) => b.name), names); assert.deepEqual(t.bones, names); assert.deepEqual(Object.keys(f.buf), Object.keys(HUMAN_BUF));
  assert.equal(f.buf.idx, HUMAN_BUF.idx); assert.equal(f.buf.pos.length, HUMAN_BUF.pos.length); assert.notEqual(f.buf.pos, HUMAN_BUF.pos);
  assert.ok(Number.isInteger(f.meta.landmarks.umbilicus)); assert.ok(f.meta.poses.supine);
  for (const p of ['body', 'shirt', 'shorts', 'eyes', 'brows', 'lashes', 'ponytail', 'short']) assert.ok(t.parts[p]?.tris > 0, p);
  assert.match(f.meta.license, /CC0/); assert.match(t.license, /CC0/); assert.equal(pkg.BODY, 'assets/human-f.json');
});
