// ict/gyn/thumb.js — catalog picture for gyn-0165: a specimen cup and a test cassette. Decoration only; nothing is graded from it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };

function cup() {
  const g = new THREE.Group(), clear = mat(0xdfe9ec, { transparent: true, opacity: 0.45, roughness: 0.15, side: THREE.DoubleSide });
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.055, 48, 1, true), clear), mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 0.002, 48), clear, 0, -0.0265, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0268, 0.0246, 0.022, 48), mat(0xe9c95a, { transparent: true, opacity: 0.8 }), 0, -0.0145, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0325, 0.0325, 0.012, 48), mat(0x2f7f86), 0, 0.0335, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0288, 0.0272, 0.018, 48, 1, true, -0.9, 1.8), mat(0xf6f4ee, { side: THREE.DoubleSide }), 0, 0.004, 0));
  return g;
}
// The lines are on the picture only: one control line, so it never looks like a result.
function cassette() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.026, 0.075, 0.006, 4, 0.0028), mat(0xf4f2ec)));
  g.add(mesh(new RoundedBoxGeometry(0.009, 0.022, 0.001, 2, 0.0004), mat(0xffffff), 0, 0.012, 0.0031), mesh(new THREE.BoxGeometry(0.008, 0.0016, 0.0006), mat(0xb03a4c), 0, 0.017, 0.0038));
  g.add(mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.001, 32).rotateX(Math.PI / 2), mat(0xd8d5cc), 0, -0.02, 0.0031));
  return g;
}
export function gynThumb() {
  const g = new THREE.Group(), a = cup(), b = cassette();
  a.position.set(-0.018, 0.004, 0); b.position.set(0.03, -0.004, 0.03); b.rotation.z = -0.28;
  g.add(a, b); return g;
}
