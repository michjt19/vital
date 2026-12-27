// parts.js — trauma lane scene: which part of him is under the medic's hand. Plain rounded bars along his bones, so it works
// clothed or bare and in every pose. Geometry only: it names places, it never decides what counts.
import { V3 } from './cloth.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Where a line of sight first meets a rounded bar from a to b. Returns distance along the ray, or null.
function meet(o, d, a, b, r) {
  const ba = b.clone().sub(a), oa = o.clone().sub(a), baba = ba.dot(ba), bard = ba.dot(d), baoa = ba.dot(oa), rdoa = d.dot(oa), oaoa = oa.dot(oa);
  const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
  if (h >= 0 && A > 1e-9) { const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard; if (y > 0 && y < baba) return t; const oc = y <= 0 ? oa : o.clone().sub(b), q = d.dot(oc), k = q * q - (oc.dot(oc) - r * r); return k > 0 ? -q - Math.sqrt(k) : null; }
  const q = rdoa, k = q * q - (oaoa - r * r); return k > 0 ? -q - Math.sqrt(k) : null;
}

// Low on his near side, this many degrees round from the front, the hand slides under his back. From the medic's eyes little beyond it can be seen.
export const UNDER = 80;
export function makeParts(him) {
  const J = him.joint; let now = null;
  // His own directions and the bars, worked out once per frame and only when asked for.
  function frame() {
    if (now) return now;
    const neck = J('neck_01'), head = J('head'), hip = J('pelvis'), ul = J('upperarm_l'), ur = J('upperarm_r');
    const up = neck.clone().sub(hip).normalize(), left = ul.clone().sub(ur).normalize(), front = left.clone().cross(up).normalize(); left.copy(up).cross(front);
    const at = (p, u = 0, l = 0, f = 0) => p.clone().addScaledVector(up, u).addScaledVector(left, l).addScaledVector(front, f);
    const crown = head.clone().add(head.clone().sub(neck).normalize().multiplyScalar(0.10)), bars = [['head', '', head.clone().lerp(crown, 0.35), crown, 0.115], ['neck', '', neck, head, 0.066]];
    for (const [s, k] of [['L', 1], ['R', -1]]) bars.push(['torso', s, at(hip, -0.02, 0.070 * k, 0.012), at(neck, -0.085, 0.072 * k, 0.012), 0.118]);
    for (const [s, q] of [['L', 'l'], ['R', 'r']]) {
      const [a, e, w, t, k, f] = ['upperarm_', 'lowerarm_', 'hand_', 'thigh_', 'calf_', 'foot_'].map((n) => J(n + q)), out = w.clone().sub(e).normalize(), toe = J(`ball_${q}`);
      bars.push(['upperarm', s, a, e, 0.058], ['forearm', s, e, w, 0.046], ['hand', s, w, w.clone().addScaledVector(out, 0.13), 0.042], ['thigh', s, t, k, 0.092], ['shin', s, k, f, 0.064], ['foot', s, f, toe, 0.055]);
    }
    const pit = Object.fromEntries([['L', ul, 1], ['R', ur, -1]].map(([s, p, k]) => [s, at(p, -0.095, -0.012 * k, 0)]));
    return (now = { up, left, front, hip, neck, head, crown, bars, pit, groin: at(hip, -0.095, 0, 0.055), at });
  }
  // The part under a line of sight: { part, side, u (0 to 1 along it), point, normal, turn (degrees round the body: 0 front, 90 his left, 180 back) }.
  function hit(ray) {
    const F = frame(); let best = null;
    for (const [part, side, a, b, r] of F.bars) { const t = meet(ray.origin, ray.direction, a, b, r); if (t != null && t > 0 && (!best || t < best.t)) best = { t, part, side, a, b, r }; }
    return best && describe(best, ray.origin.clone().addScaledVector(ray.direction, best.t));
  }
  function describe({ part, side, a, b, r }, point) {
    const F = frame(), ba = b.clone().sub(a), u = clamp(point.clone().sub(a).dot(ba) / ba.dot(ba)), axis = a.clone().addScaledVector(ba, u), normal = point.clone().sub(axis).normalize();
    const d = point.clone().sub(F.hip), l = d.dot(F.left), f = d.dot(F.front) - 0.012, turn = (Math.atan2(l, f) * 180) / Math.PI;
    return { part, side: part === 'torso' ? (l >= 0 ? 'L' : 'R') : side, u, point, normal, along: ba.normalize(), axis, r, turn: part === 'torso' ? turn : null, high: part === 'torso' ? clamp(d.dot(F.up) / F.neck.clone().sub(F.hip).dot(F.up)) : null };
  }
  // The named patches a touch covers. A sweep or a rake is judged by which patches the hand passed over.
  function patches(h) {
    const F = frame(), out = [], near = (p, r) => h.point.distanceTo(p) < r;
    if (h.part === 'upperarm') out.push(`arm${h.side}${h.u < 0.5 ? 0 : 1}`);
    if (h.part === 'forearm') out.push(`arm${h.side}${h.u < 0.5 ? 2 : 3}`, ...(h.u > 0.72 ? [`wrist${h.side}`] : []));
    if (h.part === 'hand') out.push(`hand${h.side}`, ...(h.u < 0.25 ? [`wrist${h.side}`] : []));
    if (h.part === 'thigh') out.push(`leg${h.side}${h.u < 0.5 ? 0 : 1}`);
    if (h.part === 'shin') out.push(`leg${h.side}${h.u < 0.5 ? 2 : 3}`, ...(h.u < 0.12 ? [`knee${h.side}`] : []));
    if (h.part === 'foot') out.push(`foot${h.side}`);
    if (h.part === 'head') out.push('head', h.normal.dot(F.front) > 0.55 ? 'face' : 'scalp');
    if (h.part === 'neck') out.push('neck', h.normal.dot(F.front) > 0.2 ? 'throat' : 'nape');
    if (h.part === 'torso') {
      const t = Math.abs(h.turn), hi = h.high > 0.52;
      if (t < 62) out.push(h.high > 0.42 ? `chest${h.side}${h.high > 0.72 ? 1 : 0}` : h.high > 0.12 ? `belly${h.side}${h.high > 0.27 ? 1 : 0}` : `hip${h.side}`);
      else if (t < 106) out.push(`flank${h.side}`, ...(h.high < 0.14 ? [`hip${h.side}`] : []));
      if (t >= UNDER) out.push(`back${hi ? 1 : 0}`, `back${h.side}${hi ? 1 : 0}`, ...(h.high < 0.12 ? ['seat'] : []));
      if (h.high > 0.9 && t < 62) out.push('neck');
    }
    // The armpit: close to its middle, or the upper outer chest beside it, which is all of the far one that shows from the medic's side.
    for (const s of ['L', 'R']) if ((near(F.pit[s], h.part === 'torso' ? 0.098 : 0.112) || (h.part === 'torso' && h.high > 0.62 && h.high < 0.95 && Math.abs(h.turn) > 30 && Math.abs(h.turn) < 106)) && !(h.part === 'torso' && h.side !== s)) out.push(`pit${s}`);
    if (near(F.groin, 0.115) || (h.part === 'thigh' && h.u < 0.14) || (h.part === 'torso' && h.high < 0.12 && Math.abs(h.turn) < 45)) out.push('groin'); // sitting up, his thighs hide the middle of it
    return out;
  }
  // The place on him a spec names: ['forearm', 'L', 0.9] is near the left wrist; ['torso', 'L', 0.6, 40] is 40 degrees round from the front at 0.6 of
  // the way from hips to neck. Limb specs may add degrees round the limb from the side that faces the medic's eyes. Used by the button route and for resting hands.
  function spot([part, side, u, deg = 0], eye = null) {
    const F = frame();
    if (part === 'torso') { const a = (deg * Math.PI) / 180, w = side === 'R' ? -1 : 1, n = F.front.clone().multiplyScalar(Math.cos(a)).addScaledVector(F.left, w * Math.sin(a)).normalize(), len = F.neck.distanceTo(F.hip), c = F.at(F.hip, u * len, 0, 0.012), ray = { origin: c.clone().addScaledVector(n, 1), direction: n.clone().negate() }; let best = null; for (const [q, s, p0, p1, r] of F.bars) if (q === 'torso') { const t = meet(ray.origin, ray.direction, p0, p1, r); if (t != null && (!best || t < best)) best = t; } const point = ray.origin.addScaledVector(ray.direction, best ?? 0.86); return { part, side, point, normal: n, along: F.up.clone() }; }
    const [, , p0, p1, r] = F.bars.find((b) => b[0] === part && b[1] === (part === 'head' || part === 'neck' ? '' : side)), along = p1.clone().sub(p0).normalize(), axis = p0.clone().lerp(p1, u), n = (eye ? eye.clone().sub(axis) : part === 'head' || part === 'neck' ? F.front.clone() : V3(0, 1, 0)); n.addScaledVector(along, -n.dot(along)).normalize(); if (deg) n.applyAxisAngle(along, (deg * Math.PI) / 180);
    return { part, side, point: axis.addScaledVector(n, r), normal: n, along };
  }
  return { hit, patches, spot, frame, fresh: () => { now = null; } };
}
// The patches that make up each place the medic can sweep, rake or check, and how many of them are needed.
const limb = (n, s) => [0, 1, 2, 3].map((i) => `${n}${s}${i}`);
export const PLACES = {
  neck: { of: ['neck'], need: 1, go: [['neck', '', 0.3], ['neck', '', 0.7]] },
  armpitL: { of: ['pitL'], need: 1, go: [['torso', 'L', 0.72, 84]] }, armpitR: { of: ['pitR'], need: 1, go: [['torso', 'R', 0.72, 84]] },
  groin: { of: ['groin'], need: 1, go: [['torso', 'L', 0.02, 0], ['thigh', 'L', 0.06]] },
  armL: { of: limb('arm', 'L'), need: 3, go: [['upperarm', 'L', 0.25], ['upperarm', 'L', 0.75], ['forearm', 'L', 0.25], ['forearm', 'L', 0.8]] },
  armR: { of: limb('arm', 'R'), need: 3, go: [['upperarm', 'R', 0.25], ['upperarm', 'R', 0.75], ['forearm', 'R', 0.25], ['forearm', 'R', 0.8]] },
  legL: { of: limb('leg', 'L'), need: 3, go: [['thigh', 'L', 0.25], ['thigh', 'L', 0.75], ['shin', 'L', 0.25], ['shin', 'L', 0.8]] },
  legR: { of: limb('leg', 'R'), need: 3, go: [['thigh', 'R', 0.25], ['thigh', 'R', 0.75], ['shin', 'R', 0.25], ['shin', 'R', 0.8]] },
  torsoFront: { of: ['chestL1', 'chestR1', 'chestR0', 'chestL0', 'bellyL1', 'bellyR1', 'bellyR0', 'bellyL0'], need: 4, go: [['torso', 'L', 0.8, 30], ['torso', 'R', 0.6, 30], ['torso', 'L', 0.35, 20], ['torso', 'R', 0.2, 20]] },
  torsoBack: { of: ['back0', 'back1'], need: 2, go: [['torso', 'L', 0.75, 112], ['torso', 'L', 0.3, 112]] },
  front: { of: ['chestL0', 'chestL1', 'chestR0', 'chestR1'], need: 3, go: [['torso', 'R', 0.8, 30], ['torso', 'L', 0.8, 30], ['torso', 'L', 0.55, 30]] },
  back: { of: ['backL0', 'backL1', 'backR0', 'backR1'], need: 2, go: [['torso', 'L', 0.8, 150], ['torso', 'L', 0.35, 150]] },
};
