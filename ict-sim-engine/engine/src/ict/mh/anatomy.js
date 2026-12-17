// ict/mh/anatomy.js — wound and limb geometry MEASURED from the casualty mesh at scene creation (calibrate), plus pure
// vector helpers. calibrate() is deterministic (same asset + same pose give the same numbers), so validators stay
// reproducible. World axes: +x toward the feet, +y up, supine casualty.
import { IN } from './config.js';

export const DEG = Math.PI / 180, TAU = Math.PI * 2;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => scl(a, 1 / (Math.hypot(...a) || 1));
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lerp = (a, b, t) => add(a, scl(sub(b, a), t));

// Limb definitions for the tourniquet variants: proximal joint, distal joint, wound fraction along the segment [SIM],
// bones used to fit bands, body parts that count as "this limb", and the joint zone at the proximal end (metres).
const LIMB_DEF = {
  V1: { prox: 'thigh_l', dist: 'calf_l', f: 0.66, bones: ['thigh_l', 'calf_l'], parts: ['thigh', 'leg', 'foot'], side: 'l', jointM: 0.045, pulse: ['foot'] },
  V2: { prox: 'lowerarm_r', dist: 'hand_r', f: 0.58, bones: ['upperarm_r', 'lowerarm_r'], parts: ['arm', 'forearm', 'hand'], side: 'r', jointM: 0.035, pulse: ['hand'] },
  V3: { prox: 'calf_l', dist: 'foot_l', f: 0.56, bones: ['thigh_l', 'calf_l'], parts: ['thigh', 'leg', 'foot'], side: 'l', jointM: 0.055, pulse: ['foot'] },
};

export const AN = { ready: false, sites: {}, joints: {}, rs: 1 };

// A wound site: skin point, outward normal, two tangents and the most-active-bleed point (offset along tangent u).
function frame(hit) {
  const n = norm(hit.normal); let u = cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
  u = norm(u); const v = norm(cross(n, u));
  return { pos: hit.point, n, u, v };
}

export function calibrate(cas) {
  const J = (b) => cas.jointWorld(b).toArray();
  const names = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'neck_01', 'head'];
  AN.joints = Object.fromEntries(names.map((b) => [b, J(b)]));
  const j = AN.joints, rs = Math.sign(j.upperarm_r[2] - j.neck_01[2]) || 1; // which world z side is the casualty's right
  AN.rs = rs;
  const probe = (origin, dir, label) => { const h = cas.probeN(origin, dir); if (!h) throw new Error(`mh anatomy: no skin found for ${label}`); return h; };
  const down = (p, label) => probe([p[0], 1.2, p[2]], [0, -1, 0], label);
  const out = {};
  for (const [id, L] of Object.entries(LIMB_DEF)) {
    const P = j[L.prox], D = j[L.dist], len = dist(P, D), dir = norm(sub(D, P)), ax = lerp(P, D, L.f);
    out[id] = { ...frame(down(ax, id)), limb: { ...L, P, D, len, dir, woundS: L.f * len } };
  }
  { const a = lerp(j.upperarm_r, j.lowerarm_r, 0.34);
    const P = j.upperarm_r, D = j.lowerarm_r, len = dist(P, D);
    out.V4 = { ...frame(probe([a[0], a[1] + 0.22, a[2] + rs * 0.42], [0, -0.46, -rs], 'V4')), limb: { P, D, len, dir: norm(sub(D, P)), woundS: 0.34 * len, bones: ['upperarm_r'], parts: ['arm', 'forearm', 'hand'], side: 'r', pulse: ['hand'] } }; }
  const groin = (hip, label) => frame(down([hip[0] + 0.015, 0, hip[2] * 0.82], label));
  out.V5 = { ...groin(j.thigh_l, 'V5'), pulseSide: 'l' };
  out.V8 = { ...groin(j.thigh_r, 'V8') };
  { const a = lerp(j.neck_01, j.head, 0.45); out.V6 = frame(probe([a[0], a[1] + 0.3, a[2] - rs * 0.4], [0, -0.75, rs], 'V6')); }
  { const s = j.upperarm_r; out.V7 = frame(probe([s[0] + 0.085, 1.2, s[2] - rs * 0.035], [0, -1, 0], 'V7')); }
  for (const s of Object.values(out)) s.active = add(s.pos, scl(s.u, 0.012)); // most active bleed, inside the wound
  AN.sites = out; AN.ready = true;
}

export const site = (variant) => AN.sites[variant];
export const limbOf = (variant) => AN.sites[variant]?.limb || null;
// Distance along the limb axis (m from the proximal joint) of a world point.
export const alongM = (variant, p) => { const L = limbOf(variant); return dot(sub(p, L.P), L.dir); };
// Inches the point sits ABOVE (proximal to) the nearest wound edge reference; negative = distal.
export const proxIn = (variant, sM) => (limbOf(variant).woundS - sM) / IN;
export const axisPoint = (variant, sM) => { const L = limbOf(variant); return add(L.P, scl(L.dir, sM)); };

// Blood-sweep region of a body hit (content §1 PM1). Back = a separate action (the casualty is supine).
export function regionOf(info) {
  const j = AN.joints, p = info.point, b = info.bone || '', part = info.part;
  if (/neck|head/.test(b)) return 'neck';
  if (part === 'arm') { const s = j[info.side === 'l' ? 'upperarm_l' : 'upperarm_r']; return Math.abs(p[0] - s[0]) < 0.055 ? 'axillae' : 'extremities'; }
  if (part === 'forearm' || part === 'hand' || part === 'leg' || part === 'foot') return 'extremities';
  if (part === 'thigh') { const h = j[info.side === 'l' ? 'thigh_l' : 'thigh_r']; return p[0] < h[0] + 0.075 ? 'inguinal' : 'extremities'; }
  if (p[0] > j.thigh_r[0] - 0.07) return 'inguinal';
  if (p[0] < j.upperarm_r[0] + 0.13 && Math.abs(p[2] - j.neck_01[2]) > 0.11) return 'axillae';
  return 'anterior';
}
