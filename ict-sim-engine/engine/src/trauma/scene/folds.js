// folds.js — trauma lane scene: the bunched cloth along the edges of his cut-open shirt, with the tan T-shirt showing inside it.
// Built in rest space on the shirt itself (x his left, y up his body, z to the front) and tied to the same bones, so it moves with him.
import { THREE } from '../../engine/render.js';
import { V3, fabric } from './cloth.js';
import * as TX from './textures.js';
import { grid } from './gear.js';

const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (t) => t * t * (3 - 2 * t);
// Where the shirt opens. The same numbers as the shirt's own surface (cloth.js, o.cut 'shirt'): angles round the body from the front, toward his left.
export const EDGE = { right: -0.76, left: 1.93, top: 0.94, backLeft: -2.89, backTop: 0.90 };

export function shirtFolds(s) {
  const g = s.meshes.shirt.geometry, P = g.attributes.position, I = g.index.array, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = P.count;
  let lo = 9; for (let i = 0; i < n; i++) lo = Math.min(lo, P.getY(i));
  const hi = s.rest.neck_01[1] - 0.02, midZ = s.rest.spine_02[2], W = Math.abs(s.rest.upperarm_l[0]) + 0.012, SH = V3(W, s.rest.upperarm_l[1], s.rest.upperarm_l[2]);
  const at = (i, v) => v.fromBufferAttribute(P, i), a = V3(), b = V3(), c = V3(), q = V3(), ray = new THREE.Ray();
  const near = (ok) => { const out = []; for (let t = 0; t < I.length; t += 3) if (ok(at(I[t], a)) && ok(at(I[t + 1], b)) && ok(at(I[t + 2], c))) out.push(t); return out; };
  const TRUNK = near((v) => Math.abs(v.x) < W + 0.015), HOLE = near((v) => Math.abs(v.x - W) < 0.05);
  const cast = (tris, from, dir) => { ray.set(from, dir); let d = 1e9, r = null; for (const t of tris) { if (!ray.intersectTriangle(at(I[t], a), at(I[t + 1], b), at(I[t + 2], c), false, q)) continue; const e = q.distanceToSquared(from); if (e < d) { d = e; r = q.clone(); } } return r; };
  const round = (ang, up) => { const d = V3(Math.sin(ang), 0, Math.cos(ang)), p = cast(TRUNK, V3(0, lo + (hi - lo) * up, midZ).addScaledVector(d, 0.6), d.clone().negate()); return p && { p, n: d }; };
  const sleeve = (f) => { const d = V3(0, Math.sin(f), Math.cos(f)), p = cast(HOLE, SH.clone().addScaledVector(d, 0.3), d.clone().negate()); return p && { p, n: d }; };
  const run = (k, f) => { const out = []; for (let i = 0; i <= k; i++) { const r = f(i / k); if (r) out.push(r); } return out; }, mix = (x, y, t) => x + (y - x) * t;
  const behind = (r) => Math.atan2(r.p.x, r.p.z - midZ) > EDGE.left, hole = run(72, (t) => sleeve(t * Math.PI * 2 - Math.PI / 2));
  const front = [], back = [], flank = [];
  front.push([run(34, (t) => round(EDGE.right, mix(0.02, EDGE.top, t))), 1], [run(26, (t) => round(mix(EDGE.right, 1.45, t), EDGE.top)), -1]);
  flank.push([run(30, (t) => round(EDGE.left, mix(0.02, 0.66, t))), -1]);
  { const i0 = hole.findIndex(behind), turned = i0 < 0 ? hole : [...hole.slice(i0), ...hole.slice(0, i0)], rear = turned.filter(behind), fore = turned.filter((r) => !behind(r)); if (fore.length > 3) front.push([fore, 1]); if (rear.length > 3) back.push([rear, 1]); }
  back.push([run(26, (t) => round(mix(1.75, Math.PI * 2 + EDGE.backLeft, t), EDGE.backTop)), -1], [run(34, (t) => round(EDGE.backLeft, mix(0.02, EDGE.backTop, t))), -1]);

  const v = V3(), nearest = (p) => { let d = 1e9, k = 0; for (let i = 0; i < n; i += 1) { const e = (P.getX(i) - p.x) ** 2 + (P.getY(i) - p.y) ** 2 + (P.getZ(i) - p.z) ** 2; if (e < d) { d = e; k = i; } } return k; };
  const cloth = fabric({ moves: true, ref: 'attr', mudTop: 0.22, weave: 'weave' }), tee = fabric({ moves: true, ref: 'attr', camo: false, color: 0x7b6443, weave: 'weave', wscale: 7, mudTop: 0.12, grime: -0.1 });
  let k = 0;
  // One roll of cloth along an edge. side: which way the opening is (for the T-shirt inside it).
  function roll(path, side, group, inner) {
    const m = path.length - 1; if (m < 3) return; const seed = 11 + k * 7, line = new THREE.CatmullRomCurve3(path.map((r) => r.p)), L = line.getLength(), NU = Math.max(12, Math.round(L / 0.007)), centre = [], share = [], N = (u) => { const f = u * m, i = Math.min(m - 1, Math.floor(f)); return path[i].n.clone().lerp(path[i + 1].n, f - i).normalize(); };
    const noise = (u, w) => TX.fbm(u * L * 26 + seed, w * 3 + seed, 64, 64, 91, 3) - 0.5, bones = [];
    const G = grid(NU, 10, (u, w) => { const p = line.getPoint(u), t = line.getTangent(u), nn = N(u); nn.addScaledVector(t, -nn.dot(t)).normalize(); const o = t.clone().cross(nn).multiplyScalar(side), th = w * Math.PI * 2, end = Math.min(1, Math.min(u, 1 - u) * L / 0.02), swell = (0.75 + 1.5 * (noise(u, 0.2) + 0.25)) * (0.35 + 0.65 * end), rw = (inner ? 0.0055 : 0.0135) * swell, rh = (inner ? 0.0040 : 0.0095) * swell * (1 + 0.8 * noise(u * 1.7, w * 1.5));
      p.addScaledVector(o, (inner ? 0.0125 : -0.002) + 0.012 * noise(u * 0.6, 0.7)).addScaledVector(nn, inner ? 0.0015 : 0.0045); const r = p.clone().addScaledVector(o, Math.cos(th) * rw).addScaledVector(nn, Math.sin(th) * rh); centre.push(p.toArray()); return r.toArray(); });
    if (G.attributes.position.count !== centre.length) throw new Error('lane scene: a fold has the wrong number of points');
    for (let i = 0; i < centre.length; i++) { const u = Math.floor(i / 11); if (i % 11 === 0 || !share[u]) { const j = nearest(v.fromArray(centre[i])); share[u] = [0, 1, 2, 3].map((e) => [si.getComponent(j, e), sw.getComponent(j, e)]).filter((x) => x[1] > 0.01); } bones.push(share[u]); }
    // its own shade: dark where it tucks against him, open on top
    { const ao = new Uint8Array(centre.length); for (let i = 0; i < ao.length; i++) ao[i] = 255 * (0.62 + 0.38 * Math.sin((i % 11) / 10 * Math.PI * 2)) * (inner ? 0.75 : 1); G.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true)); }
    const o = s.addSkinned(`fold_${k++}`, G, inner ? tee : cloth, (_, i) => bones[i], true); o.userData.ownShade = true; const A = G.attributes.position.array, full = A.slice(), mid = centre.flat(); let was = 1;
    group.push((f) => { const q2 = ease(clamp(f)); o.visible = q2 > 0.01; if (q2 === was) return; was = q2; for (let i = 0; i < A.length; i++) A[i] = mid[i] + (full[i] - mid[i]) * q2; G.attributes.position.needsUpdate = true; });
  }
  const F = [], B = [], S = []; for (const [list, group] of [[front, F], [back, B], [flank, S]]) for (const [path, side] of list) { roll(path, side, group, false); roll(path, side, group, true); }
  // f, b: how far the front and the back of the shirt are laid open (0 to 1)
  return (f, b) => { const x = (f - 0.55) / 0.45, y = (b - 0.55) / 0.45; F.forEach((q3) => q3(x)); B.forEach((q3) => q3(y)); S.forEach((q3) => q3(Math.min(x, 1 - clamp(b / 0.4)))); };
}
