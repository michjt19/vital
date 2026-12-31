// render.js — shared 3D base: renderer, environment, lights, ground, camera, controls, fixed-step loop.
// Packages add their own root Group via createScene(R) and remove it on dispose.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { reduced } from './motion.js';

export { THREE };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export const GLSL_NOISE = `
float hsh(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hsh(i),hsh(i+vec3(1,0,0)),f.x),mix(hsh(i+vec3(0,1,0)),hsh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hsh(i+vec3(0,0,1)),hsh(i+vec3(1,0,1)),f.x),mix(hsh(i+vec3(0,1,1)),hsh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
export const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const arr = (v) => [v.x, v.y, v.z];
// Frees geometry, materials and EVERY texture slot (map, bumpMap, normalMap, roughnessMap, …) — not just map/alphaMap.
export function disposeTree(obj) { obj.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { for (const k in x) { const v = x[k]; if (v && v.isTexture) v.dispose(); } x.dispose?.(); }); }); }

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); const BG = { dark: 0x161a20, light: 0xE7E4DC }; scene.background = new THREE.Color(BG.dark); scene.fog = new THREE.Fog(BG.dark, 2.2, 5.5);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 20); camera.position.set(0.3, 0.8, 1.2);
  scene.add(new THREE.HemisphereLight(0xe8ead8, 0x2a2618, 0.70));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6); key.position.set(-0.6, 1.7, 1.0); key.castShadow = true; scene.add(key.target);
  Object.assign(key.shadow.camera, { left: -0.85, right: 0.85, top: 0.85, bottom: -0.85, near: 0.1, far: 5 }); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; scene.add(key);
  const rim = new THREE.DirectionalLight(0xa9bcff, 0.8); rim.position.set(0.9, 0.6, -1.3); scene.add(rim);
  // Simulation-bay floor: neutral, low-contrast, radial light falloff + faint 10 cm grid (scale cue without clutter)
  const floorTex = (dark) => canvasTex(1024, 1024, (g, w, h) => { const c = dark ? ['#2a3038', '#14181d'] : ['#dedad2', '#c8c4ba']; const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = dark ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)'; g.lineWidth = 1; for (let i = 0; i <= w; i += w / 80) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex(true), roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // Casualty litter pad: ripstop OD pad with seam piping (replaces the flat poncho)
  const padTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3f4630'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1; for (let i = 0; i < w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [6, 3]);
  const padBump = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.fillStyle = '#a0a0a0'; for (let i = 0; i < w; i += 4) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } }, [40, 20]); padBump.colorSpace = THREE.NoColorSpace;
  const poncho = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.012, 0.95, 3, 0.006), new THREE.MeshStandardMaterial({ map: padTex, bumpMap: padBump, bumpScale: 0.8, roughness: 0.82 })); poncho.position.set(-0.55, -0.0055, -0.05); poncho.receiveShadow = true; scene.add(poncho);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 0.15; controls.maxDistance = 2.8; controls.maxPolarAngle = Math.PI * 0.48;

  // Drawing rests while nothing changes. A scene where nothing moves by itself says so (setStill: sick call); it is then drawn in full only for AWAKE_MS after
  // a touch, a key or a move of the view, and otherwise every REST_MS, which picks up whatever arrives by itself, like the patient's skin once it has loaded.
  const AWAKE_MS = 2000, REST_MS = 250; let still = null, woke = 0, drawn = 0;
  const wake = () => { woke = performance.now(); };
  ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'click', 'keydown', 'input'].forEach((type) => window.addEventListener(type, wake, { capture: true, passive: true }));
  controls.addEventListener('change', wake);

  let presets = {}, tween = null, shiftPx = 0;
  let aimed = null, held = false; // aimed = the view last asked for, until the learner turns the patient themselves (a tap turns nothing)
  controls.addEventListener('start', () => { held = true; }); controls.addEventListener('end', () => { held = false; }); controls.addEventListener('change', () => { if (held) aimed = null; });
  const reaim = () => { if (aimed) flyTo(aimed, null, true); }; // after the screen changed shape
  function flyTo(name, S, instant = reduced()) { // with reduced motion the view changes at once instead of gliding
    aimed = name;
    const p = presets[name] || presets.full; if (!p) return;
    const portrait = camera.aspect < 0.9, tgt = V((portrait && p.tp ? p.tp : p.t)(S));
    const [az, el, d] = portrait ? p.port : p.land;
    const pos = tgt.clone().add(new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d));
    if (instant) { camera.position.copy(pos); controls.target.copy(tgt); tween = null; camera.lookAt(tgt); return; }
    tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt };
  }
  // The Move view buttons (viewpad.js): one press turns or tilts the view a little, or steps closer or back. The same limits as dragging and the wheel.
  const TURN = 0.3, TILT = 0.2, STEP = 1.25;
  function moveView(how) {
    tween = null; aimed = null; const off = camera.position.clone().sub(controls.target), s = new THREE.Spherical().setFromVector3(off);
    if (how === 'left') s.theta -= TURN; if (how === 'right') s.theta += TURN; if (how === 'up') s.phi -= TILT; if (how === 'down') s.phi += TILT; if (how === 'in') s.radius /= STEP; if (how === 'out') s.radius *= STEP;
    s.phi = Math.max(controls.minPolarAngle, Math.min(controls.maxPolarAngle, s.phi)); s.radius = Math.max(controls.minDistance, Math.min(controls.maxDistance, s.radius)); s.makeSafe();
    camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target); wake();
  }
  function resize() { wake(); const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; if (shiftPx) camera.setViewOffset(w, h, 0, shiftPx, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const project = (v) => { const p = (v.isVector3 ? v : V(v)).clone().project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight, behind: p.z > 1 }; };
  const toLocal = (sx, sy) => { const r = canvas.getBoundingClientRect(); return [sx - r.left, sy - r.top]; };
  const screenDist = (v, sx, sy) => { const p = project(v), [lx, ly] = toLocal(sx, sy); return Math.hypot(p.x - lx, p.y - ly); };
  function setRay(sx, sy) { const r = canvas.getBoundingClientRect(); ndc.set(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
  function raycast(meshes, sx, sy) { setRay(sx, sy); const h = ray.intersectObjects(meshes, false)[0]; return h ? { point: arr(h.point), object: h.object, part: h.object.userData.part || h.object.name } : null; }
  function planeHit(sx, sy, normal, through) { setRay(sx, sy); const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(V(normal).normalize(), V(through)); const o = new THREE.Vector3(); return ray.ray.intersectPlane(pl, o) ? arr(o) : null; }
  const camDir = () => { const d = new THREE.Vector3(); camera.getWorldDirection(d); return arr(d); };

  // Offscreen render of an object (kit thumbnails, body map). Renders at 2x into a render target, downsamples on a 2D canvas.
  // Returns { url, project([x,y,z]) → [u,v] in 0..1 image space }. Never touches the live camera or scene.
  let snap = null;
  function snapshot(obj, o = {}) {
    const w = o.w || 160, h = o.h || w, W = w * 2, Hh = h * 2;
    if (!snap) { snap = { scene: new THREE.Scene() }; snap.scene.environment = scene.environment; snap.scene.environmentIntensity = 0.45;
      const k = new THREE.DirectionalLight(0xfff6ea, 1.05); k.position.set(1, 2.2, 1.6); const f = new THREE.DirectionalLight(0xbcd2ff, 0.35); f.position.set(-1.5, 0.5, -1); snap.scene.add(k, f, new THREE.HemisphereLight(0xffffff, 0x404a58, 0.3)); }
    const rt = new THREE.WebGLRenderTarget(W, Hh); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const parent = obj.parent; snap.scene.add(obj); obj.updateMatrixWorld(true);
    const sph = (o.box || new THREE.Box3().setFromObject(obj)).getBoundingSphere(new THREE.Sphere());
    const dir = new THREE.Vector3(...(o.dir || [0.55, 0.8, 1])).normalize(), aspect = w / h;
    let cam;
    if (o.ortho) { const r = sph.radius * (o.pad || 1.05); cam = new THREE.OrthographicCamera(-r * aspect, r * aspect, r, -r, 0.001, sph.radius * 8); }
    else { cam = new THREE.PerspectiveCamera(o.fov || 26, aspect, 0.001, 10); }
    const d = o.ortho ? sph.radius * 3 : (sph.radius * (o.pad || 1.08)) / Math.sin(THREE.MathUtils.degToRad((o.fov || 26) / 2));
    if (o.up) cam.up.set(...o.up);
    cam.position.copy(sph.center).addScaledVector(dir, d); cam.lookAt(sph.center); cam.near = d / 40; cam.far = d * 4; cam.updateProjectionMatrix();
    const prevT = renderer.getRenderTarget(), prevA = renderer.getClearAlpha(), prevC = renderer.getClearColor(new THREE.Color());
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(snap.scene, cam);
    const buf = new Uint8Array(W * Hh * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, Hh, buf);
    renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA); rt.dispose();
    if (parent) parent.add(obj); else snap.scene.remove(obj);
    const big = document.createElement('canvas'); big.width = W; big.height = Hh; const bg = big.getContext('2d'), img = bg.createImageData(W, Hh);
    for (let y = 0; y < Hh; y++) img.data.set(buf.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4);
    bg.putImageData(img, 0, 0);
    const out = document.createElement('canvas'); out.width = w; out.height = h; const og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(big, 0, 0, w, h);
    const project = (p) => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
    return { url: out.toDataURL('image/png'), project };
  }

  let last = performance.now(), acc = 0, onFixed = null, onFrame = null, active = false; const FIXED = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!active) return;
    acc += dt; while (acc >= FIXED) { acc -= FIXED; if (onFixed) onFixed(FIXED); }
    if (tween) { wake(); tween.t = Math.min(1, tween.t + dt / 0.9); const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2; camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e); camera.lookAt(controls.target); if (tween.t >= 1) tween = null; }
    else controls.update();
    if (onFrame) onFrame(dt);
    if (now - woke > AWAKE_MS && now - drawn < REST_MS && still?.()) return; drawn = now;
    const tg = controls.target; key.position.set(tg.x - 0.6, tg.y + 1.7, tg.z + 1.0); key.target.position.copy(tg);
    renderer.render(scene, camera);
  }
  window.addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
  return {
    THREE, renderer, scene, camera, controls, canvas, flyTo, reaim, moveView, resize, project, toLocal, screenDist, raycast, planeHit, camDir,
    setPresets(p) { presets = p || {}; }, setFixed(fn) { onFixed = fn; }, setFrame(fn) { onFrame = fn; }, setStill(fn) { still = fn; wake(); },
    setActive(v) { active = v; if (v) { last = performance.now(); acc = 0; resize(); } },
    setViewShift(px) { px = Math.round(px); if (px !== shiftPx) { shiftPx = px; resize(); } },
    get tweening() { return !!tween; },
    setTheme(t) { const c = BG[t] ?? BG.dark; scene.background.setHex(c); scene.fog.color.setHex(c); floorMat.map.dispose(); floorMat.map = floorTex(t !== 'light'); floorMat.needsUpdate = true; },
    setQuality(q) { renderer.setPixelRatio(q === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2)); key.shadow.mapSize.set(q === 'low' ? 1024 : 2048, q === 'low' ? 1024 : 2048); key.shadow.map?.dispose(); key.shadow.map = null; resize(); },
    snapshot, pad: poncho,
  };
}
