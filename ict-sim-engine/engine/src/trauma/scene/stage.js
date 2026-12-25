// stage.js — trauma lane scene: puts the trench, the casualty, the medic's arms and the camera together and draws them. The lane's
// player (player.js) and hands-on actions (actions/) drive it. It shows things; it never decides anything about the run.
import { THREE, disposeTree } from '../../engine/render.js';
import { makeTextures, releaseTextures, V3, LOCAL } from './cloth.js';
import { sky, trench, aidBag, rifle, floorY, Z1 } from './trench.js';
import { makeCasualty } from './body.js';
import { makeMedic } from './medic.js';
import { makeSquad } from './squad.js';
import { setReference } from './soldier.js';
import { air, grade } from './film.js';
import { applyLight, plainLight, moveLight, brightness } from './light.js';

const UPWARD = V3(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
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

  // ---------- camera ----------
  const eye = V3(), look = V3(), glance = { yaw: 0, pitch: 0 }; let fov = 64, shift = null, view = 'cover', bob = 0, walked = 0, clock = 0;
  const spec = (v) => (typeof v === 'string' ? VIEWS[v] : v), wanted = (v) => { const s = spec(v), off = s.on ? him.spot.position : V3(); return { eye: V3(...s.eye).add(off), look: V3(...s.look).add(off), fov: s.fov }; };
  const setView = (v) => { if (!spec(v)) throw new Error(`lane scene: no view ${v}`); view = v; shift = null; const w = wanted(v); eye.copy(w.eye); look.copy(w.look); fov = w.fov; };
  let hurried = false; // the coach is setting up a later stage behind a dark screen: every move is made at once and nothing is drawn
  function goView(v, sec = 0.9) { if (!spec(v)) throw new Error(`lane scene: no view ${v}`); if (calm || hurried || !sec) { setView(v); return Promise.resolve(true); } return new Promise((done) => { shift?.done(false); shift = { e: eye.clone(), l: look.clone(), f: fov, v, t: 0, sec, done }; }); }
  setView('cover');
  // Turn the head a little from where the view points. Goes back to straight ahead at the next change of view.
  const turnHead = (yaw, pitch) => { glance.yaw = clamp(glance.yaw + yaw, -1.0, 1.0); glance.pitch = clamp(glance.pitch + pitch, -0.6, 0.6); };
  // narrow, tall screens: open the view so the same things stay in it
  const widen = (deg) => { const a = camera.aspect; return a >= 1.45 ? deg : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(deg) / 2) * Math.min(1.9, Math.pow(1.45 / a, 0.75)))); };
  const seen = { w: 1, h: 1, up: 0, want: 0, side: 0, aside: 0 }; function size(w, h, ratio = 1) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; seen.w = w; seen.h = h; }
  // The panel at the bottom covers this much of the picture (CSS pixels): what the eyes look at sits in the middle of the rest.
  // left: a card at the lower left covers this much; the picture moves to the right of it.
  const setCovered = (px, left = 0) => { seen.want = Math.min(px, seen.h * 0.42) / 2; seen.aside = -Math.min(left, seen.w * 0.36) / 2; };

  // Pictures the graphics chip has not finished yet. On a slow chip they would pile up unseen until everything stops for a second or more,
  // so the player skips a picture while two are still being drawn.
  const gl = renderer.getContext(), drawing = []; let turn = 0; renderer.shadowMap.autoUpdate = false; // shadows are redrawn for every other picture: nothing here moves fast enough to show it
  function behind() { while (drawing.length) { const s = gl.clientWaitSync(drawing[0], 0, 0); if (s === gl.TIMEOUT_EXPIRED) break; gl.deleteSync(drawing.shift()); } return drawing.length > 1; }

  // ---------- every frame ----------
  let exposure = 1.72, life = { rate: 20, effort: 0 }; const extra = new Set();
  function step(dt) {
    clock += dt; const br = him.update(dt, life);
    if (shift) { shift.t += dt / shift.sec; const k = ease(clamp(shift.t)), w = wanted(shift.v), up = Math.sin(Math.min(1, shift.t) * Math.PI) * Math.min(0.10, shift.e.distanceTo(w.eye) * 0.05); eye.lerpVectors(shift.e, w.eye, k); eye.y += up; look.lerpVectors(shift.l, w.look, k); fov = shift.f + (w.fov - shift.f) * k; if (shift.t >= 1) { view = shift.v; const s = shift; shift = null; s.done(true); } }
    else { const w = wanted(view); if (spec(view).on) { walked += Math.abs(w.eye.x - eye.x); eye.copy(w.eye); look.copy(w.look); } }
    bob += (Math.min(1, walked * 20) - bob) * Math.min(1, dt * 6); walked *= Math.exp(-dt * 8);
    const sway = calm ? 0 : 1; camera.position.set(eye.x + Math.sin(clock * 0.9) * 0.0025 * sway, eye.y + (Math.sin(clock * 1.7) * 0.003 + Math.abs(Math.sin(clock * 4.2)) * 0.035 * bob) * sway, eye.z + Math.sin(clock * 2.1) * 0.012 * bob * sway); camera.fov = widen(fov); camera.lookAt(look); if (shift) { glance.yaw *= Math.exp(-dt * 5); glance.pitch *= Math.exp(-dt * 5); } if (glance.yaw || glance.pitch) { camera.rotateOnWorldAxis(UPWARD, glance.yaw); camera.rotateX(glance.pitch); } { const k = calm || !dt ? 1 : 1 - Math.exp(-dt * (shift ? 6 : 2.2)); seen.up += (seen.want - seen.up) * k; seen.side += (seen.aside - seen.side) * k; } haze.shake(camera); camera.setViewOffset(seen.w, seen.h, seen.side, seen.up, seen.w, seen.h); camera.updateMatrixWorld(true);
    med.update(dt, camera);
    if (gunAt === 'laid') { gun.position.copy(laid.p).add(him.spot.position); gun.quaternion.copy(laid.q); } else { gun.position.lerp(leaned.p, 1 - Math.exp(-dt * 7)); gun.quaternion.slerp(leaned.q, 1 - Math.exp(-dt * 7)); }
    const h = him.joint('head'), f = him.joint('foot_l'), sx = him.spot.position.x;
    if (probes) { const q = V3(0, 0, 0); moveLight(probes, 'him', h.x < f.x ? h : f, h.x < f.x ? f : h, floorY(sx, 0) - 0.01); q.copy(camera.position).addScaledVector(V3(look.x - eye.x, 0, look.z - eye.z).normalize(), 0.45); q.y -= 0.45; moveLight(probes, 'me', V3(q.x - 0.4, q.y, q.z), V3(q.x + 0.4, q.y, q.z), -9); }
    // eyes get used to the light: brighter under the roof, darker in the open
    const target = probes ? clamp(1.72 * Math.pow(3.4 / Math.max(0.5, brightness('me')), 0.55), 1.2, 3.4) : 1.72; exposure += (target - exposure) * (dt ? 1 - Math.exp(-dt * 2.2) : 1); renderer.toneMappingExposure = exposure;
    key.position.set(eye.x * 0.5 + sx * 0.5 + KEY.x, KEY.y, KEY.z); key.target.position.set(key.position.x + 1.2, 0, 0);
    { const w = (br.phase % 1), out = clamp((w - 0.42) / 0.5), n = him.joint('neck_01'), d = h.clone().sub(n).normalize(), face = V3(0, 0, 1).applyQuaternion(him.cas.bones.head.getWorldQuaternion(new THREE.Quaternion())); puffs.forEach((p, k) => { const a = clamp(out * 1.5 - k * 0.3); p.position.copy(h).addScaledVector(d, 0.03).addScaledVector(face, 0.13 + a * (0.10 + k * 0.10)); p.position.y += a * 0.05; p.scale.setScalar(0.06 + a * (0.10 + k * 0.08)); p.material.opacity = (0.16 + 0.10 * (life.effort || 0)) * Math.sin(Math.PI * a); }); }
    flash.intensity = flash.intensity < 0.02 ? 0 : flash.intensity * Math.exp(-dt * 22);
    if (!hurried) haze.step(dt); squad?.step(dt, camera, calm); for (const fn of extra) fn(dt, br); if (hurried) return br;
    renderer.shadowMap.needsUpdate = !(turn = (turn + 1) % 2) || !dt; renderer.render(scene, camera); const sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (sent) { drawing.push(sent); gl.flush(); } return br;
  }
  // From a point on the canvas (CSS pixels) to a line of sight.
  const caster = new THREE.Raycaster(); function sight(x, y) { const r = canvas.getBoundingClientRect(); caster.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera); return caster.ray; }
  // Where a place in the scene lands on the canvas, in CSS pixels; null when it is behind the viewer.
  function onScreen(p) { const q = p.clone().project(camera), r = canvas.getBoundingClientRect(); return q.z > 1 ? null : { x: (q.x + 1) / 2 * r.width, y: (1 - q.y) / 2 * r.height }; }
  const canvasBox = () => canvas.getBoundingClientRect();
  const place = (x, z) => { him.spot.position.set(x, floorY(x, 0.0) * 0.5 * clamp(Math.abs(x) - 0.4), z); };
  place(HIT_AT.x, HIT_AT.z);
  // Everything that can come into the picture later is built and drawn once now, behind the loading screen, so nothing is built during play.
  // `things`: { objects to draw once, undo }. Returns how many graphics programs there are, for the test.
  async function warm({ show = [], undo = () => {} } = {}) {
    const hidden = [], front = camera.getWorldDirection(V3()).multiplyScalar(1.2).add(camera.position), group = new THREE.Group(), homes = show.map((o) => [o, o.parent, o.visible, o.position.clone()]);
    for (const o of show) { group.add(o); o.position.copy(front); o.visible = true; } scene.add(group);
    scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; hidden.push([o]); } });
    await renderer.compileAsync(scene, camera); renderer.render(scene, camera);
    for (const o of hidden) if (Array.isArray(o)) o[0].frustumCulled = true; else o.visible = false;
    for (const [o, parent, seen, at] of homes) { o.removeFromParent(); parent?.add(o); o.visible = seen; o.position.copy(at); } scene.remove(group); undo();
    return renderer.info.programs.length;
  }
  await part(0.9);
  // Small pictures of things from the aid bag, taken from the real models behind the loading screen. things: { name: [object, turn (radians)] }.
  function pictures(things, w = 320, h = 220, tile = 0xe9e6de) {
    const out = {}, away = [], at = V3(0, 0.62, -0.35), back = scene.background, was = { view: camera.view && { ...camera.view }, fov: camera.fov, aspect: camera.aspect, exposure: renderer.toneMappingExposure }, cv = document.createElement('canvas'), box = canvas; cv.width = w; cv.height = h;
    for (const o of scene.children) if (o.visible && !o.isLight) { away.push(o); o.visible = false; } scene.background = new THREE.Color(tile); const size = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w * 2, h * 2, false); camera.clearViewOffset(); camera.fov = 24; camera.aspect = w / h; camera.position.copy(at).add(V3(0, 0.30, -0.34)); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); renderer.toneMappingExposure = 1.9;
    const gap = camera.position.distanceTo(at), env = scene.environmentIntensity; scene.environmentIntensity = 2.6;
    for (const l of [LOCAL.him.a, LOCAL.him.b]) { l.value[0].set(2.3, 2.25, 2.15); l.value[1].setScalar(-0.35); l.value[2].setScalar(0.75); l.value[3].setScalar(-0.55); } // an even light for the picture; the next frame puts his own light back
    for (const [name, [o, turnBy]] of Object.entries(things)) {
      const home = [o.parent, o.visible, o.position.clone(), o.quaternion.clone(), o.scale.clone()], g = new THREE.Group(); o.position.set(0, 0, 0); o.quaternion.setFromEuler(new THREE.Euler(...turnBy)); o.visible = true; g.add(o); scene.add(g); g.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(o), c = b.getCenter(V3()), size3 = b.getSize(V3()), wide = Math.max(size3.x, (size3.y * 0.75 + size3.z * 0.66) * (w / h)), k = (2 * gap * Math.tan(THREE.MathUtils.degToRad(12)) * (w / h) * 0.74) / wide; g.scale.setScalar(k); g.position.copy(at).addScaledVector(c, -k); g.updateMatrixWorld(true);
      renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); const q = cv.getContext('2d'); q.drawImage(box, 0, 0, w, h); out[name] = cv.toDataURL('image/webp', 0.86);
      o.removeFromParent(); home[0]?.add(o); o.visible = home[1]; o.position.copy(home[2]); o.quaternion.copy(home[3]); o.scale.copy(home[4]); scene.remove(g);
    }
    for (const o of away) o.visible = true; scene.environmentIntensity = env; scene.background = back; camera.fov = was.fov; camera.aspect = was.aspect; renderer.toneMappingExposure = was.exposure; renderer.setPixelRatio(size); renderer.setSize(seen.w, seen.h, false); return out;
  }
  return { THREE, scene, camera, renderer, pictures, hurry: (yes) => { hurried = yes; }, him, med, squad, bag, gun, probes, place, setView, goView, turnHead, view: () => view, moving: () => !!shift, size, setCovered, step, behind, sight, onScreen, canvasBox, movers, arms, warm, jolt: (near) => { haze.jolt(near, him.spot.position.x - 0.3); squad?.flinch?.(near); }, setLife: (l) => { life = l; }, disarm: () => { gunAt = 'leaned'; }, flash: (at, power) => { flash.position.copy(at); flash.intensity = Math.max(flash.intensity, power); }, gunAt: () => gunAt, each: (fn) => { extra.add(fn); return () => extra.delete(fn); }, exposure: () => exposure,
    dispose() { extra.clear(); clean(); } };
}
export { LOCAL };
