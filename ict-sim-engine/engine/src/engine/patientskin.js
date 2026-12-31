// patientskin.js — dresses the sick-call patient in a textured model baked by tools/bake_patient.py.
// Appearance only: hit testing, poses and grading still use the casualty rig underneath. The files are fetched from
// the app's own site; if his cannot be loaded the plain casualty stays on screen and a warning is logged. Her plain model is
// never shown (its painted-on uniform looks skin-tight): the player waits for her file instead (caseplayer.js, pkg.BODY).
import { THREE, GLSL_NOISE } from './render.js';
import { HUMAN_META } from '../assets/human.js';
import { fetchJson } from './download.js';

const MALE = 'assets/patient.json', FEMALE = 'assets/patient-f.json';
const files = new Map(); // one download for the whole session, shared by every case that uses it
function fetchPatient(url) {
  if (!files.has(url)) files.set(url, fetchJson(url).catch((e) => { files.delete(url); throw e; }));
  return files.get(url);
}

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
// How each patient looks (the case's scene.look). a, b and f share one model, c, d and e another: different skin, hair and shirt.
// Per part of the file: which texture (the PT shirt and shorts are plain cloth), a tint, and cut-out hair. Parts not listed here
// (the other hair styles) are not made.
const LOOK_A = {
  body: { map: 'body', color: 0xe9d3c2, roughness: 0.62 }, shirt: { color: 0x5b5e63, roughness: 0.92, double: true },
  shorts: { color: 0x202228, roughness: 0.92, double: true }, eyes: { map: 'eyes', roughness: 0.2 },
  hair: { map: 'hair', cutout: true }, brows: { map: 'brows', fade: true }, lashes: { map: 'lashes', cutout: true },
};
const LOOKS = {
  a: LOOK_A,
  b: { ...LOOK_A, body: { ...LOOK_A.body, color: 0x9d8069 }, shirt: { ...LOOK_A.shirt, color: 0x1c1d21 },
    hair: { crop: 0x120e0c }, brows: { ...LOOK_A.brows, color: 0x3a2e27 } },
  f: { ...LOOK_A, body: { ...LOOK_A.body, color: 0xd6b59c }, shirt: { ...LOOK_A.shirt, color: 0x1c1d21 }, hair: { crop: 0x33241a }, brows: { ...LOOK_A.brows, color: 0x5a4433 } },
};
const { hair: _short, ...HER } = LOOK_A;
const herLook = (skin, shirt, hair, color, brows, scalp) => ({ ...HER, body: { ...HER.body, color: skin }, shirt: { ...HER.shirt, color: shirt }, brows: { ...HER.brows, color: brows }, [hair]: { map: hair, cutout: true, color, scalp } });
Object.assign(LOOKS, {
  c: herLook(0xf0dccd, 0x5b5e63, 'ponytail', 0xffffff, 0x4a3022),
  d: herLook(0xa98a72, 0x1c1d21, 'short', 0x6a5f59, 0x1d1512, 0x120e0c),
  e: herLook(0xd9bfa6, 0x5b5e63, 'ponytail', 0x6b574a, 0x2a1c15),
});
const isHer = (who) => ['c', 'd', 'e'].includes(who), fileOf = (who) => (isHer(who) ? FEMALE : MALE);
export const lookFiles = (looks) => [...new Set(looks.map(fileOf))]; // the files these looks are made from
// The pictures inside a file, decoded once and shared by every scene that uses them.
const pictures = new Map(), images = new THREE.ImageLoader();
function picture(file, data, name) {
  const key = `${file}#${name}`;
  if (!pictures.has(key)) pictures.set(key, images.loadAsync(data.textures[name]).catch(() => { pictures.delete(key); throw new Error(`${key} is damaged`); }));
  return pictures.get(key);
}
// Get everything these looks need before the room is shown: the file, its skeleton and every picture. Rejects if any of it is
// missing or damaged (and forgets the file, so it can be fetched again), so a run never starts without its patient.
export const loadLooks = (looks) => Promise.all([...new Set(looks)].map(async (who) => {
  const file = fileOf(who), data = await fetchPatient(file);
  try {
    if (data.bones.join() !== HUMAN_META.bones.map((b) => b.name).join()) throw new Error(`${file}: a different skeleton`);
    await Promise.all(Object.values(LOOKS[who]).filter((look) => look.map).map((look) => picture(file, data, look.map)));
  } catch (e) { files.delete(file); throw e; }
}));

function material(look, map) {
  const m = new THREE.MeshStandardMaterial({ map, color: look.color ?? 0xffffff, roughness: look.roughness ?? 0.8 });
  if (look.double || look.cutout) m.side = THREE.DoubleSide;
  if (look.cutout) { m.alphaTest = 0.35; m.alphaToCoverage = true; }
  if (look.fade) { m.transparent = true; m.depthWrite = false; } // thin hairs lying on the skin: blended, not cut out
  return m;
}

// Close-cropped hair: instead of a hair mesh, the scalp under it is shaded. A head point is scalp when some part of the
// hair is closest to it; the shading fades out between scalp and skin points, which gives a soft hairline.
export function cropped(body, hair) {
  const h = hair.getAttribute('position'), b = body.getAttribute('position'), key = (i) => `${b.getX(i).toFixed(5)},${b.getY(i).toFixed(5)},${b.getZ(i).toFixed(5)}`;
  let low = Infinity; for (let i = 0; i < h.count; i++) low = Math.min(low, h.getY(i));
  const near = [], scalp = new Set(); for (let i = 0; i < b.count; i++) if (b.getY(i) > low - 0.02) near.push(i); // the head only
  for (let i = 0; i < h.count; i++) {
    let best = near[0], d = Infinity;
    for (const k of near) { const q = (b.getX(k) - h.getX(i)) ** 2 + (b.getY(k) - h.getY(i)) ** 2 + (b.getZ(k) - h.getZ(i)) ** 2; if (q < d) { d = q; best = k; } }
    scalp.add(key(best)); // by position, because points on a texture seam are stored twice
  }
  // Blend each head point with its neighbours a few times: fills gaps at the temples and evens out the hairline.
  let w = new Map(near.map((i) => [key(i), scalp.has(key(i)) ? 1 : 0])); const next = new Map([...w.keys()].map((k) => [k, new Set()])), idx = body.index.array;
  for (let t = 0; t < idx.length; t += 3) { const tri = [idx[t], idx[t + 1], idx[t + 2]].map(key); if (tri.every((k) => next.has(k))) tri.forEach((k) => tri.forEach((q) => q !== k && next.get(k).add(q))); }
  for (let pass = 0; pass < 3; pass++) w = new Map([...w].map(([k, v]) => { const n = [...next.get(k)]; return [k, n.length ? v * 0.4 + 0.6 * (n.reduce((a, q) => a + w.get(q), 0) / n.length) : v]; }));
  body.setAttribute('scalp', new THREE.Float32BufferAttribute(Array.from({ length: b.count }, (_, i) => w.get(key(i)) || 0), 1));
}
export function stubble(m, color) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHair = { value: new THREE.Color(color) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float scalp; varying float vScalp; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvScalp = scalp; vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vScalp; varying vec3 vRest; uniform vec3 uHair;\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat grain = vnoise(vRest * 900.0); diffuseColor.rgb = mix(diffuseColor.rgb, uHair, smoothstep(0.3, 0.7, vScalp + (grain - 0.5) * 0.25) * (0.8 + 0.2 * grain));');
  };
  return m;
}

// Trim a garment along a smooth line: pixels past the hem (`cut` > 0) are not drawn.
function hemmed(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float cut; varying float vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = cut;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCut > 0.0) discard;');
  };
  return m;
}

// Adds the textured meshes to `cas`, bound to its skeleton so they take the same pose. Returns { ready, dispose }.
// His plain model stands in until the textures load (or if they never do); this keeps its skin close to the same person's.
export const PLAIN_SKIN = { a: undefined, b: 0x85593f, f: 0xb98f74 }; // undefined = the model's own colour

// onReady(meshes by name) runs once, when the textured model is on.
export function dressPatient(cas, who = 'a', onReady) {
  const meshes = [];
  let gone = false;
  if (isHer(who)) cas.mesh.visible = false;
  const skin = { ready: false, dispose() { gone = true; meshes.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); }); cas.mesh.visible = true; } };
  fetchPatient(fileOf(who)).then((data) => {
    if (gone) return null;
    const bones = cas.mesh.skeleton.bones.map((b) => b.name).join();
    if (data.bones.join() !== bones) throw new Error('patient skeleton does not match the casualty');
    return Promise.all(Object.entries(LOOKS[who]).map(async ([name, look]) => {
      const p = data.parts[name], map = look.map ? new THREE.Texture(await picture(fileOf(who), data, look.map)) : null;
      if (map) { map.needsUpdate = true; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(p.pos)), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(p.uv)), 2));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(new Uint8Array(bytes(p.si))), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bytes(p.sw)), (v) => v / 255), 4));
      if (p.cut) geo.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(bytes(p.cut)), 1));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.idx)), 1));
      geo.computeVertexNormals();
      const m = material(look, map), mesh = new THREE.SkinnedMesh(geo, p.cut ? hemmed(m) : m);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = name;
      return mesh;
    }));
  }).then((made) => {
    if (!made) return;
    if (gone) return made.forEach((o) => { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); });
    const named = Object.fromEntries(made.map((o) => [o.name, o]));
    if (LOOKS[who].short) { cropped(named.body.geometry, named.short.geometry); stubble(named.body.material, LOOKS[who].short.scalp); } // dark scalp under short curls
    if (LOOKS[who].hair?.crop) { cropped(named.body.geometry, named.hair.geometry); stubble(named.body.material, LOOKS[who].hair.crop); named.hair.visible = false; }
    made.forEach((o) => { cas.mesh.parent.add(o); o.bind(cas.mesh.skeleton, cas.mesh.bindMatrix); meshes.push(o); });
    onReady?.(named); cas.mesh.visible = false; skin.ready = true;
  }).catch((e) => console.warn(`[patient] textured model not loaded${isHer(who) ? '' : ', showing the plain one'}:`, e.message || e));
  return skin;
}
