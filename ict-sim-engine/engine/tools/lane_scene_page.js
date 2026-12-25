// A page with only the trauma lane scene on it, for tools/bake_light.py and for taking test pictures. Not part of the app.
import { THREE } from '../src/engine/render.js';
import { createStage } from '../src/trauma/scene/stage.js';
import { loadLane } from '../src/trauma/scene/assets.js';
import { stillShapes, PROBES } from '../src/trauma/scene/light.js';
const Q = new URLSearchParams(location.search), baking = Q.has('bake'); window.__keepPicture = true;
const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192)); return btoa(s); };
function world(o) { // every point of a shape where it is now, and which way it faces
  const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), v = new THREE.Vector3(), w = new THREE.Vector3(), m = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < n; i++) { if (o.isSkinnedMesh) { o.getVertexPosition(i, v); w.fromBufferAttribute(P, i).addScaledVector(new THREE.Vector3().fromBufferAttribute(N, i), 0.01); o.applyBoneTransform(i, w); v.applyMatrix4(o.matrixWorld); w.applyMatrix4(o.matrixWorld).sub(v).normalize(); } else { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(N, i).applyMatrix3(m).normalize(); } v.toArray(p, i * 3); w.toArray(q, i * 3); }
  return { name: o.name, two: o.material.side === THREE.DoubleSide, p: b64(p), q: b64(q), idx: b64(Uint32Array.from(o.geometry.index ? o.geometry.index.array : { length: n }, (x, i) => (o.geometry.index ? x : i))) };
}
// What shades what. Clothes are not darkened by the armor over them, nor skin by clothes: both come off.
const GROUP = (n) => (n === 'skin' ? ['skin', 'skin head'] : n === 'shirt' ? ['cloth', 'cloth legs head'] : n === 'trousers' ? ['legs', 'legs head'] : /^aid_/.test(n) ? ['bag', 'bag'] : n === 'rifle' ? ['gun', 'gun'] : /^armor_/.test(n) ? ['armor', 'armor cloth legs head'] : /^(body|eyes|brows|lashes)$/.test(n) ? ['head', 'head cloth hat'] : /^(boots|shaft)$/.test(n) ? ['boots', 'boots'] : ['hat', 'hat head']);
(async () => {
  const stage = await createStage(document.querySelector('canvas'), await loadLane(Q.get('base') || 'assets/', { light: !baking }), { bare: baking, calm: true }), { him, med } = stage; stage.size(innerWidth, innerHeight); window.S = stage; window.THREE = THREE;
  window.shapes = () => { stage.place(0, 0); him.go('lying', 0); him.update(0); stage.scene.updateMatrixWorld(true); return { probes: PROBES, still: stillShapes(stage.scene).map((o) => ({ ...world(o), al: 0.16 })), movers: stage.movers().map((o) => { const [group, by] = GROUP(o.name); return { ...world(o), al: 0.16, group, by }; }) }; };
  window.look = (f) => { const r = new Function('S', 'him', 'med', 'V', f)(stage, him, med, (...a) => new THREE.Vector3(...a)); for (let i = 0; i < 40; i++) stage.step(0.05); return r ?? { tris: stage.renderer.info.render.triangles, calls: stage.renderer.info.render.calls, exposure: +stage.exposure().toFixed(2) }; };
  window.time = (n = 40) => { const gl = stage.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { stage.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(1); };
  stage.step(0); window.READY = true;
})().catch((e) => { window.ERR = String(e.stack || e); });
