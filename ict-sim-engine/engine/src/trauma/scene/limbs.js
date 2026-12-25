// limbs.js — trauma lane scene: placing arms, hands and fingers on the shared skeleton. World directions throughout.
import { THREE } from '../../engine/render.js';
import { turn, swing } from '../../engine/rigpose.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const rot = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(V3(...ax).normalize(), deg * Math.PI / 180);
// Puts the wrist at `to` with the elbow leaning toward `pole` (two bones, straightens if it is out of reach). Returns how far short it fell.
export function reach(cas, s, to, pole) {
  const A = cas.jointWorld('upperarm_' + s), B = cas.jointWorld('lowerarm_' + s), C = cas.jointWorld('hand_' + s), a = A.distanceTo(B), b = B.distanceTo(C), d = to.clone().sub(A), full = d.length(), l = Math.min(full, (a + b) * 0.995); d.normalize();
  const k = (a * a + l * l - b * b) / (2 * l), h = Math.sqrt(Math.max(0, a * a - k * k)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), E = A.clone().addScaledVector(d, k).addScaledVector(p, h);
  swing(cas, 'upperarm_' + s, 'lowerarm_' + s, E.sub(A)); const B2 = cas.jointWorld('lowerarm_' + s); swing(cas, 'lowerarm_' + s, 'hand_' + s, A.clone().addScaledVector(d, l).sub(B2)); return full - l;
}
const frame = (a, b) => new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b));
function handAxes(cas, s) { const h = cas.jointWorld('hand_' + s), F = cas.jointWorld('middle_01_' + s).sub(h).normalize(), P = cas.jointWorld('index_01_' + s).sub(h).cross(cas.jointWorld('pinky_01_' + s).sub(h)).normalize().multiplyScalar(s === 'r' ? 1 : -1); P.addScaledVector(F, -P.dot(F)).normalize(); return [F, P]; }
// Fingers along `f`, palm facing `p`. The forearm takes half of the twist, as a real one does. Returns the axis the fingers curl about.
export function orient(cas, s, f, p) {
  const f1 = f.clone().normalize(), p1 = p.clone().addScaledVector(f1, -p.dot(f1)).normalize(), want = frame(f1, p1), delta = () => { const [F, P] = handAxes(cas, s); return new THREE.Quaternion().setFromRotationMatrix(want.clone().multiply(frame(F, P).transpose())); };
  const q = delta(), ax = cas.jointWorld('hand_' + s).sub(cas.jointWorld('lowerarm_' + s)).normalize(), tw = 2 * Math.atan2(V3(q.x, q.y, q.z).dot(ax), q.w), t = ((tw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  turn(cas.bones['lowerarm_' + s], new THREE.Quaternion().setFromAxisAngle(ax, t * 0.55)); turn(cas.bones['hand_' + s], delta()); return f1.clone().cross(p1).normalize();
}
// Curl fingers, degrees per joint: { index: [a, b, c], … }.
export function fingers(cas, s, ax, set) { for (const [f, d] of Object.entries(set)) d.forEach((a, k) => { const b = cas.bones[`${f}_0${k + 1}_${s}`]; if (b) turn(b, new THREE.Quaternion().setFromAxisAngle(ax, a * Math.PI / 180)); }); }
