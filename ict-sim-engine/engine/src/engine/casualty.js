// casualty.js — rigged human casualty (MakeHuman CC0 mesh + game_engine skeleton).
// Visual: GPU-skinned mesh with skin / PT-uniform / hair / eye shading and effect uniforms (wound, blood, pallor, wet prep, puncture).
// Validation: a CPU-skinned static collider + landmark queries, so hit math always matches what the learner sees.
import { THREE, GLSL_NOISE } from './render.js';
import { HUMAN_META, HUMAN_BUF } from '../assets/human.js';

let DEC = null;
function decode() {
  if (DEC) return DEC;
  const buf = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const f16 = (b) => Float32Array.from(new Int16Array(buf(b)), (x) => x / 10000);
  DEC = { pos: new Float32Array(buf(HUMAN_BUF.pos)), idx: new Uint16Array(buf(HUMAN_BUF.idx)), si: new Uint8Array(buf(HUMAN_BUF.si)), sw: new Uint8Array(buf(HUMAN_BUF.sw)), mask: new Uint8Array(buf(HUMAN_BUF.mask)), fs: f16(HUMAN_BUF.fs), fp: f16(HUMAN_BUF.fp), fh: f16(HUMAN_BUF.fh) };
  return DEC;
}
export { decode as decodeHuman }; // shared with hands.js (rescuer hands cut from the same mesh)
export const BONE_PART = (name) => (/upperarm|clavicle/.test(name) ? 'arm' : /lowerarm/.test(name) ? 'forearm' : /hand|thumb|index|middle|ring|pinky/.test(name) ? 'hand'
  : /thigh/.test(name) ? 'thigh' : /calf/.test(name) ? 'leg' : /foot|ball/.test(name) ? 'foot' : /head|neck/.test(name) ? 'head' : 'torso');

function casualtyMaterial(u, opts) {
  const m = new THREE.MeshPhysicalMaterial({ color: opts.skin ?? 0xb98466, roughness: 0.52, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9a3b2a), clearcoat: 0.04, clearcoatRoughness: 0.7 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mask; attribute float fs; attribute float fp; attribute float fh;\nvarying float vMask; varying float vFS; varying float vFP; varying float vFH;\nvarying vec3 vWPos;\nuniform float uShirt; uniform float uShorts;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = mask; vFS = fs; vFP = fp; vFH = fh;\ntransformed += objectNormal * (smoothstep(-0.004, 0.004, fs) * uShirt * 0.0042 + smoothstep(-0.004, 0.004, fp) * uShorts * 0.0055);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // skinned: worldpos must include skinning -> use worldpos chunk output when available
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vMask; varying float vFS; varying float vFP; varying float vFH; varying vec3 vWPos;
uniform vec3 uWound; uniform float uWoundOn; uniform float uBlood; uniform vec3 uAbr; uniform float uAbrOn;
uniform vec3 uNipR; uniform vec3 uNipL; uniform float uNipOn; uniform float uPallor; uniform float uPallorX; uniform vec3 uWet; uniform float uWetOn; uniform vec3 uSeat; uniform float uSeatOn;
uniform vec3 uCut; uniform float uCutR; uniform vec3 uCut2; uniform float uCutR2; uniform float uShirt; uniform float uShorts;
float gWet = 0.0; float gRough = -1.0; float gSheen = 1.0;
${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 col = diffuseColor.rgb;
  float n = vnoise(vWPos*110.0)*0.5 + vnoise(vWPos*28.0)*0.5;
  float m = vMask;
  bool cut = (uCutR > 0.0 && length(vWPos - uCut) < uCutR + (n-0.5)*0.012) || (uCutR2 > 0.0 && length(vWPos - uCut2) < uCutR2 + (n-0.5)*0.012);
  float edge = (n - 0.5) * 0.004;
  bool inShorts = uShorts > 0.5 && vFP + edge > 0.0, inShirt = uShirt > 0.5 && vFS + edge > 0.0 && !cut && !inShorts;
  if (m > 3.5) {} else if (inShirt) {           // PT shirt (black moisture-wicking)
    float weave = vnoise(vec3(vWPos.x*900.0, vWPos.y*900.0, vWPos.z*900.0));
    col = vec3(0.052,0.055,0.06) * (0.85 + 0.3*weave) + vec3(0.02)*n; gRough = 0.82; gSheen = 0.0;
  } else if (inShorts) {            // PT shorts (black nylon)
    col = vec3(0.04,0.042,0.046) * (0.9 + 0.25*n); gRough = 0.5; gSheen = 0.0;
  } else if (vFH + edge > 0.0) {                             // high-and-tight
    float stub = vnoise(vWPos*1400.0);
    col = mix(col*0.55, vec3(0.09,0.07,0.055), 0.75) * (0.75 + 0.5*stub); gRough = 0.95; gSheen = 0.0;
  }
  if (m > 3.5) {                                                 // eyes
    vec3 sclera = vec3(0.86,0.83,0.8), iris = vec3(0.24,0.15,0.08), pupil = vec3(0.02);
    col = m < 4.5 ? sclera : m < 5.5 ? mix(sclera, iris, clamp((m-4.0),0.0,1.0)) : mix(iris, pupil, clamp(m-5.0,0.0,1.0)); gRough = 0.08; gSheen = 0.0;
  } else if (!inShirt && !inShorts && !(vFH + edge > 0.0)) {     // skin
    col *= 0.9 + 0.16*n;
    col = mix(col, col*vec3(1.05,0.86,0.86), smoothstep(0.55,0.9,vnoise(vWPos*14.0))*0.25);
    if (uNipOn > 0.5) { // areolae (chest landmark for the nipple line); only shown when a package places them
      float dn = min(length(vWPos - uNipR), length(vWPos - uNipL));
      col = mix(col, col * vec3(0.66, 0.5, 0.47), (1.0 - smoothstep(0.0095, 0.0125, dn + (n - 0.5) * 0.002)) * 0.85);
      col = mix(col, col * vec3(0.55, 0.4, 0.38), 1.0 - smoothstep(0.0028, 0.0042, dn)); }
    if (uPallor > 0.0) { float d = smoothstep(uPallorX + 0.03, uPallorX + 0.12, vWPos.x) * uPallor; col = mix(col, col*vec3(0.84,0.85,0.95) + vec3(0.02,0.02,0.05)*vnoise(vWPos*60.0), d*0.7); }
    if (uWetOn > 0.0) { float w = uWetOn * (1.0 - smoothstep(0.022, 0.036, length(vWPos - uWet) + (n-0.5)*0.008)); gWet = max(gWet, w); col = mix(col, col*vec3(0.92,0.88,0.86), w); }
    if (uSeatOn > 0.0) col = mix(col, vec3(0.42,0.08,0.07), uSeatOn*(1.0-smoothstep(0.0025,0.005,length(vWPos-uSeat))));
    if (uAbrOn > 0.0) { vec3 da = vWPos - uAbr; float am = 1.0 - smoothstep(0.016, 0.032, length(vec3(da.x*0.7, da.y, da.z)) + n*0.01);
      float st = vnoise(vec3(vWPos.x*30.0, vWPos.y*420.0, vWPos.z*420.0)); col = mix(col, mix(vec3(0.72,0.33,0.26), vec3(0.5,0.1,0.08), st), am*0.85*uAbrOn); }
  }
  if (uWoundOn > 0.0 && m < 0.5 && !inShorts && !inShirt) {
    vec3 dw = vWPos - uWound; float dW = length(vec3(dw.x*0.75, dw.y, dw.z*1.7));
    float core = 1.0 - smoothstep(0.006, 0.011, dW + (n-0.5)*0.004), rim = 1.0 - smoothstep(0.011, 0.021, dW + (n-0.5)*0.006), bruise = 1.0 - smoothstep(0.02, 0.05, dW);
    col = mix(col, col*vec3(0.74,0.56,0.62), bruise*0.55); col = mix(col, vec3(0.5,0.07,0.05), rim); col = mix(col, vec3(0.14,0.01,0.012), core);
    float drop = uWound.y - vWPos.y, w = 0.010 + 0.03*uBlood + 0.012*vnoise(vWPos*55.0);
    // Run-off follows gravity down the same limb only (|dz| gate), breaking into irregular rivulets as it runs.
    float riv = smoothstep(0.38, 0.62, vnoise(vec3(vWPos.x*150.0, vWPos.y*6.0, vWPos.z*30.0)));
    float streak = (1.0 - smoothstep(w*0.6, w, abs(dw.x + 0.008*sin(vWPos.y*90.0 + vWPos.z*40.0)))) * step(-0.02, drop) * (1.0 - smoothstep(uBlood*0.12, uBlood*0.12 + 0.012, drop))
                 * mix(1.0, riv, smoothstep(0.004, 0.03, drop)) * (1.0 - smoothstep(0.075, 0.105, abs(dw.z)));
    float smear = (1.0 - smoothstep(0.012 + 0.032*uBlood, 0.018 + 0.036*uBlood, length(dw.xz*vec2(0.8,1.0)) + (vnoise(vWPos*70.0)-0.5)*0.03 + n*0.01)) * step(-0.03, dw.y);
    float bw = max(streak, smear) * step(0.001, uBlood); gWet = max(gWet, bw); col = mix(col, mix(vec3(0.34,0.015,0.02), vec3(0.2,0.008,0.012), smoothstep(0.0, 0.04, drop)), bw*0.94);
  }
  diffuseColor.rgb = col;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gRough >= 0.0) roughnessFactor = gRough;\nroughnessFactor = mix(roughnessFactor, 0.1, gWet);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= gSheen;\n#endif\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= gSheen;\n#endif');
  };
  return m;
}

const R_MH = new THREE.Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1); // MakeHuman rest -> world (supine): (x,y,z) -> (-y, z, -x)

export function createCasualty(R, opts = {}) {
  const D = decode(), meta = HUMAN_META;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(D.pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(D.si), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(D.sw, (v) => v / 255), 4));
  geo.setAttribute('mask', new THREE.BufferAttribute(Float32Array.from(D.mask), 1));
  geo.setAttribute('fs', new THREE.BufferAttribute(D.fs, 1)); geo.setAttribute('fp', new THREE.BufferAttribute(D.fp, 1)); geo.setAttribute('fh', new THREE.BufferAttribute(D.fh, 1));
  geo.setIndex(new THREE.BufferAttribute(D.idx, 1)); geo.computeVertexNormals();
  const u = {
    uWound: { value: new THREE.Vector3(9, 9, 9) }, uWoundOn: { value: 0 }, uBlood: { value: 0 }, uAbr: { value: new THREE.Vector3(9, 9, 9) }, uAbrOn: { value: 0 },
    uNipR: { value: new THREE.Vector3(9, 9, 9) }, uNipL: { value: new THREE.Vector3(9, 9, 9) }, uNipOn: { value: 0 },
    uPallor: { value: 0 }, uPallorX: { value: 9 }, uWet: { value: new THREE.Vector3(9, 9, 9) }, uWetOn: { value: 0 }, uSeat: { value: new THREE.Vector3(9, 9, 9) }, uSeatOn: { value: 0 },
    uCut: { value: new THREE.Vector3(9, 9, 9) }, uCutR: { value: 0 }, uCut2: { value: new THREE.Vector3(9, 9, 9) }, uCutR2: { value: 0 }, uShirt: { value: opts.shirt === false ? 0 : 1 }, uShorts: { value: 1 },
  };
  const mesh = new THREE.SkinnedMesh(geo, casualtyMaterial(u, opts)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const bones = meta.bones.map((b) => { const bone = new THREE.Bone(); bone.name = b.name; return bone; });
  meta.bones.forEach((b, i) => { const p = b.parent >= 0 ? meta.bones[b.parent].head : [0, 0, 0]; bones[i].position.set(b.head[0] - p[0], b.head[1] - p[1], b.head[2] - p[2]); if (b.parent >= 0) bones[b.parent].add(bones[i]); });
  const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  mesh.add(bones[0]); mesh.bind(new THREE.Skeleton(bones));
  const root = new THREE.Group(); root.add(mesh); root.quaternion.setFromRotationMatrix(R_MH); R.scene.add(root);
  const dominant = new Uint8Array(D.si.length / 4); for (let i = 0; i < dominant.length; i++) dominant[i] = D.si[i * 4];

  const poses = meta.poses, Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
  const baseQ = {}; // current base pose (before procedural animation)
  function applyPose(name) { bones.forEach((b) => { const q = poses[name][b.name]; b.quaternion.set(...(q || [0, 0, 0, 1])); baseQ[b.name] = b.quaternion.clone(); }); }
  // Blend a subset of bones between two poses (e.g., right arm supine -> io_target)
  function blend(from, to, t, names) { names.forEach((n) => { Q.set(...(poses[from][n] || [0, 0, 0, 1])); Q2.set(...(poses[to][n] || [0, 0, 0, 1])); byName[n].quaternion.copy(Q).slerp(Q2, t); baseQ[n] = byName[n].quaternion.clone(); }); }
  applyPose(opts.pose || 'supine');

  // ---- placement: rest on the ground, anchor a joint at a world x/z ----
  const v = new THREE.Vector3();
  function vertexWorld(i, out = new THREE.Vector3()) { mesh.getVertexPosition(i, out); return out.applyMatrix4(mesh.matrixWorld); }
  function place() {
    root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    let minY = Infinity; const P = geo.attributes.position;
    for (let i = 0; i < P.count; i += 7) { vertexWorld(i, v); if (v.y < minY) minY = v.y; }
    const a = opts.anchor ? jointWorld(opts.anchor.bone) : new THREE.Vector3();
    root.position.set(opts.anchor ? opts.anchor.x - a.x : 0, -minY - 0.004, opts.anchor ? opts.anchor.z - a.z : 0);
    root.updateMatrixWorld(true);
    if (R.pad) { const hd = byName.head.getWorldPosition(new THREE.Vector3()), ft = byName.foot_l.getWorldPosition(new THREE.Vector3()), pv = byName.pelvis.getWorldPosition(new THREE.Vector3());
      R.pad.position.x = (hd.x + ft.x) / 2 - 0.05; R.pad.position.z = pv.z; }
  }
  function jointWorld(name) { root.updateMatrixWorld(true); return byName[name].getWorldPosition(new THREE.Vector3()); }
  place();

  // ---- collider (CPU-skinned static copy, world space) ----
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D.pos.length), 3)); cgeo.setIndex(geo.index);
  const collider = new THREE.Mesh(cgeo, new THREE.MeshBasicMaterial({ visible: false })); collider.matrixAutoUpdate = false;
  function bakeCollider() {
    root.updateMatrixWorld(true); const arr = cgeo.attributes.position.array, n = arr.length / 3;
    for (let i = 0; i < n; i++) { vertexWorld(i, v); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
    cgeo.attributes.position.needsUpdate = true; cgeo.computeBoundingSphere(); cgeo.computeBoundingBox();
  }
  bakeCollider();
  const raycaster = new THREE.Raycaster();
  function hit(sx, sy) {
    const r = R.canvas.getBoundingClientRect(); raycaster.setFromCamera(new THREE.Vector2(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1), R.camera);
    const h = raycaster.intersectObject(collider, false)[0]; if (!h) return null;
    const bone = meta.bones[dominant[h.face.a]].name;
    return { point: [h.point.x, h.point.y, h.point.z], part: BONE_PART(bone), bone, side: /_r$/.test(bone) ? 'r' : /_l$/.test(bone) ? 'l' : 'c' };
  }
  // Surface probe restricted to given bones; returns the skin point and its outward normal (for "90° to the chest wall").
  function probeN(origin, dir, bones = null) {
    const set = bones ? new Set(bones.map((nm) => meta.bones.findIndex((b) => b.name === nm))) : null;
    raycaster.set(new THREE.Vector3(...origin), new THREE.Vector3(...dir).normalize());
    const h = raycaster.intersectObject(collider, false).find((q) => !set || set.has(dominant[q.face.a])); if (!h) return null;
    const n = h.face.normal.clone().transformDirection(collider.matrixWorld); if (n.dot(raycaster.ray.direction) > 0) n.negate();
    return { point: [h.point.x, h.point.y, h.point.z], normal: [n.x, n.y, n.z] };
  }
  function probe(origin, dir) { raycaster.set(new THREE.Vector3(...origin), new THREE.Vector3(...dir).normalize()); const h = raycaster.intersectObject(collider, false)[0]; return h ? [h.point.x, h.point.y, h.point.z] : null; }
  // Polar cross-section around a limb axis at world x: radius per angle θ (θ from +y toward +z), rays cast outward from
  // inside the limb against the CPU-skinned collider, filtered to the limb's own bones. Used to fit bands to real skin.
  function section(x, yc, zc, n = 96, bones = null) {
    const set = bones ? new Set(bones.map((nm) => meta.bones.findIndex((b) => b.name === nm))) : null, o = new THREE.Vector3(x, yc, zc), out = new Array(n);
    const side = collider.material.side; collider.material.side = THREE.DoubleSide;
    for (let k = 0; k < n; k++) { const th = (k / n) * Math.PI * 2; raycaster.set(o, new THREE.Vector3(0, Math.cos(th), Math.sin(th)));
      const h = raycaster.intersectObject(collider, false).find((q) => !set || set.has(dominant[q.face.a])); out[k] = h ? h.distance : NaN; }
    collider.material.side = side;
    const ok = out.filter(Number.isFinite), mean = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 0.06;
    const f = out.map((v) => (Number.isFinite(v) ? v : mean));
    return f.map((v, k) => { const a = f[(k + n - 1) % n], b = f[(k + 1) % n]; return Math.max(Math.min(a, b), Math.min(Math.max(a, b), v)); }); // median-of-3
  }
  const landmark = (name) => { const p = vertexWorld(meta.landmarks[name]); return [p.x, p.y, p.z]; };
  const fromCollider = (i) => { const a = cgeo.attributes.position.array; return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; };
  // Cross-section profile of a limb along world x (for band fitting and validators)
  function limbProfile(boneNames, x0, x1, step = 0.004) {
    const set = new Set(boneNames.map((n) => meta.bones.findIndex((b) => b.name === n))), a = cgeo.attributes.position.array, n = a.length / 3;
    const bins = Math.ceil((x1 - x0) / step) + 1, S = Array.from({ length: bins }, () => ({ ymin: 9, ymax: -9, zmin: 9, zmax: -9, c: 0 }));
    for (let i = 0; i < n; i++) { if (!set.has(dominant[i])) continue; const x = a[i * 3]; if (x < x0 || x > x1) continue; const s = S[Math.round((x - x0) / step)]; const y = a[i * 3 + 1], z = a[i * 3 + 2]; s.ymin = Math.min(s.ymin, y); s.ymax = Math.max(s.ymax, y); s.zmin = Math.min(s.zmin, z); s.zmax = Math.max(s.zmax, z); s.c++; }
    // Mesh vertex spacing (~1–2 cm) is coarser than the bin step, so each sample takes min/max over a ±12 mm window
    // (a full vertex ring), then the extents are lightly smoothed. Deterministic for a given asset + pose.
    const W = Math.max(1, Math.round(0.012 / step)), out = [];
    for (let i = 0; i < bins; i++) { let ymin = 9, ymax = -9, zmin = 9, zmax = -9, c = 0;
      for (let j = Math.max(0, i - W); j <= Math.min(bins - 1, i + W); j++) { const b = S[j]; if (!b.c) continue; c += b.c; ymin = Math.min(ymin, b.ymin); ymax = Math.max(ymax, b.ymax); zmin = Math.min(zmin, b.zmin); zmax = Math.max(zmax, b.zmax); }
      if (c >= 12) out.push({ x: x0 + i * step, ymin, ymax, zmin, zmax }); }
    const sm = (k) => out.map((s, i) => { let acc = 0, w = 0; for (let j = -2; j <= 2; j++) { const t = out[i + j]; if (t) { acc += t[k]; w++; } } return acc / w; });
    const a1 = sm('ymin'), a2 = sm('ymax'), b1 = sm('zmin'), b2 = sm('zmax');
    return out.map((s, i) => ({ x: s.x, axisY: (a1[i] + a2[i]) / 2, ry: (a2[i] - a1[i]) / 2, zc: (b1[i] + b2[i]) / 2, rz: (b2[i] - b1[i]) / 2 }));
  }

  // ---- procedural life: breathing + micro-motion ----
  let t = 0;
  function animate(dt, { rate = 16, depth = 1 } = {}) {
    t += dt; const ph = Math.sin(t * Math.PI * 2 * (rate / 60));
    const a = 0.011 * depth * (0.5 + 0.5 * ph);
    Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a); byName.spine_02.quaternion.copy(baseQ.spine_02 || new THREE.Quaternion()).multiply(Q);
    Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -a * 0.9); byName.neck_01.quaternion.copy(baseQ.neck_01 || new THREE.Quaternion()).multiply(Q);
    Q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 0.31) * 0.004); byName.head.quaternion.copy(baseQ.head).multiply(Q);
  }

  return {
    root, mesh, uniforms: u, bones: byName, meta, collider, dominantBones: dominant, hit, probe, probeN, section, landmark, fromCollider, jointWorld, vertexWorld, limbProfile, bakeCollider, animate, applyPose, blend, place,
    dispose() { geo.dispose(); cgeo.dispose(); mesh.material.dispose(); mesh.skeleton?.dispose(); collider.material.dispose(); R.scene.remove(root); },
  };
}
