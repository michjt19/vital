// physiology.js — medical lane 1: the patient's true state at run time t, worked out from the log of what was done (MODEL 1 to 3). Pure: no DOM,
// no randomness, no frame time. Every number comes from content.js. Training aid; supplements hands-on training.
//
// The reaction runs on his body's own clock, b. It is the run clock, except in Instruction, where it stands still while the medic reads
// ({ type: 'coach', still } in the log, as in the trauma lane). An Evaluation log never has one.
//   before a dose     b picks the row (STARTS)
//   first dose        from there he moves to P1 and stays
//   second dose       5 minutes or more after the first, he moves to P2 and stays
import { VITALS, WORDS, STARTS, RESPONSE as R, EFFECT, LIMITS, COUNT_EPS, TEMP_F } from './content.js';

const EPS = 1e-9, NUMS = ['rr', 'spo2', 'hr', 'sys', 'dia'], clamp = (x) => Math.min(1, Math.max(0, x));
const between = (a, b, f) => Object.fromEntries(NUMS.map((k) => [k, a[k] + (b[k] - a[k]) * clamp(f)]));
export const shown = (n) => Math.floor(n + 0.5 + COUNT_EPS); // half rounds up; only for what is shown

// A dose that counts: the outer thigh, held 3 seconds after the click (Label). A tenth of a second is let go for the pointer [SIM].
export const doseWorks = (e) => e.type === 'epi' && e.site === 'thigh' && e.heldSec >= LIMITS.holdSec - 0.1;
export const highFlow = (e) => e.device === 'nrb' && e.flow >= LIMITS.flow;

// ---------- his body's clock ----------
// Stretches of run time up to t: [from, to, running].
function stretches(log, t) {
  const out = []; let at = 0, still = false;
  for (const e of log) { if (e.t > t + EPS) break; if (e.type !== 'coach') continue; if (e.t > at) out.push([at, e.t, !still]); at = Math.max(at, e.t); still = !!e.still; }
  if (t > at) out.push([at, t, !still]); return out;
}
export const bodyAt = (log, t) => stretches(log, t).reduce((a, [f, to, on]) => a + (on ? to - f : 0), 0);

// ---------- the doses ----------
export function doses(log, t = Infinity) {
  const good = log.filter((e) => e.t <= t + EPS && doseWorks(e)), one = good[0] || null, two = good[1] || null;
  const b1 = one ? bodyAt(log, one.t) : null, b2 = two ? Math.max(bodyAt(log, two.t), b1 + R.second) : null; // an early second dose does not help sooner
  return { one, two, b1, b2 };
}
const rowAt = (x) => { let i = 0; while (i < STARTS.length - 1 && x >= STARTS[i + 1][1] - EPS) i++; return i; };
function untreated(x) { const i = rowAt(x), [id, from] = STARTS[i], next = STARTS[i + 1]; return { id, ...WORDS[id], ...(next ? between(VITALS[id], VITALS[next[0]], (x - from) / (next[1] - from)) : VITALS[id]) }; }
// How the reaction stands at body time b.
function reaction(b, d) {
  if (d.b1 == null || b < d.b1 - EPS) return untreated(b);
  const was = untreated(d.b1), late = d.b1 >= LIMITS.shock - EPS, r = b - d.b1, full = late ? R.betterLate : R.better;
  const one = { ...was, ...between(was, VITALS.P1, (r - R.hold) / (full - R.hold)) };
  if (r >= (late ? R.wordsLate : R.words) - EPS) Object.assign(one, WORDS.P1, { id: 'P1' });
  if (d.b2 == null || b < d.b2 - EPS) return one;
  const r2 = b - d.b2, two = { ...one, ...between(one, VITALS.P2, (r2 - R.second0) / (R.second1 - R.second0)) };
  if (r2 >= R.secondWords - EPS) Object.assign(two, WORDS.P2, { id: 'P2' });
  return two;
}

// ---------- what else is on him ----------
const since = (list, ok) => { let t = null; for (const e of list) t = ok(e) ? t ?? e.t : null; return t; }; // when the present unbroken run of ok() began
export function care(log, t) {
  const upTo = log.filter((e) => e.t <= t + EPS), of = (type) => upTo.filter((e) => e.type === type), ox = of('oxygen'), pos = of('position');
  return { oxygen: ox.at(-1) || null, highSince: since(ox, highFlow), flatSince: since(pos, (e) => e.pos === 'flat'), flat: pos.at(-1)?.pos === 'flat', oxOn: of('oxOn').at(-1)?.t ?? null };
}
// True values and findings at run time t (never shown to the medic unless a check asks).
export function vitalsAt(log, t) {
  const d = doses(log, t), b = bodyAt(log, t), v = reaction(b, d), c = care(log, t), o = { ...v, temp: TEMP_F, body: b };
  if (c.highSince != null) o.spo2 += EFFECT.oxygenHigh * clamp((t - c.highSince) / EFFECT.oxygenSec); else if (c.oxygen) o.spo2 += EFFECT.oxygenLow;
  if (c.oxygen) o.spo2 = Math.min(EFFECT.oxygenCap, o.spo2);
  if (c.flatSince != null) { const f = clamp((t - c.flatSince) / EFFECT.flatSec); o.sys += EFFECT.flatSys * f; o.dia += EFFECT.flatDia * f; }
  o.inShock = o.strength === 'weak'; o.itch = log.some((e) => e.type === 'med' && e.drug === 'diphenhydramine' && t >= e.t + EFFECT.itchSec) ? 0.4 : 1;
  return o;
}
// The run time at which he went into shock, or null.
export function shockAt(log, t) {
  const d = doses(log, t); if (d.b1 != null && d.b1 < LIMITS.shock - EPS) return null; let b = 0;
  for (const [f, to, on] of stretches(log, t)) { if (!on) continue; if (b + to - f >= LIMITS.shock - EPS) return f + LIMITS.shock - b; b += to - f; } return null;
}

// ---------- breaths and beats since Begin ----------
// Both rates are straight lines between known moments of his body's clock, so the trapezoid between them is exact.
export function simulate(log, t) {
  const d = doses(log, t), marks = [...STARTS.map(([, at]) => at)]; if (d.b1 != null) marks.push(d.b1, d.b1 + R.hold, d.b1 + R.better, d.b1 + R.betterLate); if (d.b2 != null) marks.push(d.b2, d.b2 + R.second0, d.b2 + R.second1);
  marks.sort((a, b) => a - b); let b = 0, breath = 0, pulse = 0;
  for (const [f, to, on] of stretches(log, t)) {
    if (!on) { const v = reaction(b, d); breath += v.rr * (to - f) / 60; pulse += v.hr * (to - f) / 60; continue; }
    const end = b + to - f; for (const m of [...marks.filter((x) => x > b + EPS && x < end - EPS), end]) { const p = reaction(b, d), q = reaction(m, d); breath += (p.rr + q.rr) / 2 * (m - b) / 60; pulse += (p.hr + q.hr) / 2 * (m - b) / 60; b = m; }
  }
  return { breath, pulse };
}
// Breaths or beats counted between two times, from one phase that starts at zero at Begin.
export const counted = (log, t0, t1, key = 'breath') => Math.floor(simulate(log, t1)[key] + COUNT_EPS) - Math.floor(simulate(log, t0)[key] + COUNT_EPS);
// The oximeter shows no number for its first 10 seconds.
export function oximeter(log, t, onAt = care(log, t).oxOn) { return onAt == null || t - onAt < EFFECT.oxFirst - EPS ? null : shown(vitalsAt(log, t).spo2); }
