// ict/ci/anatomy.js — chest landmarks for ICT 081-000-0037, measured from the casualty mesh at scene creation (same method
// as the needle-decompression skill, both sides). World axes: +x toward the feet, +y up, supine casualty. Proportions are
// [SIM] constants of a teaching model, not patient-specific anatomy.
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const M = { mclZ: 0.5, latDeg: 72, ics2X: 0.17, nippleX: 0.37, ics5X: 0.45, axillaX: 0.3, axillaZ: 0.93, woundX: 0.045, woundZ: 0.72 };
const TORSO = ['spine_03', 'spine_02', 'spine_01', 'clavicle_r', 'clavicle_l', 'neck_01'];

export const AN = { ready: false, sites: {}, joints: {}, midZ: 0, rs: 1, nippleOff: 0, x0: 0, span: 0 };

export function calibrate(cas) {
  const J = (n) => cas.jointWorld(n).toArray();
  AN.joints = Object.fromEntries(['clavicle_r', 'clavicle_l', 'upperarm_r', 'upperarm_l', 'lowerarm_r', 'lowerarm_l', 'hand_r', 'hand_l', 'neck_01', 'head'].map((b) => [b, J(b)]));
  const j = AN.joints, umb = cas.landmark('umbilicus');
  const midZ = (j.clavicle_r[2] + j.clavicle_l[2]) / 2, half = j.upperarm_r[2] - midZ; // half > 0 when the casualty's right is +z
  const x0 = (j.clavicle_r[0] + j.upperarm_r[0]) / 2, span = umb[0] - x0;
  const surf = (x, z) => { const h = cas.probeN([x, 1.2, z], [0, -1, 0], TORSO) || cas.probeN([x, 1.2, z], [0, -1, 0]);
    if (!h) throw new Error(`ci anatomy: no skin found at x=${x.toFixed(3)}, z=${z.toFixed(3)}`); return h; };
  const lateral = (x, sign) => {
    const top = surf(x, midZ).point[1], c = [x, top * 0.45, midZ], a = (M.latDeg * Math.PI) / 180, d = [0, Math.cos(a), sign * Math.sin(a)];
    const h = cas.probeN(add(c, scl(d, 0.6)), scl(d, -1), TORSO);
    if (!h) throw new Error('ci anatomy: lateral chest-wall probe missed'); return h;
  };
  const mk = (h) => ({ pos: h.point, normal: h.normal });
  const rs = Math.sign(half) || 1;
  AN.midZ = midZ; AN.rs = rs; AN.x0 = x0; AN.span = span;
  AN.nippleOff = Math.abs(half) * M.mclZ;
  AN.sites = {
    L: { ant: mk(surf(x0 + span * M.ics2X, midZ - half * M.mclZ)), lat: mk(lateral(x0 + span * M.ics5X, -rs)) },
    R: { ant: mk(surf(x0 + span * M.ics2X, midZ + half * M.mclZ)), lat: mk(lateral(x0 + span * M.ics5X, rs)) },
  };
  const w = surf(x0 + span * M.woundX, midZ - half * M.woundZ); AN.wound = w.point; AN.woundNormal = w.normal;
  AN.axillaL = surf(x0 + span * M.axillaX, midZ - half * M.axillaZ).point;
  AN.axillaR = surf(x0 + span * M.axillaX, midZ + half * M.axillaZ).point;
  AN.medialPt = surf(x0 + span * 0.3, midZ - half * 0.16).point;
  AN.front = surf(x0 + span * 0.55, midZ).point;
  AN.ready = true;
  return AN;
}

// Which side of the chest a point is on: the casualty's left or right.
export const sideOf = (p) => ((p[2] - AN.midZ) * AN.rs >= 0 ? 'R' : 'L');

// Side, named site (or none) and the nipple-line rule for a drop on the chest. The nipple-line rule is tested first and has
// no margin: a point medial to the line is "medial" and at no site, even inside the anterior site's radius. The 0.1 mm
// term only keeps the site's own centre, which lies on the line, from flipping on float rounding.
export function classifyChest(info, tol) {
  const p = info.point, side = sideOf(p), S = AN.sites[side];
  const medial = Math.abs(p[2] - AN.midZ) < AN.nippleOff - 1e-4 && p[0] > AN.x0 && p[0] < AN.x0 + AN.span * 0.7;
  let site = null, best = Infinity;
  if (!medial) for (const k of ['ant', 'lat']) { const d = dist(p, S[k].pos); if (d <= tol.siteM && d < best) { best = d; site = k; } }
  return { side, site, medial };
}

// Exposure region under a shears drop.
export function regionOf(info, tol) {
  const p = info.point;
  if (dist(p, AN.wound) <= tol.regionM) return 'anterior';
  if (dist(p, AN.axillaL) <= tol.regionM) return 'axillaL';
  if (dist(p, AN.axillaR) <= tol.regionM) return 'axillaR';
  if (info.part === 'arm' && Math.abs(p[0] - AN.joints.upperarm_r[0]) < 0.08) return sideOf(p) === 'R' ? 'axillaR' : 'axillaL';
  return info.part === 'torso' ? 'anterior' : null;
}
