// stage.js — trauma lane scene: puts the trench, the casualty, the medic's arms and the camera together and draws them. The lane's
// player (player.js) and hands-on actions (actions/) drive it. It shows things; it never decides anything about the run.
import { THREE, disposeTree } from '../../engine/render.js';
import { createEyes, createDrawing } from '../../lane/eyes.js';
import { makeTextures, releaseTextures, V3, LOCAL } from './cloth.js';
import { sky, trench, aidBag, rifle, floorY, Z1 } from './trench.js';
import { makeCasualty } from './body.js';
import { makeMedic } from './medic.js';
import { makeSquad } from './squad.js';
import { setReference } from './soldier.js';
import { air, grade } from './film.js';
import { applyLight, plainLight, moveLight, brightness } from './light.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const HIT_AT = V3(5.05, 0, 0.20); // where he goes down, in the open bay; the care place is the origin
// Where the medic's eyes are and what they look at. `on`: measured from him, so the view goes along when he is moved.
export const VIEWS = {
  cover: { eye: [2.16, 1.20, 0.36], look: [5.0, 0.72, 0.18], fov: 60 },
  tucked: { eye: [2.14, 1.12, -0.10], look: [4.2, 0.78, 0.30], fov: 60 },
  beside: { on: true, eye: [0.12, 1.02, -0.86], look: [-0.34, 0.12, 0.08], fov: 66 },
  limbs: { on: true, eye: [0.02, 1.42, -0.98], look: [0.0, 0.05, 0.0], fov: 74 }, // all of him: both arms and both legs
  legs: { on: true, eye: [0.42, 1.0, -0.84], look: [0.52, 0.05, 0.05], fov: 66 },
  pull: { on: true, eye: [-1.32, 1.06, -0.01], look: [-0.10, 0.18, 0.02], fov: 60 },
  kneel: { on: true, eye: [-0.02, 0.94, -0.74], look: [-0.96, 0.455, 0.055], fov: 64 },
  whole: { on: true, eye: [-0.30, 1.20, -0.88], look: [-0.38, 0.05, 0.05], fov: 72 },
  chest: { on: true, eye: [-0.44, 0.90, -0.62], look: [-0.57, 0.12, 0.0], fov: 56 },
  side: { on: true, eye: [-0.42, 0.56, -0.78], look: [-0.56, 0.13, -0.05], fov: 50 },
  back: { on: true, eye: [-0.44, 0.78, -0.72], look: [-0.56, 0.20, 0.02], fov: 58 },
  sat: { on: true, eye: [-0.10, 0.98, -0.84], look: [-0.86, 0.50, -0.02], fov: 64 },
  face: { on: true, eye: [-0.66, 0.70, -0.52], look: [-0.98, 0.14, 0.0], fov: 52 },
  arm: { on: true, eye: [-0.10, 0.70, -0.78], look: [-0.16, 0.06, -0.44], fov: 50 },
  elbow: { on: true, eye: [-0.24, 0.62, -0.78], look: [-0.34, 0.06, -0.36], fov: 46 },
  feet: { on: true, eye: [0.62, 0.92, -0.72], look: [0.86, 0.05, 0.02], fov: 60 },
  leader: { eye: [-0.42, 1.06, -0.66], look: [-2.36, 0.98, 0.06], fov: 46 }, // face to face with the leader
  bag: { eye: [-0.62, 0.86, -0.62], look: [-1.14, 0.12, -0.76], fov: 52 },
};

// Built in parts, with a pause between them, so the page stays usable; `told` hears how far it is (0 to 1).
export async function createStage(canvas, files, { bare = false, calm = false, told = () => {} } = {}) {
  let clean = () => {}; const part = (k) => { try { told(k); } catch (e) { clean(); throw e; } return new Promise((go) => setTimeout(go)); }; // told() throws when the lane was closed while loading
  await makeTextures((k) => part(0.35 * k));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keepPicture });
  grade(renderer); renderer.toneMappingExposure = 1.72; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(64, 1.6, 0.03, 60); scene.fog = new THREE.FogExp2(0xa9abaa, 0.040); sky(scene, renderer); scene.environmentIntensity = 1.25;
  clean = () => { disposeTree(scene); releaseTextures(); renderer.dispose(); renderer.forceContextLoss(); }; // gives all graphics memory back now, not whenever the browser gets to it
  const key = new THREE.DirectionalLight(0xffeedb, 1.5), KEY = V3(-1.2, 4.6, -0.55); key.castShadow = true; Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 0.5, far: 9 }); key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.012; key.shadow.bias = -0.0003; key.shadow.radius = 2.5; scene.add(key, key.target);
  const flash = new THREE.PointLight(0xffc27a, 0, 7, 1.5); flash.name = 'flash'; flash.position.set(8.9, 1.05, 0.02); scene.add(flash); // muzzle flash: always here at zero, because a light added during play makes every material rebuild (a freeze)
  const R = { scene, canvas, camera }; trench(scene); await part(0.48);
  const him = makeCasualty(R, files); await part(0.72); const med = makeMedic(R, files); setReference(med.s); await part(0.78);
  const bag = aidBag(); bag.name = 'aidBag'; bag.position.set(-1.10, floorY(-1.10, -0.74) - 0.012, -0.76); bag.rotation.y = -0.45; scene.add(bag); bag.traverse((o) => { if (o.isMesh) o.name = 'aid_' + o.name; });
  const gun = rifle(), leaned = { p: V3(), q: new THREE.Quaternion() }; scene.add(gun);
  { const a = V3(-0.62, 0.03, Z1 - 0.23), b = V3(-0.80, 0.80, Z1 - 0.045), x = b.clone().sub(a).normalize(), z = V3(0.93, 0, 0.36), y = z.clone().cross(x).normalize(); leaned.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); leaned.p.copy(a).addScaledVector(x, 0.311); }
  const laid = { p: V3(0.14, 0.045, 0.40), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, -0.10)) }; let gunAt = 'laid';

  const loose = []; bag.traverse((o) => o.isMesh && loose.push(o)); loose.push(gun);
  const movers = () => [...Object.values(him.meshes).filter((m) => !m.userData.ownShade), ...loose], arms = Object.values(med.meshes);
  let probes = null; if (bare) plainLight(scene, [...movers(), ...arms]); else { probes = applyLight(scene, movers(), files.light); plainLight({ traverse() {} }, arms); }
  const squad = probes ? makeSquad(scene, him, gun, probes) : null; squad?.show('leader', 'high'); await part(0.84);

  const haze = air(scene, { calm });
  // breath showing in cold air
  const puffs = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 31, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 13 + r() * 19, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(235,240,245,0.06)'); gr.addColorStop(1, 'rgba(235,240,245,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(cv); return [0, 1].map((k) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })); sp.name = 'breath' + k; scene.add(sp); return sp; }); })();

  const eyes = createEyes({ canvas, camera, renderer, VIEWS, spot: him.spot, calm, first: 'cover' }), { eye, look } = eyes, drawing = createDrawing(renderer, scene, camera);

  // ---------- every frame ----------
  let exposure = 1.72, life = { rate: 20, effort: 0 }; const extra = new Set();
  function step(dt) {
    const br = him.update(dt, life);
    eyes.step(dt, haze.shake);
    med.update(dt, camera);
    if (gunAt === 'laid') { gun.position.copy(laid.p).add(him.spot.position); gun.quaternion.copy(laid.q); } else { gun.position.lerp(leaned.p, 1 - Math.exp(-dt * 7)); gun.quaternion.slerp(leaned.q, 1 - Math.exp(-dt * 7)); }
    const h = him.joint('head'), f = him.joint('foot_l'), sx = him.spot.position.x;
    if (probes) { const q = V3(0, 0, 0); moveLight(probes, 'him', h.x < f.x ? h : f, h.x < f.x ? f : h, floorY(sx, 0) - 0.01); q.copy(camera.position).addScaledVector(V3(look.x - eye.x, 0, look.z - eye.z).normalize(), 0.45); q.y -= 0.45; moveLight(probes, 'me', V3(q.x - 0.4, q.y, q.z), V3(q.x + 0.4, q.y, q.z), -9); }
    // eyes get used to the light: brighter under the roof, darker in the open
    const target = probes ? clamp(1.72 * Math.pow(3.4 / Math.max(0.5, brightness('me')), 0.55), 1.2, 3.4) : 1.72; exposure += (target - exposure) * (dt ? 1 - Math.exp(-dt * 2.2) : 1); renderer.toneMappingExposure = exposure;
    key.position.set(eye.x * 0.5 + sx * 0.5 + KEY.x, KEY.y, KEY.z); key.target.position.set(key.position.x + 1.2, 0, 0);
    { const w = (br.phase % 1), out = clamp((w - 0.42) / 0.5), n = him.joint('neck_01'), d = h.clone().sub(n).normalize(), face = V3(0, 0, 1).applyQuaternion(him.cas.bones.head.getWorldQuaternion(new THREE.Quaternion())); puffs.forEach((p, k) => { const a = clamp(out * 1.5 - k * 0.3); p.position.copy(h).addScaledVector(d, 0.03).addScaledVector(face, 0.13 + a * (0.10 + k * 0.10)); p.position.y += a * 0.05; p.scale.setScalar(0.06 + a * (0.10 + k * 0.08)); p.material.opacity = (0.16 + 0.10 * (life.effort || 0)) * Math.sin(Math.PI * a); }); }
    flash.intensity = flash.intensity < 0.02 ? 0 : flash.intensity * Math.exp(-dt * 22);
    if (!eyes.hurried) haze.step(dt); squad?.step(dt, camera, calm); for (const fn of extra) fn(dt, br); if (!eyes.hurried) drawing.draw(dt); return br;
  }
  const place = (x, z) => { him.spot.position.set(x, floorY(x, 0.0) * 0.5 * clamp(Math.abs(x) - 0.4), z); };
  place(HIT_AT.x, HIT_AT.z);
  await part(0.9);
  // Small pictures of things from the aid bag, for the coach's tray.
  const evenly = () => { for (const l of [LOCAL.him.a, LOCAL.him.b]) { l.value[0].set(2.3, 2.25, 2.15); l.value[1].setScalar(-0.35); l.value[2].setScalar(0.75); l.value[3].setScalar(-0.55); } }; // the next frame puts his own light back
  return { THREE, scene, camera, renderer, pictures: (things) => drawing.pictures(things, eyes.seen, { light: evenly }), hurry: eyes.hurry, him, med, squad, bag, gun, probes, place, setView: eyes.setView, goView: eyes.goView, turnHead: eyes.turnHead, view: eyes.view, moving: eyes.moving, size: eyes.size, setCovered: eyes.setCovered, step, behind: drawing.behind, sight: eyes.sight, onScreen: eyes.onScreen, canvasBox: eyes.canvasBox, movers, arms, warm: drawing.warm, jolt: (near) => { haze.jolt(near, him.spot.position.x - 0.3); squad?.flinch?.(near); }, setLife: (l) => { life = l; }, disarm: () => { gunAt = 'leaned'; }, flash: (at, power) => { flash.position.copy(at); flash.intensity = Math.max(flash.intensity, power); }, gunAt: () => gunAt, each: (fn) => { extra.add(fn); return () => extra.delete(fn); }, exposure: () => exposure,
    dispose() { extra.clear(); clean(); } };
}
export { LOCAL };
