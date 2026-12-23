// ict/dental/thumb.js — catalog picture for dental-0168: a molar and a dental mirror. Decoration only; nothing is graded from it.
import * as THREE from 'three';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };

// A molar: a rounded block with four cusps on top, pinched toward two roots.
function molar() {
  const geo = new THREE.SphereGeometry(1, 64, 48), at = geo.getAttribute('position'), box = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  for (let i = 0; i < at.count; i++) {
    let x = box(at.getX(i), 0.55), y = box(at.getY(i), 0.6), z = box(at.getZ(i), 0.55);
    if (y > 0) y += 0.22 * Math.cos(x * 4.2) * Math.cos(z * 4.2) * -y; else { const k = 1 + y * 0.28; x *= k; z *= k; }
    at.setXYZ(i, x * 0.026, y * 0.02, z * 0.023);
  }
  geo.computeVertexNormals(); return geo;
}
export function dentalThumb() {
  const g = new THREE.Group(), white = mat(0xf6f1e4, { roughness: 0.22 }), steel = mat(0xb9c0c4, { metalness: 0.75, roughness: 0.25 });
  const tooth = new THREE.Group(); tooth.add(mesh(molar(), white, 0, 0.012, 0));
  [-1, 1].forEach((s) => { const r = mesh(new THREE.ConeGeometry(0.0115, 0.045, 28).rotateX(Math.PI), white, s * 0.0115, -0.026, 0); r.rotation.z = s * 0.12; tooth.add(r); });
  tooth.position.set(-0.018, 0, 0); tooth.rotation.z = 0.1; g.add(tooth);
  const mirror = new THREE.Group(); mirror.add(mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.003, 40).rotateX(Math.PI / 2), steel, 0, 0.036, 0), mesh(new THREE.CircleGeometry(0.0125, 40), mat(0xd9edf0, { metalness: 0.4, roughness: 0.08 }), 0, 0.036, 0.0017), mesh(new THREE.CylinderGeometry(0.0022, 0.003, 0.075, 16), mat(0x2f7f86), 0, -0.016, 0));
  mirror.position.set(0.036, 0, 0.014); mirror.rotation.z = -0.38; g.add(mirror); return g;
}
