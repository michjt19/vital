// score.js — finalize(state): practice GO or NO-GO, each sheet line with its reason, the error log, notes and the record
// fields (SCORE 1 to 7; D38, D39). Pure: no DOM. A training aid: never a Table result.
//
// The run is a practice GO only if it reached handoff, 12a to 12h are all GO, neither harmful error happened, and no
// instructor override was used. Other missed lines are listed and counted but do not change the result (G1).
// This is not the engine's runGo, and nothing is logged with `nogo`.
import { facts, eventFaults, lifeFaults, isBreathingCheck } from './state.js';
import * as P from './physiology.js';
import { clocks } from './clocks.js';
import { IDS, LINES, CODES, NOTES, LANE_NOTES, TEXT, LIMITS, TIMES, EXAM_POINTS, SWEEP_AREAS, RAKE_AREAS, LIMBS, PACK, KETAMINES,
  ANTIBIOTICS, FLUIDS, FLUSHES, LINE3, LINE4_OK, LINE4_SHOCK, LINE5 } from './content.js';

const HARMFUL = ['TL1-X-FLUID', 'TL1-X-NEEDLE', 'TL1-X-NEEDLE-SIDE'];
const AMPLE = ['allergies', 'meds', 'history', 'lastIntake', 'events'];
const has = (list, type, pred = () => true) => list.some((e) => e.type === type && pred(e));
const find = (list, type, pred = () => true) => list.find((e) => e.type === type && pred(e));

// Exam points earned: only checks made after the chest is covered (G4).
function examResult(log, f) {
  const done = new Set();
  if (f.coveredAt != null) for (const e of log) {
    if (e.t < f.coveredAt) continue;
    if (e.type === 'exam') done.add(e.check);
    if (e.type === 'listen') done.add('listen' + e.side);
    if (e.type === 'wrist') done.add('wrist' + e.side);
  }
  const missed = Object.fromEntries(EXAM_POINTS.map(([id, checks]) => [id, checks.filter((c) => !done.has(c))]));
  return { missed, pts: Object.values(missed).filter((m) => !m.length).length };
}

// The casualty card must hold two breathing rates the medic counted, and match what was done.
function cardMatches(log, card) {
  const set = (a) => JSON.stringify([...new Set(a || [])].sort());
  const rates = card.rr || [];
  if (rates.length < LIMITS.cardRates || !rates.every((r) => has(log, 'countBreaths', (e) => e.t === r.at && e.result.value === r.value))) return false;
  const meds = log.filter((e) => e.type === 'med' && e.drug !== 'txa' && !FLUIDS.includes(e.drug) && !FLUSHES.includes(e.drug)).map((e) => e.drug);
  const did = { dressing: has(log, 'dress'), tourniquet: has(log, 'tourniquet'), ns: has(log, 'med', (e) => FLUIDS.includes(e.drug)), lock: has(log, 'access', (e) => e.kind === 'lock'), io: has(log, 'access', (e) => e.kind === 'io') };
  const other = card.other || [], NO_BOX = ['lock', 'io']; // the DD 1380 has no box for a line on its own, so leaving it off is not an error; writing one that is not there is
  if (other.some((k) => !did[k]) || Object.keys(did).some((k) => did[k] && !NO_BOX.includes(k) && !other.includes(k))) return false;
  return set(card.seals) === set(log.filter((e) => e.type === 'seal').map((e) => e.wound))
    && !!card.needle === has(log, 'needleHub') && !!card.txa === has(log, 'med', (e) => e.drug === 'txa') && set(card.meds) === set(meds);
}

// Things left undone, as codes. `extra` holds lines that fail with another line's sentence (10h).
function omissions(log, f, end) {
  const codes = new Set(), extra = {}, miss = (cond, code) => { if (cond) codes.add(code); };
  const sim = P.simulate(log, end);
  const after = (from, type, pred = () => true) => from != null && has(log, type, (e) => e.t >= from && pred(e));
  const breathing = (from) => from != null && log.some((e) => e.t >= from && isBreathingCheck(e));

  // under fire
  miss(!has(log, 'fire') || !has(log, 'corner'), 'TL1-8A');
  miss(f.order == null, 'TL1-8B');
  miss(!has(log, 'security'), 'TL1-8C');
  const setDown = find(log, 'setDown');
  miss(!LIMBS.every((l) => has(log, 'limbCheck', (e) => e.limb === l && (!setDown || e.t <= setDown.t))), 'TL1-8D');
  miss(!setDown, 'TL1-8E');

  // tactical field care. 12c needs both a sweep and an airway check.
  miss(!has(log, 'sweep') || !has(log, 'airway'), 'TL1-12C-MISSING');
  miss(!has(log, 'gloves'), 'TL1-9A');
  miss(!has(log, 'ask', (e) => e.topic === 'complaint'), 'TL1-9B-ASK');
  // Early shock check: mental state and a wrist before the 9f(2) check starts (G3).
  const cut = f.wrists?.from ?? Infinity, wrist = find(log, 'wrist', (e) => e.t < cut), mental = find(log, 'avpu', (e) => e.t < cut);
  miss(!wrist || !mental, 'TL1-9B-SHOCK');
  const unswept = SWEEP_AREAS.filter((a) => !has(log, 'sweep', (e) => e.area === a));
  miss(unswept.includes('torsoBack'), 'TL1-9C-BACK');
  miss(unswept.some((a) => a !== 'torsoBack'), 'TL1-9C');
  miss(!has(log, 'airway'), 'TL1-9D1');
  miss(!has(log, 'position', (e) => e.pos === 'sit' || e.pos === 'comfort'), 'TL1-9D3');
  miss(!['front', 'back'].every((s) => has(log, 'expose', (e) => e.side === s)), 'TL1-9E1');
  for (const w of [1, 2]) {
    const last = log.filter((e) => (e.type === 'seal' || e.type === 'sealOff') && e.wound === w).at(-1);
    miss(!sim.seals[w], 'TL1-9E2-MISSED');
    miss(last?.type === 'seal' && !['feel', 'watch'].every((how) => has(log, 'checkSeal', (e) => e.wound === w && e.how === how && e.t >= last.t)), 'TL1-9E2-CHECK');
  }
  miss(!has(log, 'countBreaths') || !['L', 'R'].every((s) => has(log, 'listen', (e) => e.side === s)) || !has(log, 'oxRead', (e) => e.result.value != null), 'TL1-9E3');
  miss(!RAKE_AREAS.every((a) => has(log, 'rake', (e) => e.area === a)), 'TL1-9E4');
  if (sim.tensionAt != null) {
    miss(!has(log, 'needleHub'), 'TL1-9E5-NONE');
    miss(log.some((e) => e.type === 'needleOut' && !breathing(e.t + 1e-9)), 'TL1-9E5-CHECK');
  }
  miss(!after(Math.min(...[1, 2].map((w) => f.sealAt[w] ?? Infinity)), 'position', (e) => e.pos === 'sit' || e.pos === 'comfort'), 'TL1-9E6');
  miss(!has(log, 'access'), 'TL1-9F2-LOCK');
  miss(!has(log, 'med', (e) => e.drug === 'txa'), 'TL1-9F2-TXA');
  if (!f.wrists) codes.add('TL1-9F2-WRIST').add('TL1-12B').add('TL1-12H');

  const notes = log.filter((e) => e.type === 'notify'), sent = notes.at(-1);
  miss(!sent || sent.line3 !== LINE3 || !LINE4_OK.includes(sent.line4) || sent.line5 !== LINE5, 'TL1-9H');
  miss(log.some((e) => e.result?.shock) && sent?.line4 !== LINE4_SHOCK, 'TL1-9H-SHOCK');
  miss(!sent, 'TL1-12D');
  miss(!breathing(f.coveredAt) || log.some((e) => e.type === 'needleOut' && !breathing(e.t + LIMITS.reassessAfterNeedle)), 'TL1-9I');
  miss(!has(log, 'ask', (e) => e.topic === 'allergies'), 'TL1-9J-ALLERGY');
  miss(!PACK.every((d) => has(log, 'med', (e) => e.drug === d)), 'TL1-9J-PACK');
  miss(!has(log, 'med', (e) => KETAMINES.includes(e.drug)), 'TL1-9J-KET');

  // head to toe. 10c(3) and 10g(3) carry no points: they are looks at what was done there.
  const exam = examResult(log, f);
  const looked = (wound) => after(f.coveredAt, 'inspect', (e) => e.wound === wound) || after(f.coveredAt, 'checkSeal', (e) => e.wound === wound);
  const catheter = !!sim.relief;
  exam.missed['10c(3)'] = [...(looked(1) ? [] : ['front seal']), ...(catheter && !looked('catheter') ? ['catheter'] : [])];
  exam.missed['10g(3)'] = looked(2) ? [] : ['back seal'];
  for (const [id, m] of Object.entries(exam.missed)) miss(m.length, `TL1-${id.slice(0, 3).toUpperCase()}`);
  miss(!has(log, 'dress', (e) => e.where === 'forearm'), 'TL1-10F5');
  if (exam.pts < LIMITS.examNeed) { codes.add('TL1-12E'); extra['10h'] = ['TL1-12E']; }

  // evacuation
  const warm = (step) => has(log, 'warm', (e) => e.step === step);
  const warmed = warm('insulate') && warm('heat') && warm('enclose'), litter = find(log, 'litter');
  miss(!warmed, 'TL1-12F');
  miss(!warmed || !litter, 'TL1-11A');
  const L = litter?.t ?? null;
  miss(!(breathing(L) && [1, 2].every((w) => after(L, 'inspect', (e) => e.wound === w)) && (!catheter || after(L, 'inspect', (e) => e.wound === 'catheter'))
    && ['L', 'R'].every((s) => after(L, 'wrist', (e) => e.side === s))), 'TL1-11B');
  miss(!AMPLE.every((t) => has(log, 'ask', (e) => e.topic === t)), 'TL1-11C-AMPLE');
  miss(!(has(log, 'countBreaths') && has(log, 'countPulse') && has(log, 'oxRead', (e) => e.result.value != null) && has(log, 'avpu') && has(log, 'ask', (e) => e.topic === 'painScore')), 'TL1-11C-VITALS');
  const card = log.filter((e) => e.type === 'card').at(-1);
  miss(!card || !after(card.t, 'attachCard') || !cardMatches(log, card), 'TL1-11C-CARD');
  miss(!has(log, 'mist'), 'TL1-11C-MIST');
  miss(!has(log, 'med', (e) => ANTIBIOTICS.includes(e.drug)), 'TL1-11D');
  miss(!['straps', 'looseEnds'].every((w) => has(log, 'secure', (e) => e.what === w)), 'TL1-11E');
  const strapped = find(log, 'secure', (e) => e.what === 'straps')?.t ?? null;
  miss(!(['talk', 'ask', 'avpu'].some((t) => after(strapped, t)) && breathing(strapped)), 'TL1-11F');
  return { codes, extra, exam };
}

function noteCodes(log, f) {
  const out = new Set(log.flatMap((e) => e.result?.notes || [])), add = (cond, code) => { if (cond) out.add(code); };
  const airway = find(log, 'airway'), cut = f.wrists?.from ?? Infinity;
  const wrist = find(log, 'wrist', (e) => e.t < cut), mental = find(log, 'avpu', (e) => e.t < cut);
  add(airway && wrist && mental && Math.max(wrist.t, mental.t) > airway.t, 'TL1-N-SHOCKLATE');
  log.forEach((e, i) => {
    const prior = log.slice(0, i);
    if (e.type === 'needleHub') add(prior.filter((p) => p.type === 'position').at(-1)?.pos === 'sit', 'TL1-N-SITTING');
    if (e.type === 'access' && e.kind === 'io') add(!prior.some((p) => p.type === 'veinCheck' || (p.type === 'access' && p.kind !== 'io')), 'TL1-N-IO');
    if (e.type === 'med' && e.drug === 'ceftriaxone') add(!e.result.inShock, 'TL1-N-CEFT');
    if (e.type === 'med' && (PACK.includes(e.drug) || KETAMINES.includes(e.drug))) add(f.sign != null && e.t > f.sign && !(f.hub != null && f.hub <= e.t), 'TL1-N-PAIN');
    if (e.type === 'needleOut') add(!log.slice(i + 1).some((p) => p.type === 'notify' || p.type === 'update'), 'TL1-N-LEADER');
    add(['tourniquet', 'collar', 'binder'].includes(e.type), 'TL1-N-EXTRA');
  });
  return [...out];
}

// The review reasons, what made it a NO-GO first: the criteria and the harmful errors. A harmful error shows even when
// its own line is N/A. A sentence already given shows as "Same cause."
function review(lines, harmful, shockFluid) {
  const said = new Set();
  const entry = ([line, code]) => {
    const c = CODES[code], same = said.has(code); said.add(code);
    return { line, code, text: same ? TEXT.sameCause : (shockFluid && c.textShock) || c.text, source: c.source };
  };
  const all = lines.filter((l) => l.verdict === 'NO-GO').flatMap((l) => l.reasons.map((code) => [l.id, code]));
  for (const code of harmful) if (!all.some(([, c]) => c === code)) all.push([CODES[code].line, code]);
  const causes = all.filter(([, code]) => CODES[code].critical).map(entry);
  return { causes, others: all.filter(([, code]) => !CODES[code].critical).map(entry) };
}

export function finalize(state) {
  const log = state.log, f = facts(log), end = f.handoff;
  if (end == null) return { result: null, abandoned: state.ended === 'abandoned' }; // no handoff, no GO or NO-GO
  const left = omissions(log, f, end);
  const codes = new Set([...eventFaults(log, end), ...lifeFaults(log, f, end, true), ...left.codes]);
  const tensionStarted = P.simulate(log, end).tensionAt != null;
  const when = { tension: tensionStarted, noShock: P.simulate(log, end).shockAt == null, hiss: has(log, 'needleOut', (e) => e.result.hissNoRelief) };

  const lines = LINES.map((l) => {
    let reasons = [...new Set([...[...codes].filter((c) => CODES[c].line === l.id), ...(left.extra[l.id] || [])])];
    if (left.exam.missed[l.id]?.length) reasons = [`TL1-${l.id.slice(0, 3).toUpperCase()}`];
    const na = l.na || (l.id === '9e(5)' && !tensionStarted);
    const verdict = na ? 'N/A' : reasons.length ? 'NO-GO' : 'GO';
    return { id: l.id, name: l.name, critical: l.critical, source: l.source, verdict, reasons: verdict === 'NO-GO' ? reasons : [] };
  });

  const gaveKetamine = has(log, 'med', (e) => KETAMINES.includes(e.drug));
  const overrides = log.filter((e) => e.type === 'override').length;
  const harmful = HARMFUL.filter((c) => codes.has(c));
  const go = lines.every((l) => !l.critical || l.verdict === 'GO') && !harmful.length && !overrides;
  const missed = lines.filter((l) => l.verdict === 'NO-GO').length;

  // errorLog: each code once, only for lines that failed, plus the harmful errors.
  const used = [...new Set([...lines.flatMap((l) => l.reasons), ...harmful])];
  const errorLog = used.map((code) => ({ step: CODES[code].line, code, critical: CODES[code].critical })).sort((a, b) => b.critical - a.critical);

  const timers = clocks(f, end);
  const seal = (w) => find(log, 'seal', (e) => e.wound === w && P.sealWorking(e))?.t;
  const marks = Object.fromEntries(Object.entries({ order8b: f.order, cover: find(log, 'setDown')?.t, seal1: seal(1), seal2: seal(2),
    wrists: f.wrists?.at, sign: f.sign, hub: f.hub, needleOut: f.needleOut, handoff: end }).filter(([, v]) => v != null));
  const guideSec = f.guide.reduce((a, g) => a + g.sec, 0);
  const heading = go ? TEXT.go : TEXT.nogo;

  // Missed exam checks fill the "{missed}" gap in the 10a to 10g sentences.
  const r = review(lines, harmful, !!find(log, 'med', (e) => FLUIDS.includes(e.drug))?.result.inShock);
  const examMissed = (line) => Object.entries(left.exam.missed).filter(([id]) => id.startsWith(line.slice(0, 3))).flatMap(([, m]) => m).join(', ');
  for (const x of [...r.causes, ...r.others]) x.text = x.text.replace('{missed}', examMissed(x.line));

  return {
    result: { go, heading, resultLine: `${heading}, ${TEXT.missed(missed)}`, aid: TEXT.aid },
    lines, missed, errorLog, harmful,
    exam: { pts: left.exam.pts, text: TEXT.exam(left.exam.pts) },
    notes: noteCodes(log, f).map((code) => ({ code, ...NOTES[code] })),
    review: { ...r, laneNotes: LANE_NOTES.filter((n) => !n.when || { ...when, ketamine: gaveKetamine, slowPush: has(log, 'med', (e) => e.slow && (e.drug === 'txa' || KETAMINES.includes(e.drug))), exam: has(log, 'exam'), paused: (timers.lane7?.held ?? 0) > 0 }[n.when]).map((n) => n.text) },
    record: { // lane.completed (SCORE 7.2); the caller adds `session`. Nothing typed is in it. No run.* event is written.
      lane: IDS.lane, title: IDS.title, source: 'self', kind: IDS.kind, v: IDS.v, tasks: [], limit: null,
      go, time: end, errors: errorLog.length, overrides, errorLog,
      measures: Object.fromEntries(lines.map((l) => [l.id, l.verdict])), timers,
      exam: { pts: left.exam.pts, of: LIMITS.examOf, need: LIMITS.examNeed }, marks,
      info: { scenario: IDS.scenario, ver: IDS.ver }, guidePausedSec: guideSec,
    },
  };
}
