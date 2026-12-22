// skinsheet.js — small things that lie on the patient's skin or shirt in a sick-call scene (a dressing, a cream, a compress).
// Visual only.
import { THREE } from './render.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Skin close to one spot, for laying small things on it: the triangles within `reach` of `at`, as a mesh rays can hit
// quickly. onSkin(p) drops a point onto that skin along the spot's own direction, or returns null past the edge.
export function localSkin(cas, bones, at, out, reach) {
  const own = new Set(cas.meta.bones.map((b, i) => (bones.includes(b.name) ? i : -1)).filter((i) => i >= 0)), idx = cas.idx, pos = [];
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]]; if (!tri.every((i) => own.has(cas.dominantBones[i]))) continue;
    const pts = tri.map((i) => V(...cas.fromCollider(i))); if (pts.some((q) => q.distanceTo(at) < reach)) pts.forEach((q) => pos.push(q.x, q.y, q.z));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
  return { drop(q) { ray.set(q.clone().addScaledVector(out, 0.08), out.clone().negate()); return ray.intersectObject(m, false)[0]?.point || null; }, dispose() { geo.dispose(); m.material.dispose(); } };
}

// A small sheet lying on the skin around `at`: w x h metres, raised by lift(s, t), coloured by color(s, t) → [r, g, b, a].
// s and t run -1..1 across the sheet. Past the edge of the limb the sheet stops at the last skin it found.
export function sheet(skin, at, out, { w, h, n = 16, lift, color, material }) {
  const u = V(1, 0, 0).addScaledVector(out, -out.x).normalize(), v = out.clone().cross(u), pos = [], col = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const s = (i / n) * 2 - 1, t = (j / n) * 2 - 1; let q = null;
    for (let k = 1; k > 0 && !q; k -= 0.05) q = skin.drop(at.clone().addScaledVector(u, (s * k * w) / 2).addScaledVector(v, (t * k * h) / 2));
    pos.push(...(q || at).clone().addScaledVector(out, lift(s, t)).toArray()); col.push(...color(s, t));
    if (i < n && j < n) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...material })); o.castShadow = false; o.receiveShadow = true;
  return o;
}
