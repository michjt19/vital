// ict/io/anatomy.js — right upper extremity geometry MEASURED from the rigged casualty.
// Positioning progress p (0 = arm at side, palm up; 1 = hand on umbilicus) drives the real skeleton;
// calibrate() samples landmark positions at 41 values of p so validators stay pure and deterministic.
export const TISSUE_M = 0.018;                    // skin → cortex (soft tissue) at the humeral site
export function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const angleDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180 / Math.PI;
export const TARGET_DIR = norm([0, -1, -1]);       // needle tip 45° to the anterior plane, posteromedial (patient's right = +z)
export const ARM_BONES = ['upperarm_r', 'lowerarm_r', 'hand_r'];
export const HAND_REST_ON = [0, 0, 0];             // palm position when the hand rests on the umbilicus (filled by calibrate)
export const UMB = [0, 0, 0];
export const SHOULDER = [0, 0, 0];
const T = { hand: [], site: [], normal: [] };
const NS = 40;
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function tab(arr, p) { const x = Math.max(0, Math.min(1, p)) * NS, i = Math.min(NS - 1, Math.floor(x)); return lerp3(arr[i], arr[i + 1], x - i); }
export const handPos = (p) => tab(T.hand, p);
export const siteWorld = (p) => tab(T.site, p);
export const siteNormal = (p) => norm(tab(T.normal, p));

export function calibrate(cas) {
  const v = (x) => [x.x, x.y, x.z];
  // site = most anterior (topmost) point of the proximal humerus in the positioned arm: the greater tubercle
  cas.blend('supine', 'io_target', 1, ARM_BONES); cas.bakeCollider();
  const sh = v(cas.jointWorld('upperarm_r')), el = v(cas.jointWorld('lowerarm_r')), ax = norm(sub(el, sh));
  const names = cas.meta.bones.map((b) => b.name), dom = cas.dominantBones, n = dom.length;
  let best = -1, by = -9;
  for (let i = 0; i < n; i++) {
    const bn = names[dom[i]]; if (bn !== 'upperarm_r' && bn !== 'clavicle_r') continue;
    const p = cas.fromCollider(i), t = dot(sub(p, sh), ax);
    if (t < 0.025 || t > 0.055) continue;
    if (p[1] > by) { by = p[1]; best = i; }
  }
  for (let k = 0; k <= NS; k++) {
    cas.blend('supine', 'io_target', k / NS, ARM_BONES); cas.root.updateMatrixWorld(true);
    const s = v(cas.jointWorld('upperarm_r')), e = v(cas.jointWorld('lowerarm_r')), a = norm(sub(e, s));
    const site = v(cas.vertexWorld(best)), proj = add(s, scl(a, dot(sub(site, s), a)));
    T.hand[k] = v(cas.vertexWorld(cas.meta.landmarks.palm_r)); T.site[k] = site; T.normal[k] = norm(sub(site, proj));
  }
  HAND_REST_ON.splice(0, 3, ...T.hand[NS]); UMB.splice(0, 3, ...cas.landmark('umbilicus')); SHOULDER.splice(0, 3, ...sh);
  cas.blend('supine', 'io_target', 0, ARM_BONES); cas.bakeCollider();
  return best;
}
