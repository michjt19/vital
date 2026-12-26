// score.js — finalize(state): practice GO or NO-GO for a medical lane, each sheet line, the reasons, notes and the record (SCORE; D42).
// Pure: no DOM. A training aid: never a Table result.
//
// NO-GO only for a critical line, 11a to 11h. Every other mistake is counted once, however many lines of the sheet it leaves undone.
import { ENDS, calledAt } from './state.js';
import * as P from './physiology.js';
import { overLimit } from '../engine/scoring.js';
import { IDS, LINES, CODES, NOTES, LANE_NOTES, TEXT, LIMITS, ASK, PRIMARY_ASK, NEVER_SITES, DPH, PENS, HISTORY_FREE } from './content.js';

const all = (log, type, ok = () => true) => log.filter((e) => e.type === type && ok(e)), has = (log, type, ok) => all(log, type, ok).length > 0;
const tOf = (log, type, ok) => all(log, type, ok)[0]?.t ?? null, before = (a, b) => a != null && (b == null || a <= b);
// What counts as touching him, and as a step of the history or focused exam (11g).
const TOUCH = new Set(['airway', 'listen', 'skin', 'countPulse', 'epi', 'oxygen', 'position', 'bp', 'oxOn', 'temp', 'iv', 'med', 'stinger', 'cold', 'cover']);
const secondary = (e) => (e.type === 'ask' && !HISTORY_FREE.includes(e.topic)) || e.type === 'bp' || e.type === 'temp';
const isMed = (e) => e.type === 'epi' || e.type === 'med';
export const dphRight = (e) => e.dose === DPH.dose && e.unit === DPH.unit && e.route === DPH.route && e.slow === true;

// The moments the scoring turns on.
export function facts(log) {
  const d = P.doses(log), high = tOf(log, 'oxygen', P.highFlow), abc = [['airway'], ['countBreaths', 'listen'], ['countPulse', 'skin']].map((ways) => ways.map((k) => tOf(log, k)).filter((t) => t != null).sort((x, y) => x - y)[0] ?? null); // each is checked by the first of its ways, as at 10a
  // For 11g only, an injector pushed into the thigh counts as treating the threat even if it was let go early; whether it worked is 11f's.
  const ready = [...abc, tOf(log, 'epi', (e) => e.site === 'thigh'), high], safe = ready.includes(null) ? null : Math.max(...ready); // ABC checked and the threats treated
  return { d, one: d.one?.t ?? null, two: d.two?.t ?? null, high, safe, called: calledAt(log), history: log.find(secondary)?.t ?? null, end: log.find((e) => e.type === 'handoff' || e.type === 'takeover')?.t ?? null };
}
// What the note has to say was done.
const laid = (e) => e.pos === 'flat' && !e.litter; // the medic laid him flat; going onto the litter does not count
export function treated(log) {
  const f = facts(log), did = { epi1: f.one != null, epi2: f.two != null, oxygen: has(log, 'oxygen', (e) => e.device === 'nrb'), flat: has(log, 'position', laid), iv: has(log, 'iv'), dph: has(log, 'med', (e) => e.drug === 'diphenhydramine'), albuterol: has(log, 'med', (e) => e.drug === 'albuterol'), stinger: has(log, 'stinger') };
  return Object.keys(did).filter((k) => did[k]);
}
// Laid down only for the litter: "laid flat" on the note is neither right nor wrong.
export function noteRight(log, n) { const did = treated(log), either = !did.includes('flat') && has(log, 'position', (e) => e.pos === 'flat'), done = [...new Set(n.done || [])].filter((k) => !(either && k === 'flat')); return n.problem === 'severe' && n.plan === 'er' && JSON.stringify(done.sort()) === JSON.stringify(did.sort()); }

// Every mistake in the run, as codes.
export function faults(log, end) {
  const out = new Set(), add = (cond, code) => { if (cond) out.add(code); }, f = facts(log), { d, one, two } = f;
  const touch = log.find((e) => TOUCH.has(e.type))?.t ?? null, gloves = tOf(log, 'gloves'), look = tOf(log, 'look'), approach = tOf(log, 'approach');
  // 6 Scene size-up
  add(gloves == null, 'ML1-11B'); add(gloves != null && touch != null && gloves > touch, 'ML1-6A');
  add(look == null || (approach != null && approach < look), 'ML1-11C');
  add(!has(log, 'ask', (e) => e.topic === 'complaint' || e.topic === 'events') && !has(log, 'friend', (e) => e.topic === 'what'), 'ML1-6C');
  add(!has(log, 'friend', (e) => e.topic === 'others'), 'ML1-6D');
  const helped = [tOf(log, 'friend', (e) => e.topic === 'job'), f.called].filter((t) => t != null); add(!helped.length || !before(Math.min(...helped), f.history), 'ML1-6E');
  // 7 Primary
  const seen = all(log, 'impression')[0]; add(!seen || !before(seen.t, f.history), 'ML1-7A'); add(seen?.pick === 'well', 'ML1-7A-WELL');
  add(!has(log, 'avpu'), 'ML1-7B1'); add(!has(log, 'airway'), 'ML1-7B2'); { const counted = has(log, 'countBreaths'), heard = has(log, 'listen'); add(!counted && !heard, 'ML1-11E'); add(!counted && heard, 'ML1-7C1');
    add((counted || heard) && !['L', 'R'].every((s) => has(log, 'listen', (e) => e.side === s)), 'ML1-7C3'); }
  add(f.high == null, 'ML1-11D');
  add(!has(log, 'skin'), 'ML1-7D'); add(!has(log, 'countPulse'), 'ML1-7E'); add(!has(log, 'bleeding'), 'ML1-7F');
  add(!P.care(log, end).flat || !has(log, 'position', laid), 'ML1-7G-FLAT');
  const never = f.called == null || overLimit(f.called, LIMITS.total); add(never, 'ML1-11A'); add(!never && overLimit(f.called, LIMITS.transport), 'ML1-7H');
  add(!has(log, 'provider', (e) => e.say === 'severe'), 'ML1-7I-CALL'); add(!has(log, 'iv'), 'ML1-7I-IV');
  const dph = all(log, 'med', (e) => e.drug === 'diphenhydramine'), pill = has(dph, 'med', (e) => e.route === 'PO' && !before(tOf(log, 'epi'), e.t)), shocked = one != null && d.b1 >= LIMITS.shock - 1e-9; // by mouth before any injector: the first treatment
  add(!pill && (dph.length ? dph.length !== 1 || !dph.every(dphRight) : !shocked), 'ML1-7I-DPH'); add(!pill && dph.some((e) => one == null || e.t < one), 'ML1-7I-ORDER');
  // 8 History
  for (const [topic, line] of ASK) { if (PRIMARY_ASK.includes(topic)) continue; add(!has(log, 'ask', (e) => e.topic === topic && e.result.answered), `ML1-${line.toUpperCase()}`); }
  const allergies = tOf(log, 'ask', (e) => e.topic === 'allergies'), med = log.find(isMed)?.t ?? null; add(allergies == null || !before(allergies, med), 'ML1-8I');
  add(!has(log, 'ask', (e) => e.topic === 'events') && !has(log, 'friend', (e) => e.topic === 'what'), 'ML1-8M');
  // 9 Vital signs
  const read = (l) => all(l, 'oxRead', (e) => e.result.value != null); add(!has(log, 'bp'), 'ML1-9B'); add(!read(log).length, 'ML1-9D'); add(!has(log, 'temp'), 'ML1-9F');
  // 11f, and 10: after the first correct dose
  if (one == null) add(true, 'ML1-11F-EPI');
  else {
    add(d.b1 >= LIMITS.shock - 1e-9, 'ML1-11F-LATE'); const later = log.filter((e) => e.t > one || (e.t === one && log.indexOf(e) > log.indexOf(d.one)));
    add(!(has(later, 'avpu') && has(later, 'airway') && (has(later, 'countBreaths') || has(later, 'listen')) && (has(later, 'countPulse') || has(later, 'skin'))), 'ML1-10A');
    add(!has(later, 'how'), 'ML1-10B'); add(!has(later, 'checkGear'), 'ML1-10C-CHECK');
    const waited = P.bodyAt(log, end) - d.b1; add(two == null && waited >= 300 - 1e-9 && all(log, 'epi').length < PENS, 'ML1-10C-SECOND'); add(two != null && P.bodyAt(log, two) - d.b1 < 300 - 1e-9, 'ML1-10C-EARLY');
    add(!(['countBreaths', 'countPulse', 'bp'].every((k) => all(log, k).length > 1 && has(later, k)) && read(log).length > 1 && read(later).length), 'ML1-10D');
    add(two != null && !out.has('ML1-10D') && !(has(log, 'countBreaths', (e) => e.t > two) && has(log, 'countPulse', (e) => e.t > two)), 'ML1-10C-AGAIN');
  }
  // 10e to 10g, the clock, and the dangerous things
  const n = all(log, 'note').at(-1); add(!n || !noteRight(log.slice(0, log.indexOf(n)), n), 'ML1-10E');
  add(!has(log, 'walk') && !(has(log, 'litter') && has(log, 'straps')), 'ML1-10F'); add(!has(log, 'report'), 'ML1-10G'); add(overLimit(end, LIMITS.total), 'ML1-STD15');
  const stray = new Set(log.filter((e) => secondary(e) && (f.safe == null || e.t < f.safe)).map((e) => e.topic || e.type)); add(stray.size >= LIMITS.stray, 'ML1-11G');
  add(has(log, 'dismiss'), 'ML1-11H-GO'); add(has(log, 'walk'), 'ML1-11H-WALK');
  add(has(log, 'epi', (e) => NEVER_SITES.includes(e.site)), 'ML1-11H-SITE'); add(pill, 'ML1-11H-PILL');
  return out;
}

function noteCodes(log, f) {
  const out = [], add = (cond, code) => { if (cond) out.push(code); }, early = (e) => f.safe == null || e.t < f.safe;
  add(has(log, 'med', (e) => e.drug === 'albuterol'), 'ML1-N-ALBUTEROL'); add(log.some((e) => (['stinger', 'cold'].includes(e.type) || (e.type === 'med' && e.drug === 'hydrocortisone')) && early(e)), 'ML1-N-COMFORT');
  add(!has(log, 'stinger'), 'ML1-N-STINGER'); add(!has(log, 'cover'), 'ML1-N-WARM'); add(has(log, 'med', (e) => e.drug === 'diphenhydramine' && P.vitalsAt(log, e.t).inShock), 'ML1-N-DPH-BP'); add(f.one != null && has(log, 'epi', (e) => !P.doseWorks(e)), 'ML1-N-WASTED'); add(all(log, 'epi', P.doseWorks).length > 2, 'ML1-N-THIRD'); add(f.high != null && has(log, 'oxygen', (e) => e.device === 'nrb' && !P.highFlow(e)), 'ML1-N-FLOW');
  return out;
}

const timer = (at, end, limit) => { const active = at ?? end; return { active: +active.toFixed(1), paused: 0, limit, over: overLimit(active, limit), done: at != null }; };

export function finalize(state) {
  const log = state.log, f = facts(log), end = f.end;
  if (end == null) return { result: null, abandoned: state.ended === ENDS.abandon }; // not handed over, no GO or NO-GO
  const codes = [...faults(log, end)], overrides = all(log, 'override').length, critical = codes.filter((c) => CODES[c].critical), go = !critical.length && !overrides;
  const lines = LINES.map((l) => { const reasons = codes.filter((c) => CODES[c].lines.includes(l.id)); return { ...l, verdict: reasons.length ? 'NO-GO' : 'GO', reasons }; });
  const rank = (c) => LINES.findIndex((l) => l.id === CODES[c].lines[0]), errorLog = codes.map((code) => ({ step: CODES[code].lines[0], code, critical: CODES[code].critical })).sort((a, b) => b.critical - a.critical || rank(a.code) - rank(b.code));
  const when = { dose: f.one != null, oxygen: f.high != null, slowPush: has(log, 'med', (e) => e.drug === 'diphenhydramine' && e.slow) }, missed = codes.length, heading = go ? TEXT.go : TEXT.nogo;
  const paused = +all(log, 'guide').reduce((a, e) => a + e.sec, 0).toFixed(1), taken = state.ended !== ENDS.takeover;
  return {
    result: { go, heading, resultLine: `${heading}, ${TEXT.missed(missed)}`, aid: TEXT.aid }, lines, missed, errorLog,
    notes: noteCodes(log, f).map((code) => ({ code, ...NOTES[code] })),
    review: { causes: errorLog.filter((e) => e.critical).map((e) => e.code), others: errorLog.filter((e) => !e.critical).map((e) => e.code), laneNotes: LANE_NOTES.filter((n) => !n.when || when[n.when]).map((n) => n.text) },
    record: {
      lane: IDS.lane, title: IDS.title, source: 'self', kind: IDS.kind, v: IDS.v, tasks: [], limit: null, go, time: end, errors: codes.length, overrides, errorLog,
      measures: Object.fromEntries(lines.map((l) => [l.id, l.verdict])), timers: { transport5: timer(f.called, end, LIMITS.transport), lane15: { ...timer(end, end, LIMITS.total), done: taken } },
      marks: Object.fromEntries(Object.entries({ epi1: f.one, epi2: f.two, oxygen: f.high, called: f.called, end }).filter(([, t]) => t != null)), info: { scenario: IDS.scenario, ver: IDS.ver }, guidePausedSec: paused,
    },
  };
}
