// medical_unit.mjs — medical lane 1: the patient (MODEL section 4), the rules and the scoring (SCORE).
// Run: node ict-sim-engine/tests/medical_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';

const P = await import('../engine/src/medical/physiology.js');
const S = await import('../engine/src/medical/state.js');
const F = await import('../engine/src/medical/score.js');
const C = await import('../engine/src/medical/content.js');
const R = await import('../engine/src/medical/report.js');

const tests = [], test = (name, fn) => tests.push([name, fn]);
function run(rows) { let state = S.newState(); const seen = []; for (const [t, type, f] of [...rows].sort((a, b) => a[0] - b[0])) { const r = S.apply(state, { type, ...f }, t); state = r.state; seen.push(...r.findings); } return { state, log: state.log, seen }; }
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: got ${a}, want ${b}`);
const epi = (t, f = {}) => [t, 'epi', { site: 'thigh', heldSec: 3, ...f }];
const NUMS = ['rr', 'spo2', 'hr', 'sys', 'dia'], worse = { rr: 1, hr: 1, spo2: -1, sys: -1, dia: -1 };

// The run the coach teaches, at a pace a medic could keep. `edit` changes it.
const GOOD = [
  [5, 'gloves'], [10, 'look'], [15, 'friend', { topic: 'what' }], [20, 'friend', { topic: 'others' }], [25, 'friend', { topic: 'job' }], [28, 'approach'], [32, 'impression', { pick: 'sick' }], [36, 'ask', { topic: 'complaint' }],
  [42, 'avpu'], [50, 'airway'], [70, 'countBreaths', { sec: 15 }], [80, 'listen', { side: 'L' }], [85, 'listen', { side: 'R' }], [92, 'ask', { topic: 'allergies' }], epi(115), [125, 'position', { pos: 'flat' }], [145, 'oxygen', { device: 'nrb', flow: 15, bagFull: true }],
  [152, 'skin'], [172, 'countPulse', { sec: 15 }], [178, 'bleeding'], [185, 'cover'], [200, 'ambulance', { urgency: 'emergency' }], [215, 'provider', { say: 'severe' }],
  ...['events', 'signs', 'onset', 'provocation', 'quality', 'region', 'severity', 'time', 'interventions', 'meds', 'history', 'lastIntake'].map((topic, i) => [225 + i * 5, 'ask', { topic }]),
  [320, 'bp'], [325, 'oxOn'], [337, 'oxRead'], [350, 'temp'], [400, 'iv', { rate: 'tko' }], [415, 'med', { drug: 'diphenhydramine', dose: 50, unit: 'mg', route: 'IV', slow: true }], [422, 'stinger'], [428, 'cold'],
  [432, 'how'], [436, 'avpu'], [440, 'airway'], [456, 'countBreaths', { sec: 15 }], epi(470), [490, 'checkGear'], [600, 'how'], [606, 'avpu'], [610, 'airway'], [626, 'countBreaths', { sec: 15 }], [632, 'listen', { side: 'L' }], [636, 'listen', { side: 'R' }], [652, 'countPulse', { sec: 15 }], [656, 'skin'], [680, 'bp'], [685, 'oxRead'],
  [720, 'note', { problem: 'severe', plan: 'er', done: ['epi1', 'epi2', 'oxygen', 'flat', 'iv', 'dph', 'stinger'] }], [735, 'litter'], [745, 'straps'], [770, 'report'], [775, 'handoff'],
];
const without = (...types) => GOOD.filter(([, type, f]) => !types.some((x) => (typeof x === 'string' ? x === type : x(type, f || {}))));
const score = (rows) => F.finalize(run(rows).state), codes = (rows) => score(rows).errorLog.map((e) => e.code);

// ---------- the patient ----------
test('no treatment: R0 to R3 on time, and he stays at R3', () => {
  for (const [id, at] of C.STARTS) { const v = P.vitalsAt([], at); assert.equal(v.id, id); for (const k of NUMS) near(v[k], C.VITALS[id][k], `${id} ${k}`); }
  assert.deepEqual(P.vitalsAt([], 3000), { ...P.vitalsAt([], 720), body: 3000 });
  near(P.vitalsAt([], 90).rr, 26, 'half way to R1'); near(P.shockAt([], 1000), 480, 'shock starts'); assert.equal(P.shockAt([], 400), null);
});
test('a correct first dose at any second never makes a number worse, and always gets him to P1', () => {
  for (let at = 0; at <= 900; at += 7) { const { log } = run([epi(at)]); let was = P.vitalsAt(log, at); for (let t = at; t <= at + 700; t += 5) { const v = P.vitalsAt(log, t); for (const k of NUMS) assert.ok((v[k] - was[k]) * worse[k] <= 1e-6, `dose at ${at}, ${k} at ${t}`); was = v; } assert.equal(was.id, 'P1'); for (const k of NUMS) near(was[k], C.VITALS.P1[k], k); }
});
test('without a second dose P1 never ends; a second one after 5 minutes gets him to P2 and never makes him worse', () => {
  assert.equal(P.vitalsAt(run([epi(60)]).log, 5000).id, 'P1');
  const { log } = run([epi(60), epi(400)]); let was = P.vitalsAt(log, 400); for (let t = 400; t < 800; t += 3) { const v = P.vitalsAt(log, t); for (const k of NUMS) assert.ok((v[k] - was[k]) * worse[k] <= 1e-6, `${k} at ${t}`); was = v; } assert.equal(was.id, 'P2'); for (const k of NUMS) near(was[k], C.VITALS.P2[k], k);
});
test('an early second dose does not help sooner', () => { const a = run([epi(60), epi(100)]).log, b = run([epi(60), epi(360)]).log; for (let t = 360; t < 700; t += 10) assert.deepEqual(P.vitalsAt(a, t), P.vitalsAt(b, t)); });
test('a dose in the wrong place, or let go early, does nothing', () => { for (const f of [{ site: 'arm' }, { site: 'hand' }, { heldSec: 1 }]) { const { log } = run([epi(60, f)]); assert.equal(log[0].result.works, false); assert.equal(P.vitalsAt(log, 800).id, 'R3'); } });
test('oxygen, diphenhydramine, albuterol, fluid and lying down never stop the reaction', () => {
  const { log } = run([[10, 'oxygen', { device: 'nrb', flow: 15 }], [11, 'position', { pos: 'flat' }], [12, 'iv', { rate: 'tko' }], [13, 'med', { drug: 'diphenhydramine', dose: 50, unit: 'mg', route: 'IV', slow: true }], [14, 'med', { drug: 'albuterol', route: 'IN' }], [15, 'cover']]), v = P.vitalsAt(log, 800), bare = P.vitalsAt([], 800);
  assert.equal(v.id, 'R3'); assert.equal(v.rr, bare.rr); assert.equal(v.hr, bare.hr); near(v.spo2, bare.spo2 + 5, 'oxygen'); near(v.sys, bare.sys + 6, 'lying flat');
});
test('oxygen: 10 liters or more by non-rebreather is what counts, and it never reads over 99', () => {
  const at = (rows, t) => P.vitalsAt(run(rows).log, t).spo2 - P.vitalsAt([], t).spo2; near(at([[0, 'oxygen', { device: 'nrb', flow: 10 }]], 60), 5, '10 liters'); near(at([[0, 'oxygen', { device: 'nrb', flow: 6 }]], 60), 1, '6 liters'); near(at([[0, 'oxygen', { device: 'cannula', flow: 15 }]], 60), 1, 'cannula');
  assert.equal(P.vitalsAt(run([epi(0), [1, 'oxygen', { device: 'nrb', flow: 15 }], epi(320)]).log, 900).spo2, 99);
});
test('sitting him up again takes back what lying flat gave', () => { const { log } = run([[10, 'position', { pos: 'flat' }], [100, 'position', { pos: 'sit' }]]); near(P.vitalsAt(log, 90).sys - P.vitalsAt([], 90).sys, 6, 'flat'); near(P.vitalsAt(log, 150).sys - P.vitalsAt([], 150).sys, 0, 'sat up'); });
test('breaths counted match the rate, and the same actions always give the same patient', () => {
  const { log } = run([epi(100), epi(420)]); near(P.counted(log, 700, 760), 18, 'a minute at P2'); near(P.simulate([], 180).breath, (24 + 28) / 2 * 3, 'three minutes from R0 to R1');
  let sum = 0; for (let t = 0; t < 700; t += 0.05) sum += P.vitalsAt(log, t + 0.025).rr * 0.05 / 60; assert.ok(Math.abs(sum - P.simulate(log, 700).breath) < 0.02); assert.deepEqual(P.vitalsAt(log, 333), P.vitalsAt(structuredClone(log), 333));
});
test('Instruction: his body stands still while the coach holds it, and runs when the film cuts ahead', () => {
  const { log } = run([[0, 'coach', { still: true }], epi(200), [400, 'coach', { still: false }], [700, 'coach', { still: true }]]); assert.equal(P.vitalsAt(log, 199).rr, 24); assert.equal(P.vitalsAt(log, 399).rr, 24); assert.equal(P.vitalsAt(log, 700).id, 'P1'); assert.equal(P.vitalsAt(log, 5000).id, 'P1'); assert.equal(P.shockAt(log, 5000), null); near(P.simulate(log, 60).breath, 24, 'he still breathes');
});
test('the oximeter needs 10 seconds, and shows what is true then', () => { const { log } = run([[50, 'oxOn']]); assert.equal(P.oximeter(log, 55), null); assert.equal(P.oximeter(log, 60), P.shown(P.vitalsAt(log, 60).spo2)); assert.equal(P.oximeter([], 60), null); });

// ---------- the rules ----------
test('nothing changes the state that was passed in; time never runs backwards; nothing happens after the end', () => {
  const a = run(GOOD).state, copy = structuredClone(a); assert.equal(S.apply(a, { type: 'gloves' }, 800).state, a); assert.deepEqual(a, copy); assert.equal(a.ended, 'handoff'); assert.throws(() => S.apply(run([[10, 'gloves']]).state, { type: 'look' }, 5)); assert.equal(S.apply(S.newState(), { type: 'gloves', done: false }, 1).state.log.length, 0);
});
test('the crew arrives 6 minutes after the emergency call, and not after any other call', () => {
  const s = run([[10, 'ambulance', { urgency: 'morning' }], [20, 'ambulance', { urgency: 'emergency' }]]).state; assert.equal(S.crewAt(s.log), 380); for (const type of ['litter', 'straps', 'walk', 'report', 'handoff']) { const r = S.apply(s, { type }, 379); assert.equal(r.state, s); assert.ok(r.findings[0].notYet); } assert.equal(S.apply(s, { type: 'litter' }, 380).state.log.length, 3);
});
test('he cannot answer once he is confused, and that question does not count', () => { const { log } = run([[800, 'ask', { topic: 'meds' }]]); assert.equal(log[0].result.answered, false); assert.equal(log[0].result.value, C.CONFUSED); });

// ---------- the score ----------
test('the coached run is a practice GO with no step missed', () => { const r = score(GOOD); assert.deepEqual(r.errorLog, []); assert.equal(r.result.resultLine, 'Practice GO, 0 steps missed'); assert.equal(r.record.time, 775); assert.ok(r.lines.every((l) => l.verdict === 'GO')); assert.deepEqual(r.notes, []); });
test('every line on DA 7741 has a line here, and every code names real lines', async () => {
  const sheet = JSON.parse((await import('node:fs')).readFileSync(new URL('../engine/docs/doctrine-2026/grade-sheets.json', import.meta.url), 'utf8')).sheets[0], ids = sheet.sections.flatMap((s) => s.items.flatMap((i) => (i.sub ? i.sub.map((x) => x.id) : [i.id]))).concat(sheet.criticalCriteria.map((c) => c.id));
  const mine = C.LINES.map((l) => l.id); assert.deepEqual(ids.filter((i) => !mine.includes(i)), []); assert.deepEqual(mine.filter((i) => !ids.includes(i)), ['iv', 'dph', 'std15']); for (const [code, c] of Object.entries(C.CODES)) { for (const l of c.lines) assert.ok(mine.includes(l), `${code} ${l}`); assert.equal(c.critical, /^11/.test(c.lines[0]), code); }
  for (const l of mine) assert.ok(Object.values(C.CODES).some((c) => c.lines.includes(l)), `nothing can miss line ${l}`);
});
const ONE = [ // leaving out one thing, and the one code it costs
  ['ML1-11B', 'gloves'], ['ML1-6D', (t, f) => t === 'friend' && f.topic === 'others'], ['ML1-7A', 'impression'], ['ML1-7C3', (t, f) => t === 'listen' && f.side === 'L'], ['ML1-11D', 'oxygen'], ['ML1-7D', 'skin'], ['ML1-7F', 'bleeding'], ['ML1-7G-FLAT', 'position'], ['ML1-7I-CALL', 'provider'],
  ['ML1-7I-IV', 'iv'], ['ML1-7I-DPH', 'med'], ['ML1-9F', 'temp'], ['ML1-10B', 'how'], ['ML1-10C-CHECK', 'checkGear'], ['ML1-10E', 'note'], ['ML1-10F', 'straps'], ['ML1-10G', 'report'], ...C.ASK.filter(([t]) => !C.PRIMARY_ASK.includes(t)).map(([topic, line]) => [`ML1-${line.toUpperCase()}`, (t, f) => t === 'ask' && f.topic === topic])];
test('one thing left out costs one step', () => { for (const [code, what] of ONE) { let rows = without(what); const n = rows.find(([, t]) => t === 'note'); if (n) rows = rows.map((r) => (r === n ? [n[0], 'note', { ...n[2], done: F.treated(run(rows.filter(([t]) => t < n[0])).log) }] : r)); assert.deepEqual(codes(rows).filter((c) => !(code === 'ML1-11D' && c === 'ML1-11G')), [code]); } });
test('no oxygen leaves the threats untreated, so the history after it is out of order too', () => assert.ok(codes(without('oxygen')).includes('ML1-11G')));
const fails = (rows, code, others = null) => { const r = score(rows), got = r.errorLog.map((e) => e.code); assert.ok(got.includes(code), `${code} not in ${got}`); assert.equal(r.result.go, !got.some((c) => C.CODES[c].critical)); if (others) assert.deepEqual(got.sort(), [code, ...others].sort()); };
test('critical: scene, breathing, epinephrine, late, order, dangerous things', () => {
  fails(without('look'), 'ML1-11C', []); fails([...without('look'), [30, 'look']], 'ML1-11C', []); fails(without('countBreaths', 'listen'), 'ML1-11E'); fails(without('countBreaths'), 'ML1-7C1'); fails(without('epi'), 'ML1-11F-EPI'); fails(without('ambulance', 'litter', 'straps', 'report', 'handoff').concat([[1200, 'takeover']]), 'ML1-11A');
  const late = GOOD.map(([t, ...x]) => [t >= 92 ? t + 400 : t, ...x]); fails(late, 'ML1-11F-LATE'); fails([...GOOD, [33, 'ask', { topic: 'onset' }], [34, 'ask', { topic: 'severity' }]], 'ML1-11G', []); assert.deepEqual(codes([...GOOD, [33, 'ask', { topic: 'signs' }], [34, 'ask', { topic: 'meds' }], [35, 'ask', { topic: 'interventions' }]]), []); /* how he recognizes it, and what comes before a medicine */ assert.deepEqual(codes([...GOOD, [33, 'ask', { topic: 'onset' }]]), []); // one stray question is let go
  fails([...GOOD, [300, 'dismiss']], 'ML1-11H-GO', []); fails([...without('litter', 'straps'), [735, 'walk']], 'ML1-11H-WALK', []); fails([...GOOD, epi(110, { site: 'hand' })], 'ML1-11H-SITE', []); fails([...without('med'), [100, 'med', { drug: 'diphenhydramine', dose: 25, unit: 'mg', route: 'PO' }]], 'ML1-11H-PILL', []);
});
test('counted: gloves late, called late, called him well, allergies late, second dose, slow finish', () => {
  fails([...without('gloves'), [60, 'gloves']], 'ML1-6A', []); fails([...without('ambulance'), [330, 'ambulance', { urgency: 'emergency' }]], 'ML1-7H', []); fails(GOOD.map((r) => (r[1] === 'impression' ? [32, 'impression', { pick: 'well' }] : r)), 'ML1-7A-WELL', []); fails([...without((t, f) => t === 'ask' && f.topic === 'allergies'), [250, 'ask', { topic: 'allergies' }]], 'ML1-8I', []);
  const note = (rows, done) => rows.map((r) => (r[1] === 'note' ? [r[0], 'note', { ...r[2], done }] : r)); fails(note(GOOD.filter((r) => !(r[1] === 'epi' && r[0] === 470)), ['epi1', 'oxygen', 'flat', 'iv', 'dph', 'stinger']), 'ML1-10C-SECOND', []); fails(GOOD.map((r) => (r[1] === 'epi' && r[0] === 470 ? epi(300) : r)), 'ML1-10C-EARLY', []);
  fails(GOOD.map(([t, ...x]) => [t > 700 ? t + 200 : t, ...x]), 'ML1-STD15', []); fails([...without('med'), [105, 'med', { drug: 'diphenhydramine', dose: 50, unit: 'mg', route: 'IV', slow: true }]], 'ML1-7I-ORDER', []); fails(GOOD.map((r) => (r[1] === 'med' ? [r[0], 'med', { ...r[2], slow: false }] : r)), 'ML1-7I-DPH', []); fails(GOOD.map((r) => (r[1] === 'note' ? [r[0], 'note', { ...r[2], plan: 'duty' }] : r)), 'ML1-10E', []);
});
test('an injector let go early still counts as trying for 11g, and a pill after it is not the first treatment', () => {
  const got = codes(without('epi').concat([epi(115, { heldSec: 1 })])); assert.ok(got.includes('ML1-11F-EPI') && !got.includes('ML1-11G')); const pill = codes([...without('med', 'epi'), epi(115, { heldSec: 1 }), [130, 'med', { drug: 'diphenhydramine', dose: 25, unit: 'mg', route: 'PO' }], epi(140), epi(470)]); assert.ok(!pill.includes('ML1-11H-PILL') && pill.includes('ML1-7I-DPH'));
});
test('no pen left: the second dose is not counted against the medic', () => { const rows = GOOD.filter((r) => !(r[1] === 'epi' && r[0] === 470)).concat([epi(100, { heldSec: 1 }), epi(105, { site: 'arm' })]); assert.ok(!codes(rows).includes('ML1-10C-SECOND')); });
test('after a second dose his breathing and pulse are counted again', () => { const rows = GOOD.filter((r) => !(r[1] === 'countPulse' && r[0] === 652)).concat([[466, 'countPulse', { sec: 15 }]]); assert.deepEqual(codes(rows), ['ML1-10C-AGAIN']); });
test('first dose in shock: diphenhydramine is not asked for', () => { const late = without('med').map(([t, ...x]) => [t >= 92 ? t + 400 : t, ...x]); assert.ok(!codes(late).includes('ML1-7I-DPH')); });
test('exactly on a limit passes', () => { const at = (t) => codes([...without('ambulance'), [t, 'ambulance', { urgency: 'emergency' }]]); assert.ok(!at(300).includes('ML1-7H')); assert.ok(at(300.1).includes('ML1-7H')); });
test('a run left early has no result; a run taken over at 20 minutes has one', () => { assert.equal(F.finalize(run([[5, 'gloves'], [9, 'abandon']]).state).result, null); const r = score([[5, 'gloves'], [1200, 'takeover']]); assert.equal(r.result.go, false); assert.equal(r.record.timers.lane15.done, false); });
test('breathing listened to but never counted is a missed step, not a critical one; a set without a pulse or a breathing rate is not a full set', () => {
  assert.equal(score(without('countBreaths')).result.go, true); for (const what of ['countBreaths', 'countPulse', 'bp', 'temp']) assert.equal(score(without(what)).lines.find((l) => l.id === '9a').verdict, 'NO-GO', what);
});
test('lying down only for the litter does not count as treating for shock, and the note may say it or not', () => {
  const rows = (done) => [...without('position'), [734, 'position', { pos: 'flat', litter: true }]].map((r) => (r[1] === 'note' ? [734.5, 'note', { ...r[2], done }] : r)), did = ['epi1', 'epi2', 'oxygen', 'iv', 'dph', 'stinger']; assert.deepEqual(codes(rows(did)), ['ML1-7G-FLAT']); assert.deepEqual(codes(rows([...did, 'flat'])), ['ML1-7G-FLAT']);
});
test('checking the mask says what is really on him', () => { const at = (f) => run([...(f ? [[10, 'oxygen', f]] : []), [20, 'checkGear']]).log.at(-1).result.value, F1 = C.FOUND; assert.equal(at(null), F1.noMask); assert.equal(at({ device: 'cannula', flow: 15 }), F1.prongs); assert.equal(at({ device: 'nrb', flow: 6 }), F1.lowFlow); assert.equal(at({ device: 'nrb', flow: 10 }), F1.equipment); });
test('a third dose is noted; the oxygen note needs oxygen; a takeover is scored as it stands', () => {
  const r = score([...GOOD, epi(500)]); assert.deepEqual(r.errorLog, []); assert.deepEqual(r.notes.map((n) => n.code), ['ML1-N-THIRD']); const said = (x) => x.review.laneNotes.some((t) => t.startsWith('With oxygen on')); assert.ok(said(r) && !said(score(without('oxygen'))));
  const t = score([...without('handoff'), [1200, 'takeover']]); assert.equal(t.result.go, true); assert.deepEqual(t.errorLog.map((e) => e.code), ['ML1-STD15']);
});
test('every source shown to the medic is spelled out in full', async () => {
  const V = await import('../engine/src/medical/review.js'), text = (await import('node:fs')).readFileSync(new URL('../engine/src/medical/coach-steps.js', import.meta.url), 'utf8'), all = [...Object.values(C.CODES).map((c) => c.source), ...[...text.matchAll(/src: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])];
  assert.ok(all.length > 60); for (const s of all) for (const x of V.cite(s)) assert.ok(/^(DA 7741|TE&O 081-|ADTMC \(MEDCOM|EpiPen label|JTS CPG ID|Resuscitation Council|VITAL design choice)/.test(x), `${s}: ${x}`);
});
test('the review page shows no short source names, on a clean run and on a bad one', async () => {
  const V = await import('../engine/src/medical/review.js'); for (const [i, rows] of [GOOD, without('cover', 'stinger', 'countBreaths'), [...GOOD, epi(105, { heldSec: 1 }), epi(500), [130, 'oxygen', { device: 'nrb', flow: 6 }]], [[5, 'gloves'], [1200, 'takeover']]].entries()) {
    const f = score(rows), session = `s${i}`; V.keep(session, f); const html = V.medicalReview({ ...f.record, ...f.result, title: 'Medical lane 1', errorLog: f.errorLog, measures: Object.fromEntries(f.lines.map((l) => [l.id, l.verdict])), errors: f.errorLog.length, session });
    assert.ok(html.includes('Good to know')); assert.ok(!/TEO\d|CPG81|undefined|\(Label|\(D\d/.test(html), html.match(/.{60}(?:TEO\d|CPG81|undefined|\(Label|\(D\d).{40}/s)?.[0]);
  }
});
test('notes never cost a step', () => { const r = score([...GOOD, [40, 'cold'], [95, 'med', { drug: 'albuterol', route: 'IN' }], epi(105, { heldSec: 1 }), [130, 'oxygen', { device: 'nrb', flow: 6 }]].map((x) => (x[1] === 'note' ? [x[0], 'note', { ...x[2], done: [...x[2].done, 'albuterol'] }] : x))); assert.deepEqual(r.errorLog, []); assert.deepEqual(r.notes.map((n) => n.code).sort(), ['ML1-N-ALBUTEROL', 'ML1-N-COMFORT', 'ML1-N-FLOW', 'ML1-N-WASTED']); });
test('the report says only what this medic found and did', () => { assert.equal(R.clock(0), '1910'); assert.equal(R.clock(775), '1922'); const only = (topic, type) => R.report(run([[5, type, { topic }]]).log)[0][2]; assert.ok(only('what', 'friend').startsWith('Bee sting on a run') && !only('what', 'friend').includes('fifteen')); assert.ok(only('events', 'ask').includes('fifteen minutes')); const full = R.report(run(GOOD).log.filter((e) => e.t < 770)).map((p) => p[2]).join(' | '); for (const x of ['Bee sting', 'hives, swollen lips, wheezing', 'breathing 24 at 1911', 'now', 'lying flat since 1912', 'epinephrine 0.3 milligrams, outer thigh', 'IV line', 'diphenhydramine 50 mg IV']) assert.ok(full.includes(x), `${x} not in: ${full}`); const none = R.report([]).map((p) => p[2]).join(' | '); assert.ok(none.includes('nothing given') && none.includes('no numbers') && !none.includes('hives')); });

let bad = 0; for (const [name, fn] of tests) { try { await fn(); console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '\n    ', e.message); } }
console.log(bad ? `${bad} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(bad ? 1 : 0);
