// body.js — trauma lane scene: the casualty. Builds him with his gear, puts him into poses and moves between them, breathes, opens
// his armor and shirt, and answers "where on him is this?" for the hands-on actions. Looks and geometry only: no rules, no scoring.
import { THREE } from '../../engine/render.js';
import { turn, swing } from '../../engine/rigpose.js';
import { LANDMARK_MODEL } from '../../ict/nd/anatomy.js';
import { shirtFolds } from './folds.js';
import { V3, BREATH, CONTACT, OPEN, STAIN, TEAR } from './cloth.js';
import { makeSoldier, setReference, MARKS } from './soldier.js';
import { helmet, carrier } from './gear.js';
import { rot, reach, orient, fingers } from './limbs.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
const UP = V3(0, 1, 0), REST_ON = 0.034; // his gear holds him this far off the ground

// ---------- poses ----------
// Each starts from the plain lying body and is made in world directions: head −x, feet +x, up +y, his left −z.
const curl = (c, s, ax, k = 1) => fingers(c, s, ax, { index: [14 * k, 22 * k, 14 * k], middle: [16 * k, 26 * k, 16 * k], ring: [20 * k, 28 * k, 16 * k], pinky: [24 * k, 28 * k, 16 * k] });
const legs = (c, near = [0.985, 0.10, -0.14]) => { const th = 0.62; swing(c, 'thigh_r', 'calf_r', V3(Math.cos(th), Math.sin(th), 0.10)); swing(c, 'calf_r', 'foot_r', V3(0.72, -0.69, 0.05)); swing(c, 'thigh_l', 'calf_l', V3(...near)); swing(c, 'calf_l', 'foot_l', V3(0.99, -0.12, -0.05)); };
const flatLegs = (c) => { for (const [s, z] of [['l', -0.10], ['r', 0.10]]) { swing(c, 'thigh_' + s, 'calf_' + s, V3(0.99, 0.03, z)); swing(c, 'calf_' + s, 'foot_' + s, V3(0.99, -0.05, z * 0.6)); } };
const lookLeft = (c) => { turn(c.bones.neck_01, rot([1, 0, 0], -16)); turn(c.bones.head, rot([1, 0, 0], -22)); turn(c.bones.neck_01, rot([0, 0, 1], -9)); };
const handOnChest = (c, dx = 0.225, dy = 0.24, dz = 0.150) => { const n = c.jointWorld('neck_01'); reach(c, 'r', V3(n.x + dx, n.y + dy, n.z + dz), V3(0.5, 0.1, 1)); curl(c, 'r', orient(c, 'r', V3(-0.35, 0.02, -0.94), V3(0.05, -1, 0)), 0.75); };
const armOut = (c) => { swing(c, 'upperarm_l', 'lowerarm_l', V3(0.60, -0.10, -0.80)); swing(c, 'lowerarm_l', 'hand_l', V3(0.92, 0.03, -0.30)); };
const armDown = (c, s) => { const z = s === 'r' ? 1 : -1; swing(c, 'upperarm_' + s, 'lowerarm_' + s, V3(0.93, -0.16, 0.34 * z)); swing(c, 'lowerarm_' + s, 'hand_' + s, V3(0.97, 0.06, -0.10 * z)); curl(c, s, orient(c, s, V3(0.97, -0.05, -0.12 * z), V3(0.05, -0.75, -0.6 * z)), 0.9); };
// Tilt the whole body about a line through its hips. deg > 0 about z lifts the head end.
const tilt = (c, axis, deg) => { const p = c.jointWorld('pelvis'), q = rot(axis, deg); c.root.quaternion.premultiply(q); c.root.updateMatrixWorld(true); c.root.position.add(p.sub(c.jointWorld('pelvis'))); c.root.updateMatrixWorld(true); };
const POSES = {
  // On his back, near arm away from his side, far hand on his armor, far knee up, looking at the medic.
  lying(c) { lookLeft(c); armOut(c); handOnChest(c, 0.225, 0.24, 0.150); legs(c); },
  // The same once the armor is off: far arm down at his side.
  bared(c) { lookLeft(c); armOut(c); armDown(c, 'r'); legs(c); },
  // The same with the near arm lifted clear and that side tipped up a little, so the ribs show.
  armUp(c) { tilt(c, [1, 0, 0], 34); POSES.bared(c); swing(c, 'upperarm_l', 'lowerarm_l', V3(-0.72, 0.42, -0.55)); swing(c, 'lowerarm_l', 'hand_l', V3(-0.62, -0.10, 0.60)); },
  // Hit and down in the open bay: up on one elbow, holding his side.
  down(c) { tilt(c, [0, 0, 1], -27); tilt(c, [1, 0, 0], 12); turn(c.bones.neck_01, rot([0, 0, 1], -20)); turn(c.bones.head, rot([0, 1, 0], -20)); legs(c, [0.90, 0.38, -0.16]); swing(c, 'calf_l', 'foot_l', V3(0.80, -0.58, -0.05));
    swing(c, 'upperarm_r', 'lowerarm_r', V3(-0.22, -0.90, 0.36)); swing(c, 'lowerarm_r', 'hand_r', V3(0.72, -0.14, 0.62)); const r = c.jointWorld('spine_02'); reach(c, 'l', V3(r.x + 0.17, r.y + 0.05, r.z - 0.215), V3(0.2, 0.75, -0.9)); curl(c, 'l', orient(c, 'l', V3(-0.93, 0.05, 0.28), V3(0.10, -0.15, 1)), 0.5); },
  // Being pulled by the handle behind his shoulders: chest up, heels trailing.
  dragged(c) { tilt(c, [0, 0, 1], -24); turn(c.bones.head, rot([0, 0, 1], 16)); flatLegs(c); swing(c, 'thigh_l', 'calf_l', V3(0.97, -0.20, -0.10)); swing(c, 'thigh_r', 'calf_r', V3(0.97, -0.18, 0.12)); swing(c, 'calf_l', 'foot_l', V3(0.985, -0.17, -0.05)); swing(c, 'calf_r', 'foot_r', V3(0.985, -0.17, 0.06));
    handOnChest(c, 0.25, 0.19, 0.10); const r = c.jointWorld('spine_02'); reach(c, 'l', V3(r.x + 0.10, r.y + 0.17, r.z - 0.08), V3(0.5, 0.2, -1)); curl(c, 'l', orient(c, 'l', V3(-0.30, 0.25, 0.90), V3(0.05, -1, 0.1)), 0.7); },
  // Rolled up onto his right side, away from the medic: back and left ribs face them. Top knee forward so he stays there.
  rolled(c) { tilt(c, [1, 0, 0], 82); turn(c.bones.head, rot([0, 0, 1], 0)); swing(c, 'thigh_r', 'calf_r', V3(0.97, -0.02, 0.24)); swing(c, 'calf_r', 'foot_r', V3(0.99, -0.03, -0.10)); swing(c, 'thigh_l', 'calf_l', V3(0.58, -0.16, 0.80)); swing(c, 'calf_l', 'foot_l', V3(0.80, -0.20, -0.56));
    swing(c, 'upperarm_r', 'lowerarm_r', V3(-0.10, -0.22, 0.97)); swing(c, 'lowerarm_r', 'hand_r', V3(-0.80, -0.02, 0.60)); swing(c, 'upperarm_l', 'lowerarm_l', V3(0.10, -0.12, 0.98)); swing(c, 'lowerarm_l', 'hand_l', V3(-0.30, -0.62, 0.72)); },
  // Sat up, one hand on his knee and one on the ground, working for breath.
  sitting(c) { tilt(c, [0, 0, 1], -76); turn(c.bones.neck_01, rot([0, 0, 1], -4)); turn(c.bones.head, rot([0, 1, 0], 26)); turn(c.bones.head, rot([0, 0, 1], -8)); swing(c, 'thigh_r', 'calf_r', V3(0.82, 0.55, 0.14)); swing(c, 'calf_r', 'foot_r', V3(0.62, -0.78, 0.04)); swing(c, 'thigh_l', 'calf_l', V3(0.97, 0.14, -0.20)); swing(c, 'calf_l', 'foot_l', V3(0.985, -0.15, -0.04));
    swing(c, 'upperarm_l', 'lowerarm_l', V3(0.40, -0.62, -0.68)); swing(c, 'lowerarm_l', 'hand_l', V3(0.92, -0.20, -0.32)); swing(c, 'upperarm_r', 'lowerarm_r', V3(0.36, -0.86, 0.36)); swing(c, 'lowerarm_r', 'hand_r', V3(0.88, 0.30, -0.36)); curl(c, 'r', orient(c, 'r', V3(0.93, 0.02, -0.36), V3(-0.05, -1, 0)), 0.8); },
  // Strapped on the litter: arms in, legs together.
  sitWrapped(c) { POSES.sitting(c); swing(c, 'upperarm_l', 'lowerarm_l', V3(0.22, -0.95, -0.10)); swing(c, 'lowerarm_l', 'hand_l', V3(0.80, -0.02, 0.58)); }, // both hands in his lap, inside the blanket
  packaged(c) { lookLeft(c); flatLegs(c); for (const [s, z] of [['l', -1], ['r', 1]]) { swing(c, 'upperarm_' + s, 'lowerarm_' + s, V3(0.97, -0.04, 0.09 * z)); swing(c, 'lowerarm_' + s, 'hand_' + s, V3(0.92, 0.30, -0.22 * z)); } },
};
const FLOOR_AT = { sitting: { x: -0.52 }, sitWrapped: { x: -0.52 } }; // where the hips end up, along the trench, when it is not where he lay

export function makeCasualty(R, D) {
  const spot = new THREE.Group(); spot.name = 'casualty'; R.scene.add(spot); // moving `spot` moves all of him along the trench
  const s = makeSoldier({ ...R, scene: spot, pad: null }, D), c = s.cas, names = s.names, BONES = names.map((n) => c.bones[n]);
  const snap = () => ({ p: c.root.position.clone(), q: c.root.quaternion.clone(), b: BONES.map((b) => b.quaternion.clone()) });
  const put = (a) => { c.root.position.copy(a.p); c.root.quaternion.copy(a.q); BONES.forEach((b, i) => b.quaternion.copy(a.b[i])); };
  const plain = snap();

  // ---------- gear, built around him as he lies ----------
  put(plain); POSES.lying(c); c.root.position.y += REST_ON; c.root.updateMatrixWorld(true);
  helmet(s); const rig = carrier(s), HOLD = { front: () => [['gear_front', 1]], back: () => [['gear_back', 1]], sideL: () => [['gear_sideL', 1]], sideR: () => [['gear_sideR', 1]] };
  { // pieces that share a surface are drawn together
    const groups = new Map(); for (const m of rig.pieces) { const k = m.userData.piece + m.material.uuid; (groups.get(k) || groups.set(k, []).get(k)).push(m); }
    let n = 0; for (const ms of groups.values()) { const piece = ms[0].userData.piece; s.addSkinned(`armor_${piece}_${n++}`, rig.merge(ms.map((m) => m.geometry)), ms[0].material, HOLD[piece]); }
  }
  const folds = shirtFolds(s); setReference(s); c.bakeCollider();
  // The band at each side opened: it hinges at its back edge and lies flat on the ground beside him, inside up.
  const bands = Object.keys(s.meshes).filter((k) => k.startsWith('armor_side')).map((k) => { const m = s.meshes[k], g = m.geometry, P = g.attributes.position, sg = k.includes('sideL') ? -1 : 1, M = new THREE.Matrix4(), j = g.attributes.skinIndex.getX(0), v = V3(), on = P.array.slice(), off = new Float32Array(on.length), A = 2.75;
    M.multiplyMatrices(m.skeleton.bones[j].matrixWorld, m.skeleton.boneInverses[j]).multiply(m.bindMatrix); const back = M.clone().invert(), pts = Array.from({ length: P.count }, (_, i) => { v.fromArray(on, i * 3).applyMatrix4(M); const y = v.y - rig.Ymid, z = (v.z - rig.cz) * sg; return { x: v.x, a: Math.atan2(z, y), r: Math.hypot(y, z) }; });
    const BINS = 24, inner = Array(BINS + 1).fill(9); for (const p of pts) { const b = Math.round((p.a / A) * BINS); if (p.r < inner[b]) inner[b] = p.r; } for (let i = BINS; i--;) if (inner[i] === 9) inner[i] = inner[i + 1]; const at = (a) => { const q = Math.min(BINS - 0.001, Math.max(0, (a / A) * BINS)), i = Math.floor(q); return inner[i] + (inner[i + 1] - inner[i]) * (q - i); }, run = [0]; for (let i = 1; i <= 60; i++) run[i] = run[i - 1] + at(A * (1 - (i - 0.5) / 60)) * A / 60;
    const zh = Math.sin(A) * at(A), yh = Math.cos(A) * at(A) + rig.Ymid; pts.forEach((p, i) => { const q = Math.min(59.999, Math.max(0, (1 - p.a / A) * 60)), k = Math.floor(q), d = run[k] + (run[k + 1] - run[k]) * (q - k), thick = p.r - at(p.a), lie = 0.020 + 0.006 * Math.sin(d * 19 + p.x * 11); v.set(p.x + d * 0.05, lie + (yh - lie) * Math.exp(-d / 0.045) - thick * 0.6, rig.cz + sg * (zh + d * 0.97)).applyMatrix4(back).toArray(off, i * 3); });
    return { g, on, off, was: 0 }; });
  const openBands = (d) => { for (const b of bands) { if (b.was === d) continue; b.was = d; const a = b.g.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] = b.on[i] + (b.off[i] - b.on[i]) * d; b.g.attributes.position.needsUpdate = true; b.g.computeVertexNormals(); } };

  // ---------- where things are on him ----------
  const skin = s.meshes.skin, SI = skin.geometry.index.array, SP = skin.geometry.attributes.position;
  let posed = null; // his skin as it is now, worked out only when asked for
  const skinNow = () => { if (posed) return posed; c.root.updateWorldMatrix(true, true); posed = new Float32Array(SP.count * 3); const seen = new Uint8Array(SP.count), v = V3(); for (const i of SI) { if (seen[i]) continue; seen[i] = 1; skin.getVertexPosition(i, v); v.applyMatrix4(skin.matrixWorld).toArray(posed, i * 3); } return posed; };
  const tri = new THREE.Triangle(), at3 = (a, i, v) => v.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
  const setTri = (a, t) => { at3(a, SI[t], tri.a); at3(a, SI[t + 1], tri.b); at3(a, SI[t + 2], tri.c); return tri; };
  // A place on his skin: which triangle, and where in it. It stays with him in every pose.
  function pin(world) { const a = skinNow(), q = V3(), best = { d: 1e9 }; for (let t = 0; t < SI.length; t += 3) { setTri(a, t).closestPointToPoint(world, q); const d = q.distanceToSquared(world); if (d < best.d) { best.d = d; best.t = t; best.bary = tri.getBarycoord(q, V3()); } } return { t: best.t, bary: best.bary, off: Math.sqrt(best.d) }; }
  const along = (a, p) => { setTri(a, p.t); const { a: A, b: B, c: C } = tri; return V3().addScaledVector(A, p.bary.x).addScaledVector(B, p.bary.y).addScaledVector(C, p.bary.z); };
  const normalsOf = (() => { let of = null, N = null; return () => { const a = skinNow(); if (of === a) return N; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(skin.geometry.index); g.computeVertexNormals(); N = g.attributes.normal.array; of = a; return N; }; })();
  const where = (p) => ({ point: along(skinNow(), p), normal: along(normalsOf(), p).normalize() });
  const restOf = (p) => along(SP.array, p);
  // How far apart two places are on his body, in cm: measured on him lying flat, so it does not change with the pose.
  const flat = skinNow().slice(), apart = (p, q) => along(flat, p).distanceTo(along(flat, q)) * 100;
  // The first place on his skin along a line of sight.
  const ray = new THREE.Ray();
  function hit(from, dir) { const a = skinNow(), q = V3(), best = { d: 1e9 }; ray.set(from, dir); for (let t = 0; t < SI.length; t += 3) { setTri(a, t); if (!ray.intersectTriangle(tri.a, tri.b, tri.c, true, q)) continue; const d = q.distanceToSquared(from); if (d < best.d) { best.d = d; best.t = t; best.bary = tri.getBarycoord(q, V3()); } } return best.t == null ? null : { t: best.t, bary: best.bary, off: 0 }; }

  // Needle sites, by the same landmark model as the needle skill (ict/nd/anatomy.js), on his left side.
  const J = (n) => c.jointWorld(n), M = LANDMARK_MODEL, clR = J('clavicle_r'), clL = J('clavicle_l'), shL = J('upperarm_l'), umb = V3(...c.landmark('umbilicus')), midZ = (clR.z + clL.z) / 2, half = midZ - shL.z, x0 = (clL.x + shL.x) / 2, span = umb.x - x0;
  const from = (o, d) => { const p = hit(o, d.clone().normalize()); if (!p) throw new Error(`lane scene: a landmark probe missed his chest (from ${o.toArray().map((v) => v.toFixed(2))} toward ${d.toArray().map((v) => v.toFixed(2))}; shoulder ${shL.toArray().map((v) => v.toFixed(2))}, navel ${umb.toArray().map((v) => v.toFixed(2))})`); return p; }, down = V3(0, -1, 0), topAt = (x, z) => from(V3(x, 1.2, z), down);
  const sideAt = (x, deg) => { const top = along(flat, topAt(x, midZ)).y, a = deg * Math.PI / 180, d = V3(0, Math.cos(a), -Math.sin(a)), o = V3(x, top * 0.45, midZ); return from(o.addScaledVector(d, 0.6), d.negate()); };
  const pins = { MCL2: topAt(x0 + span * M.ics2X, midZ - half * M.mclZ), AAL5: sideAt(x0 + span * M.ics5X, M.aalDeg), nippleL: topAt(x0 + span * M.nippleX, midZ - half * M.mclZ), MCL5: topAt(x0 + span * M.ics5X, midZ - half * M.mclZ), PS2: topAt(x0 + span * M.ics2X, midZ - half * 0.17), // MCL5 and PS2 are wrong places for a needle
    wound1: sideAt(x0 + span * WOUND1.x, WOUND1.deg), wound2: from(V3(x0 + span * WOUND2.x, -1, midZ - half * WOUND2.z), UP), listenL: sideAt(x0 + span * 0.62, 58), listenR: topAt(x0 + span * 0.52, midZ + half * 0.62) };
  { const el = J('lowerarm_l'), wr = J('hand_l'), mid = el.clone().lerp(wr, 0.42); pins.cut = pin(mid.clone().add(V3(0, 0.12, -0.02))); const kn = J('calf_l'); pins.knee = pin(kn.clone().add(V3(0.0, 0.15, 0.01))); const kr = J('calf_r').lerp(J('foot_r'), 0.12); pins.shin = pin(kr.add(V3(0.10, 0.10, -0.045))); }
  // His eyes, nose and mouth, measured on the face itself and tied to the head bone. face(name) gives { point, normal } in every pose.
  const head = c.bones.head, FACE = {};
  { const pts = (m) => { const P = m.geometry.attributes.position; return Array.from({ length: P.count }, (_, i) => m.getVertexPosition(i, V3()).applyMatrix4(m.matrixWorld)); }, avg = (l) => l.reduce((a, v) => a.add(v), V3()).multiplyScalar(1 / l.length);
    const E = pts(s.meshes.eyes), m = avg(E), eL = avg(E.filter((v) => v.z < m.z)), eR = avg(E.filter((v) => v.z >= m.z)), left = eL.clone().sub(eR).normalize(), up = J('head').sub(J('neck_01')); up.addScaledVector(left, -up.dot(left)).normalize(); const front = left.clone().cross(up).normalize();
    const mid = pts(s.meshes.body).map((v) => v.clone().sub(m)).filter((v) => Math.abs(v.dot(left)) < 0.012), out = (lo, hi) => { const l = mid.filter((v) => v.dot(up) > lo && v.dot(up) < hi).sort((a, b) => b.dot(front) - a.dot(front)); if (!l.length) throw new Error('lane scene: no face points between ' + lo + ' and ' + hi); return l[0].clone().add(m); };
    const tip = out(-0.055, -0.020), lip = out(tip.clone().sub(m).dot(up) - 0.040, tip.clone().sub(m).dot(up) - 0.018), inv = head.matrixWorld.clone().invert(); for (const [k, v] of Object.entries({ eyeL: eL.addScaledVector(front, 0.012), eyeR: eR.addScaledVector(front, 0.012), nose: tip, mouth: lip })) FACE[k] = v.applyMatrix4(inv); FACE.front = front.transformDirection(inv); FACE.up = up.transformDirection(inv); }
  const face = (k) => { c.root.updateWorldMatrix(true, true); return { point: FACE[k].clone().applyMatrix4(head.matrixWorld), normal: FACE.front.clone().transformDirection(head.matrixWorld), up: FACE.up.clone().transformDirection(head.matrixWorld) }; };
  // Every outside point of him as he is now, in his clothes, head left out: what a blanket, a pad or a strap lies on. Flat list of x, y, z.
  function outline() {
    c.root.updateWorldMatrix(true, true); const out = [], v = V3(), h = J('head'), open = cloth.front >= 0.5 || cloth.back >= 0.5;
    for (const [k, m] of Object.entries(s.meshes)) {
      const part = /^armor_(front|back|side)/.exec(k)?.[1]; if (!/^(body|skin|shirt|trousers|boots|shaft|fold_|armor_)/.test(k) || (/^fold_/.test(k) && !open) || (part && armor[part === 'side' ? 'sides' : part] >= 1)) continue;
      const P = m.geometry.attributes.position, seen = new Uint8Array(P.count); for (const i of m.geometry.index.array) { if (seen[i]) continue; seen[i] = 1; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (k === 'body' && v.distanceToSquared(h) < 0.05) continue; out.push(v.x, v.y, v.z); }
    }
    return out;
  }
  MARKS.at.value[0].copy(restOf(pins.wound1)); MARKS.at.value[1].copy(restOf(pins.wound2)); MARKS.at.value[2].copy(restOf(pins.cut)); MARKS.at.value[3].copy(restOf(pins.knee));
  TEAR.sleeve.value.set(...restOf(pins.cut).toArray(), 0); TEAR.knee.value.set(...restOf(pins.knee).toArray(), 0); TEAR.shin.value.set(...restOf(pins.shin).toArray(), 0);
  { const r = s.rest, a = V3(...r.lowerarm_l), b = V3(...r.hand_l); MARKS.dir.value.copy(b.sub(a).normalize()).applyAxisAngle(V3(0, 0, 1), 0.5); }
  { const w = along(flat, pins.wound1), w2 = along(flat, pins.wound2), k = along(flat, pins.cut); STAIN.at.value[0].copy(w); STAIN.r.value[0] = 0.066; STAIN.at.value[1].set(w2.x, w2.y, w2.z); STAIN.r.value[1] = 0.085; STAIN.at.value[2].copy(k); STAIN.r.value[2] = 0.030; STAIN.at.value[3].set(w.x + 0.03, 0, w.z - 0.04); STAIN.r.value[3] = 0.115; }

  const probe = { half, midZ, x0, span, sideAt, from, topAt };

  // ---------- poses worked out once ----------
  // Enough points of him to tell how high he must sit to rest on the ground.
  const feel = []; for (const [k, step] of [['shirt', 41], ['trousers', 29], ['boots', 23], ['helmet', 31], ['body', 97]]) { const g = s.meshes[k].geometry, id = g.index.array; for (let i = 0; i < id.length; i += step) feel.push([s.meshes[k], id[i]]); }
  for (const [k, m] of Object.entries(s.meshes)) if (k.startsWith('armor_back')) for (let i = 0; i < m.geometry.attributes.position.count; i += 37) feel.push([m, i]);
  const lowest = () => { c.root.updateMatrixWorld(true); const v = V3(); let y = 9; for (const [m, i] of feel) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (v.y < y) y = v.y; } return y; };
  const shelf = (() => { put(plain); POSES.lying(c); c.root.position.y += REST_ON; return lowest() - spot.position.y; })(); // as he lies: a little pressed into the mud
  const settle = () => { c.root.position.y += shelf - (lowest() - spot.position.y); };
  const LIB = {}; for (const [k, f] of Object.entries(POSES)) { put(plain); f(c); if (FLOOR_AT[k]) { c.root.position.x += FLOOR_AT[k].x - c.jointWorld('pelvis').x + spot.position.x; } settle(); LIB[k] = snap(); }

  // ---------- moving between them ----------
  let base = LIB.lying, name = 'lying', move = null; const live = { p: V3(), q: new THREE.Quaternion(), b: base.b.map((q) => q.clone()) };
  const mix = (A, B, t) => { live.p.lerpVectors(A.p, B.p, t); live.q.slerpQuaternions(A.q, B.q, t); live.b.forEach((q, i) => q.slerpQuaternions(A.b[i], B.b[i], t)); return live; };
  const copy = (a) => ({ p: a.p.clone(), q: a.q.clone(), b: a.b.map((q) => q.clone()) });
  // t from 0 to 1 between two poses: used while the learner's own hand is doing the moving.
  function scrub(from, to, t) { const A = typeof from === 'string' ? LIB[from] : from, B = LIB[to]; if (!A || !B) throw new Error(`lane scene: no pose ${from} or ${to}`); base = copy(mix(A, B, clamp(t))); name = t >= 1 ? to : t <= 0 && typeof from === 'string' ? from : `${name}…`; move = null; free = t > 0 && t < 1; }
  function go(to, sec = 1.2) { if (!LIB[to]) throw new Error(`lane scene: no pose ${to}`); if (!sec) { move?.done(false); base = LIB[to]; name = to; move = null; update(0); return Promise.resolve(true); } return new Promise((done) => { move?.done(false); move = { A: copy(base), B: LIB[to], to, t: 0, sec, done }; }); }
  let free = false;

  // ---------- armor and shirt ----------
  // front: 0 worn, 1 lifted off and set down by the far wall. sides: 0 closed, 1 dropped open. back: 0 under him, 1 slid out and set down too.
  put(LIB.lying); c.root.updateMatrixWorld(true); const HERE = { front: s.pieces.front.matrixWorld.clone(), back: s.pieces.back.matrixWorld.clone(), sideL: s.pieces.sideL.matrixWorld.clone(), sideR: s.pieces.sideR.matrixWorld.clone() }, mid = (re) => { const b = new THREE.Box3(), v = V3(); for (const [k, m] of Object.entries(s.meshes)) if (re.test(k)) for (let i = 0; i < m.geometry.attributes.position.count; i += 5) b.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)); return b; };
  const ASIDE = Object.fromEntries([['front', -0.36, 0.60, 0.5], ['back', 0.10, 0.62, -0.35]].map(([k, x, z, yaw]) => { const b = mid(new RegExp('^armor_' + k)), o = b.getCenter(V3()), m = new THREE.Matrix4().makeTranslation(x, 0.02 + (o.y - b.min.y), z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); return [k, m.multiply(HERE[k])]; })); ASIDE.sideL = HERE.sideL; ASIDE.sideR = HERE.sideR; // the bands stay where they fall
  const setDown = (k, f) => { const b = s.pieces[k], p = V3(), q = new THREE.Quaternion(), sc = V3(), p0 = V3(), q0 = new THREE.Quaternion(); b.parent.updateWorldMatrix(true, false); b.parent.matrixWorld.decompose(p0, q0, sc); ASIDE[k].decompose(p, q, sc); p.add(spot.position); const w = p0.clone().lerp(p, f); w.y += Math.sin(Math.PI * f) * ({ front: 0.26, back: 0.02 }[k] || 0); const inv = b.parent.matrixWorld.clone().invert(); b.position.copy(w.applyMatrix4(inv)); b.quaternion.copy(q0.clone().invert().multiply(q0.clone().slerp(q, f))); };
  const armor = { front: 0, sides: 0, back: 0 }, cloth = { cut: 0, front: 0, back: 0, sleeve: 0, knee: 0, shin: 0 }, show = (re, on) => { for (const [k, m] of Object.entries(s.meshes)) if (re.test(k)) m.visible = on; };
  function dress() {
    const f = ease(clamp(armor.front)), d = ease(clamp(armor.sides));
    setDown('front', f); setDown('back', ease(clamp(armor.back)));
    setDown('sideL', d); setDown('sideR', d); openBands(d); show(/^armor_side/, armor.back < 1);
    OPEN.value.set(cloth.cut, ease(clamp(cloth.front)), ease(clamp(cloth.back))); folds(clamp(cloth.front), clamp(cloth.back));
    TEAR.sleeve.value.w = 0.012 + 0.044 * ease(clamp(cloth.sleeve)) + 0.112 * ease(clamp(cloth.sleeve - 1)); /* 2: cut away to above the elbow */ TEAR.knee.value.w = 0.016 + 0.034 * ease(clamp(cloth.knee)); TEAR.shin.value.w = 0.052 * ease(clamp(cloth.shin));
  }
  dress();

  // ---------- every frame ----------
  let t = 0, phase = 0, straight = false; const Q = new THREE.Quaternion(), X = V3(1, 0, 0), Z = V3(0, 0, 1);
  const TOUCH = [['head', 0.105], ['spine_03', 0.150], ['spine_02', 0.145], ['pelvis', 0.140], ['thigh_l', 0.095], ['thigh_r', 0.095], ['calf_l', 0.065], ['calf_r', 0.065], ['foot_l', 0.055], ['foot_r', 0.055], ['lowerarm_l', 0.048], ['lowerarm_r', 0.048]];
  // life: { rate breaths a minute, effort 0 to 1 how hard he works for each, phase breaths since Begin (the lane passes its own, so the breaths seen are the breaths counted) }
  function update(dt, life = { rate: 20, effort: 0 }) {
    t += dt; phase = life.phase ?? phase + dt * life.rate / 60; const w = phase % 1, up = w < 0.42 ? ease(w / 0.42) : 1 - ease((w - 0.42) / 0.58), e = life.effort || 0;
    if (move) { move.t += dt / move.sec; const k = ease(clamp(move.t)); mix(move.A, move.B, k); base = copy(live); if (move.t >= 1) { base = LIB[move.to]; name = move.to; const m = move; move = null; m.done(true); } else { put(base); settle(); base.p.copy(c.root.position); } }
    else if (free) { put(base); settle(); base.p.copy(c.root.position); free = false; }
    put(base); if (straight) { const h = c.jointWorld('hand_l'), d = c.jointWorld('middle_01_l').sub(h).normalize(); swing(c, 'index_01_l', 'index_02_l', d); swing(c, 'index_02_l', 'index_03_l', d); } BREATH.value = up * (0.0065 + 0.0065 * e);
    const add = (n, ax, a) => { const b = c.bones[n]; b.quaternion.multiply(Q.setFromAxisAngle(ax, a)); };
    add('spine_02', X, -0.012 * up * (1 + e)); add('neck_01', X, 0.010 * up + 0.050 * e * up); add('head', X, -0.030 * e * (1 - up) + Math.sin(t * 0.7) * 0.006); add('head', Z, Math.sin(t * 0.31) * 0.012);
    for (const [k, sg] of [['clavicle_l', 1], ['clavicle_r', -1]]) add(k, Z, sg * 0.060 * e * up);
    dress(); if (armor.front < 0.05) s.pieces.front.position.z += BREATH.value * 0.8;
    c.root.updateMatrixWorld(true); posed = null; const j = V3(); TOUCH.forEach(([n, r], i) => { c.bones[n].getWorldPosition(j); CONTACT.value[i].set(j.x, j.y, j.z, r); });
    return { up, phase };
  }
  update(0);
  // The same place on him lying flat, whether it is on the front of him, and its mirror place on his other side.
  const flatAt = (p) => along(flat, p), frontal = (p) => flatAt(p).y > along(flat, pins.wound1).y, mirror = (p) => { const q = flatAt(p); q.z = 2 * midZ - q.z; const best = { d: 1e9 }, w = V3(); for (let t = 0; t < SI.length; t += 3) { setTri(flat, t).closestPointToPoint(q, w); const d = w.distanceToSquared(q); if (d < best.d) { best.d = d; best.t = t; best.bary = tri.getBarycoord(w, V3()); } } return { t: best.t, bary: best.bary, off: 0 }; };
  return { s, cas: c, spot, plain: () => put(plain), pointing: (yes) => { straight = yes; }, // his left first finger held straight, for the oximeter
     meshes: s.meshes, marks: MARKS, pins, pin, where, face, outline, hit, apart, flatAt, frontal, mirror, go, scrub, update, armor, cloth, midZ, joint: (n) => c.jointWorld(n), pose: () => name, moving: () => !!move, poseNames: Object.keys(LIB), rig, breaths: () => phase, probe };
}
// Where the two wounds are, on the same landmark model: along the body as a share of collarbone-to-navel, and round it.
export const WOUND1 = { x: 0.50, deg: 108 }, WOUND2 = { x: 0.155, z: 0.68 };
export { rot, L };
