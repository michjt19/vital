// ict/io/anatomy.js — IO site geometry MEASURED from the rigged casualty (no hand-placed coordinates).
// Arms: positioning progress p (0 = arm at side, 1 = hand on the belly, arm against the side) drives the real skeleton;
// calibrate() samples hand, site and site normal at 41 values of p per side so validators stay pure and deterministic.
// Legs never move: the proximal and distal tibia sites are measured once in the supine pose.
// World frame (casualty.js): head toward −x, anterior = +y, patient's right = +z (so "medial" on the right leg is −z).
// Distances marked [SIM] are simulator geometry (where the landmark sits on this mesh), not doctrine; the doctrinal site
// descriptions are in config.js SITES and the step text.
export function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const angleDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180 / Math.PI;

export const ARM_BONES = { r: ['upperarm_r', 'lowerarm_r', 'hand_r'], l: ['upperarm_l', 'lowerarm_l', 'hand_l'] };
export const ARM_POSE = { r: 'io_target', l: 'io_target_l' };
// [SIM] proximal tibia: tuberosity sampled 3.5 cm distal to the knee joint centre; "one finger width" medial = 2 cm.
//       distal tibia: "two finger widths" proximal to the medial malleolus = 4 cm.
export const GEOM = { tubBelowKneeM: 0.035, fingerM: 0.02 };

const NS = 40;
const ARM = { r: { hand: [], site: [], normal: [] }, l: { hand: [], site: [], normal: [] } };
export const HAND_REST = { r: [0, 0, 0], l: [0, 0, 0] };    // palm on the belly (p = 1), filled by calibrate
export const SHOULDER = { r: [0, 0, 0], l: [0, 0, 0] };
export const LEG = { R_PT: null, R_DT: null, tuberosity: null, malleolus: null, knee: null, ankle: null, hipL: null, kneeL: null };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function tab(arr, p) { const x = Math.max(0, Math.min(1, p)) * NS, i = Math.min(NS - 1, Math.floor(x)); return lerp3(arr[i], arr[i + 1], x - i); }
export const handPos = (side, p) => tab(ARM[side].hand, p);
export const armSite = (side, p) => tab(ARM[side].site, p);
export const armNormal = (side, p) => norm(tab(ARM[side].normal, p));

// Left-arm target pose: the right arm's io_target mirrored across the sagittal plane. In the rig's rest space the lateral
// axis is x, so a mirrored bone rotation is (x, −y, −z, w) — the same relation the supine pose already has between sides.
function ensureLeftPose(meta) {
  if (meta.poses.io_target_l) return;
  const m = (q) => (q ? [q[0], -q[1], -q[2], q[3]] : [0, 0, 0, 1]), src = meta.poses.io_target;
  meta.poses.io_target_l = { ...meta.poses.supine, upperarm_l: m(src.upperarm_r), lowerarm_l: m(src.lowerarm_r), hand_l: m(src.hand_r) };
}
// Vertex mirrored across the sagittal plane (rest space: x → −x), nearest match on the mesh.
function mirrorVertex(cas, i) {
  const P = cas.mesh.geometry.attributes.position, x = -P.getX(i), y = P.getY(i), z = P.getZ(i);
  let best = i, bd = 1e9; for (let k = 0; k < P.count; k++) { const d = (P.getX(k) - x) ** 2 + (P.getY(k) - y) ** 2 + (P.getZ(k) - z) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}

export function calibrate(cas) {
  const v = (x) => [x.x, x.y, x.z];
  ensureLeftPose(cas.meta);
  const palm = { r: cas.meta.landmarks.palm_r, l: mirrorVertex(cas, cas.meta.landmarks.palm_r) };
  for (const side of ['r', 'l']) {
    const bones = ARM_BONES[side], pose = ARM_POSE[side], ua = `upperarm_${side}`, cl = `clavicle_${side}`;
    // site = most anterior (topmost) point of the proximal humerus in the positioned arm: over the greater tubercle
    cas.blend('supine', pose, 1, bones); cas.bakeCollider();
    const sh = v(cas.jointWorld(ua)), el = v(cas.jointWorld(`lowerarm_${side}`)), ax = norm(sub(el, sh));
    const names = cas.meta.bones.map((b) => b.name), dom = cas.dominantBones, n = dom.length;
    let best = -1, by = -9;
    for (let i = 0; i < n; i++) {
      const bn = names[dom[i]]; if (bn !== ua && bn !== cl) continue;
      const p = cas.fromCollider(i), t = dot(sub(p, sh), ax);
      if (t < 0.025 || t > 0.055) continue;
      if (p[1] > by) { by = p[1]; best = i; }
    }
    const T = ARM[side];
    for (let k = 0; k <= NS; k++) {
      cas.blend('supine', pose, k / NS, bones); cas.root.updateMatrixWorld(true);
      const s = v(cas.jointWorld(ua)), e = v(cas.jointWorld(`lowerarm_${side}`)), a = norm(sub(e, s));
      const site = v(cas.vertexWorld(best)), proj = add(s, scl(a, dot(sub(site, s), a)));
      T.hand[k] = v(cas.vertexWorld(palm[side])); T.site[k] = site; T.normal[k] = norm(sub(site, proj));
    }
    HAND_REST[side].splice(0, 3, ...T.hand[NS]); SHOULDER[side].splice(0, 3, ...sh);
    cas.blend('supine', pose, 0, bones);
  }
  cas.bakeCollider();
  // Right leg (supine, never moved).
  const knee = v(cas.jointWorld('calf_r')), ankle = v(cas.jointWorld('foot_r')), a = norm(sub(ankle, knee)), med = [0, 0, -1];
  // Skin just below the knee is skinned mostly to the thigh bone on this mesh, so both leg bones are accepted there.
  const KNEE_BONES = ['calf_r', 'thigh_r'];
  const probe = (o, d, bones, what) => { const r = cas.probeN(o, d, bones); if (!r) throw new Error(`IO calibrate: no skin found for ${what}`); return r; };
  const tub0 = add(knee, scl(a, GEOM.tubBelowKneeM)), tub = probe(add(tub0, [0, 0.3, 0]), [0, -1, 0], KNEE_BONES, 'tibial tuberosity');
  const ptO = add(tub.point, scl(med, GEOM.fingerM)), pt = probe(add(ptO, [0, 0.3, 0]), [0, -1, 0], KNEE_BONES, 'proximal tibia site');
  const mal = probe(add(ankle, [0, 0, -0.35]), [0, 0, 1], ['calf_r', 'foot_r'], 'medial malleolus');
  const dtO = sub(mal.point, scl(a, 2 * GEOM.fingerM)), dt = probe([dtO[0], dtO[1], dtO[2] - 0.35], [0, 0, 1], ['calf_r'], 'distal tibia site');
  Object.assign(LEG, { knee, ankle, axis: a, tuberosity: tub.point, malleolus: mal.point, R_PT: { pos: pt.point, normal: norm(pt.normal) }, R_DT: { pos: dt.point, normal: norm(dt.normal) },
    hipL: v(cas.jointWorld('thigh_l')), kneeL: v(cas.jointWorld('calf_l')) });
}

// Site position / outward normal for a site id at the current arm poses (S.pose = { r, l }).
export function siteGeom(id, pose = { r: 1, l: 1 }) {
  if (id === 'R_HU') return { pos: armSite('r', pose.r), normal: armNormal('r', pose.r) };
  if (id === 'L_HU') return { pos: armSite('l', pose.l), normal: armNormal('l', pose.l) };
  return LEG[id] ? { pos: LEG[id].pos, normal: LEG[id].normal } : null;
}
// Needle direction (tip inward) at `deg` from the inward normal, tilted toward the midline (deterministic reference
// direction used for default/fast-forward state and the instructional aim guide; scoring uses only the angle).
export function targetDir(id, pose, deg) {
  const g = siteGeom(id, pose), n = g.normal, mid = [0, 0, -Math.sign(g.pos[2]) || -1];
  let t = sub(mid, scl(n, dot(mid, n))); if (Math.hypot(...t) < 1e-6) t = [1, 0, 0]; t = norm(t);
  const r = deg * Math.PI / 180; return norm(add(scl(n, -Math.cos(r)), scl(t, Math.sin(r))));
}
// Angle between the needle and the site's surface normal (0° = perpendicular to the bone surface).
export const needleAngle = (aimDir, normal) => angleDeg(scl(aimDir, -1), normal);
