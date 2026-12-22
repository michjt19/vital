// ict/derm/thumb.js — catalog picture for derm-0125: a cream tube and a magnifier. Decoration only; nothing is graded from it.
import * as THREE from 'three';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };

// A squeeze tube along +y: round at the shoulder, pressed flat and a little wider at the sealed end.
function tubeShell(r, len, y0, y1, color) {
  const geo = new THREE.CylinderGeometry(r, r, y1 - y0, 40, 24, true);
  geo.translate(0, (y0 + y1) / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, p.getY(i) / len)), k = t * t;
    p.setXYZ(i, p.getX(i) * (1 + 0.3 * k), p.getY(i), p.getZ(i) * (1 - 0.94 * k));
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide }));
}

function creamTube() {
  const g = new THREE.Group(), r = 0.022, len = 0.12, white = 0xf1efe9, teal = 0x2f7f86, gold = 0xc99a2e;
  g.add(tubeShell(r, len, 0, 0.03, white), tubeShell(r, len, 0.03, 0.07, teal), tubeShell(r, len, 0.07, 0.076, gold), tubeShell(r, len, 0.076, len, white));
  g.add(mesh(new THREE.BoxGeometry(r * 2.62, 0.01, 0.0035), mat(0xd8d5cc), 0, len + 0.004, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.009, r, 0.012, 40), mat(white), 0, -0.006, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.024, 16), mat(0x2b2b2a, { flatShading: true }), 0, -0.024, 0));
  return g;
}

function magnifier() {
  const g = new THREE.Group(), dark = mat(0x2b2b2a, { metalness: 0.4, roughness: 0.35 });
  g.add(mesh(new THREE.TorusGeometry(0.031, 0.0045, 16, 56), dark));
  const lens = mesh(new THREE.CircleGeometry(0.031, 56), mat(0xbfdcee, { transparent: true, opacity: 0.4, roughness: 0.08, side: THREE.DoubleSide }));
  g.add(lens, mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 24), mat(0xc99a2e, { metalness: 0.6 }), 0, -0.04, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0062, 0.0072, 0.055, 24), dark, 0, -0.072, 0));
  return g;
}

export function dermThumb() {
  const g = new THREE.Group(), tube = creamTube(), glass = magnifier();
  tube.position.set(-0.028, -0.048, 0); tube.rotation.z = 0.5;
  glass.position.set(0.028, 0.022, 0.028); glass.rotation.z = -0.65;
  g.add(tube, glass);
  return g;
}
