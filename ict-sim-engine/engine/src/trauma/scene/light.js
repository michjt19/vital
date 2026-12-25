// light.js — trauma lane scene: puts the light stored by tools/bake_light.mjs onto the scene. Every shape is matched by name and by
// its number of points; if anything is missing or has changed since the light was stored, the lane stops with a message.
import { THREE } from '../../engine/render.js';
import { V3, LOCAL } from './cloth.js';

const u8 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const stillShapes = (scene) => { const a = []; scene.traverse((o) => { if (o.isMesh && o.userData.still) a.push(o); }); return a; };
// Where light is sampled for things that move: a grid down the trench. Each sample is light arriving from six sides.
export const PROBES = { x0: -3.6, dx: 0.45, nx: 28, y: [0.12, 0.45, 1.05], z: [-0.95, -0.26, 0.45] };

function set(o, name, b64, per) {
  const u = u8(b64), n = o.geometry.attributes.position.count; if (u.length !== n * per) throw new Error(`lane scene: ${o.name} has ${n} points, stored light has ${u.length / per}. Run tools/bake_light.py.`);
  o.geometry.setAttribute(name, new THREE.BufferAttribute(u, per, true));
}
export function applyLight(scene, movers, data) {
  if (!data || data.v !== 1) throw new Error('lane scene: no stored light. Run tools/bake_light.py.');
  for (const o of stillShapes(scene)) { if (!data.still[o.name]) throw new Error(`lane scene: no stored light for ${o.name}. Run tools/bake_light.py.`); set(o, 'gi', data.still[o.name], 3); }
  for (const o of movers) { if (!data.open[o.name]) throw new Error(`lane scene: no stored shade for ${o.name}. Run tools/bake_light.py.`); set(o, 'ao', data.open[o.name], 1); }
  const f = new Float32Array(u8(data.probes).buffer); if (f.length !== PROBES.nx * PROBES.y.length * PROBES.z.length * 18) throw new Error('lane scene: light samples do not match. Run tools/bake_light.py.');
  return f;
}
// For the tool that stores the light: flat values so the scene can be opened without it.
export function plainLight(scene, movers) {
  for (const o of stillShapes(scene)) o.geometry.setAttribute('gi', new THREE.BufferAttribute(new Uint8Array(o.geometry.attributes.position.count * 3).fill(120), 3, true));
  for (const o of movers) o.geometry.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(o.geometry.attributes.position.count).fill(255), 1, true));
}
// Things handed to the medic later (a seal, a needle) have no stored shade: fully open.
export const openShade = (g) => { g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(255), 1, true)); return g; };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const spanOf = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1]) i++; return [i, clamp((v - list[i]) / (list[i + 1] - list[i]), 0, 1)]; };
const six = new Float32Array(18);
// Light at one place: an average color and how it changes with facing. out: four vectors.
export function sample(f, p, out) {
  const X = clamp((p.x - PROBES.x0) / PROBES.dx, 0, PROBES.nx - 1.001), i = Math.floor(X), a = X - i, [j, b] = spanOf(PROBES.y, p.y), [k, c] = spanOf(PROBES.z, p.z), ny = PROBES.y.length, nz = PROBES.z.length; six.fill(0);
  for (let q = 0; q < 8; q++) { const di = q & 1, dj = (q >> 1) & 1, dk = q >> 2, w = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? c : 1 - c), at = (((i + di) * ny + j + dj) * nz + k + dk) * 18; if (w) for (let e = 0; e < 18; e++) six[e] += f[at + e] * w; }
  out[0].set(0, 0, 0); for (let e = 0; e < 6; e++) { out[0].x += six[e * 3] / 6; out[0].y += six[e * 3 + 1] / 6; out[0].z += six[e * 3 + 2] / 6; }
  for (let ax = 0; ax < 3; ax++) out[ax + 1].set((six[ax * 6] - six[ax * 6 + 3]) / 2, (six[ax * 6 + 1] - six[ax * 6 + 4]) / 2, (six[ax * 6 + 2] - six[ax * 6 + 5]) / 2);
}
// Moves the local light of `whose` to run from point p to point q (p has the smaller x).
export function moveLight(f, whose, p, q, floor) { const l = LOCAL[whose]; sample(f, p, l.a.value); sample(f, q, l.b.value); l.ax.value.set(p.x, 1 / Math.max(0.05, q.x - p.x), floor); }
export const brightness = (whose) => LOCAL[whose].a.value[0].length();
export { V3 };
