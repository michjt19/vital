// scene-safety.js — care under fire (steps 8a to 8e): shoot back, take the corner, call to him, set security, move up, look over his
// arms and legs, drag him into the dugout.
import { rifle } from '../scene/trench.js';
import { HIT_AT } from '../scene/stage.js';
import { THREE } from '../../engine/render.js';
import { rub, PLACES, NAMES, V3, ease } from './common.js';

const FAR_END = V3(8.9, 1.05, 0.02), START_X = 5.55, ROUNDS = 9; // where the enemy shoots from; where he is before he crawls; rounds before they pull back [SDV]
// The enemy at the far bend: muzzle flashes and shots until the medic has fired back.
export function arrive(L) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd79a, map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); sp.scale.setScalar(0.42); sp.position.copy(FAR_END); L.stage.scene.add(sp);
  L.stage.place(START_X, HIT_AT.z); L.flags.enemy = true; L.flags.fired = 0; let next = 0.8, left = 0;
  const stop = L.always((dt) => { const f = Math.max(0, sp.material.opacity - dt * 14); sp.material.opacity = f; if (!L.flags.enemy) { if (f <= 0) { stop(); L.stage.scene.remove(sp); } return; } if (L.t > next) { if (!left) left = 2 + Math.floor(Math.random() * 3); L.sound.shot(0.55); if (!L.reduced) { sp.material.opacity = 0.9; sp.material.rotation = Math.random() * 6; L.stage.flash(FAR_END, 9); } left--; next = L.t + (left ? 0.12 : 1.6 + Math.random() * 2.4); } });
  setTimeout(() => L.tell('him', "I'm hit! I'm hit!"), 900);
}
const glow = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(0.25, 'rgba(255,205,120,.8)'); r.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

function fire(L) {
  const gun = L.flags.gun ||= rifle(); gun.visible = true; L.stage.scene.add(gun); gun.geometry.getAttribute('ao') || gun.geometry.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(gun.geometry.attributes.position.count).fill(255), 1, true));
  let out = false, up = 0, kick = 0, next = 0, shots = 0;
  const lean = (yes) => { out = yes; L.stage.goView(yes ? 'cover' : 'tucked', 0.35); if (!yes && shots) { L.act({ type: 'corner' }); shots = 0; if (L.flags.enemy && L.flags.fired >= ROUNDS) { L.flags.enemy = false; L.tell('team', "They've pulled back round the bend!"); } } };
  return {
    view: 'tucked', how: 'Press and hold to lean out and shoot. Let go to get back behind the corner.', end: 'Lower rifle',
    mark: () => ({ screen: [0.5, 0.40], hold: true }), down() { lean(true); return true; }, up() { lean(false); },
    spots: () => [{ label: 'Lean out, shoot, get back', run: async () => { lean(true); await L.wait(1.5); lean(false); await L.wait(0.4); } }],
    frame(dt) {
      up += ((out ? 1 : 0.35) - up) * Math.min(1, dt * 9); kick *= Math.exp(-dt * 16);
      const c = L.stage.camera, f = c.getWorldDirection(V3()), r = f.clone().cross(V3(0, 1, 0)).normalize(), u = r.clone().cross(f); gun.position.copy(c.position).addScaledVector(f, 0.36 - kick * 0.03).addScaledVector(r, 0.10 * (1 - up) + 0.012).addScaledVector(u, -0.098 - 0.13 * (1 - up)); gun.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().addScaledVector(u, kick * 0.05 - (1 - up) * 0.35).normalize(), u, r)); gun.quaternion.normalize();
      const at = (x, y, z) => gun.localToWorld(V3(x, y, z)); gun.updateMatrixWorld(true); L.med.to('r', at(-0.058, -0.045, 0.012), r, f.clone().addScaledVector(u, -0.35).normalize(), { how: 'grip', quick: 40 }); L.med.to('l', at(0.20, 0.012, 0), u.clone().negate(), f.clone().addScaledVector(r, 0.35).normalize(), { how: 'grip', quick: 40 });
      if (out && up > 0.8 && L.t > next) { next = L.t + 0.13; L.sound.shot(1); kick = 1; if (!shots++) L.act({ type: 'fire' }); L.flags.fired++; }
    },
    stop() { if (out) lean(false); gun.visible = false; },
  };
}
// Something said, picked from a few lines. Every line is accepted; only the right one is the step.
const speak = (L, how, lines) => ({ how, chips: () => lines.map(([id, label]) => ({ id, label })), chip(id) { const l = lines.find((x) => x[0] === id); if (!l) return; L.tell('me', l[1]); l[2]?.(); L.done(); } });
const reply = (L, who, text, sec = 1.1) => setTimeout(() => !L.over() && L.tell(who, text), sec * 1000);
const call = (L) => speak(L, 'Shout to him. Pick what you say.', [
  ['still', 'Lie still and wait for me!', () => reply(L, 'him', 'Hurry!')],
  ['fight', 'Shoot back if you can! Get to cover! Treat yourself!', () => { L.act({ type: 'order' }); if (!L.flags.crawled) { L.flags.crawled = true; let k = 0; const from = L.him.spot.position.x, stop = L.always((dt) => { k = Math.min(1, k + dt / 4); if (L.flags.approached || k >= 1) stop(); L.stage.place(from + (HIT_AT.x - from) * ease(k) + Math.sin(k * 19) * 0.012 * (1 - k), HIT_AT.z); }); } reply(L, 'him', "I can't... I can't get my breath...", 3.2); }],
  ['armor', 'Take your armor off!', () => reply(L, 'him', "I can't!")],
]);
const team = (L) => speak(L, 'Tell the two Soldiers with you what to do.', [
  ['carry', 'Leave the corner and help me carry him!', () => reply(L, 'team', "We can't leave the corner open!")],
  ['cover', 'You two, hold that corner. Cover me while I move up!', () => { L.act({ type: 'security' }); L.flags.secure = true; reply(L, 'team', 'Got it! Covering!'); if (L.flags.enemy) L.sound.burst(4, 0.5); }],
  ['cease', 'Stop shooting!', () => reply(L, 'team', "They're still out there!")],
]);
function moveUp(L) { return { how: 'Moving up to him.', async start() { L.sound.drag(); await L.stage.goView('legs', L.reduced ? 0 : 2.6); L.act({ type: 'approach' }); L.flags.approached = true; L.stage.squad?.show('low'); L.stage.place(L.him.spot.position.x, HIT_AT.z); L.him.go('lying', L.reduced ? 0 : 1.4); L.done(); } }; }

const LIMB = { LA: PLACES.armL, RA: PLACES.armR, LL: PLACES.legL, RL: PLACES.legR }, LIMB_NAME = { LA: NAMES.armL, RA: NAMES.armR, LL: NAMES.legL, RL: NAMES.legR };
const limbs = (L) => ({ view: 'limbs', how: 'Run your hand along each arm and leg. Look for heavy bleeding.', ...rub(L, { places: LIMB, how: 'flat', name: (id) => LIMB_NAME[id], found: (id) => { L.act({ type: 'limbCheck', limb: id }); L.note(`${LIMB_NAME[id]}: no heavy bleeding`); } }) });

function drag(L) {
  const REACH = 0.66, PX = 190; let from = null, y0 = 0, x0 = 0, busy = false;
  const zAt = (x) => HIT_AT.z * ease((x - 0.5) / 1.8), put = (x) => { const k = Math.max(0, x); L.stage.place(k, zAt(k)); };
  const hands = () => { const n = L.him.joint('neck_01'), g = n.clone().add(V3(0.05, 0.015, 0)); for (const [s, z] of [['l', 0.05], ['r', -0.05]]) L.med.to(s, g.clone().add(V3(0, 0, z)), V3(-0.55, 0.83, 0), V3(0.8, -0.5, 0), { how: 'grip', quick: 30 }); };
  const there = async () => { if (busy || L.him.spot.position.x > 0.02) return; busy = true; L.stage.place(0, 0); L.sound.cover(1); L.med.away('l'); L.med.away('r'); L.him.go('lying', L.reduced ? 0 : 1.2); await L.stage.goView('beside', L.reduced ? 0 : 1.6); L.act({ type: 'setDown' }); L.flags.cover = true; L.done(); };
  return {
    view: 'pull', how: 'Grab the handle behind his neck. Pull down the screen, let go, and pull again until he is under the roof.',
    async start() { await L.him.go('dragged', L.reduced ? 0 : 0.9); }, frame() { if (!busy) hands(); }, mark: () => (busy ? null : { at: L.him.joint('neck_01'), dir: [0, 1] }),
    down(p) { if (busy) return true; from = L.him.spot.position.x; y0 = p.y; x0 = p.x; L.sound.drag(); return true; },
    move(p) { if (from == null || busy) return; const k = Math.min(1, Math.max(0, (p.y - y0) / PX, Math.hypot(p.x - x0, p.y - y0) / PX * (p.y > y0 ? 1 : 0))); put(from - REACH * k); there(); }, up() { from = null; there(); },
    spots: () => [{ label: 'Pull', run: async () => { if (busy) return; const x = L.him.spot.position.x; L.sound.drag(); for (let i = 1; i <= 14; i++) { put(x - REACH * ease(i / 14)); await L.wait(0.055); } there(); } }],
    stop() { if (!busy) L.him.go('lying', 0.8); },
  };
}
const before = (f) => !f.approached, open = (f) => f.approached && !f.cover;
export default [
  { id: 'fire', tab: 'hands', label: 'Return fire', when: before, make: fire },
  { id: 'call', tab: 'talk', label: 'Call to him', when: before, make: call },
  { id: 'team', tab: 'talk', label: 'Direct the security team', when: before, make: team },
  { id: 'moveUp', tab: 'move', label: 'Move up to him', when: before, make: moveUp },
  { id: 'limbs', tab: 'hands', label: 'Look over his arms and legs', when: open, make: limbs },
  { id: 'drag', tab: 'move', label: 'Drag him to cover', when: open, make: drag },
];
