// ORIENTATION COPY (decisions.md D4, 2026-12-14): frozen copy of src/ict/tq/anatomy.js as of D4, owned by the one-time onboarding
// orientation so changes to the tourniquet skill can never break onboarding. Do not import from src/ict/tq/ here.
// ict/tq/anatomy.js — limb geometry MEASURED from the casualty mesh at scene creation.
// calibrate() is deterministic (same asset + same pose → same numbers), so validators stay pure and reproducible.
export const AN = { prof: [], woundX: -0.2, wound: [-0.2, 0.15, 0], abrX: 0.2, abr: [0.2, 0.1, 0], knee: { x: 0, half: 0.06 }, hipX: -0.45, ankleX: 0.45, ready: false };
export const PULSE_SITES = []; // filled by calibrate (mutated in place so importers keep the reference)

function samp(x) {
  const P = AN.prof; if (!P.length) return { axisY: 0.1, ry: 0.06, rz: 0.06, zc: 0 };
  if (x <= P[0].x) return P[0]; if (x >= P[P.length - 1].x) return P[P.length - 1];
  let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].x <= x) lo = m; else hi = m; }
  const a = P[lo], b = P[hi], t = (x - a.x) / (b.x - a.x || 1);
  return { axisY: a.axisY + (b.axisY - a.axisY) * t, ry: a.ry + (b.ry - a.ry) * t, rz: a.rz + (b.rz - a.rz) * t, zc: a.zc + (b.zc - a.zc) * t };
}
export const radiusAt = (x) => samp(x).rz;
export const ryAt = (x) => samp(x).ry;
export const axisY = (x) => samp(x).axisY;
export const zcAt = (x) => samp(x).zc;

export function calibrate(cas) {
  const hip = cas.jointWorld('thigh_r'), knee = cas.jointWorld('calf_r'), ankle = cas.jointWorld('foot_r');
  AN.prof = cas.limbProfile(['thigh_r', 'calf_r'], hip.x + 0.02, ankle.x - 0.015);
  AN.hipX = hip.x; AN.ankleX = ankle.x; AN.knee = { x: knee.x, half: 0.055 };
  const top = (x) => cas.probe([x, 1.0, zcAt(x)], [0, -1, 0]) || [x, axisY(x) + ryAt(x), zcAt(x)];
  AN.woundX = hip.x + 0.62 * (knee.x - hip.x); AN.wound = top(AN.woundX);
  AN.abrX = knee.x + 0.45 * (ankle.x - knee.x); AN.abr = top(AN.abrX);
  PULSE_SITES.length = 0;
  PULSE_SITES.push({ id: 'DP', name: 'Dorsalis pedis (top of foot)', pos: cas.landmark('dorsalis_pedis') }, { id: 'PT', name: 'Posterior tibial (behind inner ankle)', pos: cas.landmark('posterior_tibial') });
  AN.ready = true;
}
