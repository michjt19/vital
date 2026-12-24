// ict/tele/thumb.js — catalog picture for tele-0167: a phone handset beside a message bubble. Decoration only; nothing is graded from it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };

export function teleThumb() {
  const g = new THREE.Group(), phone = new THREE.Group(), dark = mat(0x2b3138, { roughness: 0.6 }), teal = mat(0x2f7f86);
  phone.add(mesh(new RoundedBoxGeometry(0.036, 0.086, 0.014, 5, 0.006), dark), mesh(new RoundedBoxGeometry(0.027, 0.03, 0.002, 3, 0.0009), mat(0xbfe0dc, { roughness: 0.2 }), 0, 0.02, 0.0072));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) phone.add(mesh(new RoundedBoxGeometry(0.0068, 0.005, 0.002, 2, 0.0009), mat(0xe9e6de), (c - 1) * 0.0092, -0.005 - r * 0.0085, 0.0074));
  phone.add(mesh(new THREE.CylinderGeometry(0.0048, 0.0055, 0.046, 24), dark, 0.0125, 0.061, 0));
  phone.position.set(-0.02, -0.006, 0); phone.rotation.z = 0.12;
  const bubble = new THREE.Group(); bubble.add(mesh(new RoundedBoxGeometry(0.052, 0.034, 0.01, 5, 0.0048), teal), mesh(new THREE.ConeGeometry(0.0075, 0.015, 4).rotateZ(Math.PI), teal, -0.013, -0.021, 0));
  [0.007, 0, -0.007].forEach((y, i) => bubble.add(mesh(new RoundedBoxGeometry(i === 2 ? 0.02 : 0.034, 0.0032, 0.0015, 2, 0.0007), mat(0xffffff), i === 2 ? -0.007 : 0, y, 0.0054)));
  bubble.position.set(0.032, 0.028, 0.012); g.add(phone, bubble); return g;
}
