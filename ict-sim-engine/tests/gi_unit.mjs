// gi_unit.mjs — grading rules for 081-68W-0239 (src/ict/gi). Run: node ict-sim-engine/tests/gi_unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const pkg = (await import('../engine/src/ict/gi/index.js')).default;
const S = await import('../engine/src/engine/scoring.js');
const { orderReview } = await import('../engine/src/engine/casekit.js');
const { validatePackage } = await import('../engine/src/engine/registry.js');
const C = pkg.CONTENT, byId = (id) => pkg.CASES.find((c) => c.id === id), [A, B, CC] = ['A', 'B', 'C'].map(byId);
const sorted = (l) => [...l].sort();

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
      if (kind === 'again') inList(a.retaken, value);
      if (['protocol', 'sig', 'interval', 'activity', 'disposition', 'review', 'treatment'].includes(kind)) a[kind] = value;
      if (kind === 'treatment' && value !== 'refer') inList(a.given, value);
      if (['relief', 'returnIf', ...C.LISTS].includes(kind)) a[kind] = extra ? [...new Set([...a[kind], value])] : a[kind].filter((v) => v !== value);
      a.vitals = C.VITAL_TOOLS.every((t) => a.taken.includes(t)); a.rechecked = a.symptoms && C.VITAL_TOOLS.every((t) => a.retaken.includes(t));
      pkg.record(kind === 'again' ? 'tool' : kind, value, a, c, extra); pkg.settle(a, c);
    }
    Object.entries(pkg.milestones(a, c)).forEach(([k, done]) => { if (done && !a.order[k]) a.order[k] = ++seq; });
  }
  return a;
}
const PLACE = { cuff: 'arm', spo2: 'hand', thermo: 'head' }, each = (kind, list) => list.map((v) => [kind, v, true]);
// The note that truthfully records what this learner did, so a miss fails only its own measure.
const honest = (c, a) => ({ complaint: c.noteComplaint, findings: pkg.revealed(c, a), vitals: pkg.vitalsEntry(a), dizzy: a.asked.includes('dizzy') ? c.dizzy : 'none', protocol: a.protocol || c.protocol, treatment: a.treatment || c.treatment, disposition: a.disposition || c.disposition });
// The right visit, as named groups so a test can drop, change or move one.
const visit = (c) => ({
  talk: ['opener', ...pkg.forCase(C.QUESTIONS, c).filter((q) => q.need).map((q) => q.id)].map((q) => ['ask', q]),
  protocol: [['protocol', c.protocol]], gloves: [['tool', 'gloves']],
  exam: [...each('exam', C.EXAM.map((x) => x.v)), ...each('belly', C.AREAS.map((x) => x.v))],
  vitals: C.VITAL_TOOLS.map((t) => ['tool', t, PLACE[t]]),
  treat: [['treatment', c.treatment]], sig: c.sig ? [['sig', c.sig]] : [], relief: c.id === 'A' ? each('relief', ['clear', 'brat', 'wash', 'black']) : [],
  recheck: [...C.VITAL_TOOLS.map((t) => ['again', t]), ['recheckAsk', 'now']], interval: [['interval', '15']],
  disposition: [['disposition', c.disposition]], rtd: c.id === 'A' ? [['review', 'nco'], ...each('returnIf', ['week', 'worse', 'faint']), ['activity', 'c2']] : [],
  note: [['doc', (a) => honest(c, a)]],
});
const did = (c, change = {}, order) => { const v = { ...visit(c), ...change }; return play(c, (order || Object.keys(v)).flatMap((k) => v[k])); };
const without = (acts, ...drop) => acts.filter(([, v]) => !drop.includes(v));
const moved = (c, names, before) => { const mine = [names].flat(), keys = Object.keys(visit(c)).filter((k) => !mine.includes(k)); keys.splice(keys.indexOf(before), 0, ...mine); return did(c, {}, keys); };
const verdicts = (c, a) => S.measureVerdicts(pkg.MEASURES, pkg.allErrors(c, a), pkg.ERRORS);
const failed = (c, a) => verdicts(c, a).filter((v) => v.verdict !== 'GO').map((v) => v.id);
const codes = (c, a) => [...new Set(pkg.allErrors(c, a).map((e) => e.code))];

test('package passes the registry contract', () => assert.deepEqual(validatePackage(pkg).issues, []));
test('task, conditions, standards, cautions and measures are the TE&O’s own words', () => {
  const t = JSON.parse(readFileSync(new URL('../engine/docs/doctrine-2026/ictl-68w-2026-04.json', import.meta.url), 'utf8')), find = (o) => (o && typeof o === 'object' ? (o.number === '081-68W-0239' ? o : Object.values(o).map(find).find(Boolean)) : null), ict = find(t);
  assert.equal(C.TASK.title, ict.title); assert.equal(C.TASK.number, ict.number); assert.equal(C.TASK.standards, ict.standards);
  assert.deepEqual(C.MEASURES.map((m) => `${m.title}.`), ict.performanceMeasures);
});
test('clean runs are GO with nothing noted, and in order', () => {
  for (const c of pkg.CASES) { const a = did(c); assert.deepEqual(pkg.allErrors(c, a), [], c.id); assert.ok(S.runGo(verdicts(c, a))); assert.ok(orderReview(C.ORDER, a.order, [], C.ORDER_CODES).every((x) => !x.broke)); assert.deepEqual(sorted(pkg.revealed(c, a)), sorted(c.findings), 'a full visit uncovers every finding'); }
});
test('an empty run fails every measure for every patient', () => { for (const c of pkg.CASES) assert.deepEqual(failed(c, pkg.newAnswers()), ['M1', 'M2', 'M3', 'M4'], c.id); });

const V = visit, talk = (...q) => (c) => ({ talk: without(V(c).talk, ...q) }), exam = (...x) => (c) => ({ exam: without(V(c).exam, ...x) });
const misses = [ // [patients, change, codes, measures that become NO-GO]
  // M1
  ...['howlong', 'pain', 'blood', 'dizzy', 'fever', 'meds'].map((q) => ['ABC', talk(q), ['GI_NOT_ASKED'], ['M1']]),
  ...['count', 'recent', 'bowel'].map((q) => ['A', talk(q), ['GI_RED_FLAG_MISSED'], ['M1']]),
  ...['start', 'appetite', 'injury', 'health', 'testes', 'chest'].map((q) => ['B', talk(q), ['GI_RED_FLAG_MISSED'], ['M1']]),
  ...['keep', 'first', 'neuro', 'history', 'chest'].map((q) => ['C', talk(q), ['GI_RED_FLAG_MISSED'], ['M1']]),
  ['ABC', () => ({ protocol: [['protocol', 'C-7']] }), ['GI_PROTOCOL'], ['M1']],
  ['ABC', exam('rl'), ['GI_BELLY_NOT_CHECKED'], ['M1']],
  ['ABC', exam('steth'), ['GI_BELLY_NOT_CHECKED'], ['M1']],
  ['ABC', exam('bump'), ['GI_BELLY_NOT_CHECKED'], ['M1']],
  ['C', exam('shape'), ['GI_BELLY_NOT_CHECKED'], ['M1']], // abdominal distension is a C-1 red flag
  ['AB', exam('shape'), ['GI_LOOK_NOTED'], []],
  ['ABC', exam('look'), ['GI_LOOK_NOTED'], []],
  ['ABC', (c) => ({ vitals: without(V(c).vitals, 'watch') }), ['GI_NO_VITALS'], ['M1']],
  ['ABC', () => ({ gloves: [] }), ['GI_NO_GLOVES'], []],
  ['BC', talk('allergies'), ['GI_ALLERGY_NOTED'], []],
  // M2
  ['A', talk('allergies'), ['GI_NO_ALLERGY'], ['M2']],
  ['A', talk('salicylate'), ['GI_NO_SALICYLATE'], ['M2']],
  ['A', () => ({ treat: [['treatment', 'loperamide']] }), ['GI_TREATMENT'], ['M2']],
  ['A', (c) => ({ treat: [...V(c).treat, ['treatment', 'loperamide']] }), ['GI_TREATMENT'], ['M2']],
  ['A', () => ({ treat: [['treatment', 'fluids'], ['treatment', 'bismuth']] }), ['GI_TREATMENT'], ['M2']],
  ['A', () => ({ sig: [['sig', 'fast']] }), ['GI_TREATMENT'], ['M2']],
  ['A', (c) => ({ relief: without(V(c).relief, 'black') }), ['GI_RELIEF'], ['M2']],
  ['A', (c) => ({ relief: [...V(c).relief, ['relief', 'aspirin', true]] }), ['GI_RELIEF'], ['M2']],
  ['B', () => ({ treat: [['treatment', 'ibuprofen']] }), ['GI_TREATMENT'], ['M2']],
  ['B', () => ({ relief: each('relief', ['tomorrow']) }), ['GI_RELIEF'], ['M2']],
  ['C', () => ({ treat: [['treatment', 'refer']], sig: [] }), ['GI_TREATMENT'], ['M2']], // no IV for a patient who cannot keep water down
  ['C', () => ({ sig: [] }), ['GI_TREATMENT'], ['M2']],
  ['C', () => ({ relief: each('relief', ['chug']) }), ['GI_RELIEF'], ['M2']],
  ['BC', () => ({ relief: each('relief', ['stay', 'npo']) }), [], []],
  ['ABC', () => ({ recheck: [], interval: [] }), ['GI_NO_RECHECK'], ['M2']],
  ['ABC', () => ({ interval: [['interval', '60']] }), ['GI_INTERVAL'], ['M2']],
  ['ABC', () => ({ interval: [] }), ['GI_INTERVAL'], ['M2']],
  ['A', () => ({ interval: [['interval', '5']] }), ['GI_INTERVAL_5'], []],
  ['BC', () => ({ interval: [['interval', '5']] }), [], []],
  // M3
  ['A', talk('job'), ['GI_JOB_NOTED'], []],
  ['BC', () => ({ disposition: [['disposition', 'aem']] }), ['GI_DISPOSITION'], ['M3']],
  ['A', () => ({ disposition: [['disposition', 'aem']], rtd: [] }), ['GI_SENT_HIGHER'], []], // sending higher is allowed (D33)
  ['A', () => ({ disposition: [['disposition', 'provider']], rtd: [] }), ['GI_SENT_HIGHER'], []],
  ['ABC', () => ({ disposition: [['disposition', 'evac']], rtd: [] }), ['GI_DISPOSITION'], ['M3']],
  ['A', (c) => ({ rtd: without(V(c).rtd, 'nco') }), ['GI_NO_REVIEW'], ['M3']],
  ['A', (c) => ({ rtd: without(V(c).rtd, 'faint') }), ['GI_RTD'], ['M3']],
  ['A', (c) => ({ rtd: [...V(c).rtd, ['activity', 'gloves']] }), ['GI_RTD'], ['M3']],
  // M4
  ['ABC', () => ({ note: [] }), ['GI_DOC_MISSING'], ['M4']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...honest(c, a), dizzy: '' })]] }), ['GI_DOC_MISSING'], ['M4']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...honest(c, a), dizzy: 'none' })]] }), ['GI_DOC_WRONG'], ['M4']],
  ['ABC', (c) => ({ note: [['doc', (a) => ({ ...honest(c, a), findings: ['noblood'] })]] }), ['GI_DOC_WRONG'], ['M4']],
];
for (const [ids, change, want, measures] of misses) for (const id of ids) {
  const c = byId(id), a = did(c, change(c));
  test(`${id}: ${want.join(' + ') || 'nothing noted'} → ${measures.length ? `NO-GO on ${measures}` : 'GO'}`, () => { assert.deepEqual(sorted(codes(c, a)), sorted(want)); assert.deepEqual(failed(c, a), measures); });
}

test('A: the whole assessment comes before the bismuth', () => {
  for (const k of ['protocol', 'exam', 'vitals']) assert.deepEqual([codes(A, moved(A, k, 'sig')), failed(A, moved(A, k, 'sig'))], [['GI_ORDER_TREAT'], ['M2']], k);
  const late = did(A, { talk: without(V(A).talk, 'salicylate', 'allergies'), sig: [['ask', 'salicylate'], ['ask', 'allergies'], ...V(A).sig] });
  assert.deepEqual(pkg.allErrors(A, late).map((e) => [e.code, e.detail]), [['GI_NO_ALLERGY', 'asked after the medicine was given'], ['GI_NO_SALICYLATE', 'asked after the medicine was given']]);
  assert.deepEqual(failed(A, moved(A, ['recheck', 'interval'], 'treat')), ['M2'], 'a recheck before treatment is not a recheck');
  assert.deepEqual(failed(A, moved(A, ['disposition', 'rtd'], 'treat')), ['M3']); assert.deepEqual(failed(A, moved(A, 'note', 'disposition')), ['M4']);
});
test('B and C: treated and referred as soon as a danger sign is found, not before (D27)', () => {
  for (const [c, sign] of [[B, 'pain'], [CC, 'dizzy']]) {
    const v = V(c), early = [...each('ask', ['opener', sign]), ...v.protocol, ...v.gloves, ...v.treat, ...v.sig, ...v.disposition], rest = [...without(v.talk, 'opener', sign), ...v.exam, ...v.vitals, ...v.recheck, ...v.interval, ...v.note];
    assert.deepEqual(codes(c, play(c, [...early, ...rest])), [], c.id);
    const guess = [['ask', 'opener'], ...v.protocol, ...v.gloves, ...v.treat, ...v.sig, ...v.disposition, ['ask', sign]];
    assert.deepEqual(failed(c, play(c, [...guess, ...rest])), ['M2', 'M3'], `${c.id} on a guess`);
  }
});
test('B: IV fluids are noted once, and never stand for the treatment decision', () => {
  // Without a held treatment, sending for the provider is what counts as acting on the red flag, so the recheck follows it (D27).
  const iv = ['treatment', 'fluids'], hold = ['treatment', 'refer'], order = ['talk', 'protocol', 'gloves', 'exam', 'vitals', 'treat', 'disposition', 'recheck', 'interval', 'note'];
  for (const treat of [[iv, hold], [hold, iv], [iv]]) for (const entry of ['refer', 'fluids']) {
    const a = did(B, { treat, note: [['doc', (x) => ({ ...honest(B, x), treatment: entry })]] }, order);
    assert.deepEqual(pkg.allErrors(B, a).map((e) => e.code), ['GI_IV_NOTED'], JSON.stringify([treat, entry])); assert.deepEqual(failed(B, a), []);
  }
  const no = pkg.judge('treatment', 'fluids', B, pkg.newAnswers()); assert.ok(no.graded, 'the end grading notes it, so the pick does not note it twice');
  assert.deepEqual(failed(B, did(B, { treat: [iv] })), ['M2'], 'rechecked before the provider was sent for');
  assert.deepEqual(failed(B, did(B, { treat: [], note: [['doc', (x) => ({ ...honest(B, x), treatment: 'refer' })]] }, order)), [], 'sent to the provider with nothing given counts as held');
});
test('C: holding treatment after the fluids are running does not take them back; a medicine on top is still wrong', () => {
  assert.deepEqual(codes(CC, did(CC, { treat: [['treatment', 'fluids'], ['treatment', 'refer']], note: [['doc', (a) => ({ ...honest(CC, a), treatment: 'fluids' })]] })), []);
  assert.deepEqual(failed(CC, did(CC, { treat: [['treatment', 'fluids'], ['treatment', 'bismuth']] })), ['M2']);
});
test('a wrong treatment fails M2 only: the note may name anything he was really given, and nothing he was not', () => {
  const t = (v) => ['treatment', v], run = (c, treat, entry) => failed(c, did(c, { treat: treat.map(t), note: [['doc', (a) => ({ ...honest(c, a), treatment: entry })]] }));
  for (const [c, treat] of [[A, ['bismuth', 'refer']], [A, ['bismuth', 'loperamide']], [B, ['ibuprofen', 'refer']], [CC, ['fluids', 'bismuth']]]) {
    for (const entry of treat) assert.deepEqual(run(c, treat, entry), ['M2'], `${c.id} ${treat} noted as ${entry}`);
    assert.deepEqual(run(c, treat, 'bisacodyl'), ['M2', 'M4'], `${c.id}: never given`);
  }
  assert.deepEqual(run(CC, ['fluids', 'refer'], 'refer'), ['M4'], 'the IV was running, so "held" is not what happened');
});
test('C: a recheck before the fluids does not count, and starts over once they run', () => {
  const v = V(CC), first = [...v.talk, ...v.protocol, ...v.gloves, ...v.exam, ...v.vitals, ...v.disposition, ...v.recheck, ...v.interval], fluids = [...v.treat, ...v.sig];
  const dry = play(CC, first); assert.equal(pkg.reading(CC, dry, 'cuff', 1), 'BP 94/56'); assert.equal(pkg.nowText(CC, dry), CC.nowUntreated);
  const once = play(CC, [...first, ...fluids, ...v.note]); assert.equal(once.rechecked, false);
  assert.deepEqual(pkg.allErrors(CC, once).map((e) => [e.code, e.detail]), [['GI_NO_RECHECK', 'done before the fluids were started']]);
  const twice = play(CC, [...first, ...fluids, ...v.recheck, ...v.note]); assert.deepEqual(codes(CC, twice), []);
  assert.equal(pkg.reading(CC, twice, 'cuff', 1), 'BP 100/60'); assert.equal(pkg.nowText(CC, twice), CC.now);
  const part = play(CC, [...v.talk, ...v.vitals, ['again', 'cuff'], ['treatment', 'fluids']]); assert.deepEqual(part.retaken, [], 'a half-finished recheck starts over too');
});
test('a reading, once taken, does not change', () => { const a = play(CC, [...V(CC).vitals, ['treatment', 'fluids'], ['again', 'cuff']]), was = pkg.reading(CC, a, 'cuff', 1); play(CC, [['treatment', 'refer']], a); assert.equal(pkg.reading(CC, a, 'cuff', 1), was); });
test('what counts as a danger sign', () => {
  const flag = (c, acts) => pkg.milestones(play(c, acts), c).redFlag;
  assert.equal(flag(B, [['ask', 'fever']]), false, 'he only felt hot'); assert.equal(flag(B, [['belly', 'lu', true]]), false);
  for (const act of [['ask', 'pain'], ['ask', 'start'], ['belly', 'rl', true], ['exam', 'bump', true], ['tool', 'thermo', 'head'], ['tool', 'spo2', 'hand']]) assert.equal(flag(B, [act]), true, act[1]);
  for (const act of [['ask', 'dizzy'], ['ask', 'keep'], ['tool', 'cuff', 'arm'], ['tool', 'spo2', 'hand']]) assert.equal(flag(CC, [act]), true, act[1]);
  assert.equal(flag(A, Object.values(V(A)).flat()), false);
});
test('gloves count only before he is touched; asking and looking are not touching', () => {
  const late = (acts) => pkg.allErrors(A, play(A, acts)).find((e) => e.code === 'GI_NO_GLOVES')?.detail, on = ['tool', 'gloves'];
  for (const act of [['belly', 'ru', true], ['exam', 'steth', true], ['treatment', 'fluids']]) assert.equal(late([act, on]), 'put on after you had touched him', act[1]);
  for (const act of [['exam', 'look', true], ['exam', 'shape', true], ['exam', 'bump', true], ['ask', 'pain']]) assert.equal(pkg.allErrors(A, play(A, [act, on])).some((e) => e.code === 'GI_NO_GLOVES'), false, act[1]);
});
test('a protocol picked before hearing the complaint is noted, never NO-GO', () => assert.deepEqual([codes(A, moved(A, 'protocol', 'talk')), failed(A, moved(A, 'protocol', 'talk'))], [['GI_ORDER_PROTOCOL'], []]));

test('vital signs are normal for A, and abnormal for B and C both times (Pam p. 13)', () => {
  for (const c of pkg.CASES) for (const i of [0, 1, ...(c.id === 'C' ? [2] : [])]) {
    const n = (t, re) => Number(c.readings[t][i].match(re)[1]), [, sys, dia] = c.readings.cuff[i].match(/BP (\d+)\/(\d+)/).map(Number);
    const hr = n('spo2', /HR (\d+)/), temp = n('thermo', /Temp ([\d.]+)/), rr = n('watch', /RR (\d+)/), ox = n('spo2', /SpO2 (\d+)/), at = `${c.id} ${i}`;
    assert.ok(rr > 8 && rr <= 20 && ox >= 93, at);
    if (c.id === 'C') assert.ok(sys <= 100 && dia <= 60 && hr > 90 && temp < 100.4, at); else assert.ok(sys > 100 && sys < 130 && dia > 60 && dia < 80, at);
    if (c.id === 'A') assert.ok(hr >= 60 && hr <= 90 && temp > 97 && temp < 100.4, at); if (c.id === 'B') assert.ok(hr > 90 && temp >= 100.4, at);
  }
});
test('pain: A and C stay below moderate, B is severe (Pam p. 13)', () => assert.deepEqual(pkg.CASES.map((c) => Number(c.answers.pain.match(/(\d+) out of 10/)[1])), [2, 7, 2]));
test('the note offers the readings that were really taken', () => { for (const c of pkg.CASES) { const base = c.vitalsNote.find((v) => v.v === 'base').t; for (const t of C.VITAL_TOOLS) for (const part of c.readings[t][0].replace('Temp ', '').split(', ')) assert.ok(base.includes(part), `${c.id} ${part}`); } });
test('each patient answers every question they can be asked, and the shared lists hold everything they need', () => {
  for (const c of pkg.CASES) {
    const has = (list, v) => pkg.forCase(list, c).some((x) => (x.v ?? x.id) === v);
    assert.deepEqual(sorted(Object.keys(c.answers)), sorted(pkg.forCase(C.QUESTIONS, c).map((q) => q.id)), c.id);
    for (const f of c.findings) assert.ok(has(C.FINDINGS, f), `${c.id} ${f}`);
    for (const x of C.AREAS) assert.ok(c.belly[x.v], `${c.id} ${x.v}`); for (const x of C.EXAM) assert.ok(c.found[x.v], `${c.id} ${x.v}`); assert.ok(c.feel);
    assert.ok(has(C.COMPLAINTS, c.noteComplaint) && has(C.TREATMENTS, c.treatment) && has(C.DISPOSITIONS, c.disposition) && has(C.PROTOCOLS, c.protocol) && (!c.sig || has(C.SIGS, c.sig)) && (!c.activity || has(C.ACTIVITY, c.activity)) && c.intervals.every((v) => has(C.EVERY, v)));
    for (const d of C.DISPOSITIONS) if (d.v !== c.disposition) assert.ok(C.CARE[c.protocol].dispoWhy[d.v], `${c.id} ${d.v}`);
    for (const code of Object.keys(C.CARE[c.protocol].coach)) assert.ok(pkg.ERRORS[code], code);
  }
});
test('every instruction step is done for a correct run, and only then', () => { for (const c of pkg.CASES) { const a = { ...did(c), noteOk: true }; for (const f of C.FLOW) { assert.deepEqual(pkg.remaining(f.id, c, a), [], `${c.id} ${f.id}`); assert.equal(pkg.stepDone(f.id, c, pkg.newAnswers()), false, `${c.id} ${f.id}`); } } });
test('Instruction rejects no right pick, and corrects each wrong one with this patient’s reason', () => {
  for (const c of pkg.CASES) for (const [k, v, x] of Object.values(V(c)).flat()) if (!['doc', 'again'].includes(k)) assert.equal(pkg.judge(k, v, c, pkg.newAnswers(), x), null, `${c.id} ${k} ${v}`);
  const why = (k, v, c, x) => pkg.judge(k, v, c, pkg.newAnswers(), x)?.why;
  assert.match(why('treatment', 'loperamide', A), /talk to the provider/); assert.match(why('treatment', 'fluids', A), /can drink/); assert.match(why('treatment', 'bismuth', B), /red flag/); assert.match(why('treatment', 'refer', CC), /dehydrated/); assert.match(why('treatment', 'bismuth', CC), /fluid/);
  assert.match(pkg.judge('treatment', 'refer', CC, { ...pkg.newAnswers(), given: ['fluids'] }).why, /already running/); assert.match(why('tool', 'fluids', CC, 'head'), /^The IV fluids do not go there/);
  assert.match(why('activity', 'gloves', A), /whole unit/); assert.match(why('disposition', 'aem', CC), /abnormal/); assert.match(why('tool', 'steth', A, 'head'), /does not go there/); assert.equal(why('tool', 'steth', A, 'belly'), undefined);
  for (const [k, v] of [['tool', 'tourniquet'], ['ask', 'sunburn'], ['recheckAsk', 'hand'], ['relief', 'coffee'], ['returnIf', 'never'], ['interval', '60'], ['sig', 'bid7']]) assert.ok(why(k, v, A), v);
});
test('the review speaks about the patient that was seen', () => {
  for (const c of pkg.CASES) { const said = Object.keys(pkg.ERRORS).map((code) => pkg.coachText(code, c)).join(' ') + JSON.stringify(C.CARE[c.protocol]); for (const p of ['C-1', 'C-2', 'C-3'].filter((x) => x !== c.protocol)) assert.ok(!said.includes(p), `${c.id} mentions ${p}`); }
});
test('copy: he, no other ICT, no reviewer wording, no fluid name, amount or rate, no ranitidine to give', () => {
  const text = JSON.stringify(C);
  assert.doesNotMatch(text, /081-68W-(?!0239)|081-000|\bSME\b|verified by|reviewed by|\b(she|her|hers)\b/i); assert.equal(pkg.TASK.verified, false);
  assert.doesNotMatch(text, /saline|lactated|ringer|bolus|\b\d+ ?(mL|L|cc)\/|\b(500|1,?000) ?mL|\bliters?\b/i);
  assert.ok(!C.TREATMENTS.some((t) => /ranitidine/i.test(t.t))); assert.match(C.ADTMC_PAGES[6].note, /ranitidine.*FDA/); assert.ok(C.ADTMC_PAGES[6].both);
});
test('the ADTMC pages: every protocol has its page images, in pamphlet order (D28)', () => {
  assert.deepEqual(C.ADTMC_PAGES.map((x) => [x.v, x.instructions.page, x.algorithm.page]), [1, 2, 3, 4, 5, 6, 7].map((n) => [`C-${n}`, 49 + 2 * n, 50 + 2 * n])); assert.match(C.ADTMC_SOURCE, /MEDCOM Pam 40-7-21/);
  for (const p of C.ADTMC_PAGES) for (const k of ['algorithm', 'instructions']) { const b = readFileSync(new URL(`../engine/src/${p[k].src}`, import.meta.url)); assert.equal(b.toString('latin1', 8, 12), 'WEBP', p[k].src); assert.ok(b.length > 30000, p[k].src); }
});
