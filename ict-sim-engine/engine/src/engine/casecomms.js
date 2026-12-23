// casecomms.js — the communications table of a sick-call case (casescene.js, spec.comms): a computer, a mobile phone, a satellite phone and a
// radio, one for each line of the PACE card, each with a light that shows what happened when the learner tried it. Visual only.
import { THREE } from './render.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TOP = 0.74, LIGHT = { off: 0x8a9096, up: 0x2faa5f, down: 0xd0453a };
const mat = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function createComms([x, z, turn]) {
  const group = new THREE.Group(), lights = {};
  const put = (parent, geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const dark = mat(0x2b3138), olive = mat(0x4b5237, 0.8), steel = mat(0x9aa0a4, 0.35), screen = mat(0x9fc4c6, 0.25, { emissive: 0x3c6a6e, emissiveIntensity: 0.5 });
  put(group, box(0.94, 0.035, 0.44, 0.01), mat(0xb9a98a, 0.75), 0, TOP - 0.018, 0);
  [[-0.42, -0.17], [0.42, -0.17], [-0.42, 0.17], [0.42, 0.17]].forEach(([a, b]) => put(group, new THREE.CylinderGeometry(0.014, 0.014, TOP - 0.03, 12), steel, a, (TOP - 0.03) / 2, b));
  const kit = (id, px) => { const g = new THREE.Group(); g.position.set(px, TOP, 0); group.add(g);
    const m = mat(LIGHT.off, 0.4), l = put(g, new THREE.SphereGeometry(0.012, 20, 14), m, 0, 0.012, 0.165); l.castShadow = false; lights[id] = m; return g; };

  const pc = kit('p', -0.28); // the computer
  put(pc, box(0.3, 0.014, 0.2), dark, 0, 0.007, 0.02); put(pc, box(0.26, 0.002, 0.09, 0.001), mat(0x4a525b), 0, 0.0148, -0.01);
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.08); lid.rotation.x = -0.28; put(lid, box(0.3, 0.2, 0.01), dark, 0, 0.1, 0); put(lid, box(0.275, 0.172, 0.002, 0.001), screen, 0, 0.102, 0.006); pc.add(lid);
  const cell = kit('a', -0.02), slab = new THREE.Group(); // the mobile phone, on a stand
  slab.position.set(0, 0.012, 0); slab.rotation.x = -0.35; put(slab, box(0.074, 0.15, 0.01, 0.005), dark, 0, 0.075, 0); put(slab, box(0.065, 0.135, 0.002, 0.001), screen, 0, 0.076, 0.0055); cell.add(slab); put(cell, box(0.06, 0.012, 0.07), steel, 0, 0.006, -0.01);
  const sat = kit('c', 0.14), hand = new THREE.Group(); // the satellite phone, with its thick antenna
  hand.position.set(0, 0.012, 0); hand.rotation.x = -0.3; put(hand, box(0.062, 0.15, 0.03, 0.008), mat(0x3a3f45), 0, 0.075, 0); put(hand, box(0.044, 0.035, 0.002, 0.001), screen, 0, 0.118, 0.0155); put(hand, new THREE.CylinderGeometry(0.0105, 0.0125, 0.13, 20), dark, 0.019, 0.21, -0.004);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) put(hand, box(0.011, 0.008, 0.003, 0.001), mat(0xd8d5cc), (k - 1) * 0.015, 0.08 - r * 0.014, 0.0155);
  sat.add(hand); put(sat, box(0.06, 0.012, 0.07), steel, 0, 0.006, -0.01);
  const radio = kit('e', 0.33); // the radio and its hand microphone
  put(radio, box(0.2, 0.09, 0.22, 0.008), olive, 0, 0.045, -0.03); [-0.06, 0, 0.055].forEach((a, i) => put(radio, new THREE.CylinderGeometry(i === 1 ? 0.016 : 0.011, i === 1 ? 0.016 : 0.011, 0.016, 24).rotateX(Math.PI / 2), dark, a, 0.045, 0.086));
  put(radio, new THREE.CylinderGeometry(0.003, 0.0045, 0.46, 10), dark, -0.08, 0.31, -0.11);
  group.position.set(x, 0, z); group.rotation.y = turn;
  return { group, set(state) { Object.entries(lights).forEach(([id, m]) => { const c = LIGHT[state[id] || 'off']; m.color.setHex(c); m.emissive.setHex(state[id] ? c : 0); m.emissiveIntensity = 0.7; }); } };
}
