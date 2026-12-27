// physiology.js — the casualty's true state at run time t, worked out from the event log (MODEL 1 to 4). Pure: no DOM,
// no randomness, no frame time. Every number comes from content.js. Training aid; supplements hands-on training.
//
// Three clocks, each running (1) or standing still (0) between events (MODEL 1.1, 1.3):
//   u open       a wound is open, he is not held and not in tension
//   h hold       exactly one wound sealed, at most 120 s in the whole run
//   x sealed     both sealed; from 300 (tension) it runs on except in a burp pause, a correct needle, or after relief
// Instruction (D41) holds all three still while the medic reads and works: a { type: 'coach', still } entry in the log. An Evaluation log never has one.
import { VITALS, WORDS, SPEECH, EASIER, EASED_SPEECH, TIMES, RELIEF, PAIN, GEOMETRY, KETAMINES, COUNT_EPS, CARE_STARTS } from './content.js';

const EPS = 1e-9;
const tidy = (n) => Math.round(n * 1e9) / 1e9;
const lerp = (a, b, f) => a + (b - a) * Math.min(1, Math.max(0, f));
const NUMS = ['rr', 'spo2', 'hr', 'sys', 'dia'];
const between = (a, b, f) => Object.fromEntries(NUMS.map((k) => [k, lerp(a[k], b[k], f)]));
const state = (id) => ({ ...VITALS[id], ...WORDS[id] });

// Half rounds up (MODEL 2.4). Only for what is shown.
export const shown = (n) => Math.floor(n + 0.5 + COUNT_EPS);
export const listenSec = (rr) => 60 / rr;

// A working seal: skin wiped, pressed down, and centred closely enough to reach 2 inches past the wound (M8; [SIM]).
export const sealShort = (a) => GEOMETRY.sealRadiusCm - GEOMETRY.woundDiaCm / 2 - (a.offCm || 0) < GEOMETRY.marginCm - GEOMETRY.marginAllowCm - EPS; // margin on the near side
export const sealWorking = (a) => !!a.wiped && a.pressed !== false && !sealShort(a);

// Needle placement and technique (§5a(2)(4); D3). Whether it relieves also depends on the stage and the last failure.
export function needleFaults(a) {
  const G = GEOMETRY;
  return {
    site: !(a.side === G.side && G.sites.includes(a.site) && (a.offCm || 0) <= G.needleAreaCm + EPS && !a.medial),
    unit: !(G.gauges.includes(a.gauge) && a.lengthIn === G.lengthIn && a.newUnit !== false),
    angle: !(a.overTopOfRib && a.straight && a.toHub),
  };
}

const sealedCount = (s) => (s.seals[1] ? 1 : 0) + (s.seals[2] ? 1 : 0);
function rates(s) {
  const n = sealedCount(s), relieved = !!s.relief, tension = s.x >= TIMES.tension - EPS && !relieved;
  if (s.still) return { h: 0, u: 0, x: 0, tension };
  const holding = s.care && n === 1 && !tension && s.h < TIMES.hold - EPS;
  const u = s.care && n < 2 && !tension && !holding && s.u < TIMES.openO2 - EPS;
  const paused = s.t < s.burpUntil - EPS || !!s.needle?.good;
  const x = s.care && s.x < TIMES.shock - EPS && (tension ? !paused : n === 2 && !relieved);
  return { h: holding ? 1 : 0, u: u ? 1 : 0, x: x ? 1 : 0, tension };
}

// ---------- the row he is in ----------
function relieved(s) {
  const R = s.relief, r = s.t - R.out, b = R.before, P = state('P');
  const spo2 = Math.min(RELIEF.spo2Cap, b.spo2 + (RELIEF.spo2PerMin * r) / 60);
  let o = { ...b };
  if (r >= RELIEF.first - EPS) {
    const end = R.shock ? { ...P, sys: RELIEF.shockBp[0], dia: RELIEF.shockBp[1] } : P, f = (r - RELIEF.first) / (RELIEF.done - RELIEF.first);
    o = { ...o, ...between(b, end, f), depth: lerp(b.depth, P.depth, f), speech: EASED_SPEECH[R.stage], ...EASIER };
  }
  if (r >= RELIEF.sounds - EPS) Object.assign(o, { leftSounds: 'present', strength: 'strong' });
  if (r >= RELIEF.done - EPS) {
    o = { ...P };
    if (R.shock) { const f = (r - RELIEF.done) / (RELIEF.shockDone - RELIEF.done); o.sys = lerp(RELIEF.shockBp[0], P.sys, f); o.dia = lerp(RELIEF.shockBp[1], P.dia, f); }
  }
  o.spo2 = spo2;
  // A wound open again for 3 minutes: the worse of the P row and the open-wound row (MODEL A11). Pressure stays.
  if (sealedCount(s) < 2 && s.u >= TIMES.openO1 - EPS) {
    const open = state(s.u >= TIMES.openO2 - EPS ? 'O2' : 'O1');
    Object.assign(o, { rr: Math.max(o.rr, open.rr), spo2: Math.min(o.spo2, open.spo2), hr: Math.max(o.hr, open.hr) });
    if (SPEECH[open.speech].rank > SPEECH[o.speech].rank) o.speech = open.speech;
  }
  return { ...o, id: r < (R.shock ? RELIEF.shockDone : RELIEF.done) - EPS ? 'R' : 'P', inShock: R.shock && r < RELIEF.done - EPS };
}

function row(s) {
  const at = (id, extra = {}) => ({ ...state(id), id, inShock: id === 'T3', ...extra });
  if (!s.care) return { ...state('O0'), ...WORDS.ARR, id: 'ARR', inShock: false };
  if (s.relief) return relieved(s);
  const T = TIMES, x = s.x;
  if (x >= T.shock - EPS) return at('T3');
  if (x >= T.worse - EPS) return at('T2', between(VITALS.T2, VITALS.T3, (x - T.worse) / (T.shock - T.worse)));
  if (x >= T.tension - EPS) return at('T1', between(VITALS.T1, VITALS.T2, (x - T.tension) / (T.worse - T.tension)));
  if (sealedCount(s) === 2) {
    const target = x >= T.early - EPS ? 'E' : 'S';
    // Settling: numbers move in a straight line, words stay until the end (MODEL A4).
    if (s.set) return { ...s.set.from, ...between(s.set.from, VITALS[target], (s.t - s.set.t0) / T.settle), id: 'SET', inShock: false };
    return at(target);
  }
  return at(s.u >= T.openO2 - EPS ? 'O2' : s.u >= T.openO1 - EPS ? 'O1' : 'O0');
}

// ---------- walking the log ----------
function start() {
  return { t: 0, care: false, still: false, seals: { 1: false, 2: false }, u: 0, h: 0, x: 0, burpUntil: 0, burpUsed: false, set: null, bothSince: null,
    relief: null, revertAt: null, needle: null, lastFail: null, breath: 0, pulse: 0, tensionAt: null, shockAt: null };
}
function move(s, dt, r) { s.t = tidy(s.t + dt); s.u = tidy(s.u + r.u * dt); s.h = tidy(s.h + r.h * dt); s.x = tidy(s.x + r.x * dt); }
// The next moment anything about the rates or the rows can change.
function nextBreak(s, to, r) {
  const at = [to, s.burpUntil, s.revertAt];
  if (r.h) at.push(s.t + TIMES.hold - s.h);
  if (r.u) at.push(s.t + TIMES.openO1 - s.u, s.t + TIMES.openO2 - s.u);
  if (r.x) for (const k of [TIMES.early, TIMES.tension, TIMES.worse, TIMES.shock]) at.push(s.t + k - s.x);
  if (s.set) at.push(s.set.t0 + TIMES.settle);
  if (s.bothSince != null) at.push(s.bothSince + TIMES.settle);
  if (s.relief) for (const k of [RELIEF.first, RELIEF.sounds, RELIEF.done, RELIEF.shockDone]) at.push(s.relief.out + k);
  return Math.min(...at.filter((v) => v != null && v > s.t + EPS));
}
function thresholds(s) {
  if (s.bothSince != null && s.t >= s.bothSince + TIMES.settle - EPS) { s.u = 0; s.bothSince = null; } // MODEL 1.1
  if (s.revertAt != null && s.t >= s.revertAt - EPS) { s.relief = null; s.revertAt = null; }
  if (s.set && (s.t >= s.set.t0 + TIMES.settle - EPS || s.x >= TIMES.tension - EPS)) s.set = null;
  if (s.tensionAt == null && s.x >= TIMES.tension - EPS) s.tensionAt = s.t;
  if (s.shockAt == null && s.x >= TIMES.shock - EPS) s.shockAt = s.t;
}
function advance(s, to) {
  while (s.t < to - EPS) {
    const r = rates(s), next = nextBreak(s, to, r), dt = next - s.t;
    const mid = { ...s }; move(mid, dt / 2, r); const m = row(mid); // mid-point: exact for flat and straight-line pieces
    s.breath += (m.rr * dt) / 60; s.pulse += (m.hr * dt) / 60;
    move(s, dt, r); thresholds(s);
  }
}

function burpPause(s) { if (rates(s).tension && !s.burpUsed) { s.burpUsed = true; s.burpUntil = s.t + TIMES.burpPause; } } // one per run (A6)
function setSeal(s, wound, working) {
  const before = sealedCount(s), from = row(s);
  s.seals = { ...s.seals, [wound]: working };
  const n = sealedCount(s);
  if (n === 2 && before < 2) { s.bothSince = s.t; if (!s.relief && s.x < TIMES.tension - EPS) s.set = { t0: s.t, from }; }
  if (n < 2) { s.bothSince = null; s.set = null; }
  if (n < before) burpPause(s); // a seal lost in a tension stage acts like a burp (A7)
}

function event(s, e) {
  if (CARE_STARTS.includes(e.type)) s.care = true; // before the event acts on him
  if (e.type === 'coach') s.still = !!e.still;
  else if (e.type === 'seal') setSeal(s, e.wound, sealWorking(e));
  else if (e.type === 'sealOff') setSeal(s, e.wound, false);
  else if (e.type === 'burp') burpPause(s);
  else if (e.type === 'needleHub') {
    const f = needleFaults(e), tension = rates(s).tension, before = row(s);
    s.needle = { good: tension && !f.site && !f.unit && !f.angle && e.site !== s.lastFail, failable: tension && !f.site, hubAt: s.t, site: e.site, before };
  } else if (e.type === 'needleOut' && s.needle) {
    const n = s.needle; s.needle = null;
    if (n.good && s.t - n.hubAt >= RELIEF.minHold - EPS && e.catheterLeft !== false) {
      s.relief = { out: s.t, before: n.before, stage: n.before.id, shock: n.before.id === 'T3' }; s.u = 0; s.set = null;
    } else if (n.failable && !n.good) s.lastFail = n.site; // no hiss: this site will not work next (§5a(4)(1))
  } else if (e.type === 'catheterOut' && s.relief) s.revertAt = s.t + TIMES.catheterRevert;
  thresholds(s);
}

// Full state at run time t. Events at exactly t are included.
export function simulate(log, t) {
  const s = start();
  for (const e of log) { if (e.t > t + EPS) break; advance(s, e.t); event(s, e); }
  advance(s, t);
  return s;
}

// True values and findings at run time t (never shown to the medic unless a check asks).
export function vitalsAt(log, t) {
  const s = simulate(log, t), v = row(s);
  return { ...v, tension: !s.relief && s.x >= TIMES.tension - EPS, sealed: sealedCount(s), seals: { ...s.seals }, x: s.x, u: s.u, h: s.h };
}

// Breaths or beats counted between two times, from one phase that starts at zero at Begin (MODEL 4.1).
export function counted(log, t0, t1, key = 'breath') {
  return Math.floor(simulate(log, t1)[key] + COUNT_EPS) - Math.floor(simulate(log, t0)[key] + COUNT_EPS);
}

// The oximeter runs 30 s behind him; no number for 10 s after it goes on (MODEL 4.2).
export function oximeter(log, t, onAt) {
  if (onAt == null || t - onAt < TIMES.oxFirst - EPS) return null;
  return shown(vitalsAt(log, Math.max(0, t - TIMES.oxLag)).spo2);
}

export const painAt = (log, t) => (log.some((e) => e.type === 'med' && KETAMINES.includes(e.drug) && t >= e.t + TIMES.ketamineOnset) ? PAIN.afterKetamine : PAIN.start);
