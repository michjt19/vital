// people.js — medical lane scene: a person in PT clothes on the shared skeleton (engine/casualty.js). Body, face, hair and clothes are the CC0
// MakeHuman parts the sick-call patient uses (assets/patient.json); the bare chest and the shoe shapes come from the trauma lane's Soldier
// (assets/lane/soldier.json). A part that is missing stops the lane; nothing is quietly swapped. Looks and geometry only.
import { THREE } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { cropped } from '../../engine/patientskin.js';
import { smooth } from '../../trauma/scene/cloth.js';
import { jawWeights } from '../../engine/casemouth.js';
import { skinMaterial, clothMaterial, hivesPicture, newLook, lidded, shoeMaterial } from './skin.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const read = (p) => { if (!p) throw new Error('medical lane: a body part is missing from its file'); return { pos: new Float32Array(bytes(p.pos)), uv: new Float32Array(bytes(p.uv)), si: Uint16Array.from(new Uint8Array(bytes(p.si))), sw: Float32Array.from(new Uint8Array(bytes(p.sw)), (v) => v / 255), idx: new Uint16Array(bytes(p.idx)), cut: p.cut ? new Float32Array(bytes(p.cut)) : null }; };
const plain = (p) => ({ pos: Float32Array.from(p.pos), uv: Float32Array.from(p.uv), si: Uint16Array.from(p.si), sw: Float32Array.from(p.sw), idx: Uint16Array.from(p.idx), cut: null });
function shape(p, idx = p.idx, push = 0) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(p.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.sw, 4));
  if (p.cut) g.setAttribute('cut', new THREE.BufferAttribute(p.cut, 1)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(p.idx), 1)); smooth(g);
  if (push) { const P = g.attributes.position.array, N = g.attributes.normal.array; for (let i = 0; i < P.length; i++) P[i] += N[i] * push; }
  g.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1)); return g;
}

// The shorts hang straight across between his legs: points near the middle are evened out with their neighbors.
function eased(p) {
  const n = p.pos.length / 3, key = (i) => `${p.pos[i * 3].toFixed(5)},${p.pos[i * 3 + 1].toFixed(5)},${p.pos[i * 3 + 2].toFixed(5)}`, ids = new Map(), at = [], id = Array.from({ length: n }, (_, i) => { const k = key(i); if (!ids.has(k)) { ids.set(k, at.length); at.push([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]]); } return ids.get(k); }), near = at.map(() => new Set());
  for (let t = 0; t < p.idx.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) near[id[p.idx[t + a]]].add(id[p.idx[t + b]]);
  const k = at.map(([x, y]) => (1 - S(Math.abs(x), 0.030, 0.062)) * (1 - S(y, 0.10, 0.16)) * S(y, -0.06, 0.0)); let now = at.map(([x, y, z], i) => [x, y + 0.050 * k[i], z - 0.015 * k[i]]);
  for (let r = 0; r < 12; r++) now = now.map((v, i) => { if (!k[i] || !near[i].size) return v; const m = [0, 0, 0]; for (const j of near[i]) for (let q = 0; q < 3; q++) m[q] += now[j][q] / near[i].size; return v.map((c, q) => c + (m[q] - c) * 0.6 * k[i]); });
  const mid = now.reduce((a, v) => a + v[2] / now.length, 0); now = now.map(([x, y, z]) => { const w = 1 - 0.085 * S(y, 0.12, 0.19); return [x * w, y, mid + (z - mid) * w]; }); // elastic waist
  for (let i = 0; i < n; i++) p.pos.set(now[id[i]], i * 3); return p;
}

// who: { skin, shirt, shorts, hair: 'own' or a color for a close crop, shoe, sole }, or uniform: a color for shirt, trousers and black boots.
// renderer: only for the one with hives. shared: pictures used by everyone in the room, so each is kept once.
export function makePerson(scene, D, who, renderer = null, shared = {}) {
  const spot = new THREE.Group(); spot.name = who.name; scene.add(spot);
  const cas = createCasualty({ scene: spot, pad: null }, {}); cas.mesh.material.dispose(); cas.mesh.material = new THREE.MeshBasicMaterial({ visible: false }); cas.mesh.castShadow = cas.mesh.receiveShadow = false;
  const names = cas.meta.bones.map((b) => b.name), rest = Object.fromEntries(cas.meta.bones.map((b) => [b.name, b.head])), meshes = {}, look = newLook(), line = { value: -9 };
  if (D.patient.bones.join() !== names.join()) throw new Error('medical lane: the patient file has a different skeleton');
  const add = (name, g, m, o = {}) => { const s = new THREE.SkinnedMesh(g, m); s.name = `${who.name}_${name}`; s.castShadow = s.receiveShadow = true; s.frustumCulled = false; Object.assign(s, o); cas.mesh.parent.add(s); s.bind(cas.mesh.skeleton, cas.mesh.bindMatrix); meshes[name] = s; return s; };
  const tex = (k) => { if (shared[k]) return shared[k]; if (!D.img[k]) throw new Error(`medical lane: the picture ${k} is missing`); const t = new THREE.Texture(D.img[k]); t.colorSpace = k === 'bootN' || k === 'suitN' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return (shared[k] = t); };
  const dom = (p, i) => { let b = 0, w = -1; for (let q = 0; q < 4; q++) if (p.sw[i * 4 + q] > w) { w = p.sw[i * 4 + q]; b = p.si[i * 4 + q]; } return names[b]; };
  const only = (p, ok) => { const out = [], k = new Int8Array(p.pos.length / 3).fill(-1), yes = (i) => (k[i] >= 0 ? k[i] : (k[i] = ok(i) ? 1 : 0)); for (let t = 0; t < p.idx.length; t += 3) if (yes(p.idx[t]) && yes(p.idx[t + 1]) && yes(p.idx[t + 2])) out.push(p.idx[t], p.idx[t + 1], p.idx[t + 2]); return out; };
  // How far each point of his chest moves with a breath: most over the front of the lower ribs, none at neck, back or hips.
  const chestY = (rest.spine_03[1] + rest.spine_02[1]) / 2, breathes = (g) => { const P = g.attributes.position, N = g.attributes.normal, b = new Float32Array(P.count); for (let i = 0; i < P.count; i++) b[i] = Math.exp(-(((P.getY(i) - chestY) / 0.155) ** 2)) * S(N.getZ(i), -0.35, 0.45) * S(-Math.abs(P.getX(i)), -0.23, -0.15); g.setAttribute('br', new THREE.BufferAttribute(b, 1)); return g; };

  const P = D.patient.parts, body = read(P.body), torso = plain(D.soldier.skin), boots = plain(D.soldier.boots), foot = boots.pos.reduce((m, v, i) => (i % 3 === 1 ? Math.min(m, v) : m), 9), ANKLE = foot + 0.105, SOCK = foot + 0.205, HEM = -0.055; // above HEM his thighs are not drawn: they are well inside the shorts
  const eyeG = shape(read(P.eyes)), eyeMid = [1, -1].map((s) => { const a = eyeG.attributes.position, m = V3(); let n = 0; for (let i = 0; i < a.count; i++) if (a.getX(i) * s > 0) { m.add(V3().fromBufferAttribute(a, i)); n++; } return m.multiplyScalar(1 / n); });
  // Eyelids: how far each point near an eye turns about the middle of that eye when he shuts them (the upper lid most, the lower a little).
  const lids = (g, k = 1) => { const a = g.attributes.position, L = new Float32Array(a.count * 4), v = V3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const e = eyeMid[v.x > 0 ? 0 : 1], d = v.clone().sub(e), up = Math.atan2(d.y, d.z) * 180 / Math.PI, r = d.length(); if (r > 0.034 || d.z < 0) continue; const w = up > 0 ? 0.62 * (1 - S(up, 18, 62)) : -0.16 * (1 - S(-up, 18, 55)); L.set([e.x, e.y, e.z, k * w * (1 - S(Math.abs(d.x), 0.009, 0.021)) * (1 - S(r, 0.019, 0.034))], i * 4); } g.setAttribute('lid', new THREE.BufferAttribute(L, 4)); return g; };
  const jaws = (g, W) => { const n = g.attributes.position.count, a = new Float32Array(n * 2); if (W) for (let i = 0; i < n; i++) { const w = W.get(i); if (w) a.set([w.jaw, w.inside], i * 2); } g.setAttribute('jaw', new THREE.BufferAttribute(a, 2)); return g; };
  const bodyG = shape(body, only(body, (i) => (who.uniform != null ? /head|neck|hand|thumb|index|middle|ring|pinky/.test(dom(body, i)) || (/lowerarm/.test(dom(body, i)) && Math.abs(body.pos[i * 3]) > Math.abs(rest.hand_l[0]) - 0.05) || body.pos[i * 3 + 1] > rest.neck_01[1] - 0.02 : !/foot|ball/.test(dom(body, i)) && body.pos[i * 3 + 1] > ANKLE - 0.01 && !(/thigh|pelvis/.test(dom(body, i)) && body.pos[i * 3 + 1] > HEM)))), torsoG = breathes(shape(torso, only(torso, (i) => /spine|clavicle/.test(dom(torso, i)) || (/upperarm/.test(dom(torso, i)) && torso.pos[i * 3 + 1] > 0.58)), -0.002));
  lids(bodyG); jaws(bodyG, jawWeights(shape(body), 0));
  const hives = renderer ? hivesPicture(renderer, [bodyG, torsoG]) : null, skin = tex('body'); let hair = null;
  if (who.hair === 'own') hair = add('hair', shape(read(P.hair)), new THREE.MeshStandardMaterial({ map: tex('hair'), color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true })); cropped(bodyG, shape(read(P.hair)));
  add('body', bodyG, skinMaterial(skin, who.skin, look, { hives: hives?.texture, eyes: eyeMid, face: true, scalp: hair ? 0x14110f : who.hair }));
  if (who.uniform != null) { // ambulance crew: duty shirt and trousers, black boots
    const cloth = (c) => { const m = clothMaterial(c, look, { sheen: 0.02 }); return m; }, whole = (g) => { g.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(-1), 1)); return g; };
    add('shirt', whole(shape(plain(D.soldier.shirt))), cloth(who.uniform)); add('trousers', whole(shape(plain(D.soldier.trousers))), cloth(who.trousers ?? who.uniform)); add('boots', shape(boots), new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.5, normalMap: tex('bootN'), side: THREE.DoubleSide }));
  } else {
    add('torso', torsoG, skinMaterial(skin, who.skin, look, { hives: hives?.texture, chest: true }));
    add('shirt', breathes(shape(read(P.shirt))), clothMaterial(who.shirt, look, { breath: true, line })); add('shorts', shape(eased(read(P.shorts)), undefined, 0.004), clothMaterial(who.shorts, look, { sheen: 0.05 }));
  }
  add('eyes', eyeG, new THREE.MeshPhysicalMaterial({ map: tex('eyes'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  add('brows', shape(read(P.brows)), new THREE.MeshStandardMaterial({ map: tex('brows'), color: who.brows ?? 0xffffff, transparent: true, depthWrite: false, roughness: 0.8 }), { castShadow: false });
  add('lashes', jaws(lids(shape(read(P.lashes)))), lidded(new THREE.MeshStandardMaterial({ map: tex('lashes'), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }), look), { castShadow: false });
  if (who.uniform == null) { // running shoes: the boot's lower part. Socks: his own ankle, a little thicker.
    add('shoes', shape(boots, only(boots, (i) => boots.pos[i * 3 + 1] < ANKLE + 0.03)), shoeMaterial({ shoe: 0x3a4048, trim: 0x9fb7c4, sole: 0xdedbd2, ...who }, tex('bootN'), foot));
    add('socks', shape(body, only(body, (i) => /calf|foot/.test(dom(body, i)) && body.pos[i * 3 + 1] < SOCK && body.pos[i * 3 + 1] > foot + 0.058 && (body.pos[i * 3 + 2] < 0.052 || body.pos[i * 3 + 1] > foot + 0.082)), 0.0032), new THREE.MeshStandardMaterial({ color: who.sock ?? 0x24262a, roughness: 0.96, side: THREE.DoubleSide }));
  }
  return { who, spot, cas, names, rest, meshes, look, line, eyeMid, dispose() { hives?.dispose(); } };
}
export { V3 };
