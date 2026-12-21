// patientskin.js — dresses the sick-call patient in the textured model baked by tools/bake_patient.py.
// Appearance only: hit testing, poses and grading still use the casualty rig underneath. The file is fetched from
// the app's own site; if it cannot be loaded the plain casualty stays on screen and a warning is logged.
import { THREE } from './render.js';

export const PATIENT_URL = 'assets/patient.json';
let file = null; // one download for the whole session, shared by every case that uses it
const fetchPatient = () => file || (file = fetch(PATIENT_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { file = null; throw e; }));

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
// Per part: which texture (the PT shirt and shorts are plain cloth), a tint, and cut-out hair.
const LOOK = {
  body: { map: 'body', color: 0xe9d3c2, roughness: 0.62 }, shirt: { color: 0x5b5e63, roughness: 0.92, double: true },
  shorts: { color: 0x202228, roughness: 0.92, double: true }, eyes: { map: 'eyes', roughness: 0.2 },
  hair: { map: 'hair', cutout: true }, brows: { map: 'brows', cutout: true }, lashes: { map: 'lashes', cutout: true },
};

function material(look, map) {
  const m = new THREE.MeshStandardMaterial({ map, color: look.color ?? 0xffffff, roughness: look.roughness ?? 0.8 });
  if (look.double || look.cutout) m.side = THREE.DoubleSide;
  if (look.cutout) { m.alphaTest = 0.35; m.alphaToCoverage = true; }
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
export function dressPatient(cas) {
  const meshes = [];
  let gone = false;
  const skin = { ready: false, dispose() { gone = true; meshes.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); }); cas.mesh.visible = true; } };
  fetchPatient().then((data) => {
    if (gone) return null;
    const bones = cas.mesh.skeleton.bones.map((b) => b.name).join();
    if (data.bones.join() !== bones) throw new Error('patient skeleton does not match the casualty');
    const loader = new THREE.TextureLoader();
    return Promise.all(Object.entries(data.parts).map(async ([name, p]) => {
      const look = LOOK[name], map = look.map ? await loader.loadAsync(data.textures[look.map]) : null;
      if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(p.pos)), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(p.uv)), 2));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(new Uint8Array(bytes(p.si))), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bytes(p.sw)), (v) => v / 255), 4));
      if (p.cut) geo.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(bytes(p.cut)), 1));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(p.idx)), 1));
      geo.computeVertexNormals();
      const m = material(look, map), mesh = new THREE.SkinnedMesh(geo, p.cut ? hemmed(m) : m);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      return mesh;
    }));
  }).then((made) => {
    if (!made) return;
    if (gone) return made.forEach((o) => { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); });
    made.forEach((o) => { cas.mesh.parent.add(o); o.bind(cas.mesh.skeleton, cas.mesh.bindMatrix); meshes.push(o); });
    cas.mesh.visible = false; skin.ready = true;
  }).catch((e) => console.warn('[patient] textured model not loaded, showing the plain one:', e.message || e));
  return skin;
}
