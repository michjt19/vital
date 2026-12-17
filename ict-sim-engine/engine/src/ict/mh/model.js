// ict/mh/model.js — pure state maths for 081-000-0125: bleed fraction, distal pulse, shock state (content §2.3).
// No DOM, no three.js, no randomness. The limb tourniquet tension model is the one already used by the tourniquet
// Additional skill (tq/config.js), reused as an approved SDV (content §2.3.6; D19 Q6).
import { CONFIG as TQ_SKILL } from '../tq/config.js';
import { CONFIG, PHYS, VARIANTS, TQ_BAND_IN, IN } from './config.js';

export const clockString = (t) => { const m0 = CONFIG.SCENARIO.clockStart.h * 60 + CONFIG.SCENARIO.clockStart.m + Math.floor(t / 60); return `${String(Math.floor(m0 / 60) % 24).padStart(2, '0')}${String(m0 % 60).padStart(2, '0')}`; };

const T = TQ_SKILL.TQ;
// Turns at which a windlass stops the bleed / eliminates the distal pulse, for a given slack-out fraction.
export const tBleed = (tension) => T.baseTurns + (1 - tension) * T.turnsPerTensionLoss;
export const tPulse = (tension) => tBleed(tension) + T.pulseExtraTurns;
export const MAX_TURNS = T.maxTurns;

// Device state of one tourniquet: { bleedStopped, pulseGone }, ignoring placement errors.
export function deviceEffect(s, d) {
  if (!d) return { bleed: false, pulse: false };
  if (s.variant === 'V2') {
    const R = PHYS.ratchet, c = d.clothing;
    return { bleed: d.clicks >= (c ? R.clothBleed : R.bleed), pulse: d.clicks >= (c ? R.clothPulse : R.pulse) };
  }
  const ten = d.clothing ? Math.min(d.tension, PHYS.tq.overClothingCap) : d.tension;
  return { bleed: d.turns >= tBleed(ten), pulse: d.turns >= tPulse(ten) };
}

// Placement of the first band relative to the wound (limb variants).
export const bandProxIn = (s, A) => A.proxIn(s.variant, s.tq.s);
export const onJoint = (s, A) => { const L = A.limbOf(s.variant); return s.tq.s < L.jointM; };
export const inBand = (x, tol) => x >= TQ_BAND_IN.min - tol.marginIn && x <= TQ_BAND_IN.max + tol.marginIn;

export const packedWell = (p) => !!p && p.onSource && p.heightIn > 0;

// Bleed fraction 0..1 of the variant's untreated rate (content §2.3.5, §2.3.6). A is the anatomy module.
export function bleedFrac(s, A) {
  const v = VARIANTS[s.variant], B = PHYS.bf, held = s.pressing || s.bridged;
  const idle = s.bridged && !s.tq && !s.pack && !s.xstat ? B.pressure : 1;
  if (v.kind === 'tq') {
    if (s.conv?.released) return s.conv.controlled ? 0 : B.convFail;
    if (!s.tq) return s.bridged ? B.pressure : 1;
    if ((s.variant === 'V3' && s.materialOk === false) || bandProxIn(s, A) <= 0) return s.bridged ? B.pressure : 1;
    const a = deviceEffect(s, s.tq), b = deviceEffect(s, s.tq2);
    if (!a.bleed && !b.bleed) return s.bridged ? B.pressure : 1;
    if (onJoint(s, A)) return PHYS.tq.jointFloor;
    return s.recurred ? B.recurrence : 0;
  }
  if (v.kind === 'xstat' && s.xstat) return s.xstat.heightIn >= 1 ? 0 : s.xstat.heightIn > 0 ? B.poorPack : idle;
  if (v.kind === 'pdd' && s.tq) {
    const e = deviceEffect(s, s.tq);
    if (!s.pdd?.onTarget || !s.tq.onPdd) return B.pddOff;
    if (e.bleed) return s.recurred ? B.recurrence : 0;
    return s.pressing ? 0 : B.pddOff;
  }
  if (!s.pack) return idle;
  if (s.pack.lifted === 'early') return B.earlyLift;
  if (s.pressing) return 0;
  if (!s.pack.pressed) return held ? B.pressure : 1;
  if (!s.pack.onSource || s.pack.heightIn < 1 - 0.25) return B.poorPack;
  if (s.wrap?.done && s.wrap.tension < PHYS.wrap.loose && s.simTime - s.wrap.at >= PHYS.looseSec) return B.looseBandage;
  return 0;
}

// Is the pulse beyond the device / bandage palpable? Device state only: shock never masks it [MA].
export function distalPulse(s) {
  const v = VARIANTS[s.variant];
  if (v.kind === 'tq') {
    if (s.conv?.released) return true;
    return !(deviceEffect(s, s.tq).pulse || deviceEffect(s, s.tq2).pulse);
  }
  if (v.kind === 'pdd') return !(s.tq && s.pdd?.onTarget && s.tq.onPdd && deviceEffect(s, s.tq).pulse);
  if (s.wrap && s.wrap.tension > PHYS.wrap.tight && (s.variant === 'V4' || s.variant === 'V5')) return false;
  return true;
}

export function shockState(s) {
  if (s.profile === 'A') return 'S0';
  return s.U >= PHYS.S3_AT ? 'S3' : s.U >= PHYS.S2_AT ? 'S2' : 'S1';
}

// Shock-exposure rate w (content §2.3.5): 1 with no effective action, 0 under correct pressure / device at endpoint.
export function exposureRate(s, A) {
  const bf = bleedFrac(s, A);
  if (bf === 1) return 1;
  if (bf === PHYS.bf.pressure && s.bridged) return 0;
  return bf;
}

export const inches = (m) => m / IN;
