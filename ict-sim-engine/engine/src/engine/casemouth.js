// casemouth.js — the patient's own mouth for a sick-call case (spec.site 'mouth'). His lips part along the slit that is already in the model
// and the lower face turns with the jaw; teeth, gums, tongue and what is wrong (spec.mouth) are built here. Picture only: nothing is graded.
// All measurements are in the model's own rest position, in metres; +x is his left, +z is forward.
import { THREE, GLSL_NOISE } from './render.js';
import { turn } from './rigpose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const linear = (hex) => new THREE.Color(hex).toArray();
export const HINGE = [0.885, 0.07], SLIDE = [-0.002, 0.007], WIDE = THREE.MathUtils.degToRad(21); // the jaw joint, near the ears (y, z); how far the jaw slides and turns at its widest
const LIPS = { upper: [0, 0.8521, 0.1625], lower: [0, 0.851, 0.1626], corners: [[0.0233, 0.8502, 0.1519], [-0.0233, 0.8502, 0.1519]], inside: [0, 0.89, 0.09] };
const OPEN = { lost: 1, infection: 0.62, trauma: 0.62 }; // two of them can only open partway

// ---------- the jaw ----------
// How much each point of the face follows the jaw (0 = stays with the skull, 1 = moves with the jaw), and which points are inside the mouth.
export function jawWeights(geo, lift) {
  const P = geo.getAttribute('position'), idx = geo.index.array, ids = new Map(), at = [], weld = new Int32Array(P.count).fill(-1);
  for (let i = 0; i < P.count; i++) { // points on a texture seam are stored twice: join them again
    const p = [P.getX(i), P.getY(i), P.getZ(i)]; if (p[1] < 0.73 || p[1] > 0.96 || p[2] < 0) continue;
    const k = p.map((v) => v.toFixed(5)).join(); if (!ids.has(k)) { ids.set(k, at.length); at.push(p); } weld[i] = ids.get(k);
  }
  const near = at.map(() => new Set());
  for (let t = 0; t < idx.length; t += 3) { const v = [weld[idx[t]], weld[idx[t + 1]], weld[idx[t + 2]]]; v.forEach((a, k) => { const b = v[(k + 1) % 3]; if (a >= 0 && b >= 0 && a !== b) { near[a].add(b); near[b].add(a); } }); }
  const gap = (a, b) => Math.hypot(...at[a].map((c, k) => c - at[b][k])), find = (q) => at.reduce((m, p, i) => { const d = Math.hypot(...p.map((c, k) => c - q[k])); return d < m[1] ? [i, d] : m; }, [0, Infinity])[0];
  // Distance along the skin from a set of points; `until` stops at one point and returns the way there.
  const spread = (from, until) => {
    const D = new Float64Array(at.length).fill(Infinity), back = new Map(), heap = [], push = (d, v) => { let i = heap.push([d, v]) - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const j = (i - 1) >> 1; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; for (let i = 0; ;) { let j = 2 * i + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++; if (heap[i][0] <= heap[j][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } } return top; };
    from.forEach((v) => { D[v] = 0; push(0, v); });
    while (heap.length) { const [d, v] = pop(); if (d > D[v]) continue; if (v === until) break; near[v].forEach((w) => { const q = d + gap(v, w); if (q < D[w]) { D[w] = q; back.set(w, v); push(q, w); } }); }
    if (until === undefined) return D;
    const way = [until]; while (back.has(way.at(-1))) way.push(back.get(way.at(-1))); return way;
  };
  const row = (q) => { const mid = find(q); return new Set(LIPS.corners.flatMap((c) => spread([mid], find(c)))); };
  const upper = row(LIPS.upper), lower = row(LIPS.lower), U = spread([...upper]), L = spread([...lower]);
  // The two lip edges make a ring; everything on the inner side of it is the lining of the mouth.
  const inside = new Set(), todo = [find(LIPS.inside)];
  while (todo.length) { const v = todo.pop(); if (inside.has(v) || upper.has(v) || lower.has(v)) continue; inside.add(v); near[v].forEach((w) => todo.push(w)); }
  const corner = LIPS.corners[0], dir = [HINGE[0] - corner[1], HINGE[1] - corner[2]], len = Math.hypot(...dir);
  const jaw = at.map(([, y, z], i) => {
    const o = clamp((U[i] - L[i]) / 0.027, -1, 1), close = 0.5 + 0.5 * Math.sign(o) * Math.sqrt(1 - (1 - Math.abs(o)) ** 2); // near the lips: an oval opening, pulled in to the corners
    const below = ((y - corner[1]) * dir[1] - (z - corner[2]) * dir[0]) / len, far = smooth(below, -0.018, 0.022); // farther out: below the line from the corner of the mouth to the joint
    const w = THREE.MathUtils.lerp(close, far, smooth(Math.min(U[i], L[i]), 0.006, 0.032));
    return w * smooth(y, 0.762, 0.802) * smooth(z, 0.03, 0.075);
  });
  const raise = at.map((_, i) => lift * (1 - smooth(U[i], 0, 0.02)) * clamp((L[i] - U[i]) / 0.02, 0, 1)); // the upper lip lifts (more for a front tooth: the examiner holds it up)
  return { get: (i) => (weld[i] < 0 ? null : { jaw: jaw[weld[i]], raise: raise[weld[i]], inside: inside.has(weld[i]) || (Math.min(U[weld[i]], L[weld[i]]) < 1e-9 ? 0.4 : 0) }), size: at.length, inside: inside.size };
}
const swingJaw = ([x, y, z], k) => { const a = WIDE * k, c = Math.cos(a), s = Math.sin(a), dy = y - HINGE[0], dz = z - HINGE[1]; return [x, HINGE[0] + dy * c - dz * s + SLIDE[0] * k, HINGE[1] + dy * s + dz * c + SLIDE[1] * k]; };

// The swelling each patient has, in the skin itself: centre, reach and height (m).
const SWELL = { infection: [[[-0.05, 0.822, 0.108], 0.024, 0.0085], [[-0.026, 0.803, 0.128], 0.02, 0.0055]], trauma: [[[0.052, 0.826, 0.104], 0.02, 0.0075]] };

// ---------- teeth and gums ----------
// A dental arch: half an ellipse. at(s) = the point s metres along it from the middle (minus = his right), with the direction outward.
function arch(a, b, z0) {
  const N = 240, pts = [], len = [0]; for (let i = 0; i <= N; i++) { const f = (i / N) * Math.PI * 0.53; pts.push([a * Math.sin(f), z0 - b * (1 - Math.cos(f))]); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return (s) => {
    const m = Math.min(Math.abs(s), len[N]); let i = 1; while (i < N && len[i] < m) i++;
    const t = (m - len[i - 1]) / (len[i] - len[i - 1]), p = pts[i - 1], q = pts[i], side = Math.sign(s) || 1, d = V(q[0] - p[0], 0, q[1] - p[1]).normalize();
    return { x: side * (p[0] + (q[0] - p[0]) * t), z: p[1] + (q[1] - p[1]) * t, out: V(-side * d.z, 0, d.x) };
  };
}
const UPPER = { at: arch(0.0285, 0.052, 0.1522), edge: 0.8498, up: 1 }, LOWER = { at: arch(0.0265, 0.05, 0.1487), edge: 0.8494, up: -1 };
// width along the arch, depth, height (m), kind; front to back, one side
const TEETH = {
  upper: [[8.4, 6.6, 10.2, 'cut'], [6.6, 6, 9.2, 'cut'], [7.6, 7.8, 10, 'point'], [6.9, 8.8, 8.2, 'two'], [6.7, 8.8, 7.8, 'two'], [10, 10.8, 7.2, 'four'], [9.6, 10.6, 7, 'four']],
  lower: [[5.3, 5.8, 8.8, 'cut'], [5.8, 6, 9, 'cut'], [6.8, 7.4, 10, 'point'], [6.9, 7.6, 8.2, 'two'], [7, 8, 7.8, 'two'], [11, 10.2, 7.2, 'four'], [10.4, 10, 7, 'four'], [10, 9.6, 6.4, 'four']],
};
const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const FLOOR = 0.36; // a lost filling: the floor of the hole, as a share of the tooth's height
const inHole = (x, z) => smooth(0.62 - Math.abs(x + 0.04), 0, 0.1) * smooth(0.46 - z, 0, 0.1); // open on top and toward the tongue

// One crown, gum end at y = 0 and biting end at y = h, its cheek side facing +z. `hole` = where the filling was; `plug` = only the filling.
function crown([w, d, h, kind], { hole, plug, seed = 0 } = {}) {
  const fine = hole || plug, geo = new THREE.SphereGeometry(1, fine ? 96 : 30, fine ? 72 : 22), P = geo.getAttribute('position'), col = [], ivory = linear(0xe2d3b0), root = linear(0xbf9f68), dark = linear(0x9a7c4c), pit = linear(0x4a321c), W = w / 2000, D = d / 2000, H = h / 1000;
  const back = kind === 'four' || kind === 'two', [ex, ey, ez] = kind === 'cut' ? [0.42, 0.5, 0.75] : kind === 'point' ? [0.7, 0.7, 0.85] : [0.6, 0.55, 0.62];
  for (let i = 0; i < P.count; i++) {
    const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), x = pow(X, ex), z = pow(Z, ez); let t = (pow(Y, ey) + 1) / 2;
    const waist = 0.84 + 0.16 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2), top = smooth(t, 0.7, 1);
    let bump = 0; if (kind === 'four') bump = 0.2 * (Math.abs(Math.sin(Math.PI * x)) ** 0.7 * Math.abs(Math.sin(Math.PI * z)) ** 0.7 - 0.62); else if (kind === 'two') bump = 0.2 * (Math.abs(Math.sin(Math.PI * z)) ** 0.7 - 0.6); else if (kind === 'point') bump = -0.2 * Math.abs(x) ** 1.3;
    const crease = back ? top * clamp(-bump * 7, 0, 1) : 0, thin = kind === 'cut' ? 1 - 0.7 * t ** 1.4 : kind === 'point' ? 1 - 0.45 * t ** 1.6 : 1 - 0.12 * t;
    t += bump * top; const cut = (hole || plug) ? inHole(x, z) : 0; let c = ivory.map((v, k) => THREE.MathUtils.lerp(root[k], v, smooth(t, 0.02, 0.4))); c = c.map((v, k) => THREE.MathUtils.lerp(v, dark[k], crease * 0.55 + 0.3 * smooth(Math.abs(x), 0.72, 1) * (1 - top * 0.6)));
    if (hole && cut > 0.02 && t > FLOOR) { t = THREE.MathUtils.lerp(t, FLOOR + 0.05 * Math.sin(x * 9 + z * 7), Math.min(1, cut * 1.6)); c = c.map((v, k) => THREE.MathUtils.lerp(v, pit[k], Math.min(1, cut * 5) * (0.82 + 0.12 * Math.sin(x * 23) * Math.sin(z * 19)))); }
    if (plug) { t = cut > 0.35 && t > FLOOR ? t * 1.012 : Math.min(t, FLOOR - 0.1); c = linear(0xf7f5ee); }
    P.setXYZ(i, x * W * waist * (plug ? 0.985 : 1), t * H, z * D * waist * thin * (plug ? 1.01 : 1) - (kind === 'cut' ? 0.0011 * t : 0)); col.push(...c.map((v) => v * (0.96 + 0.04 * Math.sin(seed * 7.1))));
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
}

// A strip of gum along the arch, higher between the teeth. drop(s) moves part of it (a broken jaw).
function gum(A, teeth, extra, drop) {
  const NS = 150, NR = 18, pos = [], col = [], idx = [], edges = [0]; teeth.forEach((t) => edges.push(edges.at(-1) + t[0] / 1000));
  const end = edges.at(-1) + 0.004, pink = linear(0xb9625c), deep = linear(0x8f3a38);
  for (let i = 0; i <= NS; i++) {
    const s = (i / NS * 2 - 1) * end, m = Math.abs(s), p = A.at(s), k = Math.max(0, edges.findIndex((e, j) => m >= e && m < (edges[j + 1] ?? 9))), tooth = teeth[k], on = tooth ? (m - edges[k]) / (edges[k + 1] - edges[k]) : 0.5;
    const between = tooth ? Math.abs(on * 2 - 1) ** 3 : 0, half = (tooth ? tooth[1] / 2000 : 0.004) + 0.0014, line = (tooth ? tooth[2] / 1000 : 0.006) - 0.0002 - between * 0.0022, off = drop?.(s) ?? [0, 0];
    for (let j = 0; j <= NR; j++) {
      const f = (j / NR) * Math.PI, o = pow(Math.cos(f), 0.6) * half * (1 + 0.25 * (1 - Math.sin(f))), y = A.edge + A.up * (line + 0.011 * (1 - pow(Math.sin(f), 0.5))) + off[0];
      pos.push(p.x + p.out.x * (o + off[1]), y, p.z + p.out.z * (o + off[1])); const c = extra?.(s, o) ?? 0; col.push(...pink.map((v, q) => THREE.MathUtils.lerp(v, deep[q], clamp(c + 0.3 * (1 - Math.sin(f)), 0, 1))));
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
// The roof of the mouth, or the floor under the tongue: a sheet hung between the two sides of an arch.
function vault(A, height, rise) {
  const NS = 36, NR = 24, pos = [], col = [], idx = [], c = linear(0xb0605a);
  for (let i = 0; i <= NS; i++) { const p = A.at((i / NS) * 0.062); for (let j = 0; j <= NR; j++) { const r = (j / NR) * 2 - 1, ridge = 0.0006 * Math.sin(i * 1.7) * (1 - r * r) * (i < NS * 0.55 ? 1 : 0); pos.push(p.x * r, A.edge + A.up * (height + rise * smooth(i / NS, 0, 0.4) * (1 - r * r) ** 0.8 + ridge), p.z - 0.004); col.push(...c); } }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
function tongue() {
  const geo = new THREE.SphereGeometry(1, 48, 36), P = geo.getAttribute('position'), col = [], a = linear(0xb65f5c), b = linear(0xc98d86);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = 0.0185 * (1 - 0.22 * smooth(z, 0, 1)); P.setXYZ(i, pow(x, 0.8) * w, 0.8385 + pow(y, 0.8) * 0.0085 - (y > 0 ? 0.0016 * Math.exp(-x * x * 60) : 0) - 0.003 * z * z, 0.104 + pow(z, 0.85) * 0.034); const k = smooth(y, 0.2, 1) * 0.6; col.push(...a.map((v, q) => THREE.MathUtils.lerp(v, b[q], k))); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
}
// Farther back is darker: little light reaches the throat.
function deepen(geo) { const P = geo.getAttribute('position'), C = geo.getAttribute('color'); for (let i = 0; i < P.count; i++) { const k = 0.22 + 0.78 * smooth(P.getZ(i), 0.066, 0.142); C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k); } return geo; }
const paintNear = (geo, at, reach, hex, most) => { const P = geo.getAttribute('position'), C = geo.getAttribute('color'), c = linear(hex); for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - at.x, P.getY(i) - at.y, P.getZ(i) - at.z), k = most * (1 - smooth(d, reach * 0.3, reach)) * (0.75 + 0.25 * Math.sin(P.getX(i) * 2100) * Math.sin(P.getY(i) * 1700 + P.getZ(i) * 900)); C.setXYZ(i, THREE.MathUtils.lerp(C.getX(i), c[0], k), THREE.MathUtils.lerp(C.getY(i), c[1], k), THREE.MathUtils.lerp(C.getZ(i), c[2], k)); } return geo; };
const blob = (r, hex, seed = 0) => { const geo = new THREE.SphereGeometry(1, 28, 20), P = geo.getAttribute('position'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.09 * Math.sin(x * 4 + seed) * Math.cos(z * 5 + seed) + 0.05 * Math.sin(y * 7 + seed * 2); P.setXYZ(i, x * r[0] * k, y * r[1] * k, z * r[2] * k); } geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: P.count }, () => linear(hex)).flat(), 3)); return geo; };

// `kind` = what is wrong: 'lost' (filling out of a lower right molar), 'infection' (lower right wisdom tooth) or 'trauma' (upper front tooth out, lower jaw broken on the left).
export function createMouth(cas, kind, onOpen) {
  const skull = new THREE.Group(), jaw = new THREE.Group(), head = cas.bones.head, bone = cas.mesh.skeleton.bones.indexOf(head); // both groups are built in rest position and moved with the head bone
  skull.matrixAutoUpdate = false; cas.root.add(skull); skull.add(jaw); skull.visible = false; const cheek = new THREE.Group(); cheek.matrixAutoUpdate = false; cheek.matrix = skull.matrix; cas.root.add(cheek); // not a child of the bone: the bones hang under the plain model, which is hidden
  const follow = () => { cas.root.updateMatrixWorld(true); skull.matrix.copy(cas.root.matrixWorld).invert().multiply(head.matrixWorld).multiply(cas.mesh.skeleton.boneInverses[bone]); skull.updateMatrixWorld(true); cheek.updateMatrixWorld(true); }; follow();
  // Little of the room's light gets past the lips and cheeks: the lamps are turned down in here, so none of it seems to shine through him.
  const DIM = '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 0.5; reflectedLight.directSpecular *= 0.35;';
  const wet = (o = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', DIM); }; m.customProgramCacheKey = () => 'mouth-in'; return m; };
  const enamel = wet({ roughness: 0.2, side: THREE.FrontSide }), flesh = wet(), cloth = wet({ roughness: 0.95 });
  const add = (to, geo, m, extra) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; Object.assign(o, extra); to.add(o); return o; };
  const place = (A, s, off = [0, 0]) => { const p = A.at(s), up = V(0, -A.up, 0), out = p.out.clone(); return new THREE.Matrix4().makeBasis(up.clone().cross(out), up, out); };
  // Gum end of a tooth: `h` back from the biting edge.
  const setTooth = (A, tooth, s, opts = {}) => { const p = A.at(s), m = place(A, s), o = opts.off || [0, 0]; m.setPosition(p.x + p.out.x * o[1], A.edge + A.up * (tooth[2] / 1000) + o[0], p.z + p.out.z * o[1]); return deepen(crown(tooth, opts).applyMatrix4(m)); };
  const mid = (list, i, side) => side * (list.slice(0, i).reduce((n, t) => n + t[0], 0) + list[i][0] / 2) / 1000;

  // The break: just behind the lower left eye tooth. From there back, the jaw has dropped and moved out.
  const BREAK = 0.0178, off = (s) => (kind === 'trauma' && s > BREAK - 0.0006 ? [-0.0036 * smooth(s, BREAK - 0.0006, BREAK + 0.0006), 0.0016] : [0, 0]);
  const gone = mid(TEETH.upper, 0, -1), socketAt = (() => { const p = UPPER.at(gone); return V(p.x, UPPER.edge + 0.0098, p.z); })(), blood = kind === 'trauma';
  const upperGum = deepen(gum(UPPER, TEETH.upper)), last = kind === 'infection' ? TEETH.lower : TEETH.lower.slice(0, 7), lowerGum = deepen(gum(LOWER, last, kind === 'infection' ? (s) => smooth(-s, 0.046, 0.056) : undefined, off));
  if (blood) { paintNear(upperGum, socketAt, 0.013, 0x6d0c10, 0.95); const p = LOWER.at(BREAK); paintNear(lowerGum, V(p.x, LOWER.edge - 0.008, p.z), 0.01, 0x6d0c10, 0.95); }
  add(skull, upperGum, flesh); add(jaw, lowerGum, flesh); add(skull, deepen(vault(UPPER, 0.0125, 0.0125)), flesh); add(jaw, deepen(vault(LOWER, 0.015, 0.001)), flesh); add(jaw, deepen(tongue()), flesh);
  const pieces = {}; let knocked = null;
  [-1, 1].forEach((side) => {
    TEETH.upper.forEach((t, i) => { const geo = setTooth(UPPER, t, mid(TEETH.upper, i, side), { seed: i + side }), out = blood && side < 0 && i === 0; if (blood) paintNear(geo, socketAt, out ? 0.006 : 0.012, 0x7a1014, 0.8); const o = add(skull, geo, enamel); if (out) { knocked = o; o.visible = false; } });
    TEETH.lower.forEach((t, i) => {
      if (i === 7) return; const s = mid(TEETH.lower, i, side), bad = kind === 'lost' && side < 0 && i === 5, geo = setTooth(LOWER, t, s, { hole: bad, off: off(s), seed: i * 3 + side });
      if (blood) { const p = LOWER.at(BREAK); paintNear(geo, V(p.x, LOWER.edge - 0.004, p.z), 0.011, 0x7a1014, 0.75); }
      add(jaw, geo, enamel); if (bad) pieces.s = s, pieces.tooth = t;
    });
  });

  // What the learner does to the tooth with the hole.
  let plug = null, rolls = null;
  if (kind === 'lost') {
    plug = add(jaw, setTooth(LOWER, pieces.tooth, pieces.s, { plug: true }), wet({ roughness: 0.45 }), { visible: false });
    rolls = new THREE.Group(); rolls.visible = false; jaw.add(rolls);
    [[0.0088, -0.0062], [-0.0092, -0.0072]].forEach(([d, y]) => { const p = LOWER.at(pieces.s), along = V(-p.out.z, 0, p.out.x), geo = new THREE.CapsuleGeometry(0.0033, 0.017, 8, 20); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(geo.getAttribute('position').count).fill(linear(0xf2efe6)).flat(), 3)); geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along)).setPosition(p.x + p.out.x * d, LOWER.edge + y, p.z + p.out.z * d)); add(rolls, geo, cloth); });
  }
  if (kind === 'infection') { // a wisdom tooth half out, tipped forward, under a red, swollen flap with pus at its edge
    const t = TEETH.lower[7], s = mid(TEETH.lower, 7, -1), p = LOWER.at(s), y = LOWER.edge;
    add(jaw, setTooth(LOWER, t, s + 0.0008, { off: [-0.0028, 0] }), enamel);
    const lump = (r, hex, x, up, z, seed) => { const g = blob(r, hex, seed); g.translate(p.x + x, y + up, p.z + z); return deepen(g); };
    const sore = wet({ roughness: 0.24 }), pus = wet({ roughness: 0.18 });
    [[[0.0062, 0.0042, 0.006], 0x9c2420, 0, -0.0036, -0.0046, 1], [[0.0032, 0.0042, 0.0078], 0xa5342f, 0.0056, -0.006, 0.0002, 2], [[0.003, 0.004, 0.0074], 0xa5342f, -0.0052, -0.006, 0.0002, 3], [[0.0036, 0.0028, 0.003], 0x8c1a1a, 0.0026, -0.0016, -0.0018, 5], [[0.0032, 0.0026, 0.0028], 0x961f1d, -0.0024, -0.0018, -0.0014, 6]].forEach((a) => add(jaw, lump(...a), sore));
    Array.from({ length: 11 }, (_, n) => (n / 10) * 2 - 1).forEach((u, n) => add(jaw, lump([0.00085 + 0.0004 * Math.sin(n * 2.3) ** 2, 0.0006, 0.0008 + 0.0003 * Math.cos(n * 1.7) ** 2], 0xd9c27a, u * 0.0043, -0.0004 - 0.0019 * u * u, 0.0011 - 0.0012 * u * u + 0.0003 * Math.sin(n * 3.1), n), pus));
  }
  let pad = null;
  if (blood) {
    const hole = blob([0.0031, 0.0042, 0.0029], 0x2c0306, 2); hole.translate(socketAt.x, socketAt.y + 0.0008, socketAt.z); const drop = blob([0.0026, 0.0046, 0.0016], 0x7a0a0e, 4); drop.translate(socketAt.x + 0.0004, socketAt.y - 0.0035, socketAt.z + 0.0028);
    pieces.socket = [add(skull, hole, wet({ roughness: 0.12 })), add(skull, drop, wet({ roughness: 0.08 }))];
    const p = LOWER.at(BREAK), tear = blob([0.0016, 0.006, 0.0046], 0x5a070b, 1); tear.translate(p.x + 0.0006, LOWER.edge - 0.0098, p.z + 0.001); add(jaw, tear, wet({ roughness: 0.12 }));
    // Folded gauze over the socket, held between the teeth.
    const g = new THREE.BoxGeometry(0.021, 0.0135, 0.0165, 26, 14, 18), P = g.getAttribute('position'), col = [], white = linear(0xf1eee4), red = linear(0xa01418);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), yy = P.getY(i), z = P.getZ(i), r = Math.hypot(x / 0.0105, yy / 0.0068, z / 0.0083), k = 1 / Math.max(1, r / 1.18); P.setXYZ(i, x * k + 0.0004 * Math.sin(yy * 2600), yy * k + 0.0005 * Math.sin(z * 1500 + x * 400), z * k + 0.0004 * Math.sin(yy * 2300)); const m = (1 - smooth(Math.hypot(x + 0.001, yy - 0.004), 0.001, 0.0062)) * 0.85, weave = 0.94 + 0.06 * Math.sin(x * 6000) * Math.sin(yy * 6000); col.push(...white.map((v, q) => THREE.MathUtils.lerp(v * weave, red[q], m))); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.translate(socketAt.x + 0.001, socketAt.y - 0.0085, socketAt.z + 0.003); pad = add(skull, g, cloth, { visible: false });
  }
  const pack = add(cheek, (() => { const g = blob([0.032, 0.026, 0.0075], 0x2f78a8, 3), side = kind === 'trauma' ? 1 : -1; g.applyMatrix4(new THREE.Matrix4().makeRotationY(side * 1.08).setPosition(side * 0.063, 0.829, 0.112)); return g; })(), wet({ roughness: 0.5 }), { visible: false });

  // ---------- the face ----------
  const paint = { uBlood: { value: 0 } }; let face = null, k = 0, want = 0, gone2 = false, was = {}, shown = null;
  function attach(mesh) {
    const geo = mesh.geometry, P = geo.getAttribute('position'), N = geo.getAttribute('normal'), W = jawWeights(geo, kind === 'trauma' ? 0.0085 : 0.005), inner = new Float32Array(P.count);
    (SWELL[kind] || []).forEach(([c, r, up]) => { for (let i = 0; i < P.count; i++) { const g = W.get(i); if (!g || g.inside === true) continue; const d = Math.hypot(P.getX(i) - c[0], P.getY(i) - c[1], P.getZ(i) - c[2]), h = up * Math.exp(-(d * d) / (r * r)); if (h > 1e-5) P.setXYZ(i, P.getX(i) + N.getX(i) * h, P.getY(i) + N.getY(i) * h, P.getZ(i) + N.getZ(i) * h); } });
    P.needsUpdate = true; if (SWELL[kind]) geo.computeVertexNormals();
    const open = new Float32Array(P.count * 3), to = geo.clone(), Q = to.getAttribute('position');
    for (let i = 0; i < P.count; i++) { const g = W.get(i); if (!g) continue; inner[i] = Number(g.inside); if (!g.jaw && !g.raise) continue; const p = [P.getX(i), P.getY(i), P.getZ(i)], q = swingJaw(p, g.jaw); q[1] += g.raise; Q.setXYZ(i, ...q); q.forEach((v, j) => { open[i * 3 + j] = v - p[j]; }); }
    to.computeVertexNormals(); const M = to.getAttribute('normal'), tilt = new Float32Array(P.count * 3); for (let i = 0; i < tilt.length; i++) tilt[i] = M.array[i] - N.array[i]; to.dispose();
    geo.setAttribute('inner', new THREE.BufferAttribute(inner, 1)); geo.morphTargetsRelative = true; geo.morphAttributes.position = [new THREE.BufferAttribute(open, 3)]; geo.morphAttributes.normal = [new THREE.BufferAttribute(tilt, 3)]; mesh.updateMorphTargets();
    skinned(mesh.material); face = mesh; pose(k);
  }
  // Extra colour on his skin: the wet lining of the mouth, redness or bruising over the swelling, and blood running from the socket.
  function skinned(m) {
    const before = m.onBeforeCompile, had = m.customProgramCacheKey(), [c, r] = SWELL[kind]?.[0] || [[0, 0, 0], 1];
    m.onBeforeCompile = (sh, gl) => {
      before.call(m, sh, gl); Object.assign(sh.uniforms, paint, { uSore: { value: new THREE.Vector4(...c, r * 1.5) }, uTint: { value: kind === 'infection' ? V(1.12, 0.62, 0.56) : V(0.78, 0.52, 0.66) }, uHurt: { value: SWELL[kind] ? 1 : 0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float inner; varying float vInner; varying vec3 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInner = inner; vFace = position;');
      const noise = sh.fragmentShader.includes('float vnoise(') ? '' : GLSL_NOISE;
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying float vInner; varying vec3 vFace; uniform vec4 uSore; uniform vec3 uTint; uniform float uHurt; uniform float uBlood;\n${noise}
float bloodAt(vec3 p){
  float run = -0.0035 + 0.0025 * sin(p.y * 190.0) + (vnoise(p * 210.0) - 0.5) * 0.003, wide = mix(0.0062, 0.0030, smoothstep(0.850, 0.805, p.y));
  float down = 1.0 - smoothstep(wide * 0.7, wide, abs(p.x - run)), side = 1.0 - smoothstep(0.0012, 0.0022, abs(p.x - 0.010 - 0.0022 * sin(p.y * 260.0)));
  float lip = (1.0 - smoothstep(0.006, 0.016, abs(p.x + 0.002) + (vnoise(p * 420.0) - 0.5) * 0.008)) * smoothstep(0.8415, 0.8445, p.y) * (1.0 - smoothstep(0.8535, 0.8565, p.y));
  float chin = smoothstep(0.7975, 0.803, p.y + vnoise(p * 300.0) * 0.004) * (1.0 - smoothstep(0.8515, 0.853, p.y));
  return clamp(max(max(down, side * smoothstep(0.822, 0.826, p.y)) * chin, lip), 0.0, 1.0) * smoothstep(0.128, 0.136, p.z);
}
void main() {`).replace('#include <map_fragment>', `#include <map_fragment>
float wetIn = smoothstep(0.35, 0.8, vInner), sore = uHurt * (1.0 - smoothstep(0.25, 1.0, distance(vFace, uSore.xyz) / uSore.w)) * (0.8 + 0.2 * vnoise(vFace * 160.0)), bleed = uBlood * bloodAt(vFace) * (1.0 - wetIn);`)
        // after the hair shading, so the last word is ours
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uTint, sore);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.075, 0.066) * (0.10 + 0.90 * smoothstep(0.075, 0.156, vFace.z)), wetIn);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.006, 0.008), bleed * 0.93);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, max(bleed, wetIn * 0.6));')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 1.0 - 0.75 * wetIn; reflectedLight.directSpecular *= 1.0 - 0.9 * wetIn;');
    };
    m.customProgramCacheKey = () => `mouth|${had}`; m.needsUpdate = true;
  }
  function pose(v) {
    k = v; if (face) face.morphTargetInfluences[0] = k; skull.visible = !!face && k > 0.004; // with the mouth shut there is nothing to see
    jaw.rotation.x = WIDE * k; const c = Math.cos(WIDE * k), s = Math.sin(WIDE * k); jaw.position.set(0, HINGE[0] - (HINGE[0] * c - HINGE[1] * s) + SLIDE[0] * k, HINGE[1] - (HINGE[0] * s + HINGE[1] * c) + SLIDE[1] * k);
  }
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function moveTo(v) {
    if (want === v) return; want = v; const from = k, t0 = performance.now();
    const step = () => { if (gone2 || want !== v) return; const t = still() ? 1 : Math.min(1, (performance.now() - t0) / 600); pose(from + (v - from) * t * t * (3 - 2 * t)); if (t < 1) requestAnimationFrame(step); }; step();
  }
  // Leaning forward, or tipping the head back: the neck and head share the turn.
  const LEAN = { lean: 16, tilt: -20 }, rest = ['neck_01', 'head'].map((b) => [cas.bones[b], cas.bones[b].quaternion.clone()]);
  function lean(name = '') { if (name === shown) return; shown = name; rest.forEach(([b, q]) => { b.quaternion.copy(q); b.updateMatrixWorld(true); if (LEAN[name]) turn(b, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), THREE.MathUtils.degToRad(LEAN[name] / 2))); }); cas.bakeCollider(); follow(); }

  return {
    attach,
    // What the learner has done so far (logic.js, paint): the mouth open, gauze in it, the filling steps, a cold pack, and how he sits.
    set({ open, gauze, fill = [], cold, lean: posture, tooth }) {
      lean(posture); moveTo(open ? OPEN[kind] : gauze && blood ? 0.3 : 0); if (open && !was.open) onOpen?.(); was = { open };
      paint.uBlood.value = blood ? (gauze ? 0.45 : 1) : 0; pack.visible = !!cold;
      if (pad) { pad.visible = !!gauze; knocked.visible = !!tooth && !gauze; pieces.socket.forEach((o) => { o.visible = !gauze && !tooth; }); }
      if (plug) { const done = fill.includes('filling'); plug.visible = done; plug.scale.setScalar(1); rolls.visible = !!gauze; }
    },
    // Where to look once he has opened wide: part of the way from the lips to the tooth that matters.
    look: () => { const p = kind === 'lost' ? LOWER.at(pieces.s) : kind === 'infection' ? LOWER.at(-0.05) : { x: 0.002, z: 0.15 }; return V(...(kind === 'trauma' ? [p.x, 0.842, p.z] : swingJaw([p.x * 0.62, LOWER.edge, p.z], OPEN[kind]))).applyMatrix4(skull.matrixWorld); },
    at: () => V(0, 0.846, 0.15).applyMatrix4(skull.matrixWorld),
    // An offset from the head joint, turned the way his head is now.
    turned: (v) => { const q = new THREE.Quaternion(); skull.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return v.applyQuaternion(q); },
    get opened() { return k; }, get moving() { return k !== want; }, // for the tests
    dispose() { gone2 = true; [skull, cheek].forEach((g) => { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }); },
  };
}
