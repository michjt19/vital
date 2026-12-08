// devices.js — procedural PBR training-device models shared by ICT packages and kit-tray thumbnails.
// Every builder returns a THREE.Group in metres. Builders never mutate sim state; they are visual only.
// Geometry stays inside the same footprint as the validated hit/handle math in each package scene,
// so swapping a model can never change a GO/NO-GO decision.
import { THREE, canvasTex, rng } from './render.js';
import { rescuerHand } from './hands.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
export const rbox = (w, h, d, r = 0.002, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.max(1e-5, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5)));
const dataTex = (w, h, draw, rep) => { const t = canvasTex(w, h, draw, rep); t.colorSpace = THREE.NoColorSpace; return t; };
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ---------- materials ----------
const stippleTex = () => dataTex(128, 128, (g, w, h) => { const R = rng(3); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { const v = 90 + R() * 120; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(R() * w, R() * h, 2, 2); } }, [3, 3]);
const knurlTex = () => dataTex(64, 64, (g, w, h) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d0d0d0'; g.lineWidth = 3; for (let i = -h; i < w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } }, [6, 2]);
export const MAT = {
  polymer: (color = 0x1e2024, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45, ...o }),
  rubber: (color = 0x2a2c2e) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, bumpMap: stippleTex(), bumpScale: 1.2 }),
  knurl: (color = 0x1b1c1f) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, bumpMap: knurlTex(), bumpScale: 1.5 }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0xd3d6da, roughness: 0.24, metalness: 1 }),
  clear: (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, ...o }),
  nitrile: (color = 0x4a7fd6) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0x9cc0ff) }),
  paper: (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.9 }),
};

// ---------- tourniquet parts (TFC-style two-handed windlass trainer; no brand trade dress) ----------
export function webbingMaterial(base = '#7d6a4a') {
  const map = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,22,10,0.28)'; g.lineWidth = 1; for (let i = -h; i < w; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h * 0.6, h); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
    g.fillStyle = 'rgba(235,225,200,0.55)'; for (let x = 2; x < w; x += 10) { g.fillRect(x, 8, 6, 1.5); g.fillRect(x, h - 10, 6, 1.5); }
  }, [14, 1]);
  const bump = dataTex(256, 64, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = -h; i < w; i += 3) { g.strokeStyle = i % 6 ? '#b0b0b0' : '#505050'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h * 0.6, h); g.stroke(); } g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); }, [14, 1]);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: 0.93, side: THREE.DoubleSide });
}
export function windlassRod(len, r = 0.0055) {
  const pts = [[0, -len / 2]], n = 40;
  for (let i = 0; i <= n; i++) { const y = -len / 2 + (len * i) / n, e = Math.min(i, n - i); const groove = e > 2 && e < 12 && i % 2 === 0; pts.push([e === 0 ? r * 0.7 : e === 1 ? r * 0.95 : groove ? r * 0.86 : r, y]); }
  pts.push([0, len / 2]);
  const geo = lathe(pts, 20); geo.rotateX(Math.PI / 2);
  return new THREE.Mesh(geo, MAT.knurl());
}
export function windlassClip() {
  const s = new THREE.Shape(); s.moveTo(-0.0125, 0); s.lineTo(0.0125, 0); s.lineTo(0.0125, 0.0175); s.quadraticCurveTo(0.0125, 0.019, 0.011, 0.019); s.lineTo(0.0088, 0.019);
  s.lineTo(0.0088, 0.0042); s.lineTo(-0.0088, 0.0042); s.lineTo(-0.0088, 0.019); s.lineTo(-0.011, 0.019); s.quadraticCurveTo(-0.0125, 0.019, -0.0125, 0.0175); s.lineTo(-0.0125, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, -0.002, -0.007); geo.rotateY(Math.PI / 2);
  return new THREE.Mesh(geo, MAT.polymer(0x232428, { roughness: 0.55 }));
}

// ---------- IO driver + needle set (generic powered IO trainer; no brand trade dress) ----------
// Local frame: +y = outward along the insertion axis; chuck face at y = 0.
export function ioDriver() {
  const g = new THREE.Group(), body = MAT.polymer(0x24272c), over = MAT.rubber(0x3d4232), steel = MAT.steel();
  const chuck = new THREE.Mesh(lathe([[0, 0], [0.0042, 0], [0.0075, 0.002], [0.0082, 0.012], [0.0095, 0.014], [0.0095, 0.018], [0, 0.018]], 28), steel); g.add(chuck);
  const nose = new THREE.Mesh(lathe([[0.0095, 0.017], [0.014, 0.024], [0.019, 0.03], [0.0215, 0.034], [0, 0.034]], 32), body); g.add(nose);
  const main = new THREE.Mesh(rbox(0.046, 0.08, 0.042, 0.013, 4), body); main.position.y = 0.072; g.add(main);
  const cap = new THREE.Mesh(rbox(0.04, 0.012, 0.036, 0.005), over); cap.position.y = 0.113; g.add(cap);
  const grip = new THREE.Group(); grip.position.set(0.05, 0.072, 0); grip.rotation.z = -0.55; g.add(grip);
  const gm = new THREE.Mesh(rbox(0.03, 0.088, 0.034, 0.011, 4), over); grip.add(gm);
  const batt = new THREE.Mesh(rbox(0.036, 0.022, 0.04, 0.006), body); batt.position.y = 0.05; grip.add(batt);
  const trig = new THREE.Mesh(rbox(0.009, 0.022, 0.014, 0.003), MAT.polymer(0xc0322b)); trig.position.set(-0.017, -0.018, 0); grip.add(trig);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 12, 8), new THREE.MeshStandardMaterial({ color: 0x1fd36b, emissive: 0x1fd36b, emissiveIntensity: 1.6 })); led.position.set(-0.012, 0.1, 0.021); g.add(led);
  const decal = canvasTex(256, 128, (c) => { c.fillStyle = '#24272c'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#d9dcdf'; c.font = '600 30px system-ui,sans-serif'; c.fillText('IO DRIVER', 24, 58); c.fillStyle = '#f2b705'; c.fillRect(24, 74, 120, 6); c.fillStyle = '#9aa0a6'; c.font = '20px system-ui,sans-serif'; c.fillText('TRAINER', 24, 108); });
  [-1, 1].forEach((sg) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.017), new THREE.MeshStandardMaterial({ map: decal, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(0, 0.07, sg * 0.0211); if (sg < 0) d.rotation.y = Math.PI; g.add(d); });
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function needleHubGeometry() { return lathe([[0.0042, -0.0045], [0.0066, -0.0045], [0.0064, -0.002], [0.006, -0.0016], [0.0062, 0.0], [0.0058, 0.0004], [0.006, 0.0022], [0.0056, 0.0026], [0.0055, 0.0045], [0.003, 0.0045]], 28); }
export function flangeGeometry() { return lathe([[0.002, -0.0008], [0.0092, -0.0008], [0.0095, -0.0004], [0.0095, 0.0004], [0.0092, 0.0008], [0.002, 0.0008]], 32); }

// ---------- syringe (10 mL luer) — local +y along the barrel away from the tip ----------
export function syringeParts() {
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.075, 28, 1, true), MAT.clear());
  const grad = canvasTex(256, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(20,24,28,.9)'; g.font = '600 22px system-ui,sans-serif';
    for (let i = 0; i <= 50; i++) { const y = h - 20 - (i * (h - 40)) / 50, major = i % 5 === 0; g.fillRect(96, y, major ? 56 : 30, major ? 3 : 2); if (major && i) g.fillText(String(i / 5), 158, y + 8); } });
  grad.anisotropy = 8;
  const scale = new THREE.Mesh(new THREE.CylinderGeometry(0.0087, 0.0087, 0.075, 28, 1, true), new THREE.MeshBasicMaterial({ map: grad, transparent: true, depthWrite: false }));
  const flange = new THREE.Mesh(rbox(0.032, 0.0022, 0.013, 0.001), MAT.polymer(0xf4f4f2, { transparent: true, opacity: 0.85 }));
  const tip = new THREE.Mesh(lathe([[0.0016, 0], [0.0021, 0], [0.0036, 0.009], [0.0085, 0.012], [0, 0.012]], 20), MAT.polymer(0xf6f6f4, { transparent: true, opacity: 0.7 }));
  const rod = new THREE.Group(), rm = MAT.polymer(0xf3f3f1, { roughness: 0.5 });
  [0, Math.PI / 2].forEach((a) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.0062, 0.07, 0.0012), rm); b.position.y = 0.035; b.rotation.y = a; rod.add(b); });
  const press = new THREE.Mesh(lathe([[0, 0.068], [0.0092, 0.068], [0.0094, 0.0695], [0.0092, 0.071], [0, 0.071]], 24), rm); rod.add(press);
  const stopper = new THREE.Mesh(lathe([[0, -0.003], [0.0074, -0.003], [0.0081, -0.0022], [0.0074, -0.0012], [0.0081, -0.0002], [0.0074, 0.0008], [0.0081, 0.0018], [0.0076, 0.003], [0, 0.003]], 24), MAT.rubber(0x1c1c1e));
  rod.add(stopper);
  return { barrel, scale, flange, tip, rod };
}

// ---------- sharps container ----------
export function sharpsContainer() {
  const g = new THREE.Group(), red = MAT.polymer(0xb3261e, { roughness: 0.5 });
  const body = new THREE.Mesh(rbox(0.12, 0.15, 0.1, 0.01, 4), red); body.position.y = 0.075; g.add(body);
  const lid = new THREE.Mesh(rbox(0.128, 0.022, 0.108, 0.007), MAT.polymer(0x7d1813)); lid.position.y = 0.158; g.add(lid);
  const funnel = new THREE.Mesh(rbox(0.07, 0.006, 0.024, 0.003), new THREE.MeshStandardMaterial({ color: 0x0d0303, roughness: 1 })); funnel.position.y = 0.167; g.add(funnel);
  const flap = new THREE.Mesh(rbox(0.074, 0.003, 0.012, 0.0015), MAT.polymer(0x6a120e)); flap.position.set(0, 0.1695, -0.02); flap.rotation.x = -0.5; g.add(flap);
  const tex = canvasTex(256, 192, (c) => {
    c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 256, 192); c.strokeStyle = '#9b1c16'; c.lineWidth = 5;
    c.save(); c.translate(70, 92); for (let k = 0; k < 3; k++) { c.save(); c.rotate((k * TAU) / 3); c.beginPath(); c.arc(0, -22, 22, 0, TAU); c.stroke(); c.restore(); } c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 32, 0, TAU); c.stroke(); c.restore();
    c.fillStyle = '#9b1c16'; c.font = '700 30px system-ui,sans-serif'; c.fillText('SHARPS', 118, 84); c.font = '600 20px system-ui,sans-serif'; c.fillText('WASTE', 118, 112); c.font = '14px system-ui,sans-serif'; c.fillText('Fill line ▼ 3/4', 118, 150);
  });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.075), MAT.paper(tex)); lab.position.set(0, 0.08, 0.0505); g.add(lab);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- stabilizer dressing (lies in XY, facing +z) ----------
export function stabilizerGeometry() {
  const s = new THREE.Shape(); s.absarc(0, 0, 0.03, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, 0.0095, 0, TAU, true); s.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 40 }); geo.translate(0, 0, -0.0004);
  return geo;
}
export function stabilizerMaterial() {
  return new THREE.MeshStandardMaterial({ roughness: 0.75, map: canvasTex(128, 128, (g) => { g.fillStyle = '#eef3f7'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#5c7d93'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke(); g.setLineDash([4, 5]); g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke(); }) });
}

// ---------- extension set ----------
export const TUBE_MAT = (primed) => new THREE.MeshPhysicalMaterial({ color: primed ? 0x7cc9e6 : 0xe9eef0, roughness: 0.12, clearcoat: 1, transparent: true, opacity: primed ? 0.9 : 0.6 });
export function luerPort() {
  const g = new THREE.Group(), white = MAT.polymer(0xf1f1ee, { roughness: 0.4 });
  const b = new THREE.Mesh(lathe([[0.0016, -0.01], [0.0048, -0.01], [0.0052, -0.004], [0.0046, 0.0], [0.0054, 0.002], [0.0046, 0.004], [0.0054, 0.006], [0.0046, 0.008], [0.004, 0.01], [0.0016, 0.01]], 24), white); g.add(b);
  return g;
}

// ---------- kit-tray thumbnail models ----------
function eyePro() {
  const g = new THREE.Group(), frame = MAT.polymer(0x1c1e21), lens = MAT.clear({ color: 0x9fb8c8, opacity: 0.45 });
  const ell = new THREE.Shape(); ell.absellipse(0, 0, 0.03, 0.02, 0, TAU);
  [-1, 1].forEach((s) => { const l = new THREE.Mesh(new THREE.ExtrudeGeometry(ell, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2 }), lens); l.position.x = s * 0.033; l.rotation.y = -s * 0.25; g.add(l);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40), frame); rim.scale.set(0.03, 0.02, 0.03); rim.position.copy(l.position); rim.rotation.y = l.rotation.y; g.add(rim);
    const temple = new THREE.Mesh(rbox(0.004, 0.006, 0.1, 0.002), frame); temple.position.set(s * 0.064, 0.008, -0.048); temple.rotation.y = s * 0.08; g.add(temple); });
  const bridge = new THREE.Mesh(rbox(0.018, 0.004, 0.004, 0.0015), frame); bridge.position.y = 0.012; g.add(bridge);
  return g;
}
function packet(w, d, color, title, sub) {
  const tex = canvasTex(256, 192, (c) => { c.fillStyle = color; c.fillRect(0, 0, 256, 192); c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(16, 46, 224, 100); c.fillStyle = '#1b1e22'; c.font = '700 30px system-ui,sans-serif'; c.fillText(title, 28, 92); c.font = '20px system-ui,sans-serif'; c.fillText(sub, 28, 126); });
  const m = new THREE.Mesh(rbox(w, 0.006, d, 0.003), [new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.25 }), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 }), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4 })]);
  return m;
}
function form(title) {
  const tex = canvasTex(192, 256, (c) => { c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, 192, 256); c.fillStyle = '#1b1e22'; c.font = '700 22px system-ui,sans-serif'; c.fillText(title, 14, 32); c.fillRect(14, 42, 164, 2); c.fillStyle = '#8a8676'; for (let y = 64; y < 240; y += 16) c.fillRect(14, y, y % 48 ? 164 : 90, 1.5); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.002, 0.14), [0, 0, 1, 0, 0, 0].map((i) => (i ? MAT.paper(tex) : new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.9 }))));
  return m;
}
function extSet(primed) {
  const g = new THREE.Group(); const curve = new THREE.CatmullRomCurve3([[-0.07, 0, 0.02], [-0.03, 0, -0.03], [0.02, 0, 0.03], [0.07, 0, -0.01]].map((p) => new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0032, 10), TUBE_MAT(primed)));
  const p = luerPort(); p.position.set(0.078, 0, -0.012); p.rotation.z = Math.PI / 2; g.add(p);
  const hubc = new THREE.Mesh(lathe([[0.002, -0.008], [0.0055, -0.008], [0.0045, 0.008], [0.002, 0.008]], 20), MAT.polymer(0x3b78c7)); hubc.position.set(-0.078, 0, 0.024); hubc.rotation.z = Math.PI / 2; g.add(hubc);
  const clamp = new THREE.Mesh(rbox(0.016, 0.01, 0.022, 0.003), MAT.polymer(0xf6f6f6)); clamp.position.set(0.035, 0, 0.012); g.add(clamp);
  return g;
}
function syringeModel() { const g = new THREE.Group(), P = syringeParts(); P.barrel.position.y = 0.0495; P.scale.position.y = 0.0495; P.flange.position.y = 0.087; g.add(P.barrel, P.scale, P.flange, P.tip, P.rod); P.rod.position.y = 0.03;
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.055, 20), new THREE.MeshStandardMaterial({ color: 0x9fd8ef, transparent: true, opacity: 0.5 })); fl.position.y = 0.04; g.add(fl); g.rotation.z = -1.1; return g; }
function ioKit(color) { const g = new THREE.Group(), d = ioDriver(); g.add(d); const hub = new THREE.Mesh(needleHubGeometry(), MAT.polymer(color)); hub.position.y = -0.006; g.add(hub);
  const nd = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.035, 10), MAT.steel()); nd.position.y = -0.028; g.add(nd); g.rotation.z = 0.5; return g; }
function tqModel() {
  // Catalog/tray view: an open band loop seen down its axis, windlass rod on top along the limb axis, clip, red tail tab.
  const g = new THREE.Group(), web = webbingMaterial(), bandG = new THREE.CylinderGeometry(0.058, 0.058, 0.038, 72, 1, true); bandG.rotateZ(Math.PI / 2);
  const band = new THREE.Mesh(bandG, web); band.scale.set(1, 0.72, 1.12); g.add(band);
  const base = new THREE.Mesh(rbox(0.05, 0.008, 0.036, 0.003), MAT.polymer(0x17181b)); base.position.set(0, 0.046, 0); g.add(base);
  const rod = windlassRod(0.12); rod.rotation.y = Math.PI / 2; rod.position.set(0, 0.056, 0); g.add(rod);
  const clip = windlassClip(); clip.position.set(0.075, 0.03, 0); g.add(clip);
  const tail = new THREE.Mesh(rbox(0.038, 0.003, 0.09, 0.001), web); tail.position.set(0, -0.012, 0.1); tail.rotation.x = 0.35; g.add(tail);
  const tab = new THREE.Mesh(rbox(0.036, 0.004, 0.016, 0.0015), MAT.polymer(0xc9302c)); tab.position.set(0, -0.03, 0.145); tab.rotation.x = 0.35; g.add(tab);
  return g;
}
function markerModel() { const g = new THREE.Group(); const b = new THREE.Mesh(rbox(0.014, 0.12, 0.014, 0.006), MAT.polymer(0x16181b)); g.add(b); const c = new THREE.Mesh(rbox(0.016, 0.04, 0.016, 0.006), MAT.polymer(0x2b2e33)); c.position.y = 0.072; g.add(c); const cl = new THREE.Mesh(rbox(0.004, 0.032, 0.006, 0.002), MAT.polymer(0x2b2e33)); cl.position.set(0.01, 0.07, 0); g.add(cl); const lab = new THREE.Mesh(rbox(0.0145, 0.03, 0.0145, 0.005), MAT.polymer(0xf2f2f0)); lab.position.y = -0.02; g.add(lab); g.rotation.z = -0.9; return g; }
function dressingModel() { const g = new THREE.Group(); const p = new THREE.Mesh(rbox(0.11, 0.028, 0.075, 0.012, 4), new THREE.MeshPhysicalMaterial({ color: 0x4e5631, roughness: 0.35, clearcoat: 0.8 })); g.add(p);
  const tex = canvasTex(256, 128, (c) => { c.fillStyle = '#e9e4d2'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#1b1e22'; c.font = '700 28px system-ui,sans-serif'; c.fillText('PRESSURE', 20, 52); c.fillText('DRESSING', 20, 88); });
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), MAT.paper(tex)); l.rotation.x = -Math.PI / 2; l.position.y = 0.0142; g.add(l); return g; }

// Gloved two-finger palpation hand: fingertips at the group origin, palm rising up/away along `dir`.

// ---------- needle decompression kit ----------
export function ndcUnit(hubColor = 0xe07a2a, len = 0.0826, gaugeR = 0.00105) {
  const g = new THREE.Group(), hubM = MAT.polymer(hubColor, { roughness: 0.4 });
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(gaugeR * 1.25, gaugeR * 1.1, len, 14), new THREE.MeshPhysicalMaterial({ color: 0xf3f6f8, roughness: 0.25, transparent: true, opacity: 0.85, clearcoat: 0.6 })); sheath.position.y = -len / 2; g.add(sheath);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(gaugeR * 0.9, 0.006, 10), MAT.steel()); tip.rotation.x = Math.PI; tip.position.y = -len - 0.003; g.add(tip);
  g.add(new THREE.Mesh(lathe([[0.0022, 0], [0.0052, 0], [0.0056, 0.002], [0.0047, 0.004], [0.0052, 0.007], [0.0044, 0.012], [0.0024, 0.012]], 24), hubM));
  const cap = new THREE.Mesh(lathe([[0.0018, 0.012], [0.0042, 0.012], [0.0046, 0.016], [0.0046, 0.036], [0.0036, 0.039], [0.0018, 0.039]], 20), MAT.clear({ opacity: 0.55, color: 0xdfe9ee })); g.add(cap);
  g.rotation.z = -0.9; return g;
}
function stethoscope() {
  const g = new THREE.Group(), tubeM = MAT.rubber(0x1d1f22), metal = MAT.steel();
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.02, 0.05, 0.01], [0.0, 0.11, 0.0], [-0.05, 0.14, 0], [-0.09, 0.12, 0], [-0.1, 0.07, 0]].map((p) => new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.0035, 10), tubeM));
  [-1, 1].forEach((s) => { const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.11, 0], [s * 0.03, 0.15, 0.005], [s * 0.035, 0.2, 0.0]].map((p) => new THREE.Vector3(...p))), 24, 0.0018, 8), metal); g.add(arm);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.004, 10, 8), MAT.polymer(0x1d1f22)); tip.position.set(s * 0.035, 0.2, 0); g.add(tip); });
  const head = new THREE.Mesh(lathe([[0, 0], [0.019, 0], [0.02, 0.003], [0.017, 0.009], [0.006, 0.011], [0.004, 0.018], [0, 0.018]], 28), metal); head.position.set(-0.1, 0.05, 0); head.rotation.x = Math.PI; g.add(head);
  const dia = new THREE.Mesh(new THREE.CircleGeometry(0.018, 28), MAT.polymer(0x111316)); dia.position.set(-0.1, 0.0495, 0); dia.rotation.x = Math.PI / 2; g.add(dia);
  g.rotation.x = -0.9; return g;
}
function tapeRoll() { const g = new THREE.Group(); const s = new THREE.Shape(); s.absarc(0, 0, 0.028, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, 0.016, 0, TAU, true); s.holes.push(h);
  const r = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0125, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 40 }), new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.85 })); g.add(r);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.0125, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xb59b6a, roughness: 0.9, side: THREE.DoubleSide })); core.rotation.x = Math.PI / 2; core.position.z = 0.00625; g.add(core); g.rotation.x = -0.8; return g; }
function tcccCard() { const tex = canvasTex(192, 256, (c) => { c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, 192, 256); c.fillStyle = '#b3261e'; c.fillRect(0, 0, 192, 34); c.fillStyle = '#fff'; c.font = '700 18px system-ui,sans-serif'; c.fillText('TCCC CARD', 12, 23); c.fillStyle = '#1b1e22'; c.font = '600 14px system-ui,sans-serif'; c.fillText('DD 1380', 12, 54);
    c.strokeStyle = '#555'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(60, 140, 22, 60, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(132, 140, 22, 60, 0, 0, TAU); c.stroke(); c.fillStyle = '#8a8676'; for (let y = 216; y < 250; y += 10) c.fillRect(12, y, 168, 1.5); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.0015, 0.12), [0, 0, 1, 0, 0, 0].map((i) => (i ? MAT.paper(tex) : new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.9 })))); return m; }

// Generic builders keyed by device kind. Packages map their TOOLS ids → kinds (see scene.toolModel).
export const DEVICE_MODELS = {
  // Real gloved hands cut from the casualty mesh (hands.js) — same anatomy the learner sees on the casualty.
  gloves: () => { const g = new THREE.Group(), m = MAT.nitrile(); m.side = THREE.DoubleSide; const a = rescuerHand({ side: 'r', pose: 'relaxed', mat: m }), b = rescuerHand({ side: 'l', pose: 'relaxed', mat: m }); a.position.x = -0.05; b.position.x = 0.05; g.add(a, b); return g; },
  palpate: () => { const g = new THREE.Group(), m = MAT.nitrile(); m.side = THREE.DoubleSide; const h = rescuerHand({ side: 'r', pose: 'palpate', mat: m }); h.rotation.set(0.35, 0.5, 0); g.add(h); return g; },
  eyepro: eyePro,
  alcohol: () => packet(0.065, 0.05, '#c9ccd0', 'ALCOHOL', '70% isopropyl'),
  sf600: () => form('SF 600'),
  stab: () => { const m = new THREE.Mesh(stabilizerGeometry(), stabilizerMaterial()); m.rotation.x = -1.1; return m; },
  extP: () => extSet(true), extU: () => extSet(false),
  syringe: syringeModel,
  io: ioKit,
  tq: tqModel, marker: markerModel, dressing: dressingModel,
  steth: stethoscope, tape: tapeRoll, dd1380: tcccCard,
  n14: () => ndcUnit(0xe07a2a, 0.0826, 0.00105), n10: () => ndcUnit(0x6b6f45, 0.0826, 0.0017), iv18: () => ndcUnit(0x3aa35a, 0.032, 0.0006),
};

// Placement easing: when an object becomes visible it settles in from `dir * dist` over `dur` seconds.
// Visual only — validation reads state, never mesh transforms. Disabled under reduced motion.
export function createSettler() {
  const st = new WeakMap();
  const reduce = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  return function settle(obj, dir, dist = 0.05, dur = 0.38) {
    let s = st.get(obj); if (!s) { s = { vis: false, t0: -1 }; st.set(obj, s); }
    const now = performance.now() / 1000;
    if (obj.visible && !s.vis) s.t0 = now; s.vis = obj.visible;
    if (s.t0 < 0 || !obj.visible || reduce()) return;
    const k = Math.min(1, (now - s.t0) / dur), off = dist * Math.pow(1 - k, 3);
    obj.position.x += dir[0] * off; obj.position.y += dir[1] * off; obj.position.z += dir[2] * off;
    if (k >= 1) s.t0 = -1;
  };
}
