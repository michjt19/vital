// Works out, once, the light in the trauma lane scene (src/trauma/scene). usage: node tools/bake_light.mjs shapes.json light.json [workers]
//   still   light reaching each point of the things that never move (sky, plus what walls and mud throw back)
//   open    for things that move: how open to the outside each point is, counting only their own group of shapes
//   probes  light arriving from six sides at a grid of places, for lighting the things that move
// Run through tools/bake_light.py, which opens the scene and writes shapes.json.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const share = (b64, T) => { const u = Buffer.from(b64, 'base64'), s = new SharedArrayBuffer(u.length); new Uint8Array(s).set(u); return new T(s); };
const mix = (a, b, t) => a + (b - a) * t;

// Fast ray casting against a list of shapes (bounding volume tree).
function caster(W) {
  let nt = 0; W.forEach((w) => { nt += w.idx.length / 3; }); const A = new Float32Array(nt * 9), al = new Float32Array(nt); let k = 0;
  W.forEach(({ p, idx, al: a }) => { for (let t = 0; t < idx.length; t += 3) { for (let c = 0; c < 3; c++) for (let e = 0; e < 3; e++) A[k * 9 + c * 3 + e] = p[idx[t + c] * 3 + e]; al[k++] = a; } });
  const id = Uint32Array.from({ length: nt }, (_, i) => i), cen = new Float32Array(nt * 3); for (let i = 0; i < nt; i++) for (let e = 0; e < 3; e++) cen[i * 3 + e] = (A[i * 9 + e] + A[i * 9 + 3 + e] + A[i * 9 + 6 + e]) / 3;
  const box = [], L = [], C = [];
  const make = (s, e) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = s; i < e; i++) for (let c = 0; c < 9; c++) { const v = A[id[i] * 9 + c], q = c % 3; if (v < b[q]) b[q] = v; if (v > b[q + 3]) b[q + 3] = v; } const n = L.length; box.push(...b); L.push(s); C.push(e - s); if (e - s <= 4) return n; const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], ax = d.indexOf(Math.max(...d)), sub = Array.from(id.subarray(s, e)).sort((x, y) => cen[x * 3 + ax] - cen[y * 3 + ax]); id.set(sub, s); const m = (s + e) >> 1, l = make(s, m), r = make(m, e); L[n] = r; C[n] = -1; return l < 0 ? l : n; }; if (nt) make(0, nt);
  const B = Float32Array.from(box), LL = Int32Array.from(L), CC = Int32Array.from(C), st = new Int32Array(64);
  return { al, hit(ox, oy, oz, dx, dy, dz, max = 1e9) { if (!nt) return null; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = max, bi = -1, sp = 0; st[sp++] = 0; while (sp) { const n = st[--sp], b = n * 6; let a = (B[b] - ox) * ix, c = (B[b + 3] - ox) * ix, lo = Math.min(a, c), hi = Math.max(a, c); a = (B[b + 1] - oy) * iy; c = (B[b + 4] - oy) * iy; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c)); a = (B[b + 2] - oz) * iz; c = (B[b + 5] - oz) * iz; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c)); if (hi < Math.max(lo, 0) || lo > best) continue; if (CC[n] < 0) { st[sp++] = LL[n]; st[sp++] = n + 1; continue; }
    for (let i = LL[n]; i < LL[n] + CC[n]; i++) { const t = id[i] * 9, e1x = A[t + 3] - A[t], e1y = A[t + 4] - A[t + 1], e1z = A[t + 5] - A[t + 2], e2x = A[t + 6] - A[t], e2y = A[t + 7] - A[t + 1], e2z = A[t + 8] - A[t + 2], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue; const iv = 1 / det, tx = ox - A[t], ty = oy - A[t + 1], tz = oz - A[t + 2], u = (tx * px + ty * py + tz * pz) * iv; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * iv; if (v < 0 || u + v > 1) continue; const h = (e2x * qx + e2y * qy + e2z * qz) * iv; if (h > 1e-4 && h < best) { best = h; bi = id[i]; } } } return bi < 0 ? null : [best, bi]; } };
}
// Overcast sky, a little brighter and warmer toward −x.
const sky = (y, x) => { const g = Math.max(0, y), w = Math.max(0, -x) ** 3 * 0.25; return [mix(1.05, 0.72, g) + w, mix(1.03, 0.80, g) + w * 0.75, mix(0.98, 0.90, g) + w * 0.5]; };
const spread = (n) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, r = Math.sqrt(u), f = i * 2.399963; return [r * Math.cos(f), r * Math.sin(f), Math.sqrt(1 - u)]; }); // even spread, cosine weighted
// Everything one point can see over the half of the world it faces. `near` counts blocked rays, so a strap facing the wrong way is tried the other way round.
function gather(ray, dirs, X, Y, Z, a, b, c, rot, reach) {
  const s = c >= 0 ? 1 : -1, k1 = -1 / (s + c), k2 = a * b * k1, ux = 1 + s * a * a * k1, uy = s * k2, uz = -s * a, vx = k2, vy = s + b * b * k1, vz = -b, cr = Math.cos(rot), sr = Math.sin(rot); let R = 0, G = 0, B = 0, near = 0, open = 0;
  for (const [e, f, h] of dirs) { const e2 = e * cr - f * sr, f2 = e * sr + f * cr, dx = ux * e2 + vx * f2 + a * h, dy = uy * e2 + vy * f2 + b * h, dz = uz * e2 + vz * f2 + c * h, r = ray.hit(X + a * 0.003, Y + b * 0.003, Z + c * 0.003, dx, dy, dz, reach);
    if (reach) { open += r ? Math.min(1, r[0] / reach) ** 1.5 : 1; if (r && r[0] < 0.02) near++; continue; }
    if (!r) { const g = dy > -0.05 ? sky(dy, dx) : [0.14, 0.13, 0.12]; R += g[0]; G += g[1]; B += g[2]; }
    else { if (r[0] < 0.02) near++; const under = X + dx * r[0] < 1.75 && X + dx * r[0] > -2.9, hy = Y + dy * r[0], o = (under ? 0.21 + 0.13 * Math.min(1, Math.max(0, (X + dx * r[0]) / 1.75)) : 0.20 + 0.36 * Math.min(1, Math.max(0, hy / 1.7))), z = o * (ray.al[r[1]] / 0.16) * Math.min(1, r[0] / 0.05 + 0.35); R += z * 0.42; G += z * 0.395; B += z * 0.36; } }
  return [R, G, B, near, open];
}
// One shape: only the points this worker owns; repeated points (same place, same facing) are worked out once.
function points({ p, q, idx }, part, of, fn) { const n = p.length / 3, used = new Uint8Array(n), first = new Map(), r5 = (v) => Math.round(v * 500); for (const k of idx) used[k] = 1; for (let i = 0; i < n; i++) { if (!used[i]) continue; const x = r5(p[i * 3]), y = r5(p[i * 3 + 1]), z = r5(p[i * 3 + 2]); if ((((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 4) % of !== part) continue; const key = `${x},${y},${z},${Math.round(q[i * 3] * 3)},${Math.round(q[i * 3 + 1] * 3)},${Math.round(q[i * 3 + 2] * 3)}`, same = first.get(key); if (same === undefined) first.set(key, i); fn(i, same); } }
const K = (n) => Math.PI / n * 1.75, NR = 40, NO = 32;

if (isMainThread) {
  const t0 = Date.now(), [, , src, dst, workers = '4'] = process.argv, D = JSON.parse(fs.readFileSync(src, 'utf8')), ready = (l) => l.map((o) => ({ ...o, p: share(o.p, Float32Array), q: share(o.q, Float32Array), idx: share(o.idx, Uint32Array) }));
  const still = ready(D.still), movers = ready(D.movers), nP = D.probes.nx * D.probes.y.length * D.probes.z.length, out = { still: still.map((w) => new Uint8Array(new SharedArrayBuffer(w.p.length))), open: movers.map((w) => new Uint8Array(new SharedArrayBuffer(w.p.length / 3))), probes: new Float32Array(new SharedArrayBuffer(nP * 72)) };
  await Promise.all(Array.from({ length: +workers }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { still, movers, grid: D.probes, out, k, n: +workers } }); w.on('error', no); w.on('exit', (c) => (c ? no(new Error('worker ' + c)) : ok())); })));
  const b64 = (u) => Buffer.from(u.buffer, u.byteOffset, u.byteLength).toString('base64'), named = (l, o) => Object.fromEntries(l.map((w, i) => [w.name, b64(o[i])]));
  fs.writeFileSync(dst, JSON.stringify({ v: 1, still: named(still, out.still), open: named(movers, out.open), probes: b64(out.probes) }));
  console.log(`light stored: ${still.length} still shapes, ${movers.length} moving, ${nP} samples, ${((Date.now() - t0) / 1000).toFixed(1)} s, ${Math.round(fs.statSync(dst).size / 1024)} KB`);
} else {
  const { still, movers, grid, out, k, n } = workerData, ray = caster(still), dirs = spread(NR), few = spread(NO), spin = (i) => (i * 0.754877) % 1 * 6.283;
  still.forEach((w, m) => points(w, k, n, (i, same) => { const o = out.still[m]; if (same !== undefined) { for (let e = 0; e < 3; e++) o[i * 3 + e] = o[same * 3 + e]; return; } const { p, q } = w; let g = gather(ray, dirs, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], q[i * 3], q[i * 3 + 1], q[i * 3 + 2], spin(i)); if (w.two && g[3] > NR * 0.6) { const f = gather(ray, dirs, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], -q[i * 3], -q[i * 3 + 1], -q[i * 3 + 2], spin(i)); if (f[3] < g[3]) g = f; } for (let e = 0; e < 3; e++) o[i * 3 + e] = Math.min(255, Math.sqrt(g[e] * K(NR) / 6) * 255); }));
  const groups = new Map(); movers.forEach((w) => { if (!groups.has(w.by)) groups.set(w.by, caster(movers.filter((x) => w.by.split(' ').includes(x.group)))); });
  movers.forEach((w, m) => { const own = groups.get(w.by); points(w, k, n, (i, same) => { const o = out.open[m]; if (same !== undefined) { o[i] = o[same]; return; } const { p, q } = w; let g = gather(own, few, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], q[i * 3], q[i * 3 + 1], q[i * 3 + 2], spin(i), 0.28); if (w.two && g[3] > NO * 0.6) { const f = gather(own, few, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], -q[i * 3], -q[i * 3 + 1], -q[i * 3 + 2], spin(i), 0.28); if (f[4] > g[4]) g = f; } o[i] = Math.round(255 * Math.min(1, 0.06 + 0.94 * g[4] / NO)); }); });
  const many = spread(256), S = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; let c = 0;
  for (let i = 0; i < grid.nx; i++) for (const y of grid.y) for (const z of grid.z) { if (c % n === k) S.forEach(([a, b, d], f) => { const g = gather(ray, many, grid.x0 + i * grid.dx, y, z, a, b, d, 0); for (let e = 0; e < 3; e++) out.probes[c * 18 + f * 3 + e] = g[e] * K(256); }); c++; }
  parentPort.close();
}
