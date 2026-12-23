// casewound.js — the problem on a patient's forearm or shin in a sick-call case (casescene.js, spec.site 'forearm' or 'shin'): a ring-shaped
// rash with a tattoo beside it, or a cut under an old dressing, clean or infected (spec.septic). Also what treatment looks like once
// given, the saline lock and drip of a patient who is lying down, and the photos of the rash. Visual and hit-testing only.
import { THREE } from './render.js';
import { localSkin, sheet } from './skinsheet.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rgb = (hex) => new THREE.Color(hex).toArray(), soft = THREE.MathUtils.smoothstep;
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const CLEAR = { transparent: true, depthWrite: false, polygonOffset: true };
// Fixed, repeatable speckle for skin texture: 0..1, `f` = how fine.
const cell = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const grain = (s, t, f) => { const x = s * f, y = t * f, i = Math.floor(x), j = Math.floor(y), u = soft(x - i, 0, 1), v = soft(y - j, 0, 1); return THREE.MathUtils.lerp(THREE.MathUtils.lerp(cell(i, j), cell(i + 1, j), u), THREE.MathUtils.lerp(cell(i, j + 1), cell(i + 1, j + 1), u), v); };
const plain = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function createWound(cas, spec) {
  const arm = spec.site === 'forearm', group = new THREE.Group(), up = spec.lying;
  const bones = arm ? ['lowerarm_l', 'hand_l'] : ['calf_l'], a = cas.jointWorld(arm ? 'lowerarm_l' : 'calf_l'), b = cas.jointWorld(arm ? 'hand_l' : 'foot_l');
  // Straight out of the skin: the top of a forearm resting on a thigh, or the front of the shin (which faces up when he lies down).
  const along = b.clone().sub(a).normalize(), out = (arm ? V(0.25, 1, 0.2) : up ? V(0.12, 1, 0) : V(0.12, 0, 1)); out.addScaledVector(along, -out.dot(along)).normalize();
  const find = (p) => { const h = cas.probeN(p.clone().addScaledVector(out, 0.2).toArray(), out.clone().negate().toArray(), bones); return h ? V(...h.point) : p; };
  const at = find(a.clone().lerp(b, arm ? 0.6 : 0.42)), skin = localSkin(cas, bones, at, out, arm ? 0.16 : 0.2);
  const lay = (p, o) => { const m = sheet(skin, p, out, o); group.add(m); return m; };
  const spotAt = (d) => skin.drop(at.clone().addScaledVector(along, d)) || at; // a point d metres nearer the hand or foot

  const cloth = (s, t) => rgb(0xf4f1ea).map((c) => c * (0.93 + 0.07 * (Math.sin(s * 60) * Math.sin(t * 60) > 0 ? 1 : 0)));
  function dressing(p, w, h, old) { // gauze with tape across both ends; an old one is stained in the middle
    const g = new THREE.Group(), stain = rgb(0x9a7440), v = out.clone().cross(V(1, 0, 0).addScaledVector(out, -out.x).normalize());
    g.add(sheet(skin, p, out, { w, h, n: 30, material: { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -12 }, lift: (s, t) => 0.0025 + 0.005 * (1 - soft(Math.max(Math.abs(s), Math.abs(t)), 0.75, 1)),
      color: (s, t) => mix(cloth(s, t), stain, old ? 0.55 * (1 - soft(Math.hypot(s * 1.6, t) + grain(s, t, 5) * 0.35, 0.3, 0.8)) : 0).concat(1) }));
    [-0.44, 0.44].forEach((k) => { const c = skin.drop(p.clone().addScaledVector(v, h * k)) || p; g.add(sheet(skin, c, out, { w: w * 1.3, h: 0.014, n: 24, material: { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -14 }, lift: (s) => 0.0015 + 0.0062 * (1 - soft(Math.abs(s), 0.7, 0.8)), color: () => rgb(0xe9dfc8).concat(1) })); });
    group.add(g); return g;
  }

  // ---------- the forearm: one ring, 4 cm across, with a raised scaly edge and a clearer middle; a tattoo nearer the elbow ----------
  function rash() {
    const red = rgb(0xa8332a), scale = rgb(0xf1e3d6), pink = rgb(0xc4685a);
    lay(at, { w: 0.05, h: 0.05, n: 64, material: { ...CLEAR, polygonOffsetFactor: -4, roughness: 0.7 },
      lift: (s, t) => { const r = Math.hypot(s, t) + (grain(s + 3, t, 5) - 0.5) * 0.12; return 0.0006 + 0.0013 * soft(r, 0.55, 0.74) * (1 - soft(r, 0.8, 0.94)); },
      color: (s, t) => { const r = Math.hypot(s, t) + (grain(s + 3, t, 5) - 0.5) * 0.12, edge = soft(r, 0.5, 0.72) * (1 - soft(r, 0.82, 0.97)), flake = 0.75 * edge * soft(grain(s, t, 24), 0.64, 0.86), dots = 0.16 * soft(grain(s, t, 13), 0.5, 0.8);
        return mix(mix(pink, red, edge), scale, flake).concat(r > 1 ? 0 : 0.2 * (1 - soft(r, 0.6, 0.95)) + dots * (1 - soft(r, 0.6, 0.9)) + 0.74 * edge); } });
    const mark = spotAt(-0.062), ink = rgb(0x26313a); // his tattoo: a plain compass star, our own drawing
    lay(mark, { w: 0.042, h: 0.042, n: 72, material: { ...CLEAR, polygonOffsetFactor: -4, roughness: 0.7 }, lift: () => 0.0004,
      color: (s, t) => { const r = Math.hypot(s, t), th = Math.atan2(t, s), star = 0.18 + 0.62 * Math.abs(Math.cos(2 * th)) ** 7, half = Math.sin(4 * th) > 0, on = (r < star && (half || r > star - 0.07)) || (r > 0.86 && r < 0.95); return ink.concat(on ? 0.82 : 0); } });
    const patch = dressing(mark, 0.052, 0.052); patch.visible = false; // covers the tattoo in the photos that must not show it
    const cm = 0.01, tag = new THREE.Group(), side = V(0, 0, 0).crossVectors(along, out).normalize(); // a paper ruler beside the rash, for the close-up
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.0008, 0.06), plain(0xffffff, 0.9)); tag.add(strip);
    for (let i = 0; i <= 5; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(i % 5 ? 0.006 : 0.01, 0.0006, 0.0009), plain(0x111111)); o.position.set(-0.003, 0.0006, -0.025 + i * cm); tag.add(o); }
    tag.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, out, side.clone().cross(out))); tag.position.copy(at).addScaledVector(side, -0.033).addScaledVector(out, 0.004); tag.visible = false; group.add(tag);
    return { patch, tag, mark };
  }

  // ---------- the shin: a 6 cm cut along the bone, its edges apart ----------
  function cut() {
    const half = (t) => 0.3 * Math.sqrt(Math.max(0, 1 - (t / 0.72) ** 2)) * (0.85 + 0.3 * grain(t, 2, 6)), raw = rgb(0x7a1f1c), rim = rgb(0xb5574a), dirt = rgb(0x3a2c20), pus = rgb(0xd8c67a);
    const draw = (dirty) => lay(at, { w: 0.05, h: 0.084, n: 72, material: { ...CLEAR, polygonOffsetFactor: -6, roughness: spec.septic ? 0.3 : 0.45 },
      lift: (s, t) => { const d = Math.abs(s) - half(t); return 0.0007 + 0.0022 * (1 - soft(Math.abs(d - 0.07), 0, 0.16)) * (1 - soft(Math.abs(t), 0.66, 0.85)); },
      color: (s, t) => { const h = half(t), d = Math.abs(s) - h, inside = h > 0.02 ? 1 - soft(d, -0.05, 0.03) : 0, lip = (1 - soft(Math.abs(d), 0.02, 0.22)) * (1 - soft(Math.abs(t), 0.7, 0.86));
        let c = mix(rim, raw, inside); if (inside > 0.3) { const g = grain(s, t, 15); c = spec.septic ? mix(c, pus, 0.85 * soft(g, 0.32, 0.6)) : dirty ? mix(c, dirt, soft(g, 0.55, 0.72)) : c; }
        return c.concat(Math.max(inside * 0.96, lip * 0.55)); } });
    // Infection: hot, dark redness around the cut that runs a hand's width up the leg and fades out.
    const spread = !spec.septic ? null : lay(spotAt(-0.045), { w: 0.1, h: 0.22, n: 56, material: { ...CLEAR, polygonOffsetFactor: -3, roughness: 0.55 }, lift: () => 0.0005,
      color: (s, t) => { const low = t < -0.42 ? (t + 0.42) / 0.5 : 0, r = Math.hypot(s * (t > 0 ? 1 + t * 0.5 : 1), low) + (grain(s, t * 2, 4) - 0.5) * 0.3; return mix(rgb(0x8f1f1d), rgb(0xb8443a), soft(t, -0.4, 0.9)).concat(0.62 * (1 - soft(r, 0.35, 1)) * (1 - 0.75 * soft(t, 0.2, 1))); } });
    const dirty = draw(true), clean = draw(false); clean.visible = false; return { dirty, clean, spread };
  }

  const r = arm ? rash() : null, c = arm ? null : cut();
  const old = arm ? null : dressing(at, 0.072, 0.1, true); old?.children.forEach((o) => { o.userData.item = 'dressing'; });
  if (c) { c.dirty.visible = false; if (c.spread) c.spread.visible = false; } // under the dressing until it comes off
  const fresh = arm ? dressing(at, 0.062, 0.062) : dressing(at, 0.072, 0.1); fresh.visible = false;
  const cream = lay(at, { w: arm ? 0.054 : 0.05, h: arm ? 0.054 : 0.09, n: 24, material: { ...CLEAR, polygonOffsetFactor: -8, roughness: 0.25 }, lift: () => 0.002, color: (s, t) => rgb(0xfbf8f0).concat(0.72 * (1 - soft(Math.hypot(s, t), 0.7, 1))) }); cream.visible = false;
  skin.dispose();

  // ---------- the drip: a saline lock taped to the left forearm, and a pole with what has been hung ----------
  let drip = null;
  if (up) {
    const e = cas.jointWorld('lowerarm_l'), w = cas.jointWorld('hand_l'), top = V(0, 1, 0), from = e.clone().lerp(w, 0.55), hit = cas.probeN(from.clone().addScaledVector(top, 0.2).toArray(), [0, -1, 0], ['lowerarm_l']), lock = hit ? V(...hit.point) : from;
    const near = localSkin(cas, ['lowerarm_l'], lock, top, 0.09), dir = w.clone().sub(e).normalize();
    group.add(sheet(near, lock, top, { w: 0.05, h: 0.032, n: 16, material: { ...CLEAR, polygonOffsetFactor: -5, roughness: 0.35 }, lift: () => 0.0012, color: () => rgb(0xf2f5f6).concat(0.6) })); near.dispose();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.032, 12), plain(0x2f7f86)); hub.position.copy(lock).add(V(0, 0.007, 0)); hub.quaternion.setFromUnitVectors(V(0, 1, 0), dir); group.add(hub);
    const pole = new THREE.Group(), P = V(0.62, 0, lock.z - 0.35), steel = plain(0x9aa0a4, 0.3, { metalness: 0.4 }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; pole.add(o); return o; };
    add(new THREE.CylinderGeometry(0.009, 0.009, 1.62, 14), steel, P.x, 0.83, P.z); add(new THREE.CylinderGeometry(0.17, 0.19, 0.025, 28), steel, P.x, 0.013, P.z); add(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 8).rotateZ(Math.PI / 2), steel, P.x, 1.62, P.z);
    const bag = (x, w1, h1, color) => { const g = new THREE.Group(), y = 1.6 - h1 / 2; const o = new THREE.Mesh(new THREE.CapsuleGeometry(w1 / 2, h1 - w1, 6, 20).scale(1, 1, 0.42), plain(color, 0.15, { transparent: true, opacity: 0.72 })); o.position.set(P.x + x, y, P.z); g.add(o);
      const end = lock.clone().add(V(0, 0.01, 0)), path = new THREE.CatmullRomCurve3([V(P.x + x, y - h1 / 2, P.z), V(P.x + x * 0.8, 1.02, P.z + 0.03), V((P.x + end.x) / 2 + 0.06, 0.74, (P.z + end.z) / 2), end.clone().add(V(0.05, 0.03, -0.05)), end]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.0022, 8), plain(0xe8eef0, 0.3, { transparent: true, opacity: 0.85 }))); g.visible = false; pole.add(g); return g; };
    drip = { pole, fluids: bag(-0.07, 0.1, 0.24, 0xdfeef2), ertapenem: bag(0.08, 0.06, 0.13, 0xf0ead2) }; pole.visible = false; group.add(pole);
  }

  let open = arm;
  return {
    group, at, out, along, cover: old, tattoo: r?.mark,
    near: (p) => p.distanceTo(at) < (arm ? 0.05 : 0.075),
    remove() { open = true; old.visible = false; c.dirty.visible = true; if (c.spread) c.spread.visible = true; },
    treated(given) {
      const has = (v) => given.includes(v);
      cream.visible = open && has('antifungal') && !has('gauze'); fresh.visible = open && has('gauze');
      if (c && open) { c.clean.visible = has('irrigate') && !has('gauze'); c.dirty.visible = !has('irrigate') && !has('gauze'); }
      if (drip) { drip.fluids.visible = has('fluids'); drip.ertapenem.visible = has('ertapenem'); drip.pole.visible = has('fluids') || has('ertapenem'); }
    },
    // The photos his teammate took of the rash (config PHOTOS): where the camera was, and what was laid beside or over the skin.
    photos() {
      if (!arm) return null;
      const face = cas.jointWorld('head').add(V(0, 0.02, 0.05)), tilt = (d, x) => at.clone().addScaledVector(out, d).add(V(x, 0, d * 0.45));
      return {
        close: { eye: tilt(0.15, 0.02).addScaledVector(along, 0.012), look: at.clone().addScaledVector(along, 0.012), fov: 28, on: [r.tag, r.patch] }, dark: { eye: tilt(0.17, -0.05), look: at.clone().addScaledVector(along, 0.03), on: [r.patch], filter: 'brightness(0.3) blur(5px)' },
        wide: { eye: tilt(0.42, 0.1), look: at.clone().addScaledVector(along, -0.02), on: [r.patch] }, tattoo: { eye: tilt(0.2, 0.03), look: at.clone().lerp(r.mark, 0.5) },
        face: { eye: V(at.x + 0.35, face.y - 0.02, at.z + 1.0), look: at.clone().lerp(face, 0.56), fov: 40 },
      };
    },
  };
}
