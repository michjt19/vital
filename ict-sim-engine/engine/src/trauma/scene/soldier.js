// soldier.js — trauma lane scene: a Soldier in uniform on the shared casualty skeleton (engine/casualty.js). Body and clothes are
// CC0 MakeHuman assets fitted by tools/fit_soldier.mjs; gear is built in gear.js. Everything here is tied to his bones, so it
// follows any pose. Used for the casualty and, arms only, for the medic.
import { THREE } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { T, V3, TEAR, fabric, lit, litKey, smooth, withLight } from './cloth.js';
import * as TX from './textures.js';

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const decode = (p) => ({ pos: [...new Float32Array(bytes(p.pos))], uv: [...new Float32Array(bytes(p.uv))], si: [...new Uint8Array(bytes(p.si))], sw: [...new Uint8Array(bytes(p.sw))].map((v) => v / 255), idx: [...new Uint16Array(bytes(p.idx))] });
const f32 = (a, n) => new THREE.Float32BufferAttribute(a, n);
function geometry(p) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', f32(p.pos, 3)); g.setAttribute('uv', f32(p.uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(p.si, 4)); g.setAttribute('skinWeight', f32(p.sw, 4)); for (const k of ['cut', 'zone']) if (p[k]) g.setAttribute(k, f32(p[k], 1));
  g.setIndex(p.idx); return smooth(g);
}
// Split every triangle in four (more points for folds); keeps skin weights.
function subdivide(p) {
  const pos = [...p.pos], uv = [...p.uv], si = [...p.si], sw = [...p.sw], idx = [], made = new Map(); let c = p.pos.length / 3;
  const mid = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (made.has(k)) return made.get(k);
    for (let q = 0; q < 3; q++) pos.push((pos[a * 3 + q] + pos[b * 3 + q]) / 2); for (let q = 0; q < 2; q++) uv.push((uv[a * 2 + q] + uv[b * 2 + q]) / 2);
    const w = {}; for (const i of [a, b]) for (let q = 0; q < 4; q++) w[si[i * 4 + q]] = (w[si[i * 4 + q]] || 0) + sw[i * 4 + q] / 2;
    const s = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = s.reduce((x, y) => x + y[1], 0); for (let q = 0; q < 4; q++) { si.push(s[q] ? +s[q][0] : 0); sw.push(s[q] ? s[q][1] / sum : 0); }
    made.set(k, c); return c++;
  };
  for (let t = 0; t < p.idx.length; t += 3) { const [a, b, d] = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], x = mid(a, b), y = mid(b, d), z = mid(d, a); idx.push(a, x, z, x, b, y, z, y, d, x, y, z); }
  return { pos, uv, si, sw, idx };
}
// Push points out along their normals.
function puff(p, f) { const g = new THREE.BufferGeometry(); g.setAttribute('position', f32(p.pos, 3)); g.setIndex(p.idx); smooth(g); const N = g.attributes.normal.array; for (let i = 0; i < p.pos.length / 3; i++) { const d = f([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], i); for (let a = 0; a < 3; a++) p.pos[i * 3 + a] += N[i * 3 + a] * d; } return p; }

// Marks on his skin, in the body's own rest space: two bullet holes, the forearm cut, the knee scrape. blood: how much is smeared round each (0 to 1).
export const MARKS = { at: { value: Array.from({ length: 4 }, () => V3(9, 9, 9)) }, blood: { value: [1, 1, 1, 1] }, dir: { value: V3(0, 1, 0) } };
export const TONE = { value: new THREE.Vector2(0, 0) }; // pale, blue (0 to 1)
// clean: hands without field dirt on them (the medical lane's medic).
function skinMaterial(tex, rest, { torso = false, whose, clean = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, color: 0xd2c6bd, roughness: 0.56, envMapIntensity: 0.35 }), o = { moves: true, breath: torso, whose }, n = (v) => v.toFixed(3);
  m.onBeforeCompile = (sh) => {
    lit(sh, o); Object.assign(sh.uniforms, { uCamo: { value: T.camo }, uM: MARKS.at, uMB: MARKS.blood, uMD: MARKS.dir, uTone: TONE, uTs: TEAR.sleeve, uTk: TEAR.knee, uTi: TEAR.shin });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;${torso ? ' attribute float zone; varying float vZone;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvR = position;${torso ? ' vZone = zone;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; ${torso ? 'varying float vZone;' : ''} uniform sampler2D uCamo; uniform vec3 uM[4]; uniform float uMB[4]; uniform vec3 uMD; uniform vec2 uTone; uniform vec4 uTs, uTk, uTi; float gS = 0.0;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${torso ? 'if (vZone > 0.5 && length(vR - (vZone < 1.5 ? uM[2] : uM[3])) > 0.060 + 1.2 * (vZone < 1.5 ? uTs.w : uTk.w) && (uTi.w <= 0.0 || length(vR - uTi.xyz) > 0.02 + 1.7 * uTi.w)) discard; // arm and knee: only round the marks, so nothing pokes through the cloth elsewhere' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ float a = texture2D(uCamo, vR.xy * 2.1 + vR.z * 0.9).a, b = texture2D(uCamo, vR.xy * 11.0 + vR.z * 5.0).a, c = texture2D(uCamo, vR.xy * 40.0 + vR.z * 21.0).a;
${torso ? 'float g = smoothstep(0.62, 0.80, a * 0.6 + b * 0.4) * 0.35;' : `float jaw = smoothstep(${n(rest.head[1] + 0.055)}, ${n(rest.head[1] + 0.015)}, vR.y) * smoothstep(${n(rest.neck_01[1] - 0.01)}, ${n(rest.neck_01[1] + 0.045)}, vR.y) * smoothstep(0.02, 0.07, vR.z);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.075, 0.06), jaw * 0.34 * smoothstep(0.3, 0.7, c)); float g = smoothstep(0.50, 0.72, a * 0.65 + b * 0.35);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.07, 0.045), smoothstep(0.72, 0.84, b * 0.5 + c * 0.5) * 0.5);`}
 ${torso ? 'diffuseColor.rgb *= 0.80;' : ''} float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(grey), diffuseColor.rgb, 0.74 - 0.30 * uTone.x) * vec3(0.98, 0.98, 1.0);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.86, 1.06), uTone.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.06, 0.04), g * 0.58);
${torso ? ` for (int i = 0; i < 2; i++) { vec3 q = vR - uM[i]; float d = length(q), w = d + (c - 0.5) * 0.0022; // bullet hole: dark centre, abraded rim, blood smeared round it and running down his side
  float run = length(vec2(length(q.xy) * 0.9, max(q.z, 0.0) * 1.6 + min(q.z, 0.0) * 0.45)); float sm = smoothstep(0.075, 0.018, run + (b - 0.5) * 0.060) * uMB[i];
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.006, 0.005), sm * 0.92); gS += sm * 0.30; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.030, 0.026), smoothstep(0.0105, 0.0060, w) * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.001, 0.001), smoothstep(0.0052, 0.0036, w)); }
 { vec3 q = vR - uM[2]; float l = dot(q, uMD), d = length(q - uMD * l); float cut = smoothstep(0.0032, 0.0014, d + (c - 0.5) * 0.003) * smoothstep(0.031, 0.026, abs(l)); float sm = smoothstep(0.034, 0.006, length(q) + (b - 0.5) * 0.030) * uMB[2]; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.008, 0.007), sm * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.003, 0.003), cut); }
 { float d = length(vR - uM[3]) + (b - 0.5) * 0.022, s = smoothstep(0.032, 0.014, d); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.20, 0.045, 0.040), vec3(0.13, 0.075, 0.10), smoothstep(0.35, 0.65, c)), s * 0.72); }` : ''}
 gS += (1.0 - g) * smoothstep(0.45, 0.65, b) * 0.20; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - gS, 0.24, 1.0);');
  };
  if (clean) { const made = m.onBeforeCompile; m.onBeforeCompile = (sh) => { made(sh); sh.fragmentShader = sh.fragmentShader.replace('g * 0.58', '0.0').replace('smoothstep(0.72, 0.84, b * 0.5 + c * 0.5) * 0.5', '0.0'); }; }
  m.customProgramCacheKey = () => 'skin' + torso + (clean ? 'clean' : '') + litKey(o); return m;
}

export { TEAR };
// D: the loaded files (assets.js). opts.medic: arms and hands only.
export function makeSoldier(R, D, { medic = false, clean = false } = {}) {
  const cas = createCasualty(R, {}), whose = medic ? 'me' : 'him'; cas.mesh.material = new THREE.MeshBasicMaterial({ visible: false }); cas.mesh.castShadow = false; // not drawn, but what is fixed to his bones still is
 
  const names = cas.meta.bones.map((b) => b.name), rest = Object.fromEntries(cas.meta.bones.map((b) => [b.name, b.head])), bind = cas.mesh.bindMatrix, meshes = {};
  // Extra bones for gear that comes off: each starts exactly on its parent, then moves on its own.
  const own = cas.mesh.skeleton, PIECES = medic ? {} : { front: 'spine_03', back: 'spine_03', sideL: 'spine_02', sideR: 'spine_02' }, pieces = {}, bones = [...own.bones], inv = own.boneInverses.map((m) => m.clone());
  for (const [k, p] of Object.entries(PIECES)) { const b = new THREE.Bone(); b.name = 'gear_' + k; cas.bones[p].add(b); pieces[k] = b; bones.push(b); inv.push(own.boneInverses[names.indexOf(p)].clone()); }
  const skel = new THREE.Skeleton(bones, inv), boneNo = (n) => { const i = typeof n === 'number' ? n : bones.findIndex((b) => b.name === n); if (i < 0) throw new Error(`lane scene: no bone ${n}`); return i; };
  const hold = (name, g, mat) => { if (meshes[name]) throw new Error(`lane scene: two parts named ${name}`); const m = new THREE.SkinnedMesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cas.mesh.parent.add(m); m.bind(skel, bind); meshes[name] = m; return m; };
  // Ties a shape to his bones. weights(point, i) gives [[bone, share], …]. inRest: built in rest space; otherwise built around him as he lies
  // now, and worked back to rest space bone by bone, so it is exactly where it was built until he moves.
  function addSkinned(name, g, mat, weights, inRest = false) {
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = V3(), q = V3(), M = new THREE.Matrix4(), one = new THREE.Matrix4(), M3 = new THREE.Matrix3();
    cas.root.updateMatrixWorld(true);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i); const w = weights(v, i); M.elements.fill(0);
      w.forEach(([b, k], c) => { const j = boneNo(b); si[i * 4 + c] = j; sw[i * 4 + c] = k; if (!inRest) { one.multiplyMatrices(bones[j].matrixWorld, inv[j]).multiply(bind); for (let e = 0; e < 16; e++) M.elements[e] += one.elements[e] * k; } });
      if (inRest) continue;
      M.invert(); v.applyMatrix4(M); P.setXYZ(i, v.x, v.y, v.z); q.fromBufferAttribute(N, i).applyMatrix3(M3.setFromMatrix4(M)).normalize(); N.setXYZ(i, q.x, q.y, q.z);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return hold(name, g, mat);
  }

  const parts = D.patient.parts, body = decode(parts.body), dom = (i) => { let b = 0, w = -1; for (let q = 0; q < 4; q++) if (body.sw[i * 4 + q] > w) { w = body.sw[i * 4 + q]; b = body.si[i * 4 + q]; } return names[b]; };
  const alongForearm = (i, s) => { const e = rest['lowerarm_' + s], h = rest['hand_' + s], d = h.map((v, a) => v - e[a]); return d.reduce((a, v, k) => a + (body.pos[i * 3 + k] - e[k]) * v, 0) / d.reduce((a, v) => a + v * v, 0); };
  const bare = (i) => { const n = dom(i); if (/hand|thumb|index|middle|ring|pinky/.test(n)) return true; if (/lowerarm/.test(n)) return alongForearm(i, n.slice(-1)) > (medic ? 0.72 : 0.86); if (medic) return false; return /head|neck/.test(n) || (/clavicle|spine_03/.test(n) && body.pos[i * 3 + 1] > rest.neck_01[1] - 0.015); };
  const pick = (ok) => { const out = []; for (let t = 0; t < body.idx.length; t += 3) { const q = [body.idx[t], body.idx[t + 1], body.idx[t + 2]]; if (q.every(ok)) out.push(...q); } return out; };
  const tex = (name, color) => { const t = new THREE.Texture(D.img[name]); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  // How far each point of the chest wall moves with a breath: most over the front of the lower ribs, none at neck, back or hips.
  const chestY = (rest.spine_03[1] + rest.spine_02[1]) / 2, midZ = rest.spine_02[2], breathes = (g) => { const P = g.attributes.position, N = g.attributes.normal, b = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = Math.abs(P.getX(i)); b[i] = Math.exp(-(((y - chestY) / 0.155) ** 2)) * TX.ss(-0.35, 0.45, N.getZ(i)) * TX.ss(0.23, 0.15, x); } g.setAttribute('br', new THREE.BufferAttribute(b, 1)); return g; };

  const skinTex = tex('body', true);
  hold('body', geometry({ ...body, idx: pick(bare) }), skinMaterial(skinTex, rest, { whose, clean }));
  if (!medic) {
    // Skin under the clothes: drawn only once they are opened, and drawn in 2 mm so it never shows through them.
    const under = puff({ ...D.soldier.skin, pos: [...D.soldier.skin.pos] }, () => -0.002);
    { const top = (i) => { let b = 0, w = -1; for (let q = 0; q < 4; q++) if (under.sw[i * 4 + q] > w) { w = under.sw[i * 4 + q]; b = under.si[i * 4 + q]; } return names[b]; }; under.zone = Array.from({ length: under.pos.length / 3 }, (_, i) => (/lowerarm/.test(top(i)) ? 1 : /thigh|calf/.test(top(i)) ? 2 : 0)); }
    hold('skin', breathes(geometry(under)), skinMaterial(skinTex, rest, { torso: true }));
    const plain = (o) => withLight(new THREE.MeshStandardMaterial({ envMapIntensity: 0.5, ...o }), { moves: true });
    hold('eyes', geometry(decode(parts.eyes)), plain({ map: tex('eyes', true), roughness: 0.10 }));
    hold('brows', geometry(decode(parts.brows)), plain({ map: tex('brows', true), transparent: true, depthWrite: false, color: 0x6a5648 }));
    hold('lashes', geometry(decode(parts.lashes)), plain({ map: tex('lashes', true), alphaTest: 0.35, side: THREE.DoubleSide })).castShadow = false;
  }
  // uniform: broad folds pushed into the cloth, fine ones from the surface picture; trousers bloused into the boots
  const suitN = tex('suitN'), suitAO = tex('suitAO'), fold = (x, y, z, s) => TX.fbm(x * s, y * s + z * s * 0.7, 64, 64, 7, 3) - 0.5, foot = Math.min(...D.soldier.boots.pos.filter((_, i) => i % 3 === 1)), HEM = foot + 0.205;
  const shirt = puff(subdivide(D.soldier.shirt), (q) => 0.005 + fold(q[0], q[1] * 2.2, q[2], 0.16) * 0.022), ys = D.soldier.shirt.pos.filter((_, i) => i % 3 === 1);
  if (medic) { const arm = (i) => { let w = 0; for (let q = 0; q < 4; q++) if (/upperarm|lowerarm|hand/.test(names[shirt.si[i * 4 + q]])) w += shirt.sw[i * 4 + q]; return w > 0.55; }, id = []; for (let t = 0; t < shirt.idx.length; t += 3) if ([0, 1, 2].every((k) => arm(shirt.idx[t + k]))) id.push(shirt.idx[t], shirt.idx[t + 1], shirt.idx[t + 2]); shirt.idx = id; }
  const cloth = { moves: true, ref: 'attr', whose: medic ? 'me' : undefined };
  hold('shirt', breathes(geometry(shirt)), fabric({ ...cloth, normalMap: suitN, aoMap: suitAO, normalScale: 1.25, mudTop: 0.22, breath: true, cut: medic ? '' : 'shirt', torso: new THREE.Vector4(Math.min(...ys), rest.neck_01[1] - 0.02, midZ, Math.abs(rest.upperarm_l[0]) + 0.012) }));
  if (!medic) {
    const legs = puff(subdivide(D.soldier.trousers), (q) => { const h = q[1] - HEM; return 0.006 + fold(q[0], q[1] * 2.0, q[2], 0.15) * 0.030 + (h > -0.01 && h < 0.14 ? 0.022 * Math.sin(Math.PI * Math.min(1, (h + 0.01) / 0.14)) : 0); });
    legs.cut = Array.from({ length: legs.pos.length / 3 }, (_, i) => HEM - legs.pos[i * 3 + 1]);
    hold('trousers', geometry(legs), fabric({ ...cloth, normalMap: suitN, normalScale: 0.9, mudTop: 0.30, grime: 0.05, cut: 'boot' }));
    hold('boots', geometry(D.soldier.boots), fabric({ ...cloth, camo: false, color: 0x7a6a50, weave: 'nylon', wscale: 7, normalMap: tex('bootN'), normalScale: 1, mudTop: 0.3, grime: 0.12 }));
    const shaft = puff({ ...body, pos: [...body.pos] }, () => 0.011); shaft.idx = pick((i) => /calf|foot/.test(dom(i)) && body.pos[i * 3 + 1] > foot + 0.075 && body.pos[i * 3 + 1] < foot + 0.30);
    hold('shaft', geometry(shaft), fabric({ ...cloth, camo: false, color: 0x6f6049, weave: 'nylon', wscale: 7, mudTop: 0.3, grime: 0.1 }));
  }
  return { cas, meshes, rest, names, pieces, addSkinned, medic };
}

// Remembers where every point is right now, as "how he lay flat": mud, grime and blood are placed by it from then on.
export function setReference(s) {
  s.cas.root.updateMatrixWorld(true); const v = V3();
  for (const m of Object.values(s.meshes)) { const P = m.geometry.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld).toArray(a, i * 3); } m.geometry.setAttribute('refp', new THREE.BufferAttribute(a, 3)); }
}
