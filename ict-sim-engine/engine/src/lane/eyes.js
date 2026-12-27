// eyes.js — the medic's eyes in a practice lane: where they are, what they look at, how they move from one place to the next, and what a spot
// on the screen points at. Also the drawing chores every lane has: not letting pictures pile up on a slow chip, building everything once
// behind the loading screen, and small pictures of the kit. Shows things; decides nothing.
import { THREE } from '../engine/render.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UPWARD = V3(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);

// VIEWS: { name: { on?, eye, look, fov } }. `on`: measured from where he is (`spot`), so the view goes along when he is moved.
export function createEyes({ canvas, camera, renderer, VIEWS, spot, calm, first }) {
  const eye = V3(), look = V3(), glance = { yaw: 0, pitch: 0 }; let fov = 64, shift = null, view = first, bob = 0, walked = 0, clock = 0;
  const spec = (v) => (typeof v === 'string' ? VIEWS[v] : v), wanted = (v) => { const s = spec(v), off = s.on ? spot.position : V3(); return { eye: V3(...s.eye).add(off), look: V3(...s.look).add(off), fov: s.fov }; };
  const setView = (v) => { if (!spec(v)) throw new Error(`lane scene: no view ${v}`); view = v; shift = null; const w = wanted(v); eye.copy(w.eye); look.copy(w.look); fov = w.fov; };
  let hurried = false; // the coach is setting up a later stage behind a dark screen: every move is made at once and nothing is drawn
  function goView(v, sec = 0.9) { if (!spec(v)) throw new Error(`lane scene: no view ${v}`); if (calm || hurried || !sec) { setView(v); return Promise.resolve(true); } return new Promise((done) => { shift?.done(false); shift = { e: eye.clone(), l: look.clone(), f: fov, v, t: 0, sec, done }; }); }
  setView(first);
  // Turn the head a little from where the view points. Goes back to straight ahead at the next change of view.
  const turnHead = (yaw, pitch) => { glance.yaw = clamp(glance.yaw + yaw, -1.0, 1.0); glance.pitch = clamp(glance.pitch + pitch, -0.6, 0.6); };
  // narrow, tall screens: open the view so the same things stay in it
  const widen = (deg) => { const a = camera.aspect; return a >= 1.45 ? deg : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(deg) / 2) * Math.min(1.9, Math.pow(1.45 / a, 0.75)))); };
  const seen = { w: 1, h: 1, up: 0, want: 0, side: 0, aside: 0 }; function size(w, h, ratio = 1) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; seen.w = w; seen.h = h; }
  // The panel at the bottom covers this much of the picture (CSS pixels): what the eyes look at sits in the middle of the rest.
  // left: a card at the lower left covers this much; the picture moves to the right of it.
  const setCovered = (px, left = 0) => { seen.want = Math.min(px, seen.h * 0.42) / 2; seen.aside = -Math.min(left, seen.w * 0.36) / 2; };
  // Every frame. shake: anything that jolts the view, before the picture is shifted clear of the panels.
  function step(dt, shake = () => {}) {
    clock += dt;
    if (shift) { shift.t += dt / shift.sec; const k = ease(clamp(shift.t)), w = wanted(shift.v), up = Math.sin(Math.min(1, shift.t) * Math.PI) * Math.min(0.10, shift.e.distanceTo(w.eye) * 0.05); eye.lerpVectors(shift.e, w.eye, k); eye.y += up; look.lerpVectors(shift.l, w.look, k); fov = shift.f + (w.fov - shift.f) * k; if (shift.t >= 1) { view = shift.v; const s = shift; shift = null; s.done(true); } }
    else { const w = wanted(view); if (spec(view).on) { walked += Math.abs(w.eye.x - eye.x); eye.copy(w.eye); look.copy(w.look); } }
    bob += (Math.min(1, walked * 20) - bob) * Math.min(1, dt * 6); walked *= Math.exp(-dt * 8);
    const sway = calm ? 0 : 1; camera.position.set(eye.x + Math.sin(clock * 0.9) * 0.0025 * sway, eye.y + (Math.sin(clock * 1.7) * 0.003 + Math.abs(Math.sin(clock * 4.2)) * 0.035 * bob) * sway, eye.z + Math.sin(clock * 2.1) * 0.012 * bob * sway); camera.fov = widen(fov); camera.lookAt(look); if (shift) { glance.yaw *= Math.exp(-dt * 5); glance.pitch *= Math.exp(-dt * 5); } if (glance.yaw || glance.pitch) { camera.rotateOnWorldAxis(UPWARD, glance.yaw); camera.rotateX(glance.pitch); } { const k = calm || !dt ? 1 : 1 - Math.exp(-dt * (shift ? 6 : 2.2)); seen.up += (seen.want - seen.up) * k; seen.side += (seen.aside - seen.side) * k; } shake(camera); camera.setViewOffset(seen.w, seen.h, seen.side, seen.up, seen.w, seen.h); camera.updateMatrixWorld(true);
  }
  // From a point on the canvas (CSS pixels) to a line of sight.
  const caster = new THREE.Raycaster(); function sight(x, y) { const r = canvas.getBoundingClientRect(); caster.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera); return caster.ray; }
  // Where a place in the scene lands on the canvas, in CSS pixels; null when it is behind the viewer.
  function onScreen(p) { const q = p.clone().project(camera), r = canvas.getBoundingClientRect(); return q.z > 1 ? null : { x: (q.x + 1) / 2 * r.width, y: (1 - q.y) / 2 * r.height }; }
  return { eye, look, seen, step, setView, goView, turnHead, size, setCovered, sight, onScreen, canvasBox: () => canvas.getBoundingClientRect(), view: () => view, moving: () => !!shift, hurry: (yes) => { hurried = yes; }, get hurried() { return hurried; } };
}

// Pictures the graphics chip has not finished yet. On a slow chip they would pile up unseen until everything stops for a second or more,
// so the player skips a picture while two are still being drawn. Shadows are redrawn for every other picture: nothing moves fast enough to show it.
export function createDrawing(renderer, scene, camera) {
  const gl = renderer.getContext(), drawing = []; let turn = 0; renderer.shadowMap.autoUpdate = false;
  return {
    behind() { while (drawing.length) { const s = gl.clientWaitSync(drawing[0], 0, 0); if (s === gl.TIMEOUT_EXPIRED) break; gl.deleteSync(drawing.shift()); } return drawing.length > 1; },
    draw(dt) { renderer.shadowMap.needsUpdate = !(turn = (turn + 1) % 2) || !dt; renderer.render(scene, camera); const sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (sent) { drawing.push(sent); gl.flush(); } },
    // Everything that can come into the picture later is built and drawn once now, behind the loading screen, so nothing is built during play.
    // `show`: objects to draw once; undo takes them away again. Returns how many graphics programs there are, for the test.
    async warm({ show = [], undo = () => {} } = {}) {
      const hidden = [], front = camera.getWorldDirection(V3()).multiplyScalar(1.2).add(camera.position), group = new THREE.Group(), homes = show.map((o) => [o, o.parent, o.visible, o.position.clone()]);
      for (const o of show) { group.add(o); o.position.copy(front); o.visible = true; } scene.add(group);
      scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; hidden.push([o]); } });
      await renderer.compileAsync(scene, camera); renderer.render(scene, camera);
      for (const o of hidden) if (Array.isArray(o)) o[0].frustumCulled = true; else o.visible = false;
      for (const [o, parent, seen, at] of homes) { o.removeFromParent(); parent?.add(o); o.visible = seen; o.position.copy(at); } scene.remove(group); undo();
      return renderer.info.programs.length;
    },
    // Small pictures of the kit, taken from the real models behind the loading screen. things: { name: [object, turn (radians)] }. light(): an even light for the picture.
    pictures(things, seen, { light = () => {}, w = 320, h = 220, tile = 0xe9e6de, bright = 1.9, env: glow = 2.6 } = {}) {
      const out = {}, away = [], at = V3(0, 0.62, -0.35), back = scene.background, was = { fov: camera.fov, aspect: camera.aspect, exposure: renderer.toneMappingExposure }, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      for (const o of scene.children) if (o.visible && !o.isLight) { away.push(o); o.visible = false; } scene.background = new THREE.Color(tile); const size = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w * 2, h * 2, false); camera.clearViewOffset(); camera.fov = 24; camera.aspect = w / h; camera.position.copy(at).add(V3(0, 0.30, -0.34)); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); renderer.toneMappingExposure = bright;
      const gap = camera.position.distanceTo(at), env = scene.environmentIntensity; scene.environmentIntensity = glow; light();
      for (const [name, [o, turnBy]] of Object.entries(things)) {
        const home = [o.parent, o.visible, o.position.clone(), o.quaternion.clone(), o.scale.clone()], g = new THREE.Group(); o.position.set(0, 0, 0); o.quaternion.setFromEuler(new THREE.Euler(...turnBy)); o.visible = true; g.add(o); scene.add(g); g.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(o), c = b.getCenter(V3()), size3 = b.getSize(V3()), wide = Math.max(size3.x, (size3.y * 0.75 + size3.z * 0.66) * (w / h)), k = (2 * gap * Math.tan(THREE.MathUtils.degToRad(12)) * (w / h) * 0.74) / wide; g.scale.setScalar(k); g.position.copy(at).addScaledVector(c, -k); g.updateMatrixWorld(true);
        renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); const q = cv.getContext('2d'); q.drawImage(renderer.domElement, 0, 0, w, h); out[name] = cv.toDataURL('image/webp', 0.86);
        o.removeFromParent(); home[0]?.add(o); o.visible = home[1]; o.position.copy(home[2]); o.quaternion.copy(home[3]); o.scale.copy(home[4]); scene.remove(g);
      }
      for (const o of away) o.visible = true; scene.environmentIntensity = env; scene.background = back; camera.fov = was.fov; camera.aspect = was.aspect; renderer.toneMappingExposure = was.exposure; renderer.setPixelRatio(size); renderer.setSize(seen.w, seen.h, false); return out;
    },
  };
}
