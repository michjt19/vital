// stage.js — medical lane scene: puts the aid station, the patient, the others, the medic's arms, the kit and the camera together and draws them.
// The lane's player (lane/player.js) and the hands-on actions (medical/actions/) drive it. It shows things; it never decides anything about the run.
import { THREE, disposeTree } from '../../engine/render.js';
import { createEyes, createDrawing } from '../../lane/eyes.js';
import { makeTextures, releaseTextures, LOCAL } from '../../trauma/scene/cloth.js';
import { grade } from '../../trauma/scene/film.js';
import { plainLight } from '../../trauma/scene/light.js';
import { makeMedic } from '../../trauma/scene/medic.js';
import { makeRoom, lightRoom, PLACE } from './room.js';
import { makePatient, makeOther } from './patient.js';
import { makeThings } from './things.js';

const EXPOSURE = 0.80;
// Where the medic's eyes are and what they look at. `on`: measured from where the patient is, so the view goes along to the litter.
export const VIEWS = {
  door: { eye: [-0.62, 1.60, -2.12], look: [0.42, 1.04, 0.35], fov: 62 },
  friend: { eye: [0.42, 1.60, -1.30], look: [1.50, 1.36, 1.10], fov: 46 },
  front: { on: true, eye: [-0.10, 1.52, -1.30], look: [-0.06, 1.00, 0.02], fov: 62 },          // sitting: all of him
  sitFace: { on: true, eye: [-0.06, 1.42, -0.98], look: [-0.06, 1.32, -0.20], fov: 42 },
  sitChest: { on: true, eye: [-0.06, 1.40, -0.98], look: [-0.06, 1.14, -0.10], fov: 48 },
  sitThigh: { on: true, eye: [-1.02, 1.18, -0.78], look: [-0.23, 0.79, -0.27], fov: 42 },
  sitArm: { on: true, eye: [-0.30, 1.32, -0.98], look: [-0.20, 0.92, -0.28], fov: 46 },
  sitArmR: { on: true, eye: [0.24, 1.36, -1.02], look: [0.20, 0.98, -0.20], fov: 50 },
  over: { on: true, eye: [-0.36, 1.56, -0.94], look: [-0.40, 0.78, 0.02], fov: 62 },            // lying: head to hips
  all: { on: true, eye: [-0.05, 1.70, -1.22], look: [-0.06, 0.72, 0.04], fov: 72 },             // lying: head to feet
  face: { on: true, eye: [-0.62, 1.30, -0.62], look: [-0.86, 0.84, -0.02], fov: 44 },
  chest: { on: true, eye: [-0.44, 1.34, -0.72], look: [-0.55, 0.80, 0.0], fov: 50 },
  thigh: { on: true, eye: [0.26, 1.30, -0.90], look: [0.20, 0.74, -0.10], fov: 48 },
  arm: { on: true, eye: [-0.16, 1.22, -0.84], look: [-0.24, 0.73, -0.27], fov: 42 },
  elbow: { on: true, eye: [-0.26, 1.16, -0.82], look: [-0.36, 0.73, -0.28], fov: 38 },
  armR: { on: true, eye: [-0.20, 1.44, -0.56], look: [-0.40, 0.80, 0.24], fov: 50 },
  sting: { on: true, eye: [-0.36, 1.34, -0.14], look: [-0.28, 0.96, 0.20], fov: 42 },          // lying: the sting on his right forearm
  oxygen: { eye: [-0.86, 1.46, -0.66], look: [-1.40, 0.88, 0.40], fov: 44 },
  tray: { eye: [0.74, 1.50, -1.36], look: [0.98, 0.88, -0.74], fov: 46 },
  desk: { eye: [0.42, 1.52, -1.35], look: [0.35, 0.82, -2.35], fov: 52 },
  litter: { eye: [-0.10, 1.68, -1.10], look: [-0.02, 0.74, 0.42], fov: 66 },
  crew: { eye: [-0.12, 1.64, -0.95], look: [0.35, 1.18, 0.95], fov: 64 },
};
export const LITTER_Z = 0.74; // where the ambulance litter stands, on the far side of the table
const FRIEND = { name: 'friend', skin: 0xb98a6a, shirt: 0x55585d, shorts: 0x191a1d, hair: 0x120d0a, brows: 0x5a4a40, shoe: 0x2f3338, trim: 0xb0503a, sole: 0xe4e1d8, sock: 0xe0dfda };
const CREW = [{ name: 'crew one', skin: 0xf0d8c6, uniform: 0x1d2a40, trousers: 0x181d26, hair: 0x2b1e14 }, { name: 'crew two', skin: 0x8a6048, uniform: 0x1d2a40, trousers: 0x181d26, hair: 0x0c0a09, brows: 0x3a302a }];

// Built in parts, with a pause between them, so the page stays usable; `told` hears how far it is (0 to 1).
export async function createStage(canvas, files, { calm = false, told = () => {} } = {}) {
  let clean = () => {}; const part = (k) => { try { told(k); } catch (e) { clean(); throw e; } return new Promise((go) => setTimeout(go)); }; // told() throws when the lane was closed while loading
  await makeTextures((k) => part(0.18 * k), ['weave', 'camo']); // the medic's own sleeves
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keepPicture });
  grade(renderer); renderer.toneMappingExposure = EXPOSURE; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1.6, 0.03, 20), shared = {}; scene.background = new THREE.Color(0x0b0d0f); let lights = null, him = null;
  clean = () => { disposeTree(scene); for (const t of Object.values(shared)) t.dispose(); him?.dispose(); lights?.env.dispose(); releaseTextures(); renderer.dispose(); renderer.forceContextLoss(); };
  const room = makeRoom(scene); await part(0.30); lights = lightRoom(scene, renderer, scene); await part(0.38);
  him = makePatient(scene, files, renderer, shared); await part(0.55);
  const friend = makeOther(scene, files, FRIEND, shared, { arms: 'folded' }); friend.place(PLACE.friend.x, PLACE.friend.z, 205); await part(0.62);
  const crew = CREW.map((w) => makeOther(scene, files, w, shared, { arms: 'rail', nod: 14 })); crew[0].place(-0.42, 1.30, 180); crew[1].place(1.27, LITTER_Z, 270); for (const c of crew) c.spot.visible = false; await part(0.74);
  const R = { scene, canvas, camera }, med = makeMedic(R, files, { clean: true }); // arms only
  for (const m of Object.values(med.meshes)) { const P = m.geometry.attributes.position, a = new Float32Array(P.array); for (let i = 1; i < a.length; i += 3) a[i] += 3; m.geometry.setAttribute('refp', new THREE.BufferAttribute(a, 3)); } // the camouflage is laid out on the garment itself, well clear of the mud line the trauma lane uses
  plainLight({ traverse() {} }, Object.values(med.meshes)); for (const l of [LOCAL.me.a, LOCAL.me.b]) { l.value[0].set(0.62, 0.61, 0.58); l.value[1].setScalar(0); l.value[2].setScalar(0.20); l.value[3].setScalar(-0.05); } LOCAL.me.ax.value.set(0, 1, -9); await part(0.80);
  const stage = { THREE, scene, camera, renderer, room, him, friend, crew, med, calm }, things = makeThings(stage); await part(0.92);

  const eyes = createEyes({ canvas, camera, renderer, VIEWS, spot: him.spot, calm, first: 'door' }), drawing = createDrawing(renderer, scene, camera), extra = new Set(); let life = { rate: 24, effort: 0 };
  // The shadow light stays over whoever is being looked after: it moves with him to the litter.
  const step = (dt) => {
    const br = him.update(dt, life); friend.update(dt); for (const c of crew) c.update(dt); eyes.step(dt); med.update(dt, camera); things.step(dt, br, !him.moving());
    lights.key.target.position.z = 0.10 + him.spot.position.z * 0.8; lights.key.position.z = -0.72 + him.spot.position.z * 0.8;
    for (const fn of extra) fn(dt, br); swapUnseen(); if (!eyes.hurried) drawing.draw(dt); return br;
  };
  // People come and go while the medic looks elsewhere, or behind a dark screen, never in front of their eyes. at: a place that must be out of view.
  const waiting = []; const unseen = (p) => { const q = p.clone().project(camera); return q.z > 1 || Math.abs(q.x) > 1.25 || Math.abs(q.y) > 1.25; };
  function swapUnseen() { for (let i = waiting.length; i--;) if (eyes.hurried || calm || unseen(waiting[i].at)) waiting.splice(i, 1)[0].run(); }
  const whenUnseen = (at, run) => { waiting.push({ at, run }); };
  // Light for the small pictures of the kit: brighter, and from in front.
  const pictures = (list) => { const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(-0.5, 1.6, -1.6); l.target.position.set(0, 0.62, -0.35); scene.add(l, l.target); const out = drawing.pictures(list, eyes.seen, { bright: 1.15, env: 1.1 }); scene.remove(l, l.target); return out; };
  return Object.assign(stage, { things, lights, pictures, hurry: eyes.hurry, setView: eyes.setView, goView: eyes.goView, turnHead: eyes.turnHead, view: eyes.view, moving: eyes.moving, size: eyes.size, setCovered: eyes.setCovered, step, behind: drawing.behind, sight: eyes.sight, onScreen: eyes.onScreen, canvasBox: eyes.canvasBox, warm: drawing.warm, whenUnseen, waiting, setLife: (l) => { life = l; }, each: (fn) => { extra.add(fn); return () => extra.delete(fn); }, dispose() { extra.clear(); clean(); } });
}
