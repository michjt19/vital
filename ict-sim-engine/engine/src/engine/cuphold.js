// cuphold.js — the seated patient holds the specimen cup: forearm forward, thumb side up, fingers around the cup.
// Visual only. take(side) returns where the cup's middle is; release() puts every bone back exactly as it was.
import { THREE } from './render.js';
import { turn, swing } from './rigpose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FINGERS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
const CURL = { index: [38, 42, 20], middle: [40, 44, 20], ring: [42, 44, 20], pinky: [42, 44, 20], thumb: [6, 14, 14] }; // degrees per joint, toward the palm
const FROM_PALM = 0.045; // cup's middle, metres off the palm

export function createCupHold(cas) {
  let held = null;
  const names = (s) => [`lowerarm_${s}`, `hand_${s}`, ...FINGERS.flatMap((f) => [1, 2, 3].map((k) => `${f}_0${k}_${s}`))];
  const at = (n) => cas.jointWorld(n), rotate = (n, axis, angle) => turn(cas.bones[n], new THREE.Quaternion().setFromAxisAngle(axis, angle));
  const done = () => { cas.root.updateMatrixWorld(true); cas.bakeCollider(); };
  // Which way the fingers point, where the thumb side is, and which way the palm faces.
  function axes(s) {
    const F = at(`middle_01_${s}`).sub(at(`hand_${s}`)).normalize(), T = at(`index_01_${s}`).sub(at(`pinky_01_${s}`)); T.addScaledVector(F, -T.dot(F)).normalize();
    return { F, T, P: s === 'r' ? T.clone().cross(F) : F.clone().cross(T) };
  }
  function release() {
    if (!held) return;
    Object.entries(held.was).forEach(([n, q]) => cas.bones[n].quaternion.copy(q)); held = null; done();
  }
  function take(s) {
    if (held?.side === s) return held.cup.clone();
    release();
    const was = Object.fromEntries(names(s).map((n) => [n, cas.bones[n].quaternion.clone()])), inward = s === 'l' ? -1 : 1;
    swing(cas, `lowerarm_${s}`, `hand_${s}`, V(inward * 0.3, 0.02, 0.95));
    // Turn the thumb side up: most of it in the forearm, the way an arm really turns, the rest at the wrist.
    const fore = at(`hand_${s}`).sub(at(`lowerarm_${s}`)).normalize(), up = V(0, 1, 0).addScaledVector(fore, -fore.y).normalize();
    const t = axes(s).T.addScaledVector(fore, -axes(s).T.dot(fore)).normalize(), angle = Math.atan2(t.clone().cross(up).dot(fore), t.dot(up));
    rotate(`lowerarm_${s}`, fore, angle * 0.6);
    const now = axes(s), want = new THREE.Matrix4().makeBasis(fore, up, fore.clone().cross(up)), have = new THREE.Matrix4().makeBasis(now.F, now.T, now.F.clone().cross(now.T));
    turn(cas.bones[`hand_${s}`], new THREE.Quaternion().setFromRotationMatrix(want.multiply(have.transpose())));
    const { P } = axes(s);
    FINGERS.forEach((f) => CURL[f].forEach((deg, k) => {
      const n = `${f}_0${k + 1}_${s}`, next = k < 2 ? `${f}_0${k + 2}_${s}` : null, dir = next ? at(next).sub(at(n)).normalize() : at(n).sub(at(`${f}_02_${s}`)).normalize();
      const axis = dir.clone().cross(P); if (axis.lengthSq() > 1e-6) rotate(n, axis.normalize(), (deg * Math.PI) / 180);
    }));
    const cup = at(`hand_${s}`).lerp(at(`middle_01_${s}`), 0.92).addScaledVector(P, FROM_PALM);
    held = { side: s, was, cup }; done();
    return cup.clone();
  }
  return { take, release, get side() { return held?.side || null; } };
}
