// squad.js — trauma lane scene: the other Soldiers. Two hold the corner, the leader kneels with the radio, two lift the litter. Each is
// the casualty's own body and gear put into a pose once, while the lane loads, and kept as a still shape: cheap to draw. Faces are
// covered (neck gaiter, eye protection), hands gloved. Looks only: they never decide anything about the run.
import { THREE } from '../../engine/render.js';
import { turn, swing } from '../../engine/rigpose.js';
import { V3, fabric, withLight } from './cloth.js';
import { sample } from './light.js';
import { floorY } from './trench.js';
import { rot, reach, orient, fingers } from './limbs.js';

const UP = V3(0, 1, 0), AHEAD = V3(1, 0, 0);
// ---------- poses: he faces +x, up is +y, his left is −z ----------
const lean = (c, deg) => { const p = c.jointWorld('pelvis'), q = rot([0, 0, 1], -deg); c.root.quaternion.premultiply(q); c.root.updateMatrixWorld(true); c.root.position.add(p.sub(c.jointWorld('pelvis'))); c.root.updateMatrixWorld(true); }; // 90 is upright, more leans ahead
const leg = (c, s, th, sh, ft = [0.95, -0.22, 0]) => { swing(c, 'thigh_' + s, 'calf_' + s, V3(...th)); swing(c, 'calf_' + s, 'foot_' + s, V3(...sh)); swing(c, 'foot_' + s, 'ball_' + s, V3(...ft)); };
const kneel = (c) => { leg(c, 'l', [0.96, 0.07, -0.24], [0.02, -1, 0.02], [0.94, -0.33, -0.06]); leg(c, 'r', [0.10, -0.99, 0.14], [-0.98, -0.10, 0.05], [-0.55, -0.83, 0]); };
const fist = (c, s, ax, k = 1) => fingers(c, s, ax, { index: [38 * k, 58 * k, 34 * k], middle: [44 * k, 62 * k, 36 * k], ring: [46 * k, 62 * k, 36 * k], pinky: [48 * k, 60 * k, 34 * k] });
// The rifle at his shoulder, pointing along `dir`; both hands on it and his cheek on the stock.
const shoulder = (c, dir) => {
  const d = V3(...dir).normalize(), butt = c.jointWorld('upperarm_r').add(V3(0.085, 0.005, -0.075)), at = butt.clone().addScaledVector(d, 0.312), side = d.clone().cross(UP).normalize(), up = side.clone().cross(d), on = (x, y, z) => at.clone().addScaledVector(d, x).addScaledVector(up, y).addScaledVector(side, z);
  reach(c, 'r', on(-0.150, -0.085, 0.030), V3(-0.2, -1, 0.55)); fist(c, 'r', orient(c, 'r', d.clone().addScaledVector(up, 0.10), side.clone().negate()));
  reach(c, 'l', on(0.135, -0.055, -0.030), V3(0.1, -1, -0.35)); fist(c, 'l', orient(c, 'l', d.clone().multiplyScalar(0.75).addScaledVector(side, 0.55), up), 0.75);
  turn(c.bones.neck_01, rot([1, 0, 0], 8)); turn(c.bones.head, rot([1, 0, 0], 12)); turn(c.bones.head, rot([0, 0, 1], -6));
  return { gun: { at, d, up, side } };
};
const POSES = {
  low(c) { lean(c, 97); kneel(c); turn(c.bones.neck_01, rot([0, 0, 1], 6)); return shoulder(c, [1, -0.015, 0.02]); },
  high(c) { lean(c, 100); leg(c, 'l', [0.36, -0.93, -0.10], [-0.20, -0.98, -0.02], [0.96, -0.28, -0.05]); leg(c, 'r', [-0.16, -0.97, 0.16], [-0.42, -0.90, 0.04], [0.92, -0.38, 0.12]); turn(c.bones.neck_01, rot([0, 0, 1], 8)); return shoulder(c, [0.80, -0.60, 0.04]); }, // stacked behind the first, muzzle down
  // One knee down, handset at his left ear, rifle stood up in his right hand, looking at the casualty.
  radio(c) {
    lean(c, 93); kneel(c); turn(c.bones.neck_01, rot([0, 0, 1], -14)); turn(c.bones.head, rot([0, 0, 1], -12)); turn(c.bones.head, rot([0, 1, 0], 22));
    const h = c.jointWorld('head').add(V3(0.02, 0.055, -0.115)); reach(c, 'l', h.clone().add(V3(0.025, -0.115, -0.045)), V3(0.7, -0.5, -0.7)); fist(c, 'l', orient(c, 'l', V3(-0.12, 0.98, 0.10), V3(-0.10, 0.10, 1)), 0.7);
    const foot = c.jointWorld('calf_r').add(V3(0.30, 0, 0.10)), low = Math.min(foot.y, c.jointWorld('foot_l').y) - 0.03, at = V3(foot.x, low + 0.330, foot.z), d = V3(-0.10, 1, -0.03).normalize(), side = V3(0, 0, 1).addScaledVector(d, -d.z).normalize(), up = side.clone().cross(d);
    reach(c, 'r', at.clone().addScaledVector(d, 0.20).add(V3(-0.075, 0, 0.045)), V3(-0.4, -0.7, 0.8)); fist(c, 'r', orient(c, 'r', V3(0.85, 0.12, -0.50), V3(0.40, 0, -0.90)), 0.8);
    return { gun: { at, d, up, side }, handset: h };
  },
  // One knee down at the end of the litter, both hands on its handles.
  lift(c) { lean(c, 128); kneel(c); for (const b of ['spine_01', 'spine_02', 'spine_03']) turn(c.bones[b], rot([0, 0, 1], -9)); turn(c.bones.neck_01, rot([0, 0, 1], 24)); turn(c.bones.head, rot([0, 0, 1], 14)); const p = c.jointWorld('pelvis'), y = Math.min(c.jointWorld('foot_l').y, c.jointWorld('ball_l').y) + 0.115; for (const [s, z] of [['l', -0.29], ['r', 0.29]]) { reach(c, s, V3(p.x + 0.53, y + 0.075, p.z + z), V3(-0.3, 0.4, z > 0 ? 0.8 : -0.8)); fist(c, s, orient(c, s, V3(0.42, -0.90, 0), V3(-0.90, -0.42, 0)), 0.8); } return {}; },
};
export const SQUAD = { // where each one is; yaw 0 faces +x
  low: { pose: 'low', x: 1.98, z: -0.42, yaw: -0.10 }, high: { pose: 'high', x: 1.36, z: -0.78, yaw: -0.12 }, leader: { pose: 'radio', x: -2.45, z: 0.10, yaw: 0.12 },
  head: { pose: 'lift', x: -1.80, z: 0, yaw: 0 }, foot: { pose: 'lift', x: 1.86, z: 0, yaw: Math.PI },
};

// ---------- a still copy of him ----------
const SKIP = /^(skin|fold_|lashes|brows|eyes)/;
function copy(him, gun, extra) {
  const c = him.cas, s = him.s, names = s.names, groups = new Map(), M = [], tmp = new THREE.Matrix4(); c.root.updateWorldMatrix(true, true);
  const skel = s.meshes.body.skeleton; skel.bones.forEach((b, j) => { M[j] = tmp.multiplyMatrices(b.matrixWorld, skel.boneInverses[j]).multiply(s.meshes.body.bindMatrix).elements.slice(); });
  const into = (key, make) => { if (!groups.has(key)) groups.set(key, { make, pos: [], nor: [], uv: [], idx: [] }); return groups.get(key); };
  const add = (G, g, ok, bones, push = 0) => { // the points of g that ok() keeps, moved with his bones (or by one matrix)
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, id = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), at = new Int32Array(P.count).fill(-1);
    const one = Array.isArray(bones), m = new Float64Array(16), point = (i) => { if (at[i] >= 0) return at[i]; if (!one) m.fill(0); if (!one) for (let q = 0; q < 4; q++) { const w = SW.array[i * 4 + q] / (SW.normalized ? 255 : 1); if (w) { const E = M[SI.array[i * 4 + q]]; for (let e = 0; e < 16; e++) m[e] += E[e] * w; } } const m2 = one ? bones : m;
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), d = N.getZ(i); let nx = m2[0] * a + m2[4] * b + m2[8] * d, ny = m2[1] * a + m2[5] * b + m2[9] * d, nz = m2[2] * a + m2[6] * b + m2[10] * d; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      G.pos.push(m2[0] * x + m2[4] * y + m2[8] * z + m2[12] + nx * push, m2[1] * x + m2[5] * y + m2[9] * z + m2[13] + ny * push, m2[2] * x + m2[6] * y + m2[10] * z + m2[14] + nz * push); G.nor.push(nx, ny, nz); G.uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); return (at[i] = G.pos.length / 3 - 1); };
    for (let t = 0; t < id.length; t += 3) if (ok(id[t], id[t + 1], id[t + 2])) G.idx.push(point(id[t]), point(id[t + 1]), point(id[t + 2]));
  };
  const still = (mat) => () => { const o = mat.userData.fabric; if (o) return fabric({ ...o, rim: 0.012, moves: false, breath: false, whose: undefined, ref: undefined, cut: undefined, torso: undefined }); const m = mat.clone(); return withLight(m, {}); };
  const body = s.meshes.body.geometry, dom = (i) => { let b = 0, w = -1; for (let q = 0; q < 4; q++) { const k = body.attributes.skinWeight.array[i * 4 + q]; if (k > w) { w = k; b = body.attributes.skinIndex.array[i * 4 + q]; } } return names[b]; };
  const kind = Array.from({ length: body.attributes.position.count }), rest = s.rest, NOSE = rest.head[1] + 0.052, part = (i) => (kind[i] ||= /hand|thumb|index|middle|ring|pinky|lowerarm/.test(dom(i)) ? 'glove' : body.attributes.position.getY(i) < NOSE && !/spine|clavicle/.test(dom(i)) ? 'gaiter' : 'face');
  const cloth = (color, wscale) => () => fabric({ camo: false, color, weave: 'weave', wscale, grime: 0.02, mudTop: 0.1, rim: 0.012 });
  add(into('glove', cloth(0x3d382c, 9)), body, (a) => part(a) === 'glove', true, 0.0022); add(into('gaiter', cloth(0x5a5140, 12)), body, (a) => part(a) === 'gaiter', true, 0.0055);
  add(into('face', () => withLight(new THREE.MeshStandardMaterial({ map: s.meshes.body.material.map, color: 0xb9aa9e, roughness: 0.6, envMapIntensity: 0.3 }), {})), body, (a) => part(a) === 'face', true);
  for (const [k, m] of Object.entries(s.meshes)) {
    if (k === 'body' || SKIP.test(k)) continue; const cut = m.geometry.attributes.cut?.array;
    add(into(m.material.uuid, still(m.material)), m.geometry, cut ? (a, b, d) => !(cut[a] > 0 && cut[b] > 0 && cut[d] > 0) : () => true, true);
  }
  const by = (x, y, z, p) => { const e = new THREE.Matrix4().makeBasis(x, y, z).elements.slice(); e[12] = p.x; e[13] = p.y; e[14] = p.z; return [...e]; };
  if (extra.gun) { const { at, d, up, side } = extra.gun; gun.geometry.computeVertexNormals(); add(into('gun', still(gun.material)), gun.geometry, () => true, by(d, up, side, at)); }
  if (extra.handset) add(into('gear', cloth(0x151614, 5)), new THREE.CapsuleGeometry(0.021, 0.145, 4, 10), () => true, by(V3(1, 0, 0), UP, V3(0, 0, 1), extra.handset));
  { // eye protection: one dark curved lens
    const l = him.face('eyeL'), r = him.face('eyeR'), mid = l.point.clone().lerp(r.point, 0.5), left = l.point.clone().sub(r.point).normalize(), R = 0.080, G = into('lens', () => withLight(new THREE.MeshStandardMaterial({ color: 0x16150f, roughness: 0.16, metalness: 0.2, envMapIntensity: 1.1, side: THREE.DoubleSide }), {})), n = 26, o = G.pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const a = (i / n - 0.5) * 2.5, t = j / 4, lo = -0.026 + 0.010 * Math.exp(-((a / 0.20) ** 2)) + 0.012 * Math.max(0, Math.abs(a) - 0.75), y = lo + (0.034 - lo) * t, q = mid.clone().addScaledVector(l.normal, Math.cos(a) * R - 0.060).addScaledVector(left, Math.sin(a) * R * 0.98).addScaledVector(l.up, y), N = l.normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(left, Math.sin(a)); G.pos.push(q.x, q.y, q.z); G.nor.push(N.x, N.y, N.z); G.uv.push(0, 0); if (i < n && j < 4) { const b = o + i * 5 + j; G.idx.push(b, b + 5, b + 1, b + 1, b + 5, b + 6); } }
  }
  // stood on the floor, hips over the origin
  const hip = c.jointWorld('pelvis'); let low = 9; for (const G of groups.values()) for (let i = 1; i < G.pos.length; i += 3) if (G.pos[i] < low) low = G.pos[i];
  for (const G of groups.values()) for (let i = 0; i < G.pos.length; i += 3) { G.pos[i] -= hip.x; G.pos[i + 1] -= low; G.pos[i + 2] -= hip.z; }
  return [...groups.values()];
}

// him: the casualty as he was just built, in all his gear. probes: the stored light samples.
export function makeSquad(scene, him, gun, probes) {
  const shapes = {}, made = {}, out = [V3(), V3(), V3(), V3()], p = V3(), n = V3();
  for (const [k, f] of Object.entries(POSES)) { him.plain(); shapes[k] = copy(him, gun, f(him.cas)); }
  him.update(0);
  for (const [name, at] of Object.entries(SQUAD)) {
    const G = new THREE.Group(); G.name = 'squad-' + name; G.position.set(at.x, floorY(at.x, at.z) - 0.012, at.z); G.rotation.y = at.yaw; G.visible = false; G.updateMatrixWorld(true);
    for (const q of shapes[at.pose]) {
      const g = new THREE.BufferGeometry(), N = q.pos.length / 3, gi = new Uint8Array(N * 3); g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); g.setIndex(q.idx);
      for (let i = 0; i < N; i++) { p.fromArray(q.pos, i * 3).applyMatrix4(G.matrixWorld); n.fromArray(q.nor, i * 3).transformDirection(G.matrixWorld); sample(probes, p, out); const near = Math.min(1, Math.max(0, q.pos[i * 3 + 1] / 0.26)), down = Math.min(1, Math.max(0, 0.45 - 0.75 * n.y)), dim = 1 - down * (1 - (0.10 + 0.90 * near)); for (let a = 0; a < 3; a++) { const e = out[0].getComponent(a) + out[1].getComponent(a) * n.x + out[2].getComponent(a) * n.y + out[3].getComponent(a) * n.z; gi[i * 3 + a] = Math.min(255, Math.sqrt(Math.max(0.015, e) * dim / 6) * 255); } }
      g.setAttribute('gi', new THREE.BufferAttribute(gi, 3, true)); q.mat ||= q.make(); const m = new THREE.Mesh(g, q.mat); m.castShadow = m.receiveShadow = true; G.add(m);
    }
    scene.add(G); made[name] = { G, want: false, base: at.yaw, k: Math.random() * 9, talk: 0, box: new THREE.Box3().setFromObject(G) };
  }
  const frustum = new THREE.Frustum(), mat = new THREE.Matrix4(); let t = 0;
  const each = (who, f) => { for (const w of who) { if (!made[w]) throw new Error(`lane scene: no Soldier called ${w}`); f(made[w]); } };
  return { made,
    show: (...who) => each(who, (m) => { m.want = m.G.visible = true; }), // at once
    come: (...who) => each(who, (m) => { m.want = true; }), leave: (...who) => each(who, (m) => { m.want = false; }), // the next time the medic is not looking at that spot
    talk: (who, sec) => each([who], (m) => { m.talk = sec; }),
    step(dt, camera, calm) {
      t += dt; camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const m of Object.values(made)) {
        if (m.want !== m.G.visible && !frustum.intersectsBox(m.box)) m.G.visible = m.want;
        m.talk = Math.max(0, m.talk - dt); if (!m.G.visible || calm) continue; const a = m.talk ? 2.4 : 1;
        m.G.rotation.set(Math.sin(t * 0.7 + m.k) * 0.004, m.base + Math.sin(t * 0.43 + m.k) * 0.010, Math.sin(t * (m.talk ? 3.1 : 1.3) + m.k) * 0.004 * a);
      }
    } };
}
