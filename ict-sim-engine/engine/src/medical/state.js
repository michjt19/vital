// state.js — one medical lane run: newState() and apply(state, action, t). Pure and deterministic: no DOM, no Date, no randomness; the
// input state is never changed. Training aid; supplements hands-on training.
//
// The state is the log of completed actions. Everything else (the patient, the clocks, the score) is worked out from it.
// An action is { type, ...fields }; `done: false` means broken off early: it earns nothing and starts nothing.
//
//   At the door  gloves, look, friend{topic: what|others|job}, approach, impression{pick: sick|well}
//   Checks       avpu, how, airway, countBreaths{sec}, countPulse{sec}, listen{side}, skin, bleeding, bp, oxOn, oxRead, temp, checkGear
//   Talking      ask{topic}, ambulance{urgency: emergency|morning|drive}, provider{say: severe|hives|question}, dismiss
//   Treatment    epi{site, heldSec}, oxygen{device: nrb|cannula, flow, bagFull}, position{pos: flat|sit}, cover, iv{rate},
//                med{drug, dose, unit, route, slow}, stinger, cold
//   Leaving      note{problem, plan, done}, litter, walk, straps, report, handoff
//   The run      guide{sec} (Simulation Guide pause), coach{still} (Instruction only), takeover (20 minutes), abandon
import { ASK, COUNT_SECONDS, CONFUSED, FRIEND, FOUND, PROVIDER, FLAT_OK, SHORT_HOLD, AFTER_DOSE, DIZZY, NOT_HERE, LIMITS, SPEECH } from './content.js';
import * as P from './physiology.js';

export const newState = () => ({ log: [], ended: null });
export const ENDS = { handoff: 'handoff', takeover: 'takeover', abandon: 'abandoned' };

const first = (log, type, pred = () => true) => log.find((e) => e.type === type && pred(e));
// The emergency ambulance: when it was called, and when the crew is at the door.
export const calledAt = (log) => first(log, 'ambulance', (e) => e.urgency === 'emergency')?.t ?? null;
export const crewAt = (log) => { const t = calledAt(log); return t == null ? null : t + LIMITS.crew; };
export const crewHere = (log, t) => { const at = crewAt(log); return at != null && t >= at - 1e-9; };

const NEEDS_CREW = new Set(['litter', 'straps', 'walk', 'report', 'handoff']);

// What a completed action finds. `log` is the run before this action. Returns { result, finding }.
function perform(log, a, t) {
  const v = () => P.vitalsAt(log, t), say = (finding, result = finding) => ({ result, finding }), speaks = (now) => ({ says: now.says, speech: SPEECH[now.speech] });
  switch (a.type) {
    case 'look': return say({ value: FOUND.room });
    case 'friend': { const f = FRIEND.find(([k]) => k === a.topic); if (!f) throw new Error(`medical: no question ${a.topic} for his friend`); return say({ value: f[2] }); }
    case 'countBreaths': case 'countPulse': {
      if (!COUNT_SECONDS.includes(a.sec)) throw new Error(`medical: cannot count for ${a.sec} s`);
      const breaths = a.type === 'countBreaths', n = P.counted(log, t - a.sec, t, breaths ? 'breath' : 'pulse');
      return say({ counted: n, value: (n * 60) / a.sec, rhythm: 'regular', ...(breaths ? {} : { strength: v().strength }) });
    }
    case 'avpu': { const now = v(); return say({ value: now.avpu, ...speaks(now) }); }
    case 'how': return say(speaks(v()));
    case 'airway': { const now = v(); return say({ value: now.airway, ...speaks(now) }); }
    case 'listen': return say({ side: a.side, value: v().sounds });
    case 'skin': return say({ ...v().skin });
    case 'bleeding': return say({ value: FOUND.bleeding });
    case 'bp': { const now = v(); return say({ sys: P.shown(now.sys), dia: P.shown(now.dia) }); }
    case 'oxRead': return say({ value: P.oximeter(log, t) });
    case 'temp': return say({ value: v().temp });
    case 'ask': { const q = ASK.find(([k]) => k === a.topic); if (!q) throw new Error(`medical: no question ${a.topic}`); const now = v(); return now.confused ? say({ topic: a.topic, value: CONFUSED, answered: false }) : say({ topic: a.topic, value: q[3], answered: true, speech: SPEECH[now.speech] }); }
    case 'epi': { const works = P.doseWorks({ ...a }); return { result: { works }, finding: works ? { says: v().confused ? null : AFTER_DOSE } : a.site === 'thigh' ? { value: SHORT_HOLD } : null }; }
    case 'provider': return say({ value: PROVIDER[a.say] });
    case 'position': return a.pos === 'flat' && !v().confused ? say({ says: FLAT_OK }) : { result: {}, finding: null };
    case 'checkGear': { const ox = P.care(log, t).oxygen; return say({ value: !ox ? FOUND.noMask : ox.device !== 'nrb' ? FOUND.prongs : P.highFlow(ox) ? FOUND.equipment : FOUND.lowFlow }); }
    case 'dismiss': case 'walk': return say({ says: DIZZY });
    default: return { result: {}, finding: null };
  }
}

export function apply(state, action, t) {
  const last = state.log.at(-1), same = (findings = []) => ({ state, findings });
  if (!Number.isFinite(t) || t < (last?.t ?? 0)) throw new Error(`medical: action out of order at ${t}`);
  if (state.ended || action.done === false) return same();
  if (NEEDS_CREW.has(action.type) && !crewHere(state.log, t)) return same([{ t, type: action.type, value: NOT_HERE, notYet: true }]);
  const a = structuredClone(action), { result, finding } = perform(state.log, a, t);
  return { state: { log: [...state.log, { ...a, t, result }], ended: ENDS[a.type] || null }, findings: finding ? [{ t, type: a.type, ...finding }] : [] };
}
