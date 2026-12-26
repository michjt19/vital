// props.js — trauma lane scene: what comes out of the aid bag, and how it sits on him. Things that stay on him are tied to his bones,
// so they follow every pose. Generic kit, no maker's marks. Looks only: no rules.
import { THREE, canvasTex } from '../../engine/render.js';
import { ndcUnit, luerPort, MAT, rbox, ioDriver, DEVICE_MODELS } from '../../engine/devices.js';
import { V3, fabric, withLight } from './cloth.js';
import { openShade } from './light.js';
import { grid } from './gear.js';
import * as THINGS from '../../lane/things.js';
import { floorY } from './trench.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t), UP = V3(0, 1, 0);
// Kit is lit like everything else that moves: by the stored light where it is.
export function litProp(o, whose = 'me') { o.traverse((m) => { if (!m.isMesh) return; m.geometry = m.geometry.clone(); openShade(m.geometry); const own = (q) => { if (q.isMeshBasicMaterial) return q; const w = q.clone(); w.envMapIntensity = 0.55; withLight(w, { moves: true, whose }); return w; }, many = Array.isArray(m.material); m.castShadow = !(many ? m.material[0] : m.material).transparent; m.receiveShadow = true; m.material = many ? m.material.map(own) : own(m.material); }); return o; }
const cloth = (color, o = {}) => fabric({ moves: true, whose: 'me', camo: false, color, weave: 'weave', wscale: 6, grime: -0.35, mudTop: 0.001, ...o });
const mesh = (g, m, name) => { openShade(g); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (name) o.name = name; return o; };

export function makeProps(stage) {
  const { scene, him } = stage, made = {}, one = (k, f) => (made[k] ||= f());
  const P = {
    gauze: () => one('gauze', () => { const g = new THREE.Group(); [0, 1, 2].forEach((i) => { const m = new THREE.Mesh(rbox(0.074 - i * 0.004, 0.006, 0.062 - i * 0.003, 0.003, 3), new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 1 })); m.position.set(i * 0.002, i * 0.0055, i * 0.0015); m.rotation.y = i * 0.05; g.add(m); }); return litProp(g); }),
    wipe: () => one('wipe', () => litProp(THINGS.wipe())),
    // A vented chest seal in the hand: clear film, printed ring, vent in the middle, backing with a pull tab.
    sealInHand: () => one('sealInHand', () => { const g = new THREE.Group(), film = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.0012, 48), sealFilm(0.72)), back = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, 0.0012, 48), new THREE.MeshStandardMaterial({ color: 0xd8dccf, roughness: 0.75 })), tab = new THREE.Mesh(rbox(0.034, 0.0012, 0.022, 0.0005, 2), new THREE.MeshStandardMaterial({ color: 0xc23a2e, roughness: 0.7 })); back.position.y = -0.0018; tab.position.set(0.072, -0.0018, 0); g.add(film, back, tab); g.userData = { back, tab }; return litProp(g); }),
    shears: () => one('shears', () => { const g = new THREE.Group(), steel = MAT.steel(), grip = MAT.polymer(0x20221f, { roughness: 0.6 }); const half = (k) => { const h = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, -0.004); s.lineTo(0.062, -0.0035); s.lineTo(0.070, 0.001); s.lineTo(0, 0.006); s.closePath(); const b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: false }), steel); b.position.z = k * 0.001; const r = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0048, 10, 26), grip); r.scale.set(1.25, 1, 1); r.position.set(-0.052, -0.020 * k, 0); const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.028, 4, 10), grip); a.rotation.z = Math.PI / 2 + 0.35 * k; a.position.set(-0.018, -0.006 * k, 0); h.add(b, r, a); return h; }; const a = half(1), b = half(-1); b.scale.y = -1; g.add(a, b); litProp(g); g.userData = { a, b }; return g; }),
    // needle/catheter unit: point (0,0,0) is where the hub meets the skin, needle down −y
    needle: (gauge = 14) => one('needle' + gauge, () => { const g = ndcUnit(gauge === 14 ? 0xe07a2a : 0x6b6f45, 0.0826, gauge === 14 ? 0.00105 : 0.0017); g.rotation.set(0, 0, 0); const [sheath, tip, hub, cap] = g.children, r = gauge === 14 ? 0.0008 : 0.0013, steel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0826, 12), MAT.steel()); steel.position.y = -0.0413; const inner = new THREE.Group(); inner.add(steel, tip, cap); const outer = new THREE.Group(); outer.add(sheath, hub); g.clear(); g.add(outer, inner); litProp(g); g.userData = { outer, inner, sheath, len: 0.0826 }; return g; }),
    stethHead: () => one('stethHead', () => litProp(THINGS.stethHead())),
    oximeter: () => one('oximeter', () => litProp(THINGS.oximeter())),
    syringe: () => one('syringe', () => litProp(THINGS.syringe())),
    ivCath: () => one('ivCath', () => litProp(THINGS.ivCath())),
    ioDriver: () => one('ioDriver', () => litProp(ioDriver())),
    penlight: () => one('penlight', () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.112, 20), MAT.polymer(0x17191b)), t = new THREE.Mesh(new THREE.SphereGeometry(0.0050, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); b.position.y = 0.056; g.add(b, t); return litProp(g); }),
    pills: () => one('pills', () => { const g = new THREE.Group(); [[0xf2efe6, -0.012, 0], [0xf0d9a4, 0.006, 0.010], [0xd9e6ef, 0.010, -0.010], [0xf2efe6, -0.006, -0.013]].forEach(([c, x, z]) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.0036, 0.008, 6, 12), MAT.polymer(c)); m.rotation.z = Math.PI / 2; m.rotation.y = x * 60; m.position.set(x, 0, z); g.add(m); }); return litProp(g); }),
    dressing: () => one('dressing', () => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.062, 30), new THREE.MeshStandardMaterial({ color: 0x8b8159, roughness: 0.95 })); r.rotation.z = Math.PI / 2; g.add(r); return litProp(g); }),
    card: () => one('card', () => litProp(DEVICE_MODELS.dd1380())),
  };
  function sealFilm(opacity) {
    const map = canvasTex(512, 512, (c) => { c.clearRect(0, 0, 512, 512); c.fillStyle = 'rgba(226,238,240,0.34)'; c.beginPath(); c.arc(256, 256, 254, 0, 7); c.fill(); c.strokeStyle = 'rgba(38,92,132,0.85)'; c.lineWidth = 7; c.beginPath(); c.arc(256, 256, 238, 0, 7); c.stroke(); c.strokeStyle = 'rgba(38,92,132,0.5)'; c.lineWidth = 3; c.setLineDash([14, 12]); c.beginPath(); c.arc(256, 256, 176, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(240,247,248,0.80)'; for (const a of [0, 2.094, 4.189]) { c.save(); c.translate(256, 256); c.rotate(a); c.beginPath(); c.roundRect(-15, -92, 30, 74, 15); c.fill(); c.strokeStyle = 'rgba(38,92,132,0.65)'; c.lineWidth = 4; c.stroke(); c.restore(); } });
    return new THREE.MeshStandardMaterial({ map, transparent: true, opacity, roughness: 0.18, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
  }

  // ---------- things that stay on his skin ----------
  const skin = him.meshes.skin, SI = skin.geometry.index.array, si = skin.geometry.attributes.skinIndex, sw = skin.geometry.attributes.skinWeight;
  // The bones that carry a place on his skin, shared out exactly as his skin there is (the four that matter most).
  const boneShares = (h) => { const by = new Map(), B = [h.bary.x, h.bary.y, h.bary.z]; for (let c = 0; c < 3; c++) { const i = SI[h.t + c]; for (let q = 0; q < 4; q++) { const w = sw.getComponent(i, q) * B[c]; if (w > 0.002) by.set(si.getComponent(i, q), (by.get(si.getComponent(i, q)) || 0) + w); } } const out = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4), s = out.reduce((a, b) => a + b[1], 0); return out.map(([b, w]) => [b, w / s]); };
  let n = 0;
  // A chest seal stuck to his skin round `pin`. Made on him as he lies now. lift(k, dir) raises one edge, k from 0 to 1; fog(k) mists it a little as he breathes out.
  function seal(pin) {
    const { point, normal } = him.where(pin), a = Math.abs(normal.x) > 0.9 ? UP : V3(1, 0, 0), u = a.clone().addScaledVector(normal, -a.dot(normal)).normalize(), v = normal.clone().cross(u), NR = 9, NA = 40, pos = [], uv = [], idx = [], shares = [], edge = [], dir = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) { const r = 0.062 * i / NR, t = j / NA * Math.PI * 2, o = point.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r), h = him.hit(o.clone().addScaledVector(normal, 0.09), normal.clone().negate()); const w = h ? him.where(h) : { point: o, normal }; w.point.addScaledVector(w.normal, 0.0014).toArray(pos, pos.length); uv.push(0.5 + Math.cos(t) * i / NR / 2, 0.5 + Math.sin(t) * i / NR / 2); shares.push(boneShares(h || pin)); edge.push(i / NR); dir.push([Math.cos(t), Math.sin(t)]); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const k = (j + 1) % NA, A = i * NA + j, B = i * NA + k, C = A + NA, D = B + NA; idx.push(A, C, B, B, C, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); openShade(g);
    const m = withLight(sealFilm(0.95), { moves: true }); m.envMapIntensity = 0.9; const o = him.s.addSkinned(`seal_${n++}`, g, m, (_, i) => shares[i]); o.castShadow = false; o.renderOrder = 3;
    const base = g.attributes.position.array.slice(), nor = g.attributes.normal.array.slice(), move = (k, d = [1, 0], bow = 0) => { const p = g.attributes.position.array; for (let i = 0; i < edge.length; i++) { const f = Math.max(0, (dir[i][0] * d[0] + dir[i][1] * d[1]) * edge[i] - 0.15) / 0.85, up = 0.034 * k * f * f + bow * 0.0016 * (1 - edge[i] * edge[i]); for (let c = 0; c < 3; c++) p[i * 3 + c] = base[i * 3 + c] + nor[i * 3 + c] * up; } g.attributes.position.needsUpdate = true; };
    // the edge nearest a point, as a direction in the seal's own plane
    const edgeAt = (p) => { const w = him.where(pin), d = p.clone().sub(w.point), x = Math.abs(w.normal.x) > 0.9 ? UP : V3(1, 0, 0), uu = x.clone().addScaledVector(w.normal, -x.dot(w.normal)).normalize(), vv = w.normal.clone().cross(uu), l = Math.hypot(d.dot(uu), d.dot(vv)) || 1; return [d.dot(uu) / l, d.dot(vv) / l]; };
    return { mesh: o, pin, lift: move, edgeAt, ring: (t, r = 0.056) => { const w = him.where(pin), x = Math.abs(w.normal.x) > 0.9 ? UP : V3(1, 0, 0), uu = x.clone().addScaledVector(w.normal, -x.dot(w.normal)).normalize(), vv = w.normal.clone().cross(uu); return w.point.addScaledVector(uu, Math.cos(t) * r).addScaledVector(vv, Math.sin(t) * r); }, remove: () => { o.parent?.remove(o); delete him.meshes[o.name]; } };
  }
  // A wrapped dressing round his forearm. wound: how much of it is on, 0 to 1.
  function wrap(side = 'l') {
    const e = him.joint('lowerarm_' + side), w = him.joint('hand_' + side), ax = w.clone().sub(e), len = ax.length(); ax.normalize(); const u = UP.clone().addScaledVector(ax, -UP.dot(ax)).normalize(), v = ax.clone().cross(u), T = 5.2, NU = 260;
    const g = grid(NU, 5, (s, q) => { const t = s * T * Math.PI * 2, r = 0.0525 + 0.0011 * s * T + 0.0006 * Math.sin(t * 3), x = len * (0.24 + 0.36 * Math.abs(((s * 1.5) % 2) - 1)) + (q - 0.5) * 0.052; return e.clone().addScaledVector(ax, x).addScaledVector(u, Math.cos(t) * r * 0.94).addScaledVector(v, Math.sin(t) * r).toArray(); }), count = g.index.count; openShade(g);
    const o = him.s.addSkinned('wrap_' + side, g, cloth(0xa89a72, { whose: undefined, wscale: 12, side: THREE.DoubleSide }), () => [['lowerarm_' + side, 1]]); g.setDrawRange(0, 0);
    return { mesh: o, on: (k) => g.setDrawRange(0, Math.floor((count * clamp(k)) / 6) * 6), at: (k) => { const t = k * T * Math.PI * 2, E = him.joint('lowerarm_' + side), W = him.joint('hand_' + side), A = W.sub(E), l = A.length(); A.normalize(); const U = UP.clone().addScaledVector(A, -UP.dot(A)).normalize(), X = A.clone().cross(U), c = E.addScaledVector(A, l * 0.42); return { point: c.clone().addScaledVector(U, Math.cos(t) * 0.06).addScaledVector(X, Math.sin(t) * 0.06), normal: U.clone().multiplyScalar(Math.cos(t)).addScaledVector(X, Math.sin(t)), along: A }; } };
  }
  // Something small fixed to a bone where it is now (a catheter hub in his chest, the oximeter on his finger).
  const fixed = new Set(); // these also hold the blanket up
  function fix(obj, bone) { fixed.add(obj); const b = him.cas.bones[bone]; if (!b) throw new Error(`lane scene: no bone ${bone}`); obj.updateMatrixWorld(true); b.attach(obj); return obj; }

  // ---------- blanket, litter, straps: laid over his shape as he lies ----------
  const X0 = -0.80, X1 = 0.98, HALF = 0.36, LIFT = 0.10, SAG = 0.02;
  const bedY = (z) => (Math.abs(z) > 0.268 ? 0.137 : 0.115 - SAG * Math.cos((Math.abs(z) / 0.285) * Math.PI / 2)); // the litter's cloth, sagging between its poles
  // Cloth laid over him: at each crossing of the grid it is as high as his highest point near there, plus `pad`, then eased so it hangs in folds and never drops below him.
  function drape(nx, nz, x0, x1, half, pad, { soft = 3, bed = false, onTop = true } = {}) {
    const at = him.spot.position, dx = (x1 - x0) / nx, dz = (2 * half) / nz, H = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => (bed ? bedY(half * (2 * j / nz - 1)) : floorY(at.x + x0 + dx * i, at.z - half + dz * j)) + 0.006)), P = him.outline(); if (onTop) for (const o of fixed) o.traverse((m) => { if (!m.isMesh || !m.visible) return; const v = V3(), q = m.geometry.attributes.position; m.updateWorldMatrix(true, false); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); P.push(v.x, v.y + 0.004, v.z); } });
    for (let k = 0; k < P.length; k += 3) { const i = (P[k] - at.x - x0) / dx, j = (P[k + 2] - at.z + half) / dz, y = P[k + 1] + pad; if (i < -1 || i > nx + 1 || j < -1 || j > nz + 1) continue; for (let a = Math.max(0, Math.ceil(i - 1)); a <= Math.min(nx, Math.floor(i + 1)); a++) for (let b = Math.max(0, Math.ceil(j - 1)); b <= Math.min(nz, Math.floor(j + 1)); b++) if (y > H[a][b]) H[a][b] = y; }
    const least = H.map((r) => [...r]); for (let k = 0; k < soft; k++) { const Q = H.map((r) => [...r]); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { let s = 0, c = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const r = Q[i + a]?.[j + b]; if (r != null) { s += r; c++; } } H[i][j] = Math.max(least[i][j], s / c); } }
    return (u, v) => { const i = clamp(u) * nx, j = clamp(v) * nz, a = Math.min(nx - 1, Math.floor(i)), b = Math.min(nz - 1, Math.floor(j)), f = i - a, g = j - b; return (H[a][b] * (1 - f) + H[a + 1][b] * f) * (1 - g) + (H[a][b + 1] * (1 - f) + H[a + 1][b + 1] * f) * g; };
  }
  let over = null; // the blanket as it lies over him now, so a strap goes on top of it
  // The pad under him. in: 0 folded beside him, 1 slid all the way under.
  function pad() {
    const mk = (k) => grid(36, 14, (u, v) => { const x = X0 - 0.22 + (X1 - X0 + 0.26) * u, zf = -0.37 + 0.72 * v, z = -0.37 + (zf + 0.37) * k - (1 - k) * 0.10 * v * (0.5 + 0.5 * Math.cos(v * 22)); return [x, floorY(x + him.spot.position.x, zf) + 0.007 + (1 - k) * 0.05 * Math.abs(Math.sin(v * 11)), z]; }), g = mk(0), o = mesh(g, fabric({ moves: true, camo: false, color: 0x59624a, weave: 'nylon', wscale: 5, grime: -0.2, mudTop: 0.004, side: THREE.DoubleSide }), 'pad'), A = g.attributes.position.array.slice(), B = mk(1).attributes.position.array; o.position.set(him.spot.position.x, 0, him.spot.position.z); scene.add(o);
    const set = (k) => { const p = g.attributes.position.array, e = ease(clamp(k)); for (let i = 0; i < p.length; i++) p[i] = A[i] + (B[i] - A[i]) * e; g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
    const onBed = () => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { p[i + 2] = clamp((B[i + 2] + 0.01) / 0.36, -1, 1) * 0.272; p[i + 1] = bedY(p[i + 2]) + 0.006; } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }; // on the litter, under him
    return { mesh: o, in: set, onBed };
  }
  // The wrap over him. near, far: how much each side is over (0 to 1). open: folded back to his thighs to reach his chest and arms. bed: he lies on the litter, so it is tucked in between the poles.
  function cover({ bed = false } = {}) {
    const nx = 72, nz = 34, half = bed ? 0.325 : HALF, h = drape(nx, nz, X0, X1, half, 0.016, { bed }), FOLD = 0.16, full = grid(nx, nz, (u, v) => { const x = X0 + (X1 - X0) * u, z = half * (2 * v - 1); return [x, h(u, v) + 0.0035 * Math.sin(u * 46 + v * 9) * Math.sin(v * 17), z]; }), F = full.attributes.position.array.slice(), o = mesh(full, fabric({ moves: true, camo: false, color: 0x6a7355, weave: 'nylon', wscale: 4, grime: -0.25, mudTop: 0.03, side: THREE.DoubleSide, wn: 0.6 }), 'cover'); o.position.set(him.spot.position.x, 0, him.spot.position.z); scene.add(o);
    const S = { near: 0, far: 0, open: 0 };
    function set(o2) { Object.assign(S, o2); const p = full.attributes.position.array, W = nz + 1; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const q = (i * W + j) * 3, v = j / nz, side = v < 0.5 ? S.near : S.far, k = ease(clamp(side)), s = v < 0.5 ? -1 : 1; let x = F[q], y = F[q + 1], z = F[q + 2]; const zz = s * (half + (bed ? 0 : 0.02 + 0.02 * Math.sin(j * 1.7))), yy = (bed ? 0.13 : floorY(x, zz) + 0.02) + 0.02 * Math.abs(Math.cos(j * 1.3)); z = zz + (z - zz) * k; y = yy + (y - yy) * k + Math.sin(Math.PI * k) * 0.10; const f = ease(clamp(S.open)); if (f && x < FOLD) { const X = FOLD + (FOLD - x) * 0.13; x += (X - x) * f; y += f * (0.030 + 0.020 * Math.abs(Math.sin(i * 0.9))); } p[q] = x; p[q + 1] = y; p[q + 2] = z; } full.attributes.position.needsUpdate = true; full.computeVertexNormals(); }
    set({}); over = (x, z) => (S.near > 0.5 && !(S.open > 0.5 && x < FOLD) && Math.abs(z) <= half ? h((x - X0) / (X1 - X0), (z / half + 1) / 2) + 0.004 : 0); return { mesh: o, set, state: S };
  }
  // The heat pad lies on his chest, lying or sitting, and is fixed to it, so it stays there when he is turned or lifted. over: it lies on his shirt.
  function heat(over = true) {
    const F = stage.parts.frame(), len = F.neck.distanceTo(F.hip), NU = 12, NV = 10, H = [], ray = V3(), back = F.front.clone().negate();
    for (let i = 0; i <= NU; i++) { H.push([]); for (let j = 0; j <= NV; j++) { const p = F.at(F.hip, len * 0.70 + 0.30 * (0.5 - i / NU), 0.23 * (j / NV - 0.5), 0.6), q = him.hit(p, back); H[i].push(q ? him.where(q).point.sub(p).dot(back) : null); } }
    const seen = H.flat().filter((d) => d != null); if (!seen.length) throw new Error('lane scene: the heat pad found no chest under it'); const near = Math.min(...seen), at = (i, j) => { let s = 0, c = 0, m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const d = H[i + a]?.[j + b]; if (d != null) { s += d; c++; m = Math.min(m, d); } } return Math.min(near + 0.10, c ? Math.min(s / c, H[i][j] ?? 9, m + 0.004) : near + 0.10); };
    const D = H.map((r, i) => r.map((_, j) => at(i, j))), top = grid(NU, NV, (u, v) => { const i = Math.round(u * NU), j = Math.round(v * NV), edge = Math.min(u, 1 - u, v, 1 - v); ray.copy(F.at(F.hip, len * 0.70 + 0.30 * (0.5 - u), 0.23 * (v - 0.5), 0.6)).addScaledVector(back, D[i][j] - (over ? 0.020 : 0.004) - 0.007 * Math.min(1, edge * 9) - 0.0012 * Math.sin(u * 19) * Math.sin(v * 13)); return ray.toArray(); });
    const o = mesh(top, cloth(0xb7b29d, { whose: undefined, wscale: 5, side: THREE.DoubleSide }), 'heat'); scene.add(o); return fix(o, 'spine_03');
  }
  // Folding litter under him; it raises him off the ground by LIFT.
  function litter() {
    const G = new THREE.Group(), pole = fabric({ moves: true, camo: false, color: 0x2b2d2a, weave: 'nylon', wscale: 4, wn: 0.1, grime: -0.1 }), bed = fabric({ moves: true, camo: false, color: 0x4a4a3c, weave: 'nylon', wscale: 7, grime: -0.05, mudTop: 0.03, side: THREE.DoubleSide }); G.name = 'litter';
    for (const z of [-0.29, 0.29]) { const g = new THREE.CylinderGeometry(0.017, 0.017, 2.36, 16); g.rotateZ(Math.PI / 2); g.translate(0.03, 0.115, z); G.add(mesh(g, pole)); for (const x of [-1.24, 1.30]) { const q = new THREE.CapsuleGeometry(0.021, 0.12, 4, 14); q.rotateZ(Math.PI / 2); q.translate(x, 0.115, z); G.add(mesh(q, pole)); } for (const x of [-0.78, 0.84]) { const q = new THREE.CylinderGeometry(0.010, 0.014, 0.115, 10); q.translate(x, 0.057, z); G.add(mesh(q, pole)); } }
    G.add(mesh(grid(20, 12, (u, v) => { const x = -1.10 + 2.24 * u, z = 0.285 * (2 * v - 1); return [x, Math.min(0.115, bedY(z)), z]; }), bed)); G.position.set(him.spot.position.x, 0, him.spot.position.z); scene.add(G); return G;
  }
  // One strap across him at x. on: 0 to 1 from the far pole to the near one.
  function strapOver(x) { const W = 0.318, h0 = drape(4, 26, x - 0.03, x + 0.03, W, 0.008, { soft: 1, bed: true }), under = over, h = (u, v) => Math.max(h0(u, v), under ? Math.max(...[-0.024, 0, 0.024].flatMap((a) => [-0.012, 0, 0.012].map((b) => under(x + a, W * (2 * v - 1) + b)))) + 0.009 : 0), nz = 60, g = grid(nz, 3, (u, q) => { const v = 1 - u, z = W * (2 * v - 1); return [x + (q - 0.5) * 0.046, Math.max(0.118, h(0.5, v)) + 0.004, z]; }), c = g.index.count, o = mesh(g, fabric({ moves: true, camo: false, color: 0x3c3a2c, weave: 'nylon', wscale: 16, grime: -0.2, side: THREE.DoubleSide }), 'strap' + x); o.position.set(him.spot.position.x, 0, him.spot.position.z); scene.add(o); g.setDrawRange(0, 0); return { mesh: o, x, on: (k) => g.setDrawRange(0, Math.floor((c * clamp(k)) / 18) * 18), at: (k) => { const v = 1 - k; return V3(him.spot.position.x + x, Math.max(0.118, h(0.5, v)) + 0.01, him.spot.position.z + W * (2 * v - 1)); } }; }
  // The tube from the stethoscope up to the medic's ears, redrawn each frame while it is in use.
  const tube = one('tube', () => { const g = grid(26, 7, () => [0, 0, 0], false), o = mesh(g, cloth(0x24272a, { grime: -0.4, wscale: 3, side: THREE.DoubleSide }), 'tube'); o.visible = false; scene.add(o); return o; });
  function stethTube(from, normal, cam) { tube.visible = !!from; if (!from) return; const down = V3(0, -0.40, 0).add(cam.position).addScaledVector(cam.getWorldDirection(V3()).setY(0).normalize(), 0.10), c = new THREE.CatmullRomCurve3([from.clone().addScaledVector(normal, 0.018), from.clone().addScaledVector(normal, 0.075), from.clone().lerp(down, 0.55).add(V3(0, 0.02, 0)), down]), fr = c.computeFrenetFrames(26), p = tube.geometry.attributes.position; for (let i = 0; i <= 26; i++) { const q = c.getPoint(i / 26); for (let j = 0; j <= 7; j++) { const a = j / 7 * Math.PI * 2, r = 0.0042; p.setXYZ(i * 8 + j, q.x + (fr.normals[i].x * Math.cos(a) + fr.binormals[i].x * Math.sin(a)) * r, q.y + (fr.normals[i].y * Math.cos(a) + fr.binormals[i].y * Math.sin(a)) * r, q.z + (fr.normals[i].z * Math.cos(a) + fr.binormals[i].z * Math.sin(a)) * r); } } p.needsUpdate = true; tube.geometry.computeVertexNormals(); }
  const port = () => one('port', () => litProp(luerPort()));
  const ring = () => one('ring', () => { const o = THINGS.ring(); scene.add(o); return o; });
  // A tourniquet high on a limb.
  // A strip pulled tight round a sleeve or a trouser leg: it follows the cloth as it is now, pressed in a little.
  function snug(bone, child, u, width) {
    const a = him.joint(bone), ax = him.joint(child).sub(a), len = ax.length(); ax.normalize(); const c = a.clone().addScaledVector(ax, len * u), U = UP.clone().addScaledVector(ax, -UP.dot(ax)).normalize(), W = ax.clone().cross(U), N = 40, r = new Float32Array(N), O = him.outline(), v = V3();
    for (let i = 0; i < O.length; i += 3) { v.set(O[i], O[i + 1], O[i + 2]).sub(c); if (Math.abs(v.dot(ax)) > width * 1.2) continue; const x = v.dot(U), y = v.dot(W), d = Math.hypot(x, y); if (d > 0.15) continue; const k = Math.round((Math.atan2(y, x) / (Math.PI * 2)) * N + N) % N; if (d > r[k]) r[k] = d; }
    const known = [...r].filter((x) => x > 0).sort((x, y) => x - y), mid = known[Math.floor(known.length / 2)]; if (!mid) throw new Error(`lane scene: nothing to tie a band round at ${bone}`);
    let q = Array.from(r, (x) => (x ? Math.min(x, mid * 1.4) : mid)); q = q.map((x, i) => Math.max(x, q[(i + N - 1) % N], q[(i + 1) % N])); for (let n = 0; n < 3; n++) q = q.map((x, i) => (q[(i + N - 1) % N] + 2 * x + q[(i + 1) % N]) / 4);
    const g = grid(80, 4, (s, t) => { const th = s * Math.PI * 2, i = s * N, d = q[Math.floor(i) % N] * (1 - (i % 1)) + q[(Math.floor(i) + 1) % N] * (i % 1) + 0.003 + 0.0015 * Math.sin(Math.PI * t); return c.clone().addScaledVector(ax, (t - 0.5) * width).addScaledVector(U, Math.cos(th) * d).addScaledVector(W, Math.sin(th) * d).toArray(); }); openShade(g); return { g, mid, U, ax, c, top: q[0] };
  }
  // the elastic band above his elbow while a vein is found
  function ivBand() { const w = new THREE.Mesh(snug('upperarm_l', 'lowerarm_l', 0.66, 0.024).g, cloth(0x2f5f86, { whose: undefined, side: THREE.DoubleSide, wscale: 14 })); scene.add(w); return fix(w, 'upperarm_l'); }
  function band(bone, side) { const s = side.toLowerCase(), S = snug(`${bone}_${s}`, `${bone === 'thigh' ? 'calf' : 'lowerarm'}_${s}`, bone === 'thigh' ? 0.30 : 0.34, 0.038), G = new THREE.Group(), w = new THREE.Mesh(S.g, cloth(0x1d1f1e, { whose: undefined, side: THREE.DoubleSide, wscale: 10 })), rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.10, 4, 10), MAT.polymer(0x141516)); openShade(rod.geometry); rod.quaternion.setFromUnitVectors(UP, S.U.clone().cross(S.ax)); rod.position.copy(S.c).addScaledVector(S.U, S.top + 0.010); G.add(w, rod); scene.add(G); return fix(G, `${bone}_${s}`); }
  // One of everything that can come out of the bag, to be drawn once while the lane loads (stage.js warm). undo takes the ones that sit on him off again.
  function everything() {
    const show = [P.gauze(), P.wipe(), P.sealInHand(), P.shears(), P.needle(14), P.needle(10), P.stethHead(), P.oximeter(), P.syringe(), P.ivCath(), P.ioDriver(), P.penlight(), P.pills(), P.dressing(), P.card(), port()], s = seal(him.pins.wound1), w = wrap('l'), b = [ivBand(), band('upperarm', 'L')], p = pad(), c = cover(), g = litter(), t = strapOver(0); w.on(1); ring();
    return { show, undo() { s.remove(); w.mesh.removeFromParent(); delete him.meshes[w.mesh.name]; for (const o of [...b, p.mesh, c.mesh, g, t.mesh].filter(Boolean)) { fixed.delete(o); o.removeFromParent(); } over = null; } };
  }
  // Things taken off him again after Show me: they no longer hold the blanket up.
  const forget = (o) => { fixed.delete(o); for (const [k, m] of Object.entries(him.meshes)) if (m === o) delete him.meshes[k]; };
  // The aid bag's things as pictures for the coach's tray: [model, how it is turned (radians)].
  const kit = () => ({ gauze: [P.gauze(), [0, 0.5, 0]], seal: [P.sealInHand(), [-0.55, 0, 0.18]], dressing: [P.dressing(), [0, 0.6, 0]], needle: [P.needle(14), [0.2, 0.5, 1.35]], cath: [P.ivCath(), [0.2, 0.5, 1.35]], io: [P.ioDriver(), [0.3, 0.6, 1.2]], wipe: [P.wipe(), [0, 0.6, 0]], syringe: [P.syringe(), [0.2, 0.4, 1.3]], pills: [P.pills(), [0, 0.5, 0]], steth: [P.stethHead(), [0.5, 0.4, 0]], ox: [P.oximeter(), [0.2, 0.7, 0]], shears: [P.shears(), [-0.6, 0.2, 0.4]], penlight: [P.penlight(), [0.2, 0.4, 1.3]] });
  return { ...P, everything, forget, kit, seal, wrap, fix, pad, cover, heat, litter, strapOver, stethTube, port, ring, band, ivBand, LIFT };
}
