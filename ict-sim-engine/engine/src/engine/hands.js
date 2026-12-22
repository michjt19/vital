// hands.js — rescuer hands cut from the SAME CC0 MakeHuman mesh as the casualty (real anatomy, not primitives).
// The hand + distal forearm triangles are extracted by dominant skin bone, posed on a private skeleton (finger flexion
// about anatomically derived axes), CPU-baked to a static geometry and expressed in a HAND FRAME:
//   origin = palmar pad of the index/middle fingertips (the contact point)
//   +Z = fingers (wrist → fingertips) · +Y = back of the hand (dorsal) · −Y = palm · +X = Y × Z
// Geometry is built once per (side, pose) and cached. Rendered gloved (nitrile) — BSI is on before any contact.
import { THREE } from './render.js';
import { defaultBody } from './bodies.js';

// Flexion in degrees per segment [01, 02, 03]. Positive = toward the palm. Kept modest: the CC0 rig weights the distal
// segments of the ring/little fingers largely to their 01 bone, so deep curls fold them as one straight stick (reviewed visually).
export const HAND_POSES = {
  relaxed: { index: [12, 14, 8], middle: [14, 16, 8], ring: [18, 20, 10], pinky: [20, 22, 12], thumb: [0, 8, 8] },
  palpate: { index: [6, 6, 2], middle: [6, 6, 2], ring: [16, 8, 4], pinky: [20, 8, 4], thumb: [0, 6, 6] }, // two-finger pulse check, others relaxed
  flat: { index: [5, 5, 2], middle: [5, 5, 2], ring: [6, 5, 2], pinky: [8, 5, 2], thumb: [0, 4, 4] }, // fingers together and level: pressing on a belly
};
const FORE_KEEP_M = 0.11; // distal forearm kept as the glove cuff (the cut end is capped — see capOpenEnds)
const cache = {};

export function handGeometry(side = 'r', pose = 'palpate') {
  const key = side + pose; if (cache[key]) return cache[key];
  const D = defaultBody(), meta = D.meta, names = meta.bones.map((b) => b.name), bi = (n) => names.indexOf(`${n}_${side}`);
  if (bi('hand') < 0) throw new Error(`hands.js: bone hand_${side} missing from human asset`);
  const handSet = new Set(['hand', 'thumb_01', 'thumb_02', 'thumb_03', ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((k) => `${f}_0${k}`))].map(bi));
  const fore = bi('lowerarm'), wristRest = new THREE.Vector3(...meta.bones[bi('hand')].head);

  // 1) select vertices (hand bones, or forearm within FORE_KEEP_M of the wrist) and whole triangles
  const nV = D.pos.length / 3, keep = new Int32Array(nV).fill(-1), P = D.pos, v = new THREE.Vector3();
  const sel = [];
  for (let i = 0; i < nV; i++) {
    const b = D.si[i * 4];
    if (handSet.has(b) || (b === fore && v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).distanceTo(wristRest) < FORE_KEEP_M)) { keep[i] = sel.length; sel.push(i); }
  }
  const idx = [];
  for (let t = 0; t < D.idx.length; t += 3) { const a = keep[D.idx[t]], b = keep[D.idx[t + 1]], c = keep[D.idx[t + 2]]; if (a >= 0 && b >= 0 && c >= 0) idx.push(a, b, c); }
  if (idx.length < 300) throw new Error(`hands.js: hand extraction produced only ${idx.length / 3} triangles`);

  // 2) private skeleton (identity rest orientation, same as the casualty rig) + sub-mesh skinned to it
  const g = new THREE.BufferGeometry(), pos = new Float32Array(sel.length * 3), si = new Uint16Array(sel.length * 4), sw = new Float32Array(sel.length * 4);
  sel.forEach((i, k) => { pos.set(P.subarray(i * 3, i * 3 + 3), k * 3); for (let j = 0; j < 4; j++) { si[k * 4 + j] = D.si[i * 4 + j]; sw[k * 4 + j] = D.sw[i * 4 + j] / 255; } });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx);
  const bones = meta.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  meta.bones.forEach((b, i) => { const p = b.parent >= 0 ? meta.bones[b.parent].head : [0, 0, 0]; bones[i].position.set(b.head[0] - p[0], b.head[1] - p[1], b.head[2] - p[2]); if (b.parent >= 0) bones[b.parent].add(bones[i]); });
  const sk = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); sk.add(bones[0]); sk.bind(new THREE.Skeleton(bones)); sk.updateMatrixWorld(true);
  const B = (n) => bones[bi(n)], world = (n) => B(n).getWorldPosition(new THREE.Vector3());
  const tailW = (n) => { const b = meta.bones[bi(n)]; return B(n).localToWorld(new THREE.Vector3(b.tail[0] - b.head[0], b.tail[1] - b.head[1], b.tail[2] - b.head[2])); };

  // 3) anatomical axes from the rest pose: F = wrist→fingertips, P = palm normal (outward from the palm)
  const fingerAxes = () => {
    const W = world('hand'), tip = tailW('index_03').add(tailW('middle_03')).multiplyScalar(0.5), F = tip.sub(W).normalize();
    const Tn = world('index_01').sub(world('pinky_01')); Tn.addScaledVector(F, -Tn.dot(F)).normalize();
    const Pn = side === 'r' ? new THREE.Vector3().crossVectors(Tn, F) : new THREE.Vector3().crossVectors(F, Tn);
    return { F, P: Pn.normalize() };
  };
  const { P: palmN } = fingerAxes();

  // 4) pose: flex each finger segment about (segment direction × palm normal), expressed in the parent's frame
  const pz = HAND_POSES[pose] || HAND_POSES.relaxed, qW = new THREE.Quaternion(), ax = new THREE.Vector3();
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    for (let k = 0; k < 3; k++) {
      const n = `${f}_0${k + 1}`, deg = pz[f][k]; if (!deg) continue;
      sk.updateMatrixWorld(true);
      const dir = tailW(n).sub(world(n)).normalize(); ax.crossVectors(dir, palmN).normalize();
      B(n).parent.getWorldQuaternion(qW); ax.applyQuaternion(qW.invert());
      B(n).quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, (deg * Math.PI) / 180));
    }
  }
  sk.updateMatrixWorld(true);

  // 5) bake posed vertices, then move into the hand frame
  const out = new Float32Array(sel.length * 3);
  for (let k = 0; k < sel.length; k++) { sk.getVertexPosition(k, v); out.set([v.x, v.y, v.z], k * 3); }
  const { F } = fingerAxes(), Z = F.clone(), Y = palmN.clone().negate(); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); const X = new THREE.Vector3().crossVectors(Y, Z);
  // contact point: centroid of the index/middle distal-phalanx vertices, pushed to their most palmar extent
  const tipB = new Set([bi('index_03'), bi('middle_03')]); const c = new THREE.Vector3(); let n = 0, minY = Infinity;
  for (let k = 0; k < sel.length; k++) if (tipB.has(si[k * 4])) { v.fromArray(out, k * 3); c.add(v); n++; }
  c.divideScalar(n);
  for (let k = 0; k < sel.length; k++) if (tipB.has(si[k * 4])) { v.fromArray(out, k * 3).sub(c); minY = Math.min(minY, v.dot(Y)); }
  const origin = c.clone().addScaledVector(Y, minY);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(origin).invert();
  const { pos: capPos, idx: capIdx } = capOpenEnds(out, idx);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(capPos, 3)); geo.setIndex(capIdx); geo.applyMatrix4(M); geo.computeVertexNormals(); geo.computeBoundingSphere();
  sk.geometry.dispose(); sk.material.dispose();
  return (cache[key] = geo);
}

// Close the forearm cut so the glove reads as solid from any angle: every boundary edge (used by one triangle) is
// fanned to its loop's centroid, wound opposite to the edge so the cap faces outward.
function capOpenEnds(pos, idx) {
  const cnt = new Map(), dir = new Map(), K = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + ((k + 1) % 3)], key = K(a, b); cnt.set(key, (cnt.get(key) || 0) + 1); dir.set(key, [a, b]); }
  const next = new Map(); for (const [key, n] of cnt) if (n === 1) { const [a, b] = dir.get(key); next.set(a, b); }
  const P = Array.from(pos), I = idx.slice(), seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue; const loop = []; let v = start;
    while (v != null && !seen.has(v)) { seen.add(v); loop.push(v); v = next.get(v); }
    if (loop.length < 3) continue;
    const c = [0, 0, 0]; loop.forEach((i) => { c[0] += pos[i * 3]; c[1] += pos[i * 3 + 1]; c[2] += pos[i * 3 + 2]; });
    const ci = P.length / 3; P.push(c[0] / loop.length, c[1] / loop.length, c[2] / loop.length);
    for (let k = 0; k < loop.length; k++) I.push(loop[(k + 1) % loop.length], loop[k], ci);
  }
  return { pos: new Float32Array(P), idx: I };
}

// A gloved rescuer hand mesh in the hand frame (see header). `mat` defaults to blue nitrile.
export function rescuerHand({ side = 'r', pose = 'palpate', mat } = {}) {
  const m = new THREE.Mesh(handGeometry(side, pose), mat || new THREE.MeshPhysicalMaterial({ color: 0x4a7fd6, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0x9cc0ff), side: THREE.DoubleSide }));
  m.castShadow = true; m.name = `rescuerHand_${side}_${pose}`; return m;
}

// Orient a hand-frame object so its fingertip pads rest on a skin point:
// n = outward skin normal, along = direction the fingers should lie along the skin, tiltDeg = wrist lift off the skin.
export function poseHandOnSkin(obj, point, n, along, tiltDeg = 22, lift = 0.0015) {
  const N = new THREE.Vector3(...n).normalize(), d = new THREE.Vector3(...along); d.addScaledVector(N, -d.dot(N)).normalize();
  const a = (tiltDeg * Math.PI) / 180, Z = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(N, -Math.sin(a)).normalize();
  const Y = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  obj.position.set(...point).addScaledVector(N, lift);
}
