// model.js — pure casualty state for ICT 081-000-0037, variant (b). No DOM, no randomness: every value comes from
// config.PHYS and the run state. Findings exist for the learner only after reveal() is called by an assessment action.
import { CONFIG, PHYS } from './config.js';

export function clockString(sec) {
  const c = CONFIG.SCENARIO.clockStart, t = c.h * 60 + c.m + Math.floor(sec / 60);
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}${String(t % 60).padStart(2, '0')}`;
}
export const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

const openStage = (t) => (t >= PHYS.openO2 ? 'O2' : t >= PHYS.openO1 ? 'O1' : 'O0');

// Named respiratory stage at sim time t, before any decompression effect.
export function stageAt(s, t) {
  if (s.sealAt == null || !s.sealOk || t < s.sealAt) return openStage(t);
  const onset = s.sealAt + PHYS.onsetAfterSeal;
  if (t < onset) {
    const from = openStage(s.sealAt), [toO1, toS] = PHYS.sealRecover[from], dt = t - s.sealAt;
    if (dt >= toS) return 'S';
    return from === 'O2' && dt >= toO1 ? 'O1' : from;
  }
  const pause = s.burpAt != null && s.burpAt >= onset ? Math.min(PHYS.burpPause, Math.max(0, t - s.burpAt)) : 0;
  const dt = t - onset - pause;
  return dt >= PHYS.t3After ? 'T3' : dt >= PHYS.t2After ? 'T2' : 'T1';
}
export const underTension = (stage) => stage[0] === 'T';

// What an assessment would find at time t (content §2.5.3 NDC success course after a successful decompression).
export function vitalsAt(s, t) {
  if (s.reliefAt == null || t < s.reliefAt) { const id = stageAt(s, t); return { id, ...PHYS.states[id] }; }
  const from = stageAt({ ...s, reliefAt: null }, s.reliefAt), b = PHYS.states[from], N = PHYS.ndc, dt = t - s.reliefAt;
  const spo2 = Math.min(N.spo2Cap, b.spo2 + N.spo2Per60 * Math.floor(dt / 60));
  if (dt >= N.settleSec) return { id: 'P', ...PHYS.states.P, spo2, ...(from === 'T3' ? { bp: N.t3BpAfter } : {}) };
  if (dt < N.firstSignSec) return { id: from, ...b, spo2 };
  return { id: from, ...b, spo2, distress: PHYS.eased[from], rr: b.rr - N.rrDrop, ...(dt >= N.soundsSec ? { bsL: 'present', radial: 'strong' } : {}) };
}

export const BREATHING_KEYS = ['rr', 'bsL', 'bsR', 'spo2'];

// TCCC §5a(1) sign carried by one revealed value, or null. Whole-body signs count for the wound side (I-rule).
export function signOf(k, v) {
  const G = PHYS.signs;
  if (k === 'bsL') return G.sounds.includes(v.bsL) ? 'sounds' : null;
  if (k === 'rr') return v.rr > G.rrHigh || v.rr < G.rrLow ? 'whole' : null;
  if (k === 'spo2') return v.spo2 < G.spo2Below ? 'whole' : null;
  if (k === 'radial') return v.radial !== 'strong' ? 'whole' : null;
  if (k === 'mental') return /Confused/.test(v.mental) ? 'whole' : null;
  return null;
}

// Worst revealed value of each sign so far: what a later finding must beat to reopen a voided window (content §9.6 W2).
export function signValues(s) {
  const out = {};
  for (const r of s.rev) if (signOf(r.k, r.v) && newOrWorse(out, r.k, r.v)) out[r.k] = r.v[r.k];
  return out;
}
function newOrWorse(at, k, v) {
  if (!at || at[k] == null) return true;
  if (k === 'rr') return v.rr < PHYS.signs.rrLow ? v.rr < at.rr : v.rr > at.rr;
  if (k === 'spo2') return v.spo2 < at.spo2;
  if (k === 'bsL') return v.bsL === 'absent' && at.bsL !== 'absent';
  return false;
}

// Record one assessment action and update the left-side indication window (content §9.6 I-rule, W1, W2).
export function reveal(s, k) {
  const t = s.simTime, v = vitalsAt(s, t);
  s.rev = [...s.rev, { k, t, v }];
  if (k === 'bsL' && PHYS.signs.sounds.includes(v.bsL)) s.tensionSeen = true;
  if (['O0', 'S', 'P'].includes(v.id) && s.reliefAt == null) { s.winL = null; s.winWhole = false; s.voided = null; return v; }
  const sign = signOf(k, v);
  if (sign && s.exposed.anterior && s.reliefAt == null && (s.winL != null || newOrWorse(s.voided, k, v))) {
    if (s.winL == null) { s.winL = t; s.winWhole = sign === 'whole'; }
    else if (sign === 'sounds') s.winWhole = false;
  }
  return v;
}
