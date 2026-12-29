// casescene.js — the 3D side of a sick-call case: a patient seated on an exam table in PT uniform, boots and socks, with the
// skin change on the forefeet (spec.site 'foot'), a boil under a dressing on the left knee ('knee'), or nothing to see and a
// belly to check ('belly': the patient can also lie back), or a rash or cut on the left 'forearm' or 'shin' (casewound.js), or his 'mouth' (casemouth.js). `lying` = he
// is on his back for the whole visit; `comms` = a table of phones and radios in the room. spec comes from the case (config.js). `iv` = an IV line can be started (caseiv.js). Visual and hit-testing only;
// no grading happens here.
import { THREE, disposeTree, GLSL_NOISE } from './render.js';
import { createCasualty } from './casualty.js';
import { dressPatient, PLAIN_SKIN } from './patientskin.js';
import { createCupHold } from './cuphold.js';
import { turn, swing } from './rigpose.js';
import { localSkin, sheet } from './skinsheet.js';
import { createBelly } from './casebelly.js';
import { createWound } from './casewound.js';
import { createIv } from './caseiv.js';
import { createComms } from './casecomms.js';
import { createMouth } from './casemouth.js';
import { takePhotos } from './casephoto.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SEAT = 0.66; // table top height (m)
// Where the camera goes once he opens his mouth: across the lower right back teeth, or straight on. [turn, height, distance]
const MOUTH_VIEW = { lost: { land: [0.42, 0.24, 0.185], port: [0.42, 0.24, 0.23] }, infection: { land: [0.34, 0.11, 0.185], port: [0.34, 0.11, 0.23] }, trauma: { land: [-0.06, 0.066, 0.19], port: [-0.06, 0.066, 0.25] } };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });

// Indices of the skin vertices owned by the bones whose names match.
const skinOf = (cas, re) => { const want = new Set(cas.meta.bones.map((b, i) => (re.test(b.name) ? i : -1)).filter((i) => i >= 0)), out = []; cas.dominantBones.forEach((b, i) => { if (want.has(b)) out.push(i); }); return out; };
const skinPts = (cas, re) => skinOf(cas, re).map((i) => V(...cas.fromCollider(i)));

// Which way the fingers point and which way the palm faces, from the hand's own joints.
function handFrame(cas, s) {
  const f = cas.jointWorld(`middle_01_${s}`).sub(cas.jointWorld(`hand_${s}`)).normalize();
  const across = cas.jointWorld(`index_01_${s}`).sub(cas.jointWorld(`pinky_01_${s}`));
  const n = f.clone().cross(across).normalize().multiplyScalar(s === 'l' ? 1 : -1);
  return { f, n };
}
const basis = (f, n) => { const y = n.clone().addScaledVector(f, -n.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, y, f.clone().cross(y))); };

// Two-bone reach: put the wrist at `at` with the elbow out and back, then lay the hand palm down with the fingers forward.
function reach(cas, s, at) {
  const sh = cas.jointWorld(`upperarm_${s}`), a = sh.distanceTo(cas.jointWorld(`lowerarm_${s}`)), b = cas.jointWorld(`lowerarm_${s}`).distanceTo(cas.jointWorld(`hand_${s}`));
  const out = Math.sign(sh.x - cas.jointWorld('spine_03').x), u = at.clone().sub(sh), d = THREE.MathUtils.clamp(u.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
  u.normalize();
  const along = (a * a - b * b + d * d) / (2 * d), pole = V(out * 0.3, -0.25, -1).normalize();
  pole.addScaledVector(u, -pole.dot(u)).normalize();
  const elbow = sh.clone().addScaledVector(u, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
  swing(cas, `upperarm_${s}`, `lowerarm_${s}`, elbow.clone().sub(sh));
  swing(cas, `lowerarm_${s}`, `hand_${s}`, at.clone().sub(cas.jointWorld(`lowerarm_${s}`)));
  const want = () => { const now = handFrame(cas, s); return basis(V(-out * 0.18, -0.12, 1).normalize(), V(0, -1, 0)).multiply(basis(now.f, now.n).invert()); };
  // Most of the palm-down turn comes from the forearm, as in a real arm, so the wrist does not pinch.
  const axis = cas.jointWorld(`hand_${s}`).sub(cas.jointWorld(`lowerarm_${s}`)).normalize(), q = want(), dot = V(q.x, q.y, q.z).dot(axis);
  let angle = 2 * Math.atan2(dot, q.w); if (angle > Math.PI) angle -= 2 * Math.PI; if (angle < -Math.PI) angle += 2 * Math.PI;
  turn(cas.bones[`lowerarm_${s}`], new THREE.Quaternion().setFromAxisAngle(axis, angle * 0.7));
  turn(cas.bones[`hand_${s}`], want());
  // A resting hand: thumb alongside the palm rather than hanging below it, fingers nearly straight.
  [['01', '02'], ['02', '03']].forEach(([from, to]) => {
    const now = cas.jointWorld(`thumb_${to}_${s}`).sub(cas.jointWorld(`thumb_${from}_${s}`)).normalize();
    swing(cas, `thumb_${from}_${s}`, `thumb_${to}_${s}`, V(now.x, Math.max(now.y, -0.12), now.z));
  });
  ['index', 'middle', 'ring', 'pinky'].forEach((n) => {
    let dir = cas.jointWorld(`${n}_01_${s}`).sub(cas.jointWorld(`hand_${s}`)).normalize();
    [['01', '02'], ['02', '03']].forEach(([from, to]) => {
      const now = cas.jointWorld(`${n}_${to}_${s}`).sub(cas.jointWorld(`${n}_${from}_${s}`)).normalize();
      dir = dir.clone().add(V(0, -0.08, 0)).normalize();
      swing(cas, `${n}_${from}_${s}`, `${n}_${to}_${s}`, now.lerp(dir, 0.85));
      dir = cas.jointWorld(`${n}_${to}_${s}`).sub(cas.jointWorld(`${n}_${from}_${s}`)).normalize();
    });
    const tip = cas.bones[`${n}_03_${s}`]; tip.quaternion.slerp(new THREE.Quaternion(), 0.7); tip.updateMatrixWorld(true);
  });
}

// Sit the supine rig up: upright root, hips and knees bent 90 degrees, thighs resting on the table and hands on the thighs.
// `along` = how far down each thigh a hand rests (0 hip, 1 knee).
function seat(cas, along = {}) {
  const bend = (name, deg) => cas.bones[name].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), THREE.MathUtils.degToRad(deg)));
  ['l', 'r'].forEach((s) => { bend(`thigh_${s}`, -90); bend(`calf_${s}`, 90); });
  cas.root.quaternion.identity(); cas.root.position.set(0, 0, 0);
  const hip = cas.jointWorld('pelvis');
  cas.root.position.set(-hip.x, SEAT + 0.085 - hip.y, -hip.z);
  cas.bakeCollider();
  // Rest the underside of the buttocks and thighs on the paper, allowing for a little give in the soft tissue.
  const under = Math.min(...skinPts(cas, /^(pelvis|thigh_[lr])$/).map((p) => p.y));
  cas.root.position.y += SEAT - 0.004 - under;
  cas.bakeCollider();
  ['l', 'r'].forEach((s) => {
    const hipJ = cas.jointWorld(`thigh_${s}`), knee = cas.jointWorld(`calf_${s}`), thigh = skinPts(cas, new RegExp(`^thigh_${s}$`));
    const top = (p) => thigh.reduce((y, t) => (Math.hypot(t.x - p.x, t.z - p.z) < 0.03 ? Math.max(y, t.y) : y), -Infinity);
    const at = hipJ.clone().lerp(knee, along[s] ?? 0.6); at.x += Math.sign(at.x) * 0.02; at.y = top(at) + 0.03;
    const hand = new RegExp(`^(hand|thumb_\\d\\d|index_\\d\\d|middle_\\d\\d|ring_\\d\\d|pinky_\\d\\d)_${s}$`);
    // Settle the hand onto the skin: raise it where it sinks in, lower it where it hovers.
    for (let i = 0; i < 4; i++) {
      reach(cas, s, at); cas.bakeCollider();
      const gap = Math.min(...skinPts(cas, hand).map((p) => p.y - top(p)));
      if (!Number.isFinite(gap) || Math.abs(gap + 0.003) < 0.002) break;
      at.y -= gap + 0.003;
    }
  });
  cas.bakeCollider();
}

// `front` is the table's front edge: just behind the calves, so the legs hang clear of it.
function examTable(front, back = -0.745) {
  const g = new THREE.Group(), box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const vinyl = mat(0x6f8a86, 0.55), frame = mat(0xd9d6cf, 0.4), steel = mat(0x9aa0a4, 0.3);
  const len = front - back, mid = back + len / 2;
  box(0.74, 0.07, len, vinyl, 0, SEAT - 0.035, mid);
  box(0.34, 0.004, len + 0.01, mat(0xf4f2ec, 0.95), 0, SEAT + 0.001, mid); // paper roll, just proud of the vinyl
  box(0.66, 0.34, len - 0.12, frame, 0, SEAT - 0.24, mid - 0.04);
  [[-0.3, back + 0.065], [0.3, back + 0.065], [-0.3, front - 0.16], [0.3, front - 0.16]].forEach(([x, z]) => box(0.05, SEAT - 0.4, 0.05, steel, x, (SEAT - 0.4) / 2, z));
  return g;
}

// A privacy curtain on a rail behind the table. It hangs bunched at one end until it is drawn.
function privacyCurtain() {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(2.8, 1.62, 220, 1).translate(1.4, 0, 0), at = geo.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setZ(i, 0.045 * Math.sin(at.getX(i) * 34) + 0.012 * Math.sin(at.getX(i) * 91));
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xa9bfbd, roughness: 0.95, side: THREE.DoubleSide })), rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.9, 12).rotateZ(Math.PI / 2), mat(0x9aa0a4, 0.3));
  cloth.position.set(-1.4, 1.02, 0); rail.position.set(0, 1.85, 0); cloth.receiveShadow = true; g.add(cloth, rail); g.position.set(0.1, 0, -1.3);
  const BUNCHED = 0.12, DRAW_S = 0.9; let on = false, gone = false; cloth.scale.x = BUNCHED;
  return { group: g, dispose() { gone = true; },
    draw(want) {
      if (on === want) return; on = want; const from = cloth.scale.x, to = want ? 1 : BUNCHED, t0 = performance.now();
      const frame = () => { if (gone || on !== want) return; const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (performance.now() - t0) / (DRAW_S * 1000)); cloth.scale.x = from + (to - from) * t * t * (3 - 2 * t); if (t < 1) requestAnimationFrame(frame); };
      frame();
    } };
}

// A shell over part of one lower leg or foot: the skin triangles that pass `keep`, pushed out by `pad`.
function shell(cas, side, pad, keep) {
  const idx = cas.idx, want = new RegExp(`^(calf|foot|ball)_${side}$`);
  const bones = new Set(cas.meta.bones.map((b, i) => (want.test(b.name) ? i : -1)).filter((i) => i >= 0));
  const pts = [], use = [];
  cas.dominantBones.forEach((b, i) => { pts.push(cas.fromCollider(i)); use.push(bones.has(b) && keep(pts[i])); });
  const pos = [];
  for (let t = 0; t < idx.length; t += 3) if (use[idx[t]] && use[idx[t + 1]] && use[idx[t + 2]]) for (let k = 0; k < 3; k++) pos.push(...pts[idx[t + k]]);
  // Weld by position so the offset normals are shared and the shell does not split apart at seams.
  const key = (i) => `${pos[i].toFixed(4)},${pos[i + 1].toFixed(4)},${pos[i + 2].toFixed(4)}`, sum = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < pos.length; t += 9) {
    a.fromArray(pos, t); b.fromArray(pos, t + 3); c.fromArray(pos, t + 6); n.subVectors(c, b).cross(a.sub(b));
    for (let k = 0; k < 9; k += 3) { const id = key(t + k); sum.set(id, (sum.get(id) || new THREE.Vector3()).add(n)); }
  }
  const out = pos.slice();
  for (let i = 0; i < pos.length; i += 3) { const d = sum.get(key(i)).clone().normalize(); out[i] += d.x * pad; out[i + 1] += d.y * pad; out[i + 2] += d.z * pad; }
  const raw = new THREE.BufferGeometry(); raw.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  const geo = mergeVertices(raw, 1e-4); geo.computeVertexNormals(); // shared vertices, so the leather shades smoothly
  return geo;
}

// Bounding box of the skin belonging to one foot, from the posed collider.
function footBox(cas, side) {
  const want = new Set(cas.meta.bones.map((b, i) => (new RegExp(`^(foot|ball)_${side}$`).test(b.name) ? i : -1)).filter((i) => i >= 0));
  const box = new THREE.Box3(), p = new THREE.Vector3();
  cas.dominantBones.forEach((b, i) => { if (want.has(b)) box.expandByPoint(p.fromArray(cas.fromCollider(i))); });
  return box;
}

// The foot of a boot: a smooth hull around the foot, so the toes do not show through, with a dark sole.
function toeBox(cas, side, pad) {
  const want = new Set(cas.meta.bones.map((b, i) => (new RegExp(`^(foot|ball)_${side}$`).test(b.name) ? i : -1)).filter((i) => i >= 0));
  const pts = [], mid = new THREE.Vector3();
  cas.dominantBones.forEach((b, i) => { if (want.has(b)) pts.push(new THREE.Vector3().fromArray(cas.fromCollider(i))); });
  pts.forEach((p) => mid.addScaledVector(p, 1 / pts.length));
  pts.forEach((p) => p.add(p.clone().sub(mid).normalize().multiplyScalar(pad * 0.55)));
  const dirs = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; dirs.push(V(Math.cos(a), 0.6, Math.sin(a)).normalize(), V(Math.cos(a), -0.6, Math.sin(a)).normalize()); }
  const floor = Math.min(...pts.map((p) => p.y)) - 0.002; // the upper runs down to the sole: there is no air under a boot
  const sub = pts.filter((_, i) => i % 4 === 0), soft = sub.flatMap((p) => dirs.map((d) => p.clone().addScaledVector(d, pad * 0.45)));
  sub.forEach((p) => soft.push(V(p.x, floor, p.z)));
  const hull = new ConvexGeometry(soft); hull.deleteAttribute('normal');
  const geo = mergeVertices(hull); geo.computeVertexNormals();
  // Round the shading: lean each normal toward 'straight out from the foot's centre line', so the toe reads as one smooth form.
  const at = geo.getAttribute('position'), nm = geo.getAttribute('normal'), p = new THREE.Vector3(), n = new THREE.Vector3(), r = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i); n.fromBufferAttribute(nm, i); r.set(p.x - mid.x, p.y - (mid.y + 0.01), 0).normalize();
    n.multiplyScalar(0.35).addScaledVector(r, 0.65).normalize(); nm.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

// Boot details built on the same skin points: a thick outsole, a padded collar and laces up the front.
function bootDetails(cas, side, pad, top, add) {
  const want = new RegExp(`^(calf|foot|ball)_${side}$`), footOnly = new RegExp(`^(foot|ball)_${side}$`);
  const pts = [], foot = [];
  cas.dominantBones.forEach((b, i) => {
    const name = cas.meta.bones[b]?.name; if (!want.test(name)) return;
    const p = new THREE.Vector3().fromArray(cas.fromCollider(i)); pts.push(p); if (footOnly.test(name)) foot.push(p);
  });
  const box = new THREE.Box3().setFromPoints(foot), mid = box.getCenter(new THREE.Vector3());
  const rubber = mat(0x24211c, 0.95), leather = mat(0x6a5638, 0.85), cord = mat(0xb9a989, 0.9);
  // outsole: the outline of the foot, a little wider than the upper, as a flat slab under it
  const slab = [];
  foot.forEach((p) => {
    const out = V(p.x - mid.x, 0, p.z - mid.z).normalize().multiplyScalar(pad + 0.001);
    slab.push(V(p.x + out.x, box.min.y - pad - 0.004, p.z + out.z), V(p.x + out.x, box.min.y + 0.004, p.z + out.z));
  });
  add(new ConvexGeometry(slab), rubber);
  // heel: a block under the back third of the foot, as on a real combat boot
  const len = box.max.z - box.min.z, heel = slab.filter((v) => v.z < box.min.z + len * 0.3).map((v) => V(v.x, v.y < box.min.y ? v.y - 0.012 : v.y, v.z));
  if (heel.length > 3) add(new ConvexGeometry(heel), rubber);
  // midsole: a thin pale band between the leather and the outsole
  const band = [];
  foot.forEach((p) => { const out = V(p.x - mid.x, 0, p.z - mid.z).normalize().multiplyScalar(pad + 0.0005); band.push(V(p.x + out.x, box.min.y + 0.004, p.z + out.z), V(p.x + out.x, box.min.y + 0.009, p.z + out.z)); });
  add(new ConvexGeometry(band), mat(0x5c4d35, 0.9));
  // collar: a padded ring around the top opening
  const rim = Math.max(...pts.filter((p) => p.y < top).map((p) => p.y)), ring = new THREE.Box3().setFromPoints(pts.filter((p) => Math.abs(p.y - rim) < 0.02)), c = ring.getCenter(new THREE.Vector3()), size = ring.getSize(new THREE.Vector3());
  const collar = new THREE.TorusGeometry(1, 0.13, 10, 40).rotateX(Math.PI / 2).scale(size.x / 2 + pad, (size.x + size.z) / 4, size.z / 2 + pad);
  collar.translate(c.x, rim - 0.004, c.z); add(collar, leather);
  // laces: short crossed bars up the front of the shin, then over the instep
  const lace = (w, x, y, z, tilt) => add(new THREE.CylinderGeometry(0.0028, 0.0028, w, 8).rotateZ(Math.PI / 2 + tilt).translate(x, y, z), cord);
  const ankle = cas.jointWorld(`foot_${side}`).y;
  for (let i = 0; i < 5; i++) {
    const y = ankle + 0.02 + i * 0.028, near = pts.filter((p) => Math.abs(p.y - y) < 0.016); if (!near.length) continue;
    const front = near.reduce((a, b) => (b.z > a.z ? b : a));
    lace(0.05, front.x, y, front.z + pad + 0.002, i % 2 ? 0.22 : -0.22);
  }
  for (let i = 0; i < 3; i++) {
    const z = mid.z - 0.005 + i * 0.024, near = foot.filter((p) => Math.abs(p.z - z) < 0.012); if (!near.length) continue;
    const high = near.reduce((a, b) => (b.y > a.y ? b : a));
    lace(0.04, high.x, high.y + pad + 0.001, z, 0);
  }
}

// A boot or sock made from the patient's own foot.
function footwear(cas, side, item, color, pad, top) {
  const g = new THREE.Group(), m = mat(color, item === 'boot' ? 0.75 : 0.95); m.side = THREE.DoubleSide;
  const add = (geo, mm) => { const o = new THREE.Mesh(geo, mm); o.castShadow = true; o.userData.item = item; g.add(o); };
  const front = item === 'boot' ? footBox(cas, side).min.z + 0.085 : Infinity; // the boot's hull covers the rest of the foot
  const ankle = cas.jointWorld(`foot_${side}`).y - 0.01;
  add(shell(cas, side, pad, (p) => p[1] < top && (p[1] > ankle || p[2] < front)), m);
  if (item === 'boot') {
    const geo = toeBox(cas, side, pad), box = footBox(cas, side), at = geo.getAttribute('position'), col = [];
    const upper = new THREE.Color(1, 1, 1), cap = new THREE.Color(0.86, 0.84, 0.8), sole = new THREE.Color(0.1, 0.09, 0.07);
    for (let i = 0; i < at.count; i++) col.push(...(at.getY(i) < box.min.y + 0.004 ? sole : at.getZ(i) > box.max.z - 0.07 ? cap : upper).toArray());
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const lower = mat(color, 0.88); lower.vertexColors = true; add(geo, lower);
    bootDetails(cas, side, pad, top, add);
  }
  return g;
}

// Irregular redness with dry, scaling flecks over the toes and between them, fading out toward the midfoot.
function rash(cas, side) {
  const box = footBox(cas, side), from = box.max.z - 0.085;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    uniforms: { uRed: { value: new THREE.Color(0x9c2f28) }, uDry: { value: new THREE.Color(0xf0e0d2) }, uFrom: { value: from }, uTo: { value: box.max.z - 0.03 } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; uniform vec3 uRed; uniform vec3 uDry; uniform float uFrom; uniform float uTo;
${GLSL_NOISE}
void main(){
  float reach = smoothstep(uFrom, uTo, vP.z);
  float patchy = smoothstep(0.34, 0.66, vnoise(vP*120.0)*0.65 + vnoise(vP*310.0)*0.35);
  float flake = smoothstep(0.66, 0.78, vnoise(vP*520.0)) * patchy;
  float alpha = reach * max(patchy * 0.5, flake * 0.8);
  gl_FragColor = vec4(mix(uRed, uDry, flake), alpha);
  #include <colorspace_fragment>
}`,
  });
  return new THREE.Mesh(shell(cas, side, 0.0007, (p) => p[2] > from), m);
}

// The left knee: a boil over the kneecap, a gauze dressing taped over it, and what a treatment looks like once applied.
function kneeSite(cas) {
  const bones = ['thigh_l', 'calf_l'], joint = cas.jointWorld('calf_l'), out = V(0.05, 0.5, 0.86).normalize();
  const hit = cas.probeN(joint.clone().addScaledVector(out, 0.25).toArray(), out.clone().negate().toArray(), bones), at = V(...hit.point);
  const skin = localSkin(cas, bones, at, out, 0.11), rgb = (hex) => new THREE.Color(hex).toArray(), red = rgb(0x9a2a24), deep = rgb(0x7d1a1c), white = rgb(0xf4f1ea), tape = rgb(0xe9dfc8), cloth = rgb(0xdfe7ea);
  const clear = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 };
  const round = (s, t) => Math.min(1, Math.hypot(s, t)), soft = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  // 6 cm sheet: a lump 2 cm across (r < 0.36 of the half width) in a ring of redness that fades out.
  const boil = sheet(skin, at, out, { w: 0.06, h: 0.06, n: 40, material: { ...clear, roughness: 0.42 },
    lift: (s, t) => 0.0008 + 0.0052 * (1 - soft(round(s, t), 0.05, 0.36)),
    color: (s, t) => { const r = round(s, t), k = 1 - soft(r, 0.1, 0.4); return [0, 1, 2].map((i) => red[i] + (deep[i] - red[i]) * k * 0.5).concat(0.72 * (1 - soft(r, 0.28, 0.5)) + 0.4 * (1 - soft(r, 0.45, 1)) * soft(r, 0.28, 0.5)); } });
  const cover = new THREE.Group();
  const weave = (s, t) => 0.93 + 0.07 * (Math.sin(s * 60) * Math.sin(t * 60) > 0 ? 1 : 0);
  cover.add(sheet(skin, at, out, { w: 0.075, h: 0.075, n: 30, material: { roughness: 0.95 }, lift: (s, t) => 0.0025 + 0.005 * (1 - soft(Math.max(Math.abs(s), Math.abs(t)), 0.75, 1)), color: (s, t) => white.map((c) => c * weave(s, t)).concat(1) }));
  const v = out.clone().cross(V(1, 0, 0).addScaledVector(out, -out.x).normalize());
  [-0.034, 0.034].forEach((d) => { const c = skin.drop(at.clone().addScaledVector(v, d)) || at; cover.add(sheet(skin, c, out, { w: 0.105, h: 0.014, n: 24, material: { roughness: 0.8 }, lift: (s) => 0.0015 + 0.0062 * (1 - soft(Math.abs(s), 0.62, 0.78)), color: () => tape.concat(1) })); });
  cover.children.forEach((o) => { o.userData.item = 'dressing'; });
  const cream = sheet(skin, at, out, { w: 0.045, h: 0.045, n: 24, material: { ...clear, polygonOffsetFactor: -8, roughness: 0.25 }, lift: (s, t) => 0.0018 + 0.0056 * (1 - soft(round(s, t), 0.05, 0.5)), color: (s, t) => rgb(0xfbf8f0).concat(0.75 * (1 - soft(round(s, t), 0.6, 1))) });
  const compress = sheet(skin, at, out, { w: 0.1, h: 0.085, n: 24, material: { roughness: 0.95 }, lift: (s, t) => 0.003 + 0.011 * (1 - soft(Math.max(Math.abs(s), Math.abs(t)), 0.8, 1)), color: () => cloth.concat(1) });
  skin.dispose(); boil.visible = cream.visible = compress.visible = false; // the dressing hides the boil until it comes off
  return { at, boil, cover, cream, compress };
}

// `body` = another patient's body (bodies.js); without one, the engine's own.
export function createCaseScene(R, spec = { site: 'foot', look: 'a' }, body) {
  const root = new THREE.Group(); R.scene.add(root);
  const onKnee = spec.site === 'knee', onFoot = spec.site === 'foot';
  const cas = createCasualty(R, { skin: PLAIN_SKIN[spec.look], body }); seat(cas, onKnee ? { l: 0.36 } : {}); // the left hand rests higher up, clear of the sore knee
  if (R.pad) R.pad.visible = false;
  const worn = new THREE.Group(); root.add(worn); // everything on the patient, so an empty room can hide it with them
  const iv = spec.iv ? createIv(cas) : null; if (iv) worn.add(iv.group); // an IV line, once fluids are given (spec.iv)
  let waiting = null; // equipment to fit once she has stopped moving (gear)
  const mouth = spec.site === 'mouth' ? createMouth(cas, spec.mouth, () => { framed = true; frame(); R.flyTo('site'); }) : null; let framed = false; // framed = he has opened his mouth: come closer
  const skin = dressPatient(cas, spec.look, mouth ? (made) => mouth.attach(made.body) : undefined); // textured look, loaded from our own site; the rig above still does the work
  const calves = skinPts(cas, /^calf_[lr]$/).filter((p) => p.y < SEAT - 0.02 && p.y > SEAT - 0.45);
  const front = Math.min(0.305, ...calves.map((p) => p.z - 0.008)), onLimb = ['forearm', 'shin'].includes(spec.site);
  // couch = whatever lets this patient lie back; belly = the same thing when it is her belly that is checked.
  const couch = spec.site === 'belly' || spec.lying ? createBelly(cas, { seat: SEAT, front, check: !spec.lying, onSettled: () => { iv?.settle(); if (waiting) gear(waiting); } }) : null, belly = spec.lying ? null : couch;
  root.add(examTable(front, couch ? -0.98 : undefined)); const curtain = belly ? privacyCurtain() : null; if (couch) root.add(couch.table); if (belly) { root.add(curtain.group); worn.add(belly.group); }
  const boots = [], socks = [], rashes = [];
  ['l', 'r'].forEach((s) => {
    if (onFoot) { const r = rash(cas, s); r.visible = false; rashes.push(r); worn.add(r); }
    const ankle = cas.jointWorld(`foot_${s}`).y;
    const boot = footwear(cas, s, 'boot', 0x8c7650, 0.016, ankle + 0.17), sock = footwear(cas, s, 'sock', 0x4a4d45, 0.004, ankle + 0.11);
    sock.visible = false; if (spec.site === 'shin' && s === 'l') { boot.visible = false; disposeTree(boot); boot.clear(); boot.add(new THREE.Mesh(shell(cas, s, 0, () => true), mat(0))); } // boot and sock already off the hurt leg: only its outline is kept, to rest the heel
    boots.push(boot); socks.push(sock); worn.add(boot, sock);
  });
  couch?.wear(boots); // the boots go with the legs of a patient who lies back
  if (spec.lying) couch.to('lying', true);
  const wound = onLimb ? createWound(cas, spec) : null, comms = spec.comms ? createComms(spec.lying ? [-0.95, -0.1, 1.05] : [0.74, -0.86, -0.3]) : null; if (wound) worn.add(wound.group); if (comms) root.add(comms.group);
  const knee = onKnee ? kneeSite(cas) : null; if (knee) worn.add(knee.boil, knee.cover, knee.cream, knee.compress);
  // A thin layer of cream over the toes, shown once a cream has been given.
  const creams = !onFoot ? [] : ['l', 'r'].map((s) => { const from = footBox(cas, s).max.z - 0.055, m = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.25, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8 });
    const o = new THREE.Mesh(shell(cas, s, 0.0016, (p) => p[2] > from), m); o.visible = false; worn.add(o); return o; });
  let album = null; // the photos, taken once his textures are in
  const feet = ['ball_l', 'ball_r'].map((b) => cas.jointWorld(b)), mid = feet[0].clone().add(feet[1]).multiplyScalar(0.5);
  // The target sits to the camera's left of the subject so the patient shows to the right of the step panel.
  // On phones the panel sits below or beside the canvas (template.html), so the patient is centred, and `lift` raises the target
  // to frame the seated patient in the short canvas.
  const apart = () => window.innerWidth <= 700 || window.innerHeight <= 500; // phones, upright or sideways: the canvas is only the space the panel and tray leave free
  const aim = (sub, az, shift, lift = 0) => () => { const phone = apart(), s = phone ? 0 : shift; return [sub.x - Math.cos(az) * s, sub.y + (phone ? lift : 0), sub.z + Math.sin(az) * s]; };
  // Both feet have to fit beside the step panel (template.html .cp-panel ends 396px from the left), centred in that space. Where it is narrow,
  // as on an upright tablet, the view moves back until they do. On phones the panel does not cover the canvas, so the usual distance fits.
  const PANEL = 396, EDGE = 16, BOTH_FEET = 0.56, SEEN = 2 * Math.tan(R.camera.fov * Math.PI / 360); // px, px, metres across both feet with a little room, metres of height seen per metre of distance
  const back = (d) => (apart() ? d : Math.max(d, BOTH_FEET * window.innerHeight / (SEEN * (window.innerWidth - PANEL - 2 * EDGE))));
  const feetView = { get land() { return [0.3, 0.62, back(1.05)]; }, get port() { return [0.3, 0.7, back(1.3)]; },
    t: () => aim(mid.clone().add(V(0, -0.1, 0)), 0.3, PANEL / 2 * SEEN * back(R.camera.aspect < 0.9 ? 1.3 : 1.05) / window.innerHeight)() };
  // Held sideways, a phone's canvas is so short that the algorithm button, top right, would cover the head: the whole-patient view stands ASIDE px to its left.
  const ASIDE = 60, whole = (sub, az, shift, lift, dist) => () => { const t = aim(sub, az, shift, lift)(); if (window.innerWidth < 560 || window.innerHeight > 500) return t; const s = ASIDE * SEEN * dist / R.canvas.clientHeight; return [t[0] + Math.cos(az) * s, t[1], t[2] - Math.sin(az) * s]; };
  const frame = () => R.setPresets({
    full: spec.lying ? { t: whole(V(0, 0.72, 0.1), 1.05, 0.42, 0.1, 2.9), land: [1.05, 0.42, 2.9], port: [1.05, 0.5, 3.6] } : { t: whole(V(0, 0.64, 0.1), 0.55, 0.4, 0.34, 3.25), land: [0.55, 0.16, 3.25], port: [0.55, 0.2, 3.8] },
    // The area being examined: her belly while she lies back, the forearm or shin, both feet, or the left knee.
    site: mouth ? { t: () => aim(framed ? mouth.look() : mouth.at(), 0.26, framed ? 0.024 : 0.085)(), ...(framed ? MOUTH_VIEW[spec.mouth] : { land: [0.35, 0.1, 0.62], port: [0.3, 0.1, 0.8] }) } : belly ? belly.view(aim) : wound ? { t: aim(wound.at, spec.lying ? 0.9 : 0.4, 0.1), ...(spec.lying ? { land: [0.9, 0.75, 0.72], port: [0.9, 0.8, 0.9] } : spec.site === 'forearm' ? { land: [0.4, 0.85, 0.6], port: [0.4, 0.9, 0.75] } : { land: [0.4, 0.2, 0.75], port: [0.4, 0.25, 0.95] }) } : knee ? { t: aim(knee.at, 0.35, 0.11), land: [0.35, 0.5, 0.72], port: [0.35, 0.55, 0.95] }
      : feetView,
  }); frame();
  R.controls.autoRotate = false;
  const reach = R.controls.maxDistance; R.controls.maxDistance = 4; // the seated patient needs a longer view than a litter

  const joint = (b) => cas.jointWorld(b);
  // Vital-sign equipment left on the patient, snapped to the exact spot. Visual only: it is never picked or graded.
  const side = {}, gearRoot = new THREE.Group(); worn.add(gearRoot);
  const part = (geo, color, at, along) => { const o = new THREE.Mesh(geo, mat(color, 0.6)); o.position.copy(at); if (along) o.quaternion.setFromUnitVectors(V(0, 1, 0), along.clone().normalize()); o.castShadow = true; gearRoot.add(o); };
  // The cuff's shape is read off the arm itself: rays cast inward at rings along the upper arm find the skin.
  const cuffs = {};
  function fitCuff(s) {
    const a = joint(`upperarm_${s}`), b = joint(`lowerarm_${s}`), axis = b.clone().sub(a), len = axis.length(); axis.normalize();
    const u = V(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), v = axis.clone().cross(u);
    const bones = [`upperarm_${s}`, `lowerarm_${s}`], RINGS = 7, N = 40, WIDTH = 0.11, r = [];
    for (let j = 0; j < RINGS; j++) {
      const c = a.clone().addScaledVector(axis, len * 0.62 + (j / (RINGS - 1) - 0.5) * WIDTH), ring = [];
      for (let k = 0; k < N; k++) {
        const th = (k / N) * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
        const hit = cas.probeN(c.clone().addScaledVector(d, 0.14).toArray(), d.clone().negate().toArray(), bones);
        ring.push(hit ? c.distanceTo(V(...hit.point)) : 0.045);
      }
      r.push(ring);
    }
    // A cuff is stretched tight around the arm: take the largest radius near each angle, over every ring.
    // Rays toward the armpit can run long, so nothing may stand far proud of the arm's typical radius.
    const all = r.flat().sort((x, y) => x - y), cap = all[Math.floor(all.length / 2)] * 1.2;
    const flat = Array.from({ length: N }, (_, k) => Math.min(cap, Math.max(...r.flatMap((ring) => [-1, 0, 1].map((o) => ring[(k + o + N) % N])))));
    return (from, to, pad) => {
      const pos = [], idx = [];
      [from, to].forEach((t) => { const c = a.clone().addScaledVector(axis, len * 0.62 + (t - 0.5) * WIDTH);
        for (let k = 0; k <= N; k++) { const th = (k / N) * Math.PI * 2, rad = flat[k % N] + pad;
          pos.push(...c.clone().addScaledVector(u, Math.cos(th) * rad).addScaledVector(v, Math.sin(th) * rad).toArray()); } });
      for (let k = 0; k < N; k++) idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      return geo;
    };
  }
  const cupHold = createCupHold(cas);
  const GEAR = {
    cuff(s) {
      const wall = cuffs[s] || (cuffs[s] = fitCuff(s));
      const m = mat(0x1f2f4a, 0.75); m.side = THREE.DoubleSide;
      const trim = mat(0x55657f, 0.6); trim.side = THREE.DoubleSide;
      gearRoot.add(new THREE.Mesh(wall(0, 1, 0.005), m), new THREE.Mesh(wall(0.42, 0.58, 0.0065), trim));
      gearRoot.children.forEach((o) => (o.castShadow = true));
    },
    spo2(s) { // clipped over the end of the index finger
      const last = joint(`index_03_${s}`), along = last.clone().sub(joint(`index_02_${s}`)).normalize();
      part(new THREE.BoxGeometry(0.024, 0.042, 0.024), 0x2f7f86, last.clone().addScaledVector(along, 0.008), along);
    },
    cup(s) { // the specimen cup, upright in her hand
      const at = cupHold.take(s);
      part(new THREE.CylinderGeometry(0.028, 0.024, 0.052, 32), 0xe6d9a0, at); part(new THREE.CylinderGeometry(0.0305, 0.0305, 0.011, 32), 0x2f7f86, at.clone().add(V(0, 0.031, 0)));
    },
    thermo() {
      if (mouth) { // a forehead thermometer: his mouth is what is being looked after
        const brow = joint('head').add(mouth.turned(V(0.012, 0.075, 0.112))), away = mouth.turned(V(0.25, 0.3, 1)).normalize();
        part(new THREE.CylinderGeometry(0.011, 0.014, 0.022, 28), 0xf4f2ec, brow.clone().addScaledVector(away, 0.012), away); part(new THREE.BoxGeometry(0.026, 0.05, 0.026), 0x2f7f86, brow.clone().addScaledVector(away, 0.046), away); return;
      }
      const lips = joint('head').add(facing(0, -0.022, 0.108)), along = facing(0.35, -0.3, 1).normalize();
      part(new THREE.CylinderGeometry(0.004, 0.004, 0.075, 12), 0xf4f2ec, lips.clone().addScaledVector(along, 0.035), along);
      part(new THREE.BoxGeometry(0.02, 0.032, 0.012), 0x2f7f86, lips.clone().addScaledVector(along, 0.078), along);
    },
  };
  const facing = (x, y, z) => V(x, y, z).applyQuaternion(cas.root.quaternion); // an offset that turns with a patient who lies back
  const SPOTS = {
    head: () => joint('head').add(facing(0, 0.03, 0.1)), torso: () => joint('spine_03').add(facing(0, 0, 0.13)),
    arm: () => joint('upperarm_l').lerp(joint('lowerarm_l'), 0.5), hand: () => joint('hand_l'),
    foot: () => feet[0].clone().add(V(0, 0.03, 0)), thigh: () => joint('thigh_l').lerp(joint('calf_l'), 0.5).add(V(0, 0.08, 0)), chest: () => joint('neck_01').lerp(joint('spine_03'), 0.4),
    knee: () => (knee ? knee.at.clone() : joint('calf_l')),
  };
  if (wound) SPOTS[spec.site] = () => wound.at.clone(); if (mouth) { SPOTS.mouth = () => mouth.at(); SPOTS.head = () => joint('head').add(mouth.turned(V(0, 0.085, 0.1))); }
  if (belly) ['belly', ...belly.areas].forEach((k) => { SPOTS[k] = () => belly.spot(k); });
  SPOTS.site = SPOTS[spec.site];

  // Everything is fitted to where her arm, hand and mouth are, so while she is lying back or sitting up it waits until she stops.
  function gear(ids) {
    if (couch?.moving()) { waiting = ids; return; }
    waiting = null; gearRoot.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); gearRoot.clear();
    if (!ids.includes('cup')) cupHold.release(); // before anything else is fitted to her hand or arm
    ids.forEach((id) => GEAR[id]?.(side[id] || 'l'));
  }

  return {
    // Remove a layer: 'boots' shows the socks; 'socks' shows bare feet; 'dressing' shows the boil.
    remove(id) {
      if (id === 'boots') { boots.forEach((b) => (b.visible = false)); socks.forEach((x) => (x.visible = true)); }
      if (id === 'socks') { socks.forEach((x) => (x.visible = false)); rashes.forEach((x) => (x.visible = true)); }
      if (id === 'dressing' && knee) { knee.cover.visible = false; knee.boil.visible = true; }
      if (id === 'dressing') wound?.remove();
    },
    // An empty room (false) or the patient on the table (true).
    present(on) { worn.visible = cas.root.visible = on; },
    // What is under a screen point: { item, part } for something worn, else { part } of the body, else null.
    pick(sx, sy) {
      if (!worn.visible || belly?.moving()) return null;
      const on = [...boots, ...socks, ...(knee ? [knee.cover] : []), ...(wound?.cover ? [wound.cover] : [])].filter((g) => g.visible).flatMap((g) => g.children);
      const w = on.length ? R.raycast(on, sx, sy) : null, h = cas.hit(sx, sy);
      // The nearer of the two: a hand or a knee can be in front of a boot.
      const eye = R.camera.position, front = w && (!h || eye.distanceTo(V(...w.point)) <= eye.distanceTo(V(...h.point)) + 0.02);
      if (front && (belly || wound) && w.object.userData.item !== 'dressing') return { part: 'foot' }; // boots stay on in these tasks
      if (front) { const item = w.object.userData.item; return item === 'dressing' ? { item, part: spec.site } : { item: item === 'boot' ? 'boots' : 'socks', part: 'foot' }; }
      if (!h) return null;
      const area = belly?.areaAt(V(...h.point), h.bone); if (area) return { part: 'belly', area };
      if (mouth && V(...h.point).distanceTo(mouth.at()) < 0.06) return { part: 'mouth' };
      if (wound?.near(V(...h.point))) return { part: spec.site, side: 'l' };
      const part = h.part === 'forearm' ? 'hand' : h.part === 'leg' ? (h.point[1] < feet[0].y + 0.12 ? 'foot' : 'thigh') : h.part;
      if (knee && part === 'thigh') { // the sore knee is its own part (the model calls it part thigh, part leg); the other knee is nothing in particular
        if (V(...h.point).distanceTo(knee.at) < 0.07) return { part: 'knee', side: 'l' };
        if (V(...h.point).distanceTo(joint('calf_r')) < 0.09) return { part: 'leg', side: 'r' };
      }
      const at = V(...h.point), near = (s) => at.distanceTo(joint(`${part === 'hand' ? 'hand' : 'upperarm'}_${s}`));
      return { part, side: near('r') < near('l') ? 'r' : 'l' };
    },
    // Show the treatment given: a cream on the area, or the compress on the knee.
    treated(id, given = []) {
      const cream = ['antifungal', 'steroid'].includes(id); creams.forEach((c) => (c.visible = cream));
      belly?.compress(given.includes('compress')); wound?.treated(given); if (iv && given.includes('fluids')) iv.start(side.fluids || 'l');
      if (knee) { knee.cream.visible = cream; knee.compress.visible = id === 'compress'; }
    },
    // Show the equipment for the readings taken so far; `setSide` remembers which arm or hand was used.
    setSide(id, s) { side[id] = s; },
    gear,
    // Screen position of a body spot (used by keyboard placement and the tests).
    screenOf(part) { const p = R.project(SPOTS[part]()), r = R.canvas.getBoundingClientRect(); return [p.x + r.left, p.y + r.top]; },
    // Belly check (site 'belly' only). posture: 'sitting' or 'lying', a short movement; `now` skips it. mark: areas already checked.
    // press: the examiner's hand on one area for a moment, gloved or bare.
    posture(name, now) { if (!belly) return; if (name !== belly.posture()) { gearRoot.visible = name === 'sitting'; iv?.hide(); belly.to(name, now); } },
    get lying() { return belly?.posture() === 'lying'; }, get moving() { return !!belly?.moving() || !!mouth?.moving; },
    // Phones and radios (spec.comms): { line: 'up' | 'down' } for the ones tried. photos: { name: picture } of the rash, or nothing yet.
    lines(state) { comms?.set(state); },
    // The mouth (site 'mouth' only): open, gauze, fill, cold, lean, tooth (casemouth.js).
    mouth(state) { if (mouth && !state.open && framed) { framed = false; frame(); } mouth?.set(state); }, get opened() { return mouth?.opened ?? 0; },
    photos() { const shots = wound?.photos(); if (!shots) return {}; const made = album || takePhotos(R, shots); if (skin.ready) album = made; return made; },
    curtain(drawn) { curtain?.draw(drawn); }, mark(areas) { belly?.mark(areas); }, press(area, gloved) { belly?.press(area, gloved); }, listen(on) { belly?.listen(on); }, get ivArm() { return iv?.arm || ''; },
    at: (name) => joint(name).toArray(), spot: (name) => SPOTS[name]().toArray(), // where things are, for the tests
    textured: () => skin.ready,
    dispose() { mouth?.dispose(); couch?.dispose(); curtain?.dispose(); skin.dispose(); R.controls.maxDistance = reach; if (R.pad) R.pad.visible = true; R.scene.remove(root); disposeTree(root); cas.dispose(); },
  };
}
