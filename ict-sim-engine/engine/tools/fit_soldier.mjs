// Fits MakeHuman CC0 clothes to the VITAL male body (same method as tools/bake_patient.py) and writes src/assets/lane/soldier.json:
// shirt, trousers, boots, and the skin the lane uncovers (chest, back, arms, knees; never the hips).
// usage: node tools/fit_soldier.mjs <mpfb data folder> <MakeHuman system assets folder>
// Where the files come from, and their licences: src/assets/lane/SOURCES.md.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ENG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [,, D, A] = process.argv, OUT = path.join(ENG, 'src/assets/lane/soldier.json');
if (!D || !A) { console.error('usage: node tools/fit_soldier.mjs <mpfb data folder> <MakeHuman system assets folder>'); process.exit(1); }
const t = fs.readFileSync(path.join(ENG, 'src/assets/human.js'), 'utf8');
const META = JSON.parse(t.split('export const HUMAN_META = ')[1].split(';\n')[0]);
const BI = Object.fromEntries(META.bones.map((b, i) => [b.name, i]));
function readObj(p) { const V = [], VT = [], F = []; let g = null;
  for (const ln of fs.readFileSync(p, 'utf8').split('\n')) { const k = ln.trim().split(/\s+/);
    if (k[0] === 'v') V.push(k.slice(1, 4).map(Number)); else if (k[0] === 'vt') VT.push(k.slice(1, 3).map(Number)); else if (k[0] === 'g') g = k[1];
    else if (k[0] === 'f') F.push([g, k.slice(1).map((c) => c.split('/').slice(0, 2).map((x) => +x - 1))]); }
  return { V, VT, F }; }
const { V, VT, F } = readObj(path.join(D, '3dobjs/base.obj'));
const third = 1 / 3, SH = [...['african', 'asian', 'caucasian'].map((r) => [`macrodetails/${r}-male-young`, third]), ['macrodetails/universal-male-young-maxmuscle-averageweight', 0.42], ['macrodetails/universal-male-young-averagemuscle-minweight', 0.25], ['macrodetails/height/male-young-averagemuscle-averageweight-maxheight', 0.18], ['macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions', 0.6]];
for (const [p, w] of SH) for (const ln of zlib.gunzipSync(fs.readFileSync(path.join(D, `targets/${p}.target.gz`))).toString().split('\n')) { if (!ln || ln[0] === '#') continue; const k = ln.trim().split(/\s+/).map(Number); for (let a = 0; a < 3; a++) V[k[0]][a] += w * k[a + 1]; }
const W = JSON.parse(fs.readFileSync(path.join(D, 'rigs/standard/weights.game_engine.json'), 'utf8')).weights, weights = V.map(() => ({}));
for (const [b, pairs] of Object.entries(W)) if (b in BI) for (const [vi, w] of pairs) if (w > 0) weights[vi][BI[b]] = (weights[vi][BI[b]] || 0) + w;
const body = [...new Set(F.filter(([g]) => g === 'body').flatMap(([, f]) => f.map((c) => c[0])))];
for (const i of body) if (!Object.keys(weights[i]).length) weights[i] = { [BI.spine_02]: 1 };
const ground = Math.min(...body.map((i) => V[i][1]));
const near = (p) => body.reduce((a, i) => { const d = (V[i][0] - p[0]) ** 2 + (V[i][1] - p[1]) ** 2 + (V[i][2] - p[2]) ** 2; return d < a[0] ? [d, i] : a; }, [1e9, 0])[1];
function proxy(name) { const dir = path.join(A, 'clothes', name), sc = [1, 1, 1], refs = []; let mode = null;
  for (const ln of fs.readFileSync(path.join(dir, name + '.mhclo'), 'utf8').split('\n')) { const k = ln.trim().split(/\s+/); if (!k[0] || k[0][0] === '#') continue;
    if (/^[xyz]_scale$/.test(k[0])) { const a = 'xyz'.indexOf(k[0][0]); sc[a] = Math.abs(V[+k[1]][a] - V[+k[2]][a]) / +k[3]; } else if (k[0] === 'verts') mode = 'v'; else if (k[0] === 'delete_verts') mode = 'd'; else if (/[a-z]/i.test(k[0][0])) continue;
    else if (mode === 'v') { const n = k.map(Number); refs.push(n.length === 1 ? [[n[0]], [1], [0, 0, 0]] : [n.slice(0, 3), n.slice(3, 6), n.slice(6, 9)]); } }
  const o = readObj(path.join(dir, name + '.obj')), pos = [], wt = [];
  for (const [ids, ws, off] of refs) { const p = [0, 1, 2].map((a) => ids.reduce((s, i, q) => s + ws[q] * V[i][a], 0) + off[a] * sc[a]); pos.push(p); const mix = {}; ids.forEach((i, q) => { for (const [b, bw] of Object.entries(weights[i])) mix[b] = (mix[b] || 0) + bw * Math.max(ws[q], 0); }); wt.push(Object.values(mix).reduce((a, b) => a + b, 0) > 1e-6 ? mix : weights[near(p)]); }
  return { pos, wt, VT: o.VT, F: o.F.map((f) => f[1]) }; }
const top4 = (d) => { const s = Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 4), n = s.reduce((a, b) => a + b[1], 0), si = [0, 0, 0, 0], sw = [0, 0, 0, 0]; s.forEach(([b, w], k) => { si[k] = +b; sw[k] = w / n; }); return [si, sw]; };
function part(p, keep) { const m = new Map(), ord = [], idx = []; for (const f of p.F) { if (!keep(f)) continue; for (let k = 1; k < f.length - 1; k++) for (const c of [f[0], f[k], f[k + 1]]) { const key = c.join(); if (!m.has(key)) { m.set(key, ord.length); ord.push(c); } idx.push(m.get(key)); } }
  const sk = ord.map(([v]) => top4(p.wt[v])); return { pos: ord.flatMap(([v]) => p.pos[v].map((x) => +(x * 0.1).toFixed(5))), uv: ord.flatMap(([, u]) => p.VT[u]), vid: ord.map(([v]) => v), si: sk.flatMap((s) => s[0]), sw: sk.flatMap((s) => s[1].map((x) => +x.toFixed(4))), idx }; }
function split(p) { const r = p.pos.map((_, i) => i), find = (i) => { while (r[i] !== i) i = r[i] = r[r[i]]; return i; }; for (const f of p.F) for (const c of f) r[find(c[0])] = find(f[0][0]); const g = {}; p.pos.forEach((q, i) => { const k = find(i), a = g[k] ||= { lo: 1e9, hi: -1e9, n: 0 }; a.lo = Math.min(a.lo, q[1]); a.hi = Math.max(a.hi, q[1]); a.n++; }); return { find, g }; }
const suit = proxy('male_casualsuit03'), sp = split(suit); console.log('ground', ground, 'suit pieces', Object.values(sp.g).map((a) => `${a.n}:${a.lo.toFixed(1)}..${a.hi.toFixed(1)}`).join(' '));
const isT = (f) => sp.g[sp.find(f[0][0])].lo < ground * 0.5;
const shoe = proxy('shoes02'), out = { shirt: part(suit, (f) => !isT(f)), trousers: part(suit, isT), boots: part(shoe, () => true) };
// Skin under the clothes. Left out: head and hands (in patient.json), hips, thighs down to just above the knee, feet.
const NAMES = META.bones.map((b) => b.name), main = (v) => NAMES[+Object.entries(weights[v]).sort((a, b) => b[1] - a[1])[0][0]], rest = Object.fromEntries(META.bones.map((b) => [b.name, b.head])), waist = rest.spine_01[1] * 10, knee = rest.calf_l[1] * 10;
const uncovered = (v) => { const n = main(v), y = V[v][1]; return /spine_0[123]|clavicle|neck|upperarm|lowerarm/.test(n) ? y > waist - 0.2 : /thigh|calf/.test(n) && Math.abs(y - knee) < 1.1; };
out.skin = part({ pos: V, wt: weights, VT, F: F.filter(([g]) => g === 'body').map(([, f]) => f) }, (f) => f.every(([v]) => uncovered(v)));
delete out.skin.vid; for (const k of ['shirt', 'trousers', 'boots']) delete out[k].vid;
for (const [k, v] of Object.entries(out)) console.log(k, v.pos.length / 3, 'verts', v.idx.length / 3, 'tris');
fs.writeFileSync(OUT, JSON.stringify(out));
