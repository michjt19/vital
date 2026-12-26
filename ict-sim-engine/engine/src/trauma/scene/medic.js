// medic.js — trauma lane scene: the medic's own arms, seen from their eyes. Each hand is given a place and a way of touching it;
// the arm follows. Bare hands until the gloves go on.
import { THREE } from '../../engine/render.js';
import { V3, T, withLight } from './cloth.js';
import { makeSoldier } from './soldier.js';
import { turn, swing } from '../../engine/rigpose.js';
import { reach, orient } from './limbs.js';

const UP = V3(0, 1, 0), LEAN = 0.85, TIP = 0.021, PAD = 0.0085; // TIP: last joint to the finger's end; PAD: middle of a gloved fingertip to its skin (m)
// How the hand meets the place it touches. f: how far the hand tips down toward the surface (0 flat along it, 1 straight at it).
// curl: how far each finger joint bends, in degrees from straight. on: which part of the hand goes to the place. thumb: it closes on the fingertip.
const all = (a, b, c) => ({ index: [a, b, c], middle: [a + 1, b, c], ring: [a + 2, b, c], pinky: [a + 3, b, c] });
export const TOUCH = {
  flat: { f: 0.06, on: 'pads', curl: all(3, 5, 4) },                          // fingers laid flat on it
  tips: { f: 0.40, on: 'tips', curl: all(10, 20, 12) },                       // fingertips on it
  two: { f: 0.42, on: 'tips', curl: { index: [8, 18, 12], middle: [12, 20, 12], ring: [58, 78, 45], pinky: [62, 78, 45] }, thumb: 'tuck' }, // two fingers: a pulse
  rake: { f: 0.34, on: 'tips', curl: all(20, 42, 28) },                       // bent fingers drawn along
  pinch: { f: 0.40, on: 'pinch', curl: { index: [34, 44, 18], middle: [40, 48, 22], ring: [52, 60, 34], pinky: [58, 62, 36] }, thumb: 'meet' }, // holding something small
  fine: { f: 0.10, on: 'pinch', curl: { index: [26, 40, 14], middle: [32, 46, 18], ring: [46, 58, 32], pinky: [54, 62, 36] }, thumb: 'meet' }, // fingertips on a needle or syringe, the hand held off to the side
  grip: { f: 0.24, on: 'fist', curl: all(64, 82, 48), thumb: 'over' },        // closed round something
  open: { f: 0.0, on: 'wrist', curl: all(12, 18, 12) },
};

// clean: no field dirt on hands or gloves (the medical lane).
export function makeMedic(R, D, { clean = false } = {}) {
  const s = makeSoldier({ ...R, pad: null }, D, { medic: true, clean }), c = s.cas, bones = Object.values(c.bones); c.applyPose('supine');
  const rest = bones.map((b) => b.quaternion.clone()), bare = s.meshes.body.material, glove = withLight(new THREE.MeshStandardMaterial({ map: bare.map, color: 0xffffff, roughness: 0.46, envMapIntensity: 0.55 }), { moves: true, whose: 'me' });
  // Thin blue gloves: the knuckles and nails of the hand show through, the film creases, dust sits in the creases.
  // Blood on the gloves after they touch it: it smears on in patches, so clean glove still shows between them.
  const SMEAR = { value: 0 }, made = glove.onBeforeCompile, named = glove.customProgramCacheKey.bind(glove);
  glove.onBeforeCompile = (sh, r) => { made(sh, r); sh.uniforms.uSmear = SMEAR; sh.uniforms.uCamo = { value: T.camo }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSmear; uniform sampler2D uCamo; varying vec3 vR;').replace('#include <map_fragment>', `#include <map_fragment>
{ float s = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)), c = texture2D(uCamo, vR.xy * vec2(60.0, 26.0) + vR.z * 13.0).a, g = texture2D(uCamo, vR.xy * vec2(15.0, 6.0) - vR.z * 4.0).a; diffuseColor.rgb = vec3(0.024, 0.055, 0.112) * (0.55 + 1.15 * smoothstep(0.08, 0.55, s)) * (0.84 + 0.32 * c); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.08, 0.06), smoothstep(0.62, 0.80, g) * ${clean ? '0.0' : '0.35'}); }`)
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float h = texture2D(uCamo, vec2(vR.x * 34.0 + vR.z * 9.0, vR.y * 16.0)).a * 0.0016, dx = dFdx(h), dy = dFdy(h); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (dx * r1 + dy * r2)); }`)
  .replace('#include <lights_physical_fragment>', `{ float n = texture2D(uCamo, vR.xy * vec2(13.0, 5.0) + vR.z * 4.0).a * 0.62 + texture2D(uCamo, vR.xy * vec2(44.0, 17.0) + vR.z * 11.0).a * 0.38, t = mix(0.95, 0.46, uSmear), m = smoothstep(t, t + 0.10, n) * step(0.001, uSmear);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.070, 0.005, 0.004), m * 0.92); roughnessFactor = mix(roughnessFactor, 0.34, m); }
#include <lights_physical_fragment>`); };
  glove.customProgramCacheKey = () => named() + '|smear' + (clean ? 'clean' : '');
  const state = {}, held = {}; for (const k of ['l', 'r']) state[k] = { on: false, at: V3(), f: V3(0, 0, 1), p: V3(0, -1, 0), curl: structuredClone(TOUCH.open.curl), touch: 'wrist', thumb: 0, off: {}, want: null, quick: 9 };
  const heading = V3(-1, 0, 0), right = V3(), lean = V3(); let first = true;
  // Hand `side` to `point` on a surface facing `normal`, fingers pointing along `along`. opt: how (see TOUCH), roll (degrees about the normal), quick (higher = faster), press (m into the surface).
  function to(side, point, normal, along, opt = {}) {
    const how = TOUCH[opt.how || 'flat'], n = normal.clone().normalize(), a = along.clone().addScaledVector(n, -along.dot(n)).normalize(), f = a.multiplyScalar(1 - how.f).addScaledVector(n, -how.f).normalize(), p = n.clone().negate().addScaledVector(f, n.dot(f)).normalize();
    if (opt.roll) p.applyAxisAngle(f, opt.roll * Math.PI / 180);
    state[side].want = { point: point.clone().addScaledVector(n, (how.on === 'pads' || how.on === 'tips' ? PAD : 0) - (opt.press || 0)), f, p, curl: how.curl, on: how.on, thumb: how.thumb || (how.on === 'wrist' ? '' : 'beside') }; state[side].quick = opt.quick || 9;
  }
  const away = (side) => { state[side].want = null; };
  const across = (h, side) => h.f.clone().cross(h.p).multiplyScalar(side === 'r' ? -1 : 1).normalize(); // toward the thumb
  // Bends each finger from straight. The spread between them stays as it is.
  function bend(side, h) {
    const J = (n) => c.jointWorld(`${n}_${side}`), th = across(h, side), dir = (deg, out) => h.f.clone().multiplyScalar(Math.cos(deg * Math.PI / 180)).addScaledVector(h.p, Math.sin(deg * Math.PI / 180)).addScaledVector(th, out).normalize();
    for (const [f, d] of Object.entries(h.curl)) { const base = J(f + '_01'), l = J(f + '_02').sub(base).normalize().dot(th) * Math.max(0.15, 1 - d[0] / 70); swing(c, `${f}_01_${side}`, `${f}_02_${side}`, dir(d[0], l)); swing(c, `${f}_02_${side}`, `${f}_03_${side}`, dir(d[0] + d[1], l * 0.8)); const b3 = c.bones[`${f}_03_${side}`]; turn(b3, new THREE.Quaternion().setFromAxisAngle(h.f.clone().cross(h.p).normalize(), (d[2] - 8) * Math.PI / 180)); }
  }
  const tip = (side, f) => { const a = c.jointWorld(`${f}_03_${side}`), b = c.jointWorld(`${f}_02_${side}`); return a.clone().add(a.clone().sub(b).normalize().multiplyScalar(TIP)); };
  // The part of the hand that goes to the place.
  const CONTACT = {
    wrist: (side) => c.jointWorld('hand_' + side), pads: (side) => c.jointWorld('middle_02_' + side).lerp(c.jointWorld('index_02_' + side), 0.5),
    tips: (side) => tip(side, 'index').lerp(tip(side, 'middle'), 0.5), pinch: (side, h) => tip(side, 'index').addScaledVector(h.p, 0.011), fist: (side, h) => c.jointWorld('middle_01_' + side).addScaledVector(h.p, 0.030).addScaledVector(h.f, 0.012),
  };
  // The thumb: closed on the fingertip, tucked under, over the fingers, or lying beside the hand.
  function thumb(side, h, how, k) {
    if (!how || k < 0.02) return; const q = CONTACT[how === 'meet' ? 'pinch' : 'fist'](side, h), th = across(h, side), goal = how === 'meet' ? q.addScaledVector(h.p, 0.002).addScaledVector(h.f, -0.004) : how === 'beside' ? c.jointWorld('index_01_' + side).addScaledVector(th, 0.036).addScaledVector(h.p, 0.004) : how === 'tuck' ? c.jointWorld('ring_02_' + side).addScaledVector(h.p, 0.022) : c.jointWorld('middle_02_' + side).addScaledVector(h.p, 0.016).addScaledVector(th, 0.012);
    for (const [a, b, m] of [['thumb_01_', 'thumb_02_', 0.75], ['thumb_02_', 'thumb_03_', 1]]) { const A = c.jointWorld(a + side), now = c.jointWorld(b + side).sub(A).normalize(), want = goal.clone().sub(A).normalize(); swing(c, a + side, b + side, now.lerp(want, m * k).normalize()); }
    const b3 = c.bones['thumb_03_' + side], A = c.jointWorld('thumb_03_' + side), now = A.clone().sub(c.jointWorld('thumb_02_' + side)).normalize(), want = goal.clone().sub(A); if (want.length() > 0.008) turn(b3, new THREE.Quaternion().setFromUnitVectors(now, now.clone().lerp(want.normalize(), 0.8 * k).normalize()));
  }
  // Something carried in the hand. at: from the part of the hand that touches (above) to the thing's own origin: [along the fingers, out of the palm, toward the thumb], m.
  function hold(side, obj, at = [0, 0, 0], turnBy = null) { drop(side); held[side] = { obj, at, turnBy }; R.scene.add(obj); }
  function drop(side) { const h = held[side]; if (!h) return null; delete held[side]; return h.obj; }

  // Where the wrist must be so that the right part of the hand lands on the place. How far that part is from the wrist is measured on the hand itself, one frame behind.
  const GUESS = { wrist: [0, 0, 0], pads: [0.13, 0.01, 0.02], tips: [0.16, 0.05, 0.02], pinch: [0.12, 0.07, 0.02], fist: [0.10, 0.03, 0] };
  const wristFor = (side, w) => { const h = state[side], [a, b, t] = h.off[w.on] || GUESS[w.on], th = w.f.clone().cross(w.p).multiplyScalar(side === 'r' ? -1 : 1).normalize(); return w.point.clone().addScaledVector(w.f, -a).addScaledVector(w.p, -b).addScaledVector(th, -t); };

  function update(dt, cam) {
    const look = cam.getWorldDirection(V3()), flat = V3(look.x, 0, look.z); if (flat.lengthSq() > 0.02) heading.lerp(flat.normalize(), first ? 1 : 1 - Math.exp(-dt * 6)).normalize(); right.crossVectors(heading, UP);
    bones.forEach((b, i) => b.quaternion.copy(rest[i]));
    const f2 = heading.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(UP, -Math.sin(LEAN)), u2 = right.clone().cross(f2);
    c.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right.clone().negate(), u2, f2)); c.root.updateMatrixWorld(true);
    const sh = c.jointWorld('upperarm_l').add(c.jointWorld('upperarm_r')).multiplyScalar(0.5); c.root.position.add(cam.position.clone().addScaledVector(UP, -0.31).addScaledVector(heading, -0.03).sub(sh)); c.root.updateMatrixWorld(true);
    // His shoulders come forward only as far as the hands need: the arms stay long and come into view from below.
    { const need = V3(); for (const side of ['l', 'r']) { const w = state[side].want; if (!w) continue; const A = c.jointWorld('upperarm_' + side), d = wristFor(side, w).sub(A), full = A.distanceTo(c.jointWorld('lowerarm_' + side)) + c.jointWorld('lowerarm_' + side).distanceTo(c.jointWorld('hand_' + side)), short = d.length() - full * 0.97; if (short > 0) { d.normalize().multiplyScalar(Math.min(0.42, short)); if (d.length() > need.length()) need.copy(d); } } lean.lerp(need, first ? 1 : 1 - Math.exp(-dt * 10)); c.root.position.add(lean); c.root.updateMatrixWorld(true); }
    let any = false;
    for (const [side, sg] of [['l', -1], ['r', 1]]) {
      const h = state[side], idle = { point: cam.position.clone().addScaledVector(UP, -0.78).addScaledVector(heading, -0.16).addScaledVector(right, sg * 0.30), f: heading.clone().addScaledVector(UP, -0.4).normalize(), p: V3(0, -1, 0).addScaledVector(right, -sg * 0.5).normalize(), curl: TOUCH.open.curl, on: 'wrist', thumb: '' }, w = h.want || idle, k = first ? 1 : 1 - Math.exp(-dt * h.quick);
      h.f.lerp(w.f, k).normalize(); h.p.lerp(w.p, k).addScaledVector(h.f, 0).normalize(); h.p.addScaledVector(h.f, -h.p.dot(h.f)).normalize(); for (const f of Object.keys(h.curl)) h.curl[f] = h.curl[f].map((v, i) => v + (w.curl[f][i] - v) * k); if (h.thumbHow !== w.thumb) { h.thumbHow = w.thumb; h.thumb = 0; } h.thumb += (1 - h.thumb) * k;
      const goal = wristFor(side, w); h.at.lerp(goal, k); const seen = h.want || h.at.distanceTo(idle.point) > 0.05; any ||= !!seen;
      reach(c, side, h.at, V3(right.x * sg * 0.35, -1, right.z * sg * 0.35).addScaledVector(heading, -0.6)); orient(c, side, h.f, h.p); bend(side, h); thumb(side, h, h.thumbHow, h.thumb);
      const wr = c.jointWorld('hand_' + side), th = across(h, side), touch = CONTACT[w.on](side, h), e = touch.clone().sub(wr); h.off[w.on] = [e.dot(h.f), e.dot(h.p), e.dot(th)];
      const o = held[side]; if (o) { const p = h.p; o.obj.position.copy(touch).addScaledVector(h.f, o.at[0]).addScaledVector(p, o.at[1]).addScaledVector(th, o.at[2]); if (o.turnBy !== 'free') { o.obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(h.f, p, h.f.clone().cross(p))); if (o.turnBy) o.obj.quaternion.multiply(o.turnBy); } }
    }
    first = false; c.root.visible = any; return any;
  }
  return { s, meshes: s.meshes, to, away, hold, drop, held: (side) => held[side]?.obj || null, gloves: (on) => { s.meshes.body.material = on ? glove : bare; }, smear: (k) => { SMEAR.value = Math.max(SMEAR.value, k); }, update, arrived: (side) => !state[side].want || state[side].at.distanceTo(wristFor(side, state[side].want)) < 0.012, wrist: (side) => state[side].at.clone(), right: () => right.clone(), snapHands: () => { first = true; } };
}
