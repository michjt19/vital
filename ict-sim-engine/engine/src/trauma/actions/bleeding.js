// bleeding.js — gloves, the blood sweep, a dressing for the forearm, and a tourniquet if the medic decides to use one.
import { rub, lay, PLACES, NAMES, V3, UP } from './common.js';
import { SWEEP_AREAS } from '../content.js';

function gloves(L) {
  let y0 = null, k = 0; const on = () => { if (L.flags.gloves) return; L.flags.gloves = true; L.med.gloves(true); L.sound.click(); L.act({ type: 'gloves' }); L.done(); };
  const show = () => { const c = L.stage.camera, f = c.getWorldDirection(V3()), r = f.clone().cross(UP).normalize(), u = r.clone().cross(f), at = (x, y, z) => c.position.clone().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z); L.med.to('l', at(-0.04, -0.10, 0.40), f.clone().negate(), u.clone().addScaledVector(r, 0.35).normalize(), { how: 'open', quick: 12 }); L.med.to('r', at(0.05 + 0.02 * k, -0.045 - 0.10 * k, 0.37), f.clone().negate().addScaledVector(r, 0.7).normalize(), u.clone().addScaledVector(r, -0.8).normalize(), { how: 'pinch', quick: 22 }); };
  return { how: 'Pull your gloves on: drag down from your fingers to your wrist.', frame: show, mark: () => ({ at: L.med.wrist('l').addScaledVector(V3(0, 1, 0).applyQuaternion(L.stage.camera.quaternion), 0.10), dir: [0, 1] }), down(p) { y0 = p.y; return true; }, move(p) { if (y0 == null) return; k = Math.min(1, Math.max(0, (p.y - y0) / 130)); if (k >= 1) on(); }, up() { y0 = null; if (!L.flags.gloves) k = 0; },
    spots: () => [{ label: 'Pull them on', run: async () => { for (let i = 1; i <= 12; i++) { k = i / 12; await L.wait(0.06); } on(); } }] };
}
const sweep = (L) => ({ view: 'whole', how: 'Sweep both hands over him, part by part, and look at your gloves. Drag low along his near side to reach under his back.',
  ...rub(L, { places: Object.fromEntries(SWEEP_AREAS.map((a) => [a, PLACES[a]])), how: 'flat', found: (area) => { const r = L.act({ type: 'sweep', area }); if (/^Blood|^Oozing/.test(r.value)) L.med.smear(area === 'armL' ? 0.35 : 0.9); L.note(`${NAMES[area]}: ${r.value}`); } }) });

function dress(L) {
  let w = null, k = 0, last = null; const TURNS = 3, need = () => { if (w) return true; w = L.props.wrap('l'); L.him.cloth.sleeve = Math.max(1, L.him.cloth.sleeve); L.stage.goView('arm'); return true; };
  const NONE = { armR: 'No wound on his right arm.', legL: 'A scrape and a bruise on his left knee, not bleeding.', legR: 'No wound on his right leg.' }; // what he sees where there is nothing to dress
  const show = () => { w.on(k); const a = w.at(k); lay(L, { ...a, part: 'forearm' }, 'pinch', { hand: 'r' }); const e = L.him.joint('lowerarm_l'), h = L.him.joint('hand_l'); L.med.to('l', e.lerp(h, 0.98).add(V3(0, 0.04, 0)), UP, V3(0, 0, 1), { how: 'grip', quick: 12 }); };
  const end = () => { L.act({ type: 'dress', where: 'forearm' }); L.flags.dressed = true; L.note('Forearm cut dressed'); L.done(); };
  return { keep: () => ({ w: !!w, k }), mark: () => (w && k < 1 ? { at: L.him.joint('lowerarm_l').lerp(L.him.joint('hand_l'), 0.42), round: true } : null), start() { if (L.kept?.w) { need(); k = L.kept.k; } },
    view: 'whole', how: () => (w ? 'Pad on the wound. Draw circles round it to wrap it.' : 'Where does the dressing go?'), chips: () => (w ? [] : LIMBS.map(([id, label]) => ({ id, label }))), chip(id) { if (w) return; if (id === 'armL') need(); else if (NONE[id]) L.tell('find', NONE[id]); }, frame() { if (w) show(); },
    down(p) { if (!w) return false; last = p; return true; }, move(p) { if (!last || k >= 1 || !w) return; const a = L.him.joint('lowerarm_l').lerp(L.him.joint('hand_l'), 0.42), c = L.stage.onScreen(a), b = L.stage.canvasBox(); if (!c) return; const ang = (q) => Math.atan2(q.y - b.top - c.y, q.x - b.left - c.x); let d = ang(p) - ang(last); d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); k = Math.min(1, k + Math.abs(d) / (Math.PI * 2 * TURNS)); last = p; if (k >= 1) end(); }, up() { last = null; },
    spots: () => (!w ? [] : [{ label: 'Wrap once', run: async () => { const from = k; for (let i = 1; i <= 16 && k < 1; i++) { k = Math.min(1, from + i / 16 / TURNS + 1e-6); await L.wait(0.05); } if (k >= 1) end(); } }]),
    stop() { if (k < 1 && w) { w.mesh.removeFromParent(); L.props.forget(w.mesh); w = null; } } }; // not finished: it comes off, and goes on again when he is dressed next
}
const LIMBS = [['armL', 'Left arm', 'upperarm', 'L'], ['armR', 'Right arm', 'upperarm', 'R'], ['legL', 'Left leg', 'thigh', 'L'], ['legR', 'Right leg', 'thigh', 'R']];
function tourniquet(L) { return { view: 'whole', how: 'Choose the limb. The tourniquet goes on and is wound tight.', chips: () => LIMBS.map(([id, label]) => ({ id, label })), chip(id) { const l = LIMBS.find((x) => x[0] === id); if (!l || L.flags['tq' + id]) return; L.flags['tq' + id] = true; L.props.band(l[2], l[3]); L.sound.strap(); L.act({ type: 'tourniquet', limb: id }); L.note(`Tourniquet on: ${l[1].toLowerCase()}`); L.done(); } }; }

const near = (f) => f.approached;
export default [
  { id: 'gloves', tab: 'hands', label: 'Put on gloves', when: (f) => near(f) && !f.gloves, make: gloves },
  { id: 'sweep', tab: 'hands', label: 'Sweep for blood', when: near, bare: 'all', make: sweep },
  { id: 'dress', tab: 'kit', label: 'Pressure dressing', when: (f) => near(f) && !f.dressed, bare: true, make: dress },
  { id: 'tourniquet', tab: 'kit', label: 'Tourniquet', when: near, bare: 'all', make: tourniquet },
];
