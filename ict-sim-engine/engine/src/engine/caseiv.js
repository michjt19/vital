// caseiv.js — a drip in a sick-call case: a line taped to the forearm, and a pole with what has been hung. Used for a patient lying down with
// a saline lock (casewound.js) and for a belly-check patient who is given fluids (casescene.js). Visual only; nothing is graded here.
import { THREE, disposeTree } from './render.js';
import { localSkin, sheet } from './skinsheet.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const plain = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

// side = which arm. Built to fit where that arm is now.
export function createDrip(cas, side = 'l') {
  const group = new THREE.Group(), out = side === 'l' ? 1 : -1, bone = `lowerarm_${side}`;
  const e = cas.jointWorld(bone), w = cas.jointWorld(`hand_${side}`), top = V(0, 1, 0), from = e.clone().lerp(w, 0.55), hit = cas.probeN(from.clone().addScaledVector(top, 0.2).toArray(), [0, -1, 0], [bone]), lock = hit ? V(...hit.point) : from;
  const near = localSkin(cas, [bone], lock, top, 0.09), dir = w.clone().sub(e).normalize(), film = new THREE.Color(0xf2f5f6).toArray();
  group.add(sheet(near, lock, top, { w: 0.05, h: 0.032, n: 16, material: { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, roughness: 0.35 }, lift: () => 0.0012, color: () => film.concat(0.6) })); near.dispose();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.032, 12), plain(0x2f7f86)); hub.position.copy(lock).add(V(0, 0.007, 0)); hub.quaternion.setFromUnitVectors(V(0, 1, 0), dir); group.add(hub);
  const pole = new THREE.Group(), P = V(out * 0.62, 0, lock.z - 0.35), steel = plain(0x9aa0a4, 0.3, { metalness: 0.4 }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; pole.add(o); return o; };
  add(new THREE.CylinderGeometry(0.009, 0.009, 1.62, 14), steel, P.x, 0.83, P.z); add(new THREE.CylinderGeometry(0.17, 0.19, 0.025, 28), steel, P.x, 0.013, P.z); add(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 8).rotateZ(Math.PI / 2), steel, P.x, 1.62, P.z);
  const bag = (x, w1, h1, color) => { const g = new THREE.Group(), y = 1.6 - h1 / 2; const o = new THREE.Mesh(new THREE.CapsuleGeometry(w1 / 2, h1 - w1, 6, 20).scale(1, 1, 0.42), plain(color, 0.15, { transparent: true, opacity: 0.72 })); o.position.set(P.x + x, y, P.z); g.add(o);
    const end = lock.clone().add(V(0, 0.01, 0)), path = new THREE.CatmullRomCurve3([V(P.x + x, y - h1 / 2, P.z), V(P.x + x * 0.8, 1.02, P.z + 0.03), V((P.x + end.x) / 2 + out * 0.06, 0.74, (P.z + end.z) / 2), end.clone().add(V(out * 0.05, 0.03, -0.05)), end]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.0022, 8), plain(0xe8eef0, 0.3, { transparent: true, opacity: 0.85 }))); g.visible = false; pole.add(g); return g; };
  const bags = { fluids: bag(out * -0.07, 0.1, 0.24, 0xdfeef2), ertapenem: bag(out * 0.08, 0.06, 0.13, 0xf0ead2) }; pole.visible = false; group.add(pole);
  return { group, hang(given) { Object.entries(bags).forEach(([k, g]) => { g.visible = given.includes(k); }); pole.visible = Object.values(bags).some((g) => g.visible); } };
}

// A line started on a patient who lies back and sits up again: it is refitted each time he stops moving, on the arm it was started in.
export function createIv(cas) {
  const group = new THREE.Group(); let arm = '';
  const fit = () => { disposeTree(group); group.clear(); const d = createDrip(cas, arm); d.hang(['fluids']); group.add(d.group); group.visible = true; };
  return { group, get arm() { return arm; }, start(side) { if (!arm) { arm = side; fit(); } }, hide() { group.visible = false; }, settle() { if (arm) fit(); } };
}
