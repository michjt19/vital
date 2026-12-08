// ict/nd/anatomy.js — chest landmarks for needle chest decompression, measured from the casualty at load.
// Patient frame in world: head −x, feet +x, anterior +y, patient RIGHT = +z.
// Landmarks are derived from the skeleton (clavicles, shoulder joints, spine) and the skin surface (probe), so the
// validated sites move with the body asset. Proportions are documented constants (see LANDMARK_MODEL) and are a
// teaching model: they place the 2nd ICS / 5th ICS within normal adult-male ranges, not patient-specific anatomy.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => len(sub(a, b));
export const angleDeg = (a, b) => (Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180) / Math.PI;
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Fractions are of the clavicle-line → umbilicus distance (x, along the body) and of the midline → shoulder-joint
// half-width (z, across the body). Tuned against the CC0 base mesh and checked visually (debug markers).
export const LANDMARK_MODEL = {
  mclZ: 0.5,          // midclavicular line: halfway along the clavicle span
  aalDeg: 72,         // anterior axillary line: chest-wall point seen 72° from vertical toward the injured side (supine)
  ics2X: 0.17,        // 2nd intercostal space (just above the 3rd rib) below the clavicle line
  nippleX: 0.37,      // nipple level (≈4th ICS in a supine adult male)
  ics5X: 0.45,        // 5th intercostal space (just above the 6th rib), lateral
  woundX: 0.6,        // entry wound: right lower anterior chest, below and medial to the nipple
  woundZ: 0.3,
};
const TORSO = ['spine_03', 'spine_02', 'spine_01', 'clavicle_r', 'clavicle_l', 'neck_01'];

export const AN = { ready: false, midZ: 0, side: 1, sites: {}, nipple: null, heart: null, wound: null, woundNormal: null, chestAxis: [1, 0, 0] };

export function calibrate(cas) {
  const J = (n) => { const v = cas.jointWorld(n); return [v.x, v.y, v.z]; };
  const clR = J('clavicle_r'), clL = J('clavicle_l'), shR = J('upperarm_r'), umb = cas.landmark('umbilicus');
  const midZ = (clR[2] + clL[2]) / 2, half = shR[2] - midZ, x0 = (clR[0] + shR[0]) / 2, span = umb[0] - x0, M = LANDMARK_MODEL;
  // Torso-bone hit preferred; a hit on any bone is accepted (with a warning) so a mesh change degrades loudly, not silently.
  const surf = (x, z) => { const h = cas.probeN([x, 1.2, z], [0, -1, 0], TORSO) || cas.probeN([x, 1.2, z], [0, -1, 0]);
    if (!h) throw new Error(`Needle-decompression landmark probe missed the body at x=${x.toFixed(3)}, z=${z.toFixed(3)} — check LANDMARK_MODEL against the body asset.`); return h; };
  AN.debug = { clR, clL, shR, umb, x0: (clR[0] + shR[0]) / 2 };
  const mk = (x, z, label, short) => { const s = surf(x, z); return { pos: s.point, normal: s.normal, label, short }; };
  // Lateral chest wall: aim a torso-only ray at the chest's center from 55° off vertical (toward the right side).
  const lateral = (x, label, short) => {
    const top = surf(x, midZ).point[1], c = [x, top * 0.45, midZ], a = (M.aalDeg * Math.PI) / 180, d = [0, Math.cos(a), Math.sin(a)];
    const h = cas.probeN(add(c, scl(d, 0.6)), scl(d, -1), TORSO);
    if (!h) throw new Error('Needle-decompression lateral-site probe missed the chest wall — check LANDMARK_MODEL.aalDeg.');
    return { pos: h.point, normal: h.normal, label, short };
  };
  AN.midZ = midZ; AN.chestAxis = [1, 0, 0];
  AN.sites = {
    ant: mk(x0 + span * M.ics2X, midZ + half * M.mclZ, '2nd intercostal space, midclavicular line', '2nd ICS MCL'),
    lat: lateral(x0 + span * M.ics5X, '5th intercostal space, anterior axillary line', '5th ICS AAL'),
  };
  AN.nipple = surf(x0 + span * M.nippleX, midZ + half * M.mclZ).point;
  const w = surf(x0 + span * M.woundX, midZ + half * M.woundZ); AN.wound = w.point; AN.woundNormal = w.normal;
  // Heart: left of midline, deep to the sternum at nipple level (direction check only — never rendered).
  AN.heart = [x0 + span * 0.42, AN.nipple[1] - 0.09, midZ - half * 0.18];
  AN.ribGap = span * 0.09; // ≈ one intercostal space along the body axis
  AN.ready = true;
  return AN;
}

// Which accepted site (if any) a point is at, within r metres.
export function siteAt(p, r) { let best = null; for (const [k, s] of Object.entries(AN.sites)) { const d = dist(p, s.pos); if (d <= r && (!best || d < best.d)) best = { key: k, d }; } return best; }
export const nearestSite = (p) => Object.entries(AN.sites).map(([k, s]) => ({ key: k, d: dist(p, s.pos), s })).sort((a, b) => a.d - b.d)[0];
export const onRightChest = (p) => p[2] > AN.midZ + 0.02;
// Medial to the nipple line (toward the sternum/heart) on the right chest.
export const medialToNipple = (p, tolM = 0.006) => p[2] < AN.nipple[2] - tolM;
// Needle direction checks: dir points INTO the chest (tip direction).
export const perpErrDeg = (dir, n) => angleDeg(dir, scl(n, -1));
// Medial tilt toward the mediastinum/heart: how far the tip direction leans toward the midline (−z) past perpendicular.
export function medialTiltDeg(dir, n) {
  const inward = scl(n, -1), medial = norm(sub([0, 0, -1], scl(inward, dot([0, 0, -1], inward))));
  const along = dot(norm(dir), medial), perp = dot(norm(dir), inward);
  return (Math.atan2(along, perp) * 180) / Math.PI;
}
