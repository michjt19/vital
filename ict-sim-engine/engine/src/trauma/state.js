// state.js — one trauma lane run: newState() and apply(state, action, t). Pure and deterministic: no DOM, no Date, no
// randomness; the input state is never changed. Training aid; supplements hands-on training.
//
// The state is the log of completed actions. Everything else (the casualty, the clocks, the score) is worked out from it.
// An action is { type, ...fields }; `done: false` means broken off early: it earns nothing and starts nothing (MODEL 4).
//
//   Under fire   fire, corner, order (step 8b), security, approach, limbCheck{limb}, setDown
//   Hands on     gloves, sweep{area}, ask{topic}, talk, avpu, recordAvpu, airway, position{pos}, expose{side},
//                seal{wound, wiped, offCm, pressed, onExhale}, sealOff{wound}, checkSeal{wound, how}, burp{wound}, rake{area}
//   Checks       countBreaths{sec}, countPulse{sec}, wrist{side}, listen{side}, oxOn, oxRead, look, skin, inspect{wound}, exam{check}
//   Treatment    cleanSite{side, site: AAL5|MCL2|other}, needleHub{side, site, offCm, medial, gauge, lengthIn, newUnit, overTopOfRib, straight, toHub},
//                needleOut{catheterLeft}, catheterOut, access{kind: lock|iv|io, startedAt?}, veinCheck,
//                med{drug, dose, unit, route, overMin, slow, startedAt?}, disarm, dress{where}, tourniquet, collar, binder
//   Evacuation   notify{line3, line4, line5}, update, warm{step: insulate|heat|enclose, overCloth}, litter,
//                secure{what: straps|looseEnds}, card{rr:[{at, value}], seals, needle, txa, meds}, attachCard, mist
//   Run          guide{sec} (Simulation Guide time), override, handoff, abandon
//   Instruction  coach{still} (his clocks stand still or run; never in an Evaluation log, never scored)
import * as P from './physiology.js';
import { deadline7 } from './clocks.js';
import { LIMITS, TIMES, DOSES, PACK, KETAMINES, ANTIBIOTICS, PILL_ANTIBIOTICS, FLUIDS, FLUSHES, SPEECH, SPEECH_REASON, COUNT_SECONDS,
  SWEEP_FOUND, EXPOSE_FOUND, EXAM_FOUND, WOUND_FOUND, AIRWAY_FOUND, HISTORY, HANDS_FACE, RIGHT_SOUNDS, SEAL_STATE, SAY, GEOMETRY } from './content.js';

export const newState = () => ({ log: [], ended: null });

const first = (log, type, pred = () => true) => log.find((e) => e.type === type && pred(e));
const all = (log, type, pred = () => true) => log.filter((e) => e.type === type && pred(e));
const tOf = (e) => (e ? e.t : null);
const WOUNDS = [1, 2];
// Actions in which the medic touches him (G9: the clocks start at first touch if step 8b is never given).
const TOUCH = new Set(['approach', 'setDown', 'sweep', 'wrist', 'countPulse', 'listen', 'airway', 'position', 'expose', 'seal', 'sealOff', 'checkSeal', 'burp', 'rake', 'exam', 'needleHub', 'access', 'med', 'dress', 'warm']);
const CHEST_CARE = new Set(['expose', 'seal', 'sealOff', 'burp', 'rake', 'needleHub', 'listen']);
export const BREATHING = new Set(['countBreaths', 'listen', 'oxRead']);
export const isBreathingCheck = (e) => BREATHING.has(e.type) && (e.type !== 'oxRead' || e.result.value != null);

// Is this dose and route one the guidelines list? (content.js DOSES)
export function doseOk(a) {
  return (DOSES[a.drug] || []).some((d) => d.unit === a.unit && d.routes.includes(a.route)
    && (d.dose != null ? a.dose === d.dose : a.dose >= d.min && a.dose <= d.max)
    && (!d.slow || a.slow === true) && (!d.minOverMin || a.overMin >= d.minOverMin));
}
const isCirculation = (e) => e.type === 'access' || (e.type === 'med' && (e.drug === 'txa' || FLUIDS.includes(e.drug)));
const isMed = (e) => e.type === 'med' && !FLUSHES.includes(e.drug);

// ---------- what has happened so far ----------
export function facts(log) {
  const sealAt = Object.fromEntries(WOUNDS.map((w) => [w, tOf(first(log, 'seal', (e) => e.wound === w))]));
  const sealedTimes = WOUNDS.map((w) => sealAt[w]).filter((t) => t != null);
  const approach = tOf(log.find((e) => TOUCH.has(e.type)));
  const sign = tOf(log.find((e) => e.result?.sign));
  const hubE = sign == null ? null : first(log, 'needleHub', (e) => e.t >= sign && e.result.placed);
  const outE = hubE ? first(log, 'needleOut', (e) => log.indexOf(e) > log.indexOf(hubE)) : null;
  const f = {
    order: tOf(first(log, 'order')), approach, sign, hub: tOf(hubE), needleOut: tOf(outE),
    handoff: tOf(first(log, 'handoff')), sealAt,
    coveredAt: sealedTimes.length ? Math.max(...sealedTimes) : null,       // chest covered: every wound he sealed has had its first seal
    bothAt: sealedTimes.length === 2 ? Math.max(...sealedTimes) : null,    // both wounds have had a seal
    guide: all(log, 'guide').map((e) => ({ t: e.t, sec: e.sec })),
  };
  f.start = f.order ?? approach;
  // Both wrists after `from`.
  const pair = (from, ok) => {
    if (from == null) return null;
    const side = (s) => first(log, 'wrist', (e) => e.side === s && e.t >= from && ok(e));
    const l = side('L'), r = side('R');
    return l && r ? { from: Math.min(l.t, r.t), at: Math.max(l.t, r.t) } : null;
  };
  f.wrists = pair(f.coveredAt, () => true);                       // the 9f(2) check
  // Stops the 7 minutes: felt with both wounds sealed, and not between the first sign and the needle (G8).
  const beforeNeedle = (e) => f.sign != null && e.t > f.sign && (f.needleOut == null || e.t < f.needleOut);
  f.stop7 = pair(f.bothAt, (e) => e.result.bothSealed && !beforeNeedle(e))?.at ?? null;
  return f;
}

// Life-threat and time faults. `final` = judged at handoff, where anything still undone counts.
export function lifeFaults(log, f, now, final = false) {
  const out = new Set(), m = { ...f, start: f.start ?? (final ? now : null) };
  if (m.start != null) {
    const dl = deadline7(m);
    if (final || now > dl) {
      const s = P.simulate(log, Math.min(dl, now));
      if (!(s.seals[1] && s.seals[2])) out.add('TL1-12A-SEAL');
      else if (f.stop7 == null || f.stop7 > dl) out.add('TL1-12A-7MIN');
    }
    if (now - m.start > LIMITS.total) out.add('TL1-12G');
  }
  if (f.sign != null && (f.hub == null ? final || now - f.sign > LIMITS.needle : f.hub - f.sign > LIMITS.needle)) out.add('TL1-12A-NDC');
  const s = P.simulate(log, now);
  if (s.shockAt != null && (f.sign == null || f.sign > s.shockAt)) out.add('TL1-12A-SHOCK');
  if (final && !s.relief && s.x >= TIMES.tension) out.add('TL1-12A-HANDOFF');
  if (final && !out.has('TL1-12A-SEAL') && !(s.seals[1] && s.seals[2])) out.add('TL1-12A-LOST'); // both must still work at handoff
  return out;
}

// Things done wrong (not things left undone). Used live (apply's misses) and at handoff (score.js).
export function eventFaults(log, now) {
  const out = new Set(), f = facts(log), add = (cond, code) => { if (cond) out.add(code); };
  const early = (a, b) => a != null && (b == null || a < b); // a happened before b did
  const fire = tOf(first(log, 'fire')), corner = tOf(first(log, 'corner')), security = tOf(first(log, 'security'));
  const gloves = tOf(first(log, 'gloves')), sweep = tOf(first(log, 'sweep')), airway = tOf(first(log, 'airway')), setDown = tOf(first(log, 'setDown'));
  if (f.approach != null) {
    add(fire == null || fire > f.approach || corner == null || corner > f.approach, 'TL1-8A');
    add(security == null || security > f.approach, 'TL1-8C');
    add(f.order != null && f.order > f.approach, 'TL1-8B');
  }
  add(log.some((e) => CHEST_CARE.has(e.type) && early(e.t, setDown)), 'TL1-8E');
  add(sweep != null && !(gloves != null && gloves <= sweep), 'TL1-9A');
  // 12c order, judged only when both happened (D24)
  const firstSeal = f.coveredAt == null ? null : Math.min(...WOUNDS.map((w) => f.sealAt[w]).filter((t) => t != null));
  add(airway != null && sweep != null && sweep > airway, 'TL1-12C-AIR');
  add(airway != null && firstSeal != null && airway > firstSeal, 'TL1-12C-AIR');
  for (const e of log.filter(isCirculation)) {
    const began = e.startedAt ?? e.t;
    add(f.bothAt != null && began < f.bothAt, 'TL1-12C-OPEN');
    if (f.sign != null && began > f.sign && !(f.hub != null && f.hub <= began)) add(all(log, 'needleOut', (n) => n.result.leftNoRelief && n.t > f.sign && n.t <= began).length < 2, 'TL1-12C-TENSION');
  }
  // 9e(2): the seal now on each wound
  for (const w of WOUNDS) {
    const a = all(log, 'seal', (e) => e.wound === w).at(-1); if (!a) continue;
    add(!a.wiped, 'TL1-9E2-WIPE'); add(P.sealShort(a), 'TL1-9E2-EDGE'); add(a.onExhale === false, 'TL1-9E2-BREATH');
  }
  // 9e(5): only when tension started; every needle used counts
  if (P.simulate(log, now).tensionAt != null) {
    const hubs = all(log, 'needleHub');
    hubs.forEach((h, i) => {
      const since = i ? log.indexOf(hubs[i - 1]) : -1, x = P.needleFaults(h);
      add(!log.slice(since + 1, log.indexOf(h)).some((e) => e.type === 'cleanSite' && (e.site == null || e.site === h.site) && (e.side == null || e.side === h.side)), 'TL1-9E5-CLEAN'); // cleaned where this needle went in
      add(x.site, 'TL1-9E5-SITE'); add(x.unit, 'TL1-9E5-UNIT'); add(x.angle, 'TL1-9E5-ANGLE');
    });
    if (hubs.length) add(!log.slice(0, log.indexOf(hubs[0])).some((e) => (e.type === 'burp' || e.type === 'sealOff') && e.result.started), 'TL1-9E5-BURP');
    for (const n of all(log, 'needleOut')) {
      if (n.result.held != null) add(n.result.held < GEOMETRY.holdMinSec || n.result.held > GEOMETRY.holdMaxSec, 'TL1-9E5-HOLD');
      add(n.catheterLeft === false, 'TL1-9E5-CATH');
    }
  }
  // medicines
  const allergies = tOf(first(log, 'ask', (e) => e.topic === 'allergies')), rec = tOf(first(log, 'recordAvpu')), disarm = tOf(first(log, 'disarm'));
  const meds = log.filter(isMed);
  meds.forEach((e, i) => {
    add(allergies == null || allergies > e.t, 'TL1-9J-ALLERGY');
    const repeat = (group) => meds.slice(0, i).some((p) => group(p.drug) && e.t - p.t < LIMITS.analgesicRepeat);
    if (FLUIDS.includes(e.drug)) out.add('TL1-X-FLUID');
    if (e.drug === 'txa') add(!doseOk(e), 'TL1-9F2-TXA');
    if (PACK.includes(e.drug)) add(!doseOk(e) || repeat((d) => d === e.drug), 'TL1-9J-PACK');
    if (KETAMINES.includes(e.drug)) {
      add(!doseOk(e) || repeat((d) => KETAMINES.includes(d)), 'TL1-9J-KET');
      add(rec == null || rec > e.t || disarm == null || disarm > e.t, 'TL1-9J-SAFE');
    }
    if (ANTIBIOTICS.includes(e.drug)) add(!doseOk(e) || (PILL_ANTIBIOTICS.includes(e.drug) && e.result.inShock), 'TL1-11D');
  });
  for (const e of all(log, 'needleHub')) for (const code of e.result.errors) out.add(code);
  add(log.some((e) => e.type === 'warm' && e.step === 'heat' && e.overCloth === false), 'TL1-11A-SKIN');
  return out;
}

// ---------- one action ----------
const reply = (v) => ({ speech: v.speech, says: v.says, sign: v.tension && v.confused, shock: v.confused, speechReason: SPEECH_REASON.includes(v.speech) });

// Is any check's LATEST completed result a TCCC §5a(1) finding? A needle that works clears them all.
function findingInHand(log) {
  const latest = {};
  for (const e of log) {
    const r = e.result;
    if (e.type === 'needleOut' && r.worked) for (const k of Object.keys(latest)) delete latest[k];
    else if (e.type === 'countBreaths') latest.breaths = r.value > LIMITS.signRate;
    else if (e.type === 'listen' && e.side === 'L') latest.sounds = r.value !== 'present';
    else if (e.type === 'oxRead' && r.value != null) latest.spo2 = r.value < LIMITS.signSpo2;
    else if (e.type === 'wrist') latest.pulse = r.value === 'weak';
    else if (r.speech) latest.reply = r.speechReason || r.shock;
  }
  return Object.values(latest).some(Boolean);
}
// The right side is only noted when an earlier left needle gave no relief AND a check completed after that needle still
// shows a finding (§5a(4)(2)).
function rightSideAllowed(log) {
  const failed = log.map((e) => e.type === 'needleOut' && !!e.result.leftNoRelief).lastIndexOf(true);
  return failed >= 0 && findingInHand(log.slice(failed + 1));
}
// The two harmful needle errors fail the run (SCORE 5.1). With a finding but no tension it is only noted (5.2).
function judgeNeedle(log, a, v) {
  const errors = [], notes = [];
  // Right side or medial to the nipple line. Medial is an error on either side.
  if (a.medial) errors.push('TL1-X-NEEDLE-SIDE');
  else if (a.side !== GEOMETRY.side) {
    if (rightSideAllowed(log)) notes.push('TL1-N-RIGHT'); else errors.push('TL1-X-NEEDLE-SIDE');
  }
  if (!findingInHand(log)) errors.unshift('TL1-X-NEEDLE');
  else if (!v.tension) notes.push(v.sealed < 2 ? 'TL1-N-OPEN' : 'TL1-N-EARLY');
  return { errors, notes };
}

// What a completed action finds. `log` is the run before this action. Returns { result, finding }.
function perform(log, a, t) {
  const v = () => P.vitalsAt(log, t);
  const say = (finding, result = finding) => ({ result, finding });
  switch (a.type) {
    case 'countBreaths': case 'countPulse': {
      if (!COUNT_SECONDS.includes(a.sec)) throw new Error(`trauma: cannot count for ${a.sec} s`);
      const breaths = a.type === 'countBreaths', n = P.counted(log, t - a.sec, t, breaths ? 'breath' : 'pulse'), value = (n * 60) / a.sec;
      if (!breaths) return say({ counted: n, value });
      const now = v(), sign = now.tension && now.rr > LIMITS.signRate && (P.vitalsAt(log, t - a.sec).tension || value > LIMITS.signRate);
      return say({ counted: n, value }, { counted: n, value, sign });
    }
    case 'wrist': { const now = v(), weak = now.strength === 'weak';
      return say({ side: a.side, value: now.strength }, { value: now.strength, sign: now.tension && weak, shock: weak, bothSealed: now.sealed === 2 }); }
    case 'listen': { const now = v(), value = a.side === 'L' ? now.leftSounds : RIGHT_SOUNDS;
      return say({ side: a.side, value }, { value, sign: now.tension && value !== 'present' }); }
    case 'oxRead': { const value = P.oximeter(log, t, tOf(all(log, 'oxOn').at(-1)));
      return say({ value }, { value, sign: value != null && v().tension && value < LIMITS.signSpo2 }); }
    case 'avpu': { const now = v(), r = reply(now); return say({ value: now.avpu, says: now.says }, { ...r, value: now.avpu }); }
    case 'talk': { const r = reply(v()); return say({ says: r.says, speech: SPEECH[r.speech].text }, r); }
    case 'ask': { const now = v(), r = reply(now);
      const answer = a.topic === 'painScore' ? P.painAt(log, t) : a.topic === 'complaint' ? now.says : HISTORY[a.topic];
      return say({ topic: a.topic, value: answer, speech: SPEECH[r.speech].text }, { ...r, value: answer }); }
    case 'look': { const now = v(); return say({ rate: now.rr, depth: now.depth }); }
    case 'skin': return say({ covered: v().skin, handsAndFace: HANDS_FACE });
    case 'inspect': case 'checkSeal': {
      if (a.wound === 'catheter') { const s = P.simulate(log, t); return say({ value: s.relief ? SEAL_STATE.in : SEAL_STATE.out }); }
      const last = log.filter((e) => (e.type === 'seal' || e.type === 'sealOff') && e.wound === a.wound).at(-1);
      let value = SEAL_STATE.open;
      if (last?.type === 'seal') value = P.sealWorking(last) ? SEAL_STATE.working
        : !last.wiped ? (t >= last.t + TIMES.sealLift ? SEAL_STATE.lifting : SEAL_STATE.working) : SEAL_STATE.bubbling;
      return say({ wound: a.wound, value });
    }
    case 'sweep': return say({ area: a.area, value: SWEEP_FOUND[a.area] || 'No blood' });
    case 'expose': return say({ side: a.side, value: EXPOSE_FOUND[a.side] });
    case 'exam': { // chest and back: what is there now, sealed, open or still under his clothes
      const w = { chest: 1, backLook: 2, backFeel: 2 }[a.check];
      if (w) return say({ check: a.check, value: WOUND_FOUND[all(log, 'seal').concat(all(log, 'sealOff')).filter((e) => e.wound === w).sort((x, y) => x.t - y.t).at(-1)?.type === 'seal' ? 'sealed' : all(log, 'expose').some((e) => e.side === (w === 1 ? 'front' : 'back')) ? 'open' : 'covered'] });
      return say({ check: a.check, value: EXAM_FOUND[a.check] || (/^legPulse/.test(a.check) ? (v().strength === 'strong' ? 'Strong' : 'Weak') : /^(pupil|(arm|leg)(Move|Sense))/.test(a.check) ? 'Normal' : 'Nothing found') }); } // "nothing found" would read as no pulse
    case 'airway': { const r = reply(v()); return say({ value: AIRWAY_FOUND }, r); }
    case 'burp': return { result: { started: P.simulate(log, t).tensionAt != null }, finding: { value: SAY.noRush } };
    case 'sealOff': return { result: { started: P.simulate(log, t).tensionAt != null }, finding: null };
    case 'needleHub': {
      const before = v(), after = P.simulate([...log, { ...a, t }], t), f = P.needleFaults(a);
      const placed = !f.site && !f.unit && !f.angle && a.site !== P.simulate(log, t).lastFail;
      return { result: { placed, hiss: !!after.needle.good, ...judgeNeedle(log, a, before) }, finding: after.needle.good ? { value: SAY.hiss } : null };
    }
    case 'needleOut': {
      const was = P.simulate(log, t).needle, after = P.simulate([...log, { ...a, t }], t), worked = !!after.relief && Math.abs(after.relief.out - t) < 1e-6; // the model steps to t in parts, so its own time can differ in the last digit
      const left = log.filter((e) => e.type === 'needleHub').at(-1)?.side === GEOMETRY.side;
      return { result: { held: was ? t - was.hubAt : null, worked, leftNoRelief: !!was && left && !worked, hissNoRelief: !!was?.good && !worked }, finding: null };
    }
    case 'med': return { result: { inShock: v().inShock }, finding: null };
    default: return { result: {}, finding: null };
  }
}

const same = (state) => ({ state, findings: [], misses: [] });

export function apply(state, action, t) {
  const last = state.log.at(-1);
  if (!Number.isFinite(t) || t < (last?.t ?? 0)) throw new Error(`trauma: action out of order at ${t}`);
  if (state.ended || action.done === false) return same(state);
  // With both wounds sealed the litter team is not there until 3 minutes after tension starts. A wound open: always offered.
  if (action.type === 'handoff') {
    const s = P.simulate(state.log, t);
    if (s.seals[1] && s.seals[2] && (s.tensionAt == null || t < s.tensionAt + TIMES.handoffAfterTension)) return { state, findings: [{ t, type: 'handoff', value: SAY.notYet }], misses: [] };
  }
  const a = structuredClone(action), { result, finding } = perform(state.log, a, t);
  const log = [...state.log, { ...a, t, result }];
  const next = { log, ended: a.type === 'handoff' ? 'handoff' : a.type === 'abandon' ? 'abandoned' : null };
  const codes = (l, now) => new Set([...eventFaults(l, now), ...lifeFaults(l, facts(l), now)]);
  const before = codes(state.log, last?.t ?? 0);
  return { state: next, findings: finding ? [{ t, type: a.type, ...finding }] : [], misses: [...codes(log, t)].filter((c) => !before.has(c)) };
}
