// common.js — what the hands-on actions of the medical lane share: how exact a hand has to be, where to look from, how he sits or lies for
// the work, and where things go on him. L is what lane/player.js hands to every action.
import { V3 } from '../scene/people.js';
import { UP, FAR, FINE, ease, aim, reachable, hold, tween } from '../../lane/hands.js';
import { sweep } from '../../lane/moves.js';

// [SIM] How exact a movement must be, so a mouse or a finger can do it. Simulator tolerances: never shown, never doctrine.
export const TOL = {
  airwaySec: 3,       // look in his mouth and listen
  skinSec: 1.2,       // a hand on his skin
  tempSec: 1.5,       // the thermometer at his forehead
  gearSec: 1.2,       // a hand on his mask
  clickSec: 0.45,     // push the injector this long before it clicks
  rubSec: 10,         // rub the spot after the injector (Label)
  fillSec: 2.5,       // the mask's bag, at 10 liters a minute or more
  maskSec: 0.8,       // the mask against his face
  cleanM: 0.16,       // how far the antiseptic must travel over the skin (m)
  slowPushSec: 10,    // a slow push takes at least this long here; the real one is longer
  mouthSec: 1.5,      // something held to his mouth
  capPx: 110,         // twist the cap: drag this far
};
export const lower = (s) => s[0].toLowerCase() + s.slice(1);
export const flat = (L) => !!L.flags.flat;
// Where to look from: the same thing seen with him sitting and with him lying down.
const SEEN = { face: ['sitFace', 'face'], chest: ['sitChest', 'chest'], thigh: ['sitThigh', 'thigh'], arm: ['sitArm', 'arm'], elbow: ['sitArm', 'elbow'], armR: ['sitArmR', 'armR'], sting: ['sitArmR', 'sting'], whole: ['front', 'all'], over: ['front', 'over'] };
export const see = (L, what) => SEEN[what][flat(L) ? 1 : 0];
// A hand laid on him.
export const lay = (L, h, how = 'tips', { hand = 'r', along, ...o } = {}) => L.med.to(hand, h.point, h.normal, along || aim(L, h.point, h.normal, hand), { how, quick: 26, ...o });
export const rub = (L, o) => sweep(L, { lay: (h, how, more) => lay(L, h, how, more), ...o });
// Sitting, he holds his arms loose for the work. Lying down they are already where the medic needs them.
export const armsOpen = (L) => (flat(L) || L.him.pose() === 'open' ? Promise.resolve() : L.him.go('open', L.reduced ? 0 : 0.9));
// A named place on him, on his real skin or clothes. spec: trauma/scene/parts.js. bare: under his clothes.
export function on(L, spec, { bare = false, eye = L.stage.camera.position } = {}) { const q = L.parts.spot(spec, spec[0] === 'torso' ? null : eye), s = L.him.skinAt(q.point, q.normal, { bare, lift: 0.10 }); return { ...q, point: s.point, normal: s.part ? s.normal.lerp(q.normal, 0.5).normalize() : q.normal }; }
// Fingers and thumb on his chin, the arm held low so his face stays in sight.
export const chin = (L) => { const f = L.him.face('mouth'); return { key: 'chin', point: f.point.addScaledVector(f.up, -0.034).addScaledVector(f.normal, -0.004), normal: f.normal.multiplyScalar(0.7).addScaledVector(f.up, -0.7).normalize() }; };
export const atChin = (L) => { const q = chin(L); L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'pinch', quick: 16 }); };
export const isHead = (h) => !!h && (h.part === 'head' || h.part === 'neck');
// Something in the medic's hand, in front of the eyes. at: [right, up, away] (m).
export function before(L, [r, u, f]) { const c = L.stage.camera, R = V3(1, 0, 0).applyQuaternion(c.quaternion), U = V3(0, 1, 0).applyQuaternion(c.quaternion), F = c.getWorldDirection(V3()); return { point: c.position.clone().addScaledVector(R, r).addScaledVector(U, u).addScaledVector(F, f), R, U, F }; }
// A fist round something long that stands along `axis` with its lower end at `foot`: the palm comes from the right, fingers pointing away.
export function fist(L, foot, axis, up = 0.085, side = 'r', quick = 24) { const { R, F } = before(L, [0, 0, 0]), n = R.clone().multiplyScalar(side === 'r' ? 1 : -1).addScaledVector(axis, -R.dot(axis) * (side === 'r' ? 1 : -1)).normalize(), f = F.clone().addScaledVector(axis, -F.dot(axis)); f.addScaledVector(n, -f.dot(n)).normalize(); L.med.to(side, foot.clone().addScaledVector(axis, up), n, f, { how: 'grip', quick }); }
// Moves something shown on its own (not held by a hand bone) smoothly to where it should be.
export function glide(o, point, quat, k) { if (!o.userData.placed) { o.position.copy(point); o.quaternion.copy(quat); o.userData.placed = true; return; } o.position.lerp(point, k); o.quaternion.slerp(quat, k); }
export { V3, UP, FAR, FINE, ease, aim, reachable, hold, tween };
