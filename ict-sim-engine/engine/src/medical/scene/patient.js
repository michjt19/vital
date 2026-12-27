// patient.js — medical lane scene: the Soldier on the exam table. His poses and the way he moves between them, his breathing, blinking and
// talking, and where things are on him. How sick he looks comes from the rules (content.js WORDS, passed in by the player). Looks and geometry only.
// The exam table runs along x with its top at TOP; he sits on its near side facing the medic (−z), then lies back with his head at −x, feet at +x, his left at −z.
import { THREE } from '../../engine/render.js';
import { turn, swing } from '../../engine/rigpose.js';
import { rot, reach, orient, fingers } from '../../trauma/scene/limbs.js';
import { makePerson, V3 } from './people.js';

export const TOP = 0.68, SEAT_X = -0.06; // top of the exam table (m), and where his hips are along it
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
const HIPS_UP = 0.088; // hip joint above what he sits or lies on

// ---------- poses, in world directions ----------
const curl = (c, s, ax, k = 1) => fingers(c, s, ax, { index: [14 * k, 22 * k, 14 * k], middle: [16 * k, 26 * k, 16 * k], ring: [20 * k, 28 * k, 16 * k], pinky: [24 * k, 28 * k, 16 * k] });
const limb = (c, a, b, d) => swing(c, a, b, V3(...d));
const leg = (c, s, th, sh, ft) => { limb(c, 'thigh_' + s, 'calf_' + s, th); limb(c, 'calf_' + s, 'foot_' + s, sh); limb(c, 'foot_' + s, 'ball_' + s, ft); };
const face = (c, yaw, back = 0) => { const p = c.jointWorld('pelvis'); c.root.quaternion.copy(rot([0, 1, 0], yaw)); if (back) c.root.quaternion.premultiply(rot([Math.cos((yaw * Math.PI) / 180), 0, -Math.sin((yaw * Math.PI) / 180)], -back)); c.root.updateMatrixWorld(true); c.root.position.add(p.sub(c.jointWorld('pelvis'))); c.root.updateMatrixWorld(true); };
const spine = (c, ax, deg) => { for (const b of ['spine_01', 'spine_02', 'spine_03']) turn(c.bones[b], rot(ax, deg / 3)); };
const J = (c, n) => c.jointWorld(n);
// Sitting on the near side, facing the medic: legs hanging, shoulders rounded.
const seat = (c, lean) => { face(c, 180, -lean * 0.35); spine(c, [1, 0, 0], -lean * 0.65); turn(c.bones.neck_01, rot([1, 0, 0], lean * 0.35 - 6)); turn(c.bones.head, rot([1, 0, 0], lean * 0.45)); leg(c, 'l', [-0.17, 0.0, -0.985], [-0.02, -1, 0.10], [-0.10, -0.42, -0.90]); leg(c, 'r', [0.17, 0.0, -0.985], [0.03, -1, 0.02], [0.12, -0.36, -0.93]); };
const onThigh = (c, s, along, up, out = 0) => { const a = J(c, 'thigh_' + s), k = J(c, 'calf_' + s), p = a.lerp(k, along); p.y += up; p.x += out; return p; };
const POSES = {
  // Rubbing his stung forearm: right arm across his lap, left hand on it.
  sitting(c) { seat(c, 15); reach(c, 'r', onThigh(c, 'r', 0.86, 0.108, -0.075), V3(1, -0.2, 0.55)); curl(c, 'r', orient(c, 'r', V3(-0.50, -0.10, -0.86), V3(-0.30, -0.92, 0.10)), 0.9); const f = J(c, 'lowerarm_r').lerp(J(c, 'hand_r'), 0.60); reach(c, 'l', f.clone().add(V3(-0.112, 0.062, -0.012)), V3(-1, -0.6, 0.2)); fingers(c, 'l', orient(c, 'l', V3(0.96, -0.22, -0.10), V3(0.12, -0.96, 0.18)), { index: [30, 34, 22], middle: [32, 36, 22], ring: [34, 38, 22], pinky: [36, 38, 22] }); },
  // Worse: leaning on both hands to breathe.
  leaning(c) { seat(c, 27); turn(c.bones.head, rot([1, 0, 0], 8)); for (const [s, k] of [['l', -1], ['r', 1]]) { reach(c, s, onThigh(c, s, 0.80, 0.092, 0.055 * k), V3(k, -0.1, 0.55)); curl(c, s, orient(c, s, V3(-0.42 * k, -0.18, -0.90), V3(0.05 * k, -1, 0.16)), 0.8); } },
  // Arms loose at his sides, open to the medic: for the cuff, the needle, the stethoscope.
  open(c) { seat(c, 12); for (const [s, k] of [['l', -1], ['r', 1]]) { reach(c, s, onThigh(c, s, 0.70, 0.100, 0.060 * k), V3(k, -0.35, 0.5)); curl(c, s, orient(c, s, V3(-0.10 * k, -0.06, -0.99), V3(-0.72 * k, -0.68, 0)), 0.7); } },
  // Told to go: he gets off the table and the room spins.
  rising(c) { face(c, 180, -16); spine(c, [1, 0, 0], -16); turn(c.bones.head, rot([1, 0, 0], -6)); leg(c, 'l', [-0.12, -0.72, -0.68], [-0.02, -0.98, 0.16], [-0.10, -0.20, -0.97]); leg(c, 'r', [0.12, -0.72, -0.68], [0.03, -0.98, 0.10], [0.12, -0.20, -0.97]);
    reach(c, 'l', V3(J(c, 'upperarm_l').x - 0.10, TOP + 0.035, -0.33), V3(-1, 0.2, 0.5)); curl(c, 'l', orient(c, 'l', V3(-0.5, -0.05, -0.86), V3(0, -1, 0)), 0.5); const h = J(c, 'head'); reach(c, 'r', h.clone().add(V3(0.075, 0.035, -0.135)), V3(1, -0.7, 0)); curl(c, 'r', orient(c, 'r', V3(-0.62, 0.62, 0.30), V3(-0.2, 0.1, 1)), 0.8); },
  // Swinging his legs up: half turned, weight back on his hands.
  turning(c) { face(c, 138, 30); turn(c.bones.head, rot([0, 1, 0], 14)); turn(c.bones.head, rot([1, 0, 0], -10)); const d = V3(0.669, 0, -0.743); for (const [s, k] of [['l', 0.10], ['r', -0.06]]) leg(c, s, [d.x + 0.05, 0.36 + k * 0.6, d.z + 0.05], [d.x + 0.12, -0.34, d.z + 0.10], [d.x, 0.10, d.z]); const n = J(c, 'pelvis'); reach(c, 'l', V3(n.x - 0.36, TOP + 0.045, -0.16), V3(-0.6, 0.5, -0.8)); reach(c, 'r', V3(n.x - 0.16, TOP + 0.045, 0.28), V3(-0.4, 0.5, 0.9)); for (const s of ['l', 'r']) curl(c, s, orient(c, s, V3(-0.8, -0.1, s === 'l' ? -0.4 : 0.4), V3(0, -1, 0)), 0.3); },
  // Going down onto his back, on his elbows, legs along the table.
  propped(c) { face(c, 90, 52); turn(c.bones.neck_01, rot([0, 0, 1], -16)); turn(c.bones.head, rot([0, 0, 1], -14)); leg(c, 'l', [0.93, 0.36, -0.10], [0.90, -0.44, 0.02], [0.62, 0.78, -0.08]); leg(c, 'r', [0.90, 0.42, 0.12], [0.88, -0.48, 0.02], [0.62, 0.78, 0.08]); for (const [s, k] of [['l', -1], ['r', 1]]) { limb(c, 'upperarm_' + s, 'lowerarm_' + s, [-0.10, -0.93, 0.26 * k]); limb(c, 'lowerarm_' + s, 'hand_' + s, [0.95, 0.02, -0.12 * k]); curl(c, s, orient(c, s, V3(0.97, -0.03, 0), V3(0, -1, 0)), 0.5); } },
  // On his back. Near arm along the edge, thumb side toward the medic; far hand on his belly; head turned a little to the medic.
  lying(c) { flat(c); turn(c.bones.neck_01, rot([1, 0, 0], -10)); turn(c.bones.head, rot([1, 0, 0], -20)); turn(c.bones.neck_01, rot([0, 0, 1], -13)); nearArm(c); farArm(c); },
  // Strapped on the litter, arms in.
  strapped(c) { flat(c); turn(c.bones.head, rot([1, 0, 0], -12)); turn(c.bones.neck_01, rot([0, 0, 1], -13)); for (const [s, z] of [['l', -1], ['r', 1]]) { limb(c, 'upperarm_' + s, 'lowerarm_' + s, [0.965, -0.10, 0.12 * z]); limb(c, 'lowerarm_' + s, 'hand_' + s, [0.95, 0.20, -0.20 * z]); curl(c, s, orient(c, s, V3(0.95, 0.02, -0.28 * z), V3(0, -1, 0)), 0.8); } },
};
const flat = (c) => { for (const [s, z] of [['l', -1], ['r', 1]]) leg(c, s, [0.995, 0.03, 0.085 * z], [0.995, -0.045, 0.05 * z], [0.52, 0.80, 0.28 * z]); };
const nearArm = (c) => { limb(c, 'upperarm_l', 'lowerarm_l', [0.955, -0.17, -0.235]); limb(c, 'lowerarm_l', 'hand_l', [0.992, 0.02, -0.055]); curl(c, 'l', orient(c, 'l', V3(0.99, -0.04, -0.02), V3(-0.02, 0.62, 0.78)), 1.1); };
const farArm = (c) => { const p = J(c, 'pelvis'); reach(c, 'r', V3(p.x - 0.155, p.y + 0.182, 0.085), V3(0.3, 0.15, 1)); curl(c, 'r', orient(c, 'r', V3(-0.10, 0.02, -0.99), V3(0.02, -1, 0.02)), 0.75); };
const SAT = new Set(['sitting', 'leaning', 'open', 'rising']), WAY = { down: ['turning', 'propped'], up: ['propped', 'turning'] };

const WHO = { name: 'patient', skin: 0xe9d3c2, shirt: 0x4a4d52, shorts: 0x17181b, hair: 'own', shoe: 0x3d4652, trim: 0xa9c4d2, sole: 0xe2dfd6, sock: 0xd9d8d3 };
export function makePatient(scene, D, renderer, shared) {
  const p = makePerson(scene, D, WHO, renderer, shared), { cas: c, look, meshes, names } = p, BONES = names.map((n) => c.bones[n]), J3 = (n) => c.jointWorld(n);
  const snap = () => ({ p: c.root.position.clone(), q: c.root.quaternion.clone(), b: BONES.map((b) => b.quaternion.clone()) }), copy = (a) => ({ p: a.p.clone(), q: a.q.clone(), b: a.b.map((q) => q.clone()) });
  const put = (a) => { c.root.position.copy(a.p); c.root.quaternion.copy(a.q); BONES.forEach((b, i) => b.quaternion.copy(a.b[i])); };
  const plain = snap(), LIB = {};
  const lower = (re) => { const v = V3(); let y = 9; for (const m of [meshes.body, meshes.shorts, meshes.shirt]) { const P = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; for (let i = 0; i < P.count; i += 5) { let b = 0, w = -1; for (let q = 0; q < 4; q++) if (sw.getComponent(i, q) > w) { w = sw.getComponent(i, q); b = si.getComponent(i, q); } if (!re.test(names[b])) continue; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (v.y < y) y = v.y; } } return y; };
  // Each pose is made twice: once to see how high he sits, then again from there, so hands land on the table and on his own knees.
  for (const [k, f] of Object.entries(POSES)) {
    const at = k === 'rising' ? V3(SEAT_X, TOP + 0.075, -0.44) : V3(SEAT_X, TOP + HIPS_UP, SAT.has(k) ? -0.075 : k === 'turning' ? -0.05 : 0);
    for (const last of [false, true]) { put(plain); c.root.updateMatrixWorld(true); { const h = J3('pelvis'); c.root.position.add(at).sub(h); } c.root.updateMatrixWorld(true); f(c); c.root.updateMatrixWorld(true); if (!last && k !== 'rising') at.y += TOP - 0.006 - lower(/pelvis|thigh/); }
    LIB[k] = snap();
  }
  // ---------- moving ----------
  let base = LIB.sitting, name = 'sitting', move = null; const live = copy(LIB.sitting);
  const mix = (A, B, t) => { live.p.lerpVectors(A.p, B.p, t); live.q.slerpQuaternions(A.q, B.q, t); live.b.forEach((q, i) => q.slerpQuaternions(A.b[i], B.b[i], t)); return live; };
  function go(to, sec = 1.2) {
    if (!LIB[to]) throw new Error(`medical lane: no pose ${to}`); move?.done(false); move = null;
    if (!sec) { base = LIB[to]; name = to; update(0); posed = {}; return Promise.resolve(true); }
    const from = name.replace('…', ''), way = SAT.has(from) && !SAT.has(to) ? WAY.down : !SAT.has(from) && SAT.has(to) ? WAY.up : [], stops = [...way, to]; name = `${to}…`; // his pose is the new one from this moment, so nobody asks for the old one
    return new Promise((done) => { move = { stops: stops.map((s) => LIB[s]), A: copy(base), i: 0, t: 0, sec: sec / stops.length, to, done }; });
  }
  // ---------- his face ----------
  const FACE = (() => { // measured on the body as modelled: eyes, tip of the nose, mouth, forehead; tied to the head bone
    put(LIB.lying); c.root.updateMatrixWorld(true); const m = c.mesh, k = names.indexOf('head'), inv = m.skeleton.boneInverses[k], P = meshes.body.geometry.attributes.position, mid = []; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.008 && P.getY(i) > 0.80 && P.getY(i) < 0.99 && P.getZ(i) > 0.08) mid.push(V3().fromBufferAttribute(P, i));
    const eye = p.eyeMid[0], front = (lo, hi) => { const l = mid.filter((v) => v.y > lo && v.y < hi).sort((a, b) => b.z - a.z); if (!l.length) throw new Error('medical lane: no face points'); return l[0].clone(); };
    const pts = { eyeL: p.eyeMid[0].clone().add(V3(0, 0, 0.012)), eyeR: p.eyeMid[1].clone().add(V3(0, 0, 0.012)), nose: front(eye.y - 0.055, eye.y - 0.02), mouth: V3(0, 0.8515, 0.1625), brow: front(eye.y + 0.035, eye.y + 0.055), chin: front(0.80, 0.822) }, out = {}; for (const [n, v] of Object.entries(pts)) out[n] = v.applyMatrix4(m.bindMatrix).applyMatrix4(inv); out.front = V3(0, 0, 1).transformDirection(inv); out.up = V3(0, 1, 0).transformDirection(inv); return out; })();
  const faceAt = (k) => { c.root.updateWorldMatrix(true, true); const M = c.bones.head.matrixWorld; return { point: FACE[k].clone().applyMatrix4(M), normal: FACE.front.clone().transformDirection(M), up: FACE.up.clone().transformDirection(M) }; };

  // ---------- his surface as it is now ----------
  const SKINS = { body: meshes.body, torso: meshes.torso }, CLOTH = { shirt: meshes.shirt, shorts: meshes.shorts }; let posed = {}, stamp = 0;
  const now = (k, m) => { if (posed[k]) return posed[k]; c.root.updateWorldMatrix(true, true); const P = m.geometry.attributes.position, a = new Float32Array(P.count * 3), seen = new Uint8Array(P.count), v = V3(); for (const i of m.geometry.index.array) { if (seen[i]) continue; seen[i] = 1; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray(a, i * 3); } return (posed[k] = a); };
  const ray = new THREE.Ray(), tri = new THREE.Triangle();
  // Where a line first meets him: { point, normal, part }. bare: skin only, else his clothes count too.
  function surface(from, dir, { bare = false } = {}) {
    ray.set(from, dir.clone().normalize()); let best = null; const q = V3();
    for (const [k, m] of Object.entries(bare ? SKINS : { ...SKINS, ...CLOTH })) { const a = now(k, m), I = m.geometry.index.array, cut = CLOTH[k] && m.geometry.attributes.cut?.array; for (let t = 0; t < I.length; t += 3) { if (cut && cut[I[t]] > 0) continue; tri.a.fromArray(a, I[t] * 3); tri.b.fromArray(a, I[t + 1] * 3); tri.c.fromArray(a, I[t + 2] * 3); if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, q)) continue; const d = q.distanceToSquared(from); if (!best || d < best.d) best = { d, point: q.clone(), normal: tri.getNormal(V3()), part: k }; } }
    if (best && best.normal.dot(ray.direction) > 0) best.normal.negate(); return best;
  }
  // The skin nearest a point and facing about the same way: `lift` out from it along `normal`, then straight in.
  const skinAt = (point, normal, o = {}) => surface(point.clone().addScaledVector(normal, o.lift ?? 0.12), normal.clone().negate(), o) || { point: point.clone(), normal: normal.clone(), part: null };
  // Every outside point of him as he is now, head left out: what a strap lies on. arms false: a blanket, which goes under his arms.
  const ARM = new Map(); const isArm = (k, m) => { if (!ARM.has(k)) { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, a = new Uint8Array(si.count); for (let i = 0; i < si.count; i++) { let w = 0; for (let q = 0; q < 4; q++) if (/arm|hand|thumb|index|middle|ring|pinky/.test(names[si.getComponent(i, q)])) w += sw.getComponent(i, q); a[i] = w > 0.5 ? 1 : 0; } ARM.set(k, a); } return ARM.get(k); };
  function outline({ arms = true } = {}) { const out = [], h = J3('head'); for (const [k, m] of Object.entries({ ...SKINS, ...CLOTH, shoes: meshes.shoes })) { const a = now(k, m), seen = new Set(m.geometry.index.array), no = arms ? null : isArm(k, m); for (const i of seen) { if (no?.[i]) continue; if (k === 'body' && (a[i * 3] - h.x) ** 2 + (a[i * 3 + 1] - h.y) ** 2 + (a[i * 3 + 2] - h.z) ** 2 < 0.05) continue; out.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); }
    if (k !== 'shoes') { const I = m.geometry.index.array, mid = (p1, p2) => { const d = Math.abs(a[p1] - a[p2]) + Math.abs(a[p1 + 2] - a[p2 + 2]); if (d < 0.012 || d > 0.2) return; if (k === 'body' && a[p1] < h.x + 0.2) return; for (const f of d > 0.03 ? [0.25, 0.5, 0.75] : [0.5]) out.push(a[p1] + (a[p2] - a[p1]) * f, a[p1 + 1] + (a[p2 + 1] - a[p1 + 1]) * f, a[p1 + 2] + (a[p2 + 2] - a[p1 + 2]) * f); }; for (let t = 0; t < I.length; t += 3) { if (no && (no[I[t]] || no[I[t + 1]] || no[I[t + 2]])) continue; const [p, q, r] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; mid(p, q); mid(q, r); mid(r, p); } } } return out; }

  // The sting: right forearm (the line goes into the other arm), thumb side, a hand's width above the wrist.
  put(LIB.lying); c.root.updateMatrixWorld(true);
  const sting = (() => { const a = p.rest.lowerarm_r, b = p.rest.hand_r, th = p.rest.index_01_r ? V3(...p.rest.index_01_r).sub(V3(...p.rest.pinky_01_r)) : V3(0, 0, 1), ax = V3(...b).sub(V3(...a)).normalize(), o = V3(...a).lerp(V3(...b), 0.56), d = th.addScaledVector(ax, -th.dot(ax)).normalize(), bk = ax.clone().cross(d).normalize(), P = meshes.body.geometry.attributes.position; let best = { s: -1 }; const v = V3(); const want = d.clone().multiplyScalar(0.8).add(bk.multiplyScalar(V3(0, 0, 1).dot(bk) < 0 ? 0.6 : -0.6)).normalize(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(o); const l = v.dot(ax); if (Math.abs(l) > 0.012 || v.length() > 0.08) continue; v.addScaledVector(ax, -l); const s = v.clone().normalize().dot(want); if (s > best.s) best = { s, i }; } if (best.i == null) throw new Error('medical lane: no place for the sting'); look.sting.value.fromBufferAttribute(P, best.i); return best.i; })();
  const stingAt = () => { const a = now('body', meshes.body), v = V3(a[sting * 3], a[sting * 3 + 1], a[sting * 3 + 2]), e = J3('lowerarm_r'), w = J3('hand_r'), ax = w.clone().sub(e).normalize(), n = v.clone().sub(e); n.addScaledVector(ax, -n.dot(ax)).normalize(); return { point: v, normal: n, along: ax }; };

  // ---------- every frame ----------
  let t = 0, phase = 0, blink = 1.2, shut = 0, talkTo = 0, talk = 0, straight = false, dress = 0, dressTo = 0, lap = 1; const Q = new THREE.Quaternion(), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), state = { drowsy: 0 };
  // life: { rate, effort 0 to 1, phase breaths since Begin }: the breaths seen are the breaths counted.
  function update(dt, life = { rate: 20, effort: 0 }) {
    t += dt; phase = life.phase ?? phase + (dt * life.rate) / 60; const w = phase % 1, up = w < 0.42 ? ease(w / 0.42) : 1 - ease((w - 0.42) / 0.58), e = life.effort || 0;
    if (move) { move.t += dt / move.sec; const k = clamp(move.t), last = move.stops.length - 1, s = last === 0 ? ease(k) : move.i === 0 ? k * k * (2 - k) : move.i === last ? 1 - (1 - k) * (1 - k) * (1 + k) : k; base = copy(mix(move.A, move.stops[move.i], s)); name = `${move.to}…`; if (move.t >= 1) { if (move.i < last) { move.A = move.stops[move.i]; move.i++; move.t = 0; } else { base = LIB[move.to]; name = move.to; const m = move; move = null; m.done(true); } } }
    put(base); const sat = SAT.has(name.replace('…', '')), add = (n, ax, a) => c.bones[n].quaternion.multiply(Q.setFromAxisAngle(ax, a));
    look.breath.value = up * (0.0060 + 0.0070 * e); add('spine_02', X, -0.016 * up * (1 + 1.4 * e)); add('spine_03', X, -0.010 * up * e); add('neck_01', X, 0.012 * up + 0.055 * e * up); add('head', X, -0.035 * e * (1 - up) + Math.sin(t * 0.7) * 0.008 + state.drowsy * (sat ? 0.36 : 0.05)); add('head', Z, Math.sin(t * 0.31) * 0.014 + state.drowsy * 0.10); add('head', Y, Math.sin(t * 0.23) * 0.02);
    for (const [k, sg] of [['clavicle_l', 1], ['clavicle_r', -1]]) add(k, Z, sg * 0.085 * e * up);
    c.root.updateMatrixWorld(true);
    if (name === 'sitting') { const f = J3('lowerarm_r').sub(J3('hand_r')).normalize(), r = Math.sin(t * 9.0) * 0.5 + 0.5, on = clamp(Math.sin(t * 0.55) * 3 + 1.6), h = J3('hand_l'); reach(c, 'l', h.addScaledVector(f, r * 0.035 * on), V3(-1, -0.6, 0.2)); } // scratching
    if (straight) { const h = J3('hand_r'), d = J3('middle_01_r').sub(h).normalize(); swing(c, 'index_01_r', 'index_02_r', d); swing(c, 'index_02_r', 'index_03_r', d); }
    blink -= dt; if (blink < 0) { shut = 1; blink = 2.2 + ((Math.sin(t * 57.3) + 1) / 2) * 3.4; } shut = Math.max(0, shut - dt / 0.17); look.blink.value = Math.max(Math.sin(Math.min(1, shut) * Math.PI), state.drowsy * 0.55);
    if (talkTo > 0) { talkTo -= dt; const s = Math.sin(t * 17) * 0.5 + Math.sin(t * 26.3 + 1) * 0.35 + Math.sin(t * 7.1) * 0.4; talk += (clamp(0.10 + s * 0.24, 0.02, 0.42) - talk) * Math.min(1, dt * 22); } else talk += ((e > 0.45 ? 0.10 + 0.06 * up : 0) - talk) * Math.min(1, dt * 8); look.talk.value = talk;
    dress += (dressTo - dress) * (dt ? 1 - Math.exp(-dt * 5) : 1); lap += ((sat ? 1 : 0) - lap) * (dt ? 1 - Math.exp(-dt * 4) : 1); p.line.value = Math.max(dress < 0.01 ? -9 : 0.20 + 0.42 * dress, lap < 0.02 ? -9 : 0.10 + 0.105 * lap); // his shirt rides up a little where he sits
    stamp += dt; if (move || stamp > 0.4) { posed = {}; stamp = 0; } return { up, phase };
  }
  update(0);
  return { ...p, sting: stingAt, joint: J3, face: faceAt, go, update, surface, skinAt, outline, moving: () => !!move, pose: () => name, sat: () => SAT.has(name.replace('…', '')), poseNames: Object.keys(LIB), fresh: () => { posed = {}; }, pointing: (yes) => { straight = yes; }, say: (sec) => { talkTo = sec; }, bare: (yes) => { dressTo = yes ? 1 : 0; }, state, breaths: () => phase };
}

// ---------- the others in the room: his friend at the door, and the ambulance crew ----------
const stand = (c, how) => {
  spine(c, [1, 0, 0], 0); for (const [s, k] of [['l', 1], ['r', -1]]) leg(c, s, how.legs?.[s] || [0.07 * k, -1, 0.02], [0.02 * k, -1, -0.04], [0.16 * k, -0.30, 0.94]);
  if (how.arms === 'folded') { const n = J(c, 'spine_03'); reach(c, 'l', n.clone().add(V3(-0.10, -0.06, 0.195)), V3(1, -0.7, 0.1)); curl(c, 'l', orient(c, 'l', V3(-0.95, 0.10, 0.12), V3(-0.05, -0.35, -0.95)), 0.8); reach(c, 'r', n.clone().add(V3(0.115, -0.015, 0.225)), V3(-1, -0.7, 0.1)); curl(c, 'r', orient(c, 'r', V3(0.95, 0.12, 0.05), V3(0.05, -0.3, -0.95)), 0.8); }
  else if (how.arms === 'rail') for (const [s, k] of [['l', 1], ['r', -1]]) { const a = J(c, 'upperarm_' + s); reach(c, s, a.clone().add(V3(0.03 * k, -0.500, 0.235)), V3(0.6 * k, -0.3, -0.8)); curl(c, s, orient(c, s, V3(-0.15 * k, -0.62, 0.77), V3(0, -0.78, -0.62)), 2.2); }
  else for (const [s, k] of [['l', 1], ['r', -1]]) { limb(c, 'upperarm_' + s, 'lowerarm_' + s, [0.17 * k, -0.98, -0.02]); limb(c, 'lowerarm_' + s, 'hand_' + s, [0.05 * k, -0.97, 0.22]); curl(c, s, orient(c, s, V3(0.02 * k, -0.97, 0.20), V3(-1 * k, 0, 0.1)), 1.2); }
  turn(c.bones.head, rot([1, 0, 0], how.nod || 0)); if (how.turn) turn(c.bones.head, rot([0, 1, 0], how.turn));
};
// at: { x, z, yaw } where he stands and faces (yaw 0 is toward the back wall). He breathes and shifts a little.
export function makeOther(scene, D, who, shared, how) {
  const p = makePerson(scene, D, who, null, shared), c = p.cas, B = Object.values(c.bones); c.root.position.set(0, 0, 0); c.root.quaternion.identity(); c.root.updateMatrixWorld(true); stand(c, how); c.root.updateMatrixWorld(true);
  let low = 9; const v = V3(), m = p.meshes.shoes || p.meshes.boots; for (let i = 0; i < m.geometry.attributes.position.count; i += 3) low = Math.min(low, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y); c.root.position.y -= low; const base = B.map((b) => b.quaternion.clone()), Q = new THREE.Quaternion(), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1); let t = who.name.length * 1.7, talk = 0, k = 0, blink = 2, shut = 0;
  const place = (x, z, yaw) => { p.spot.position.set(x, 0, z); p.spot.rotation.y = (yaw * Math.PI) / 180; p.spot.updateMatrixWorld(true); };
  function update(dt) { if (!p.spot.visible) return; t += dt; B.forEach((b, i) => b.quaternion.copy(base[i])); const add = (n, ax, a) => c.bones[n].quaternion.multiply(Q.setFromAxisAngle(ax, a)), up = 0.5 + 0.5 * Math.sin(t * 1.5); p.look.breath.value = up * 0.005; add('spine_01', Z, Math.sin(t * 0.37) * 0.012); add('spine_02', X, -0.010 * up); add('head', Y, Math.sin(t * 0.29) * 0.05); add('head', X, Math.sin(t * 0.61) * 0.015); blink -= dt; if (blink < 0) { shut = 1; blink = 2.5 + (Math.sin(t * 31) + 1) * 1.5; } shut = Math.max(0, shut - dt / 0.17); p.look.blink.value = Math.sin(shut * Math.PI); if (talk > 0) { talk -= dt; k += (clamp(0.10 + Math.sin(t * 17) * 0.12 + Math.sin(t * 26) * 0.09, 0.02, 0.4) - k) * Math.min(1, dt * 22); } else k += -k * Math.min(1, dt * 8); p.look.talk.value = k; }
  return { ...p, place, update, say: (sec) => { talk = sec; }, joint: (n) => c.jointWorld(n) };
}
