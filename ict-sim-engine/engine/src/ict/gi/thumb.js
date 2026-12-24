// ict/gi/thumb.js — catalog picture for gi-0239: a stethoscope. Decoration only; nothing is graded from it.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const tube = (pts, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, r, 14), m);

export function giThumb() {
  const g = new THREE.Group(), rubber = mat(0x2f7f86, { roughness: 0.6 }), steel = mat(0xc3c9cc, { metalness: 0.75, roughness: 0.25 }), tip = mat(0x2b3336, { roughness: 0.7 });
  // Two ear tubes meet at the yoke; one tube runs down and curls to the chest piece.
  [-1, 1].forEach((s) => { g.add(tube([V(0, 0.004, 0), V(s * 0.012, 0.016, 0), V(s * 0.026, 0.034, 0), V(s * 0.02, 0.056, 0.002)], 0.0019, steel), mesh(new THREE.SphereGeometry(0.0042, 24, 18), tip, s * 0.0192, 0.0585, 0.0022)); });
  g.add(tube([V(0, 0.006, 0), V(0, -0.012, 0), V(-0.012, -0.036, 0.002), V(-0.034, -0.03, 0.004), V(-0.03, -0.006, 0.006), V(-0.016, -0.008, 0.008)].map((p) => p.multiply(V(-1, 1, 1))), 0.0031, rubber));
  const head = new THREE.Group(); head.add(mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.005, 48).rotateX(Math.PI / 2), steel), mesh(new THREE.CylinderGeometry(0.0122, 0.0122, 0.0012, 48).rotateX(Math.PI / 2), mat(0xf1efe8), 0, 0, 0.003));
  head.position.set(0.008, -0.014, 0.011); g.add(head); return g;
}
