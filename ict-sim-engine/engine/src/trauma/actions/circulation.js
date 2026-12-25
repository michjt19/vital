// circulation.js — wrist pulses, counting the pulse, skin, saline lock, IO, and giving medicine by hand: pills, a shot, a nose spray,
// a push through the line. The form takes what the medic decides; the hands decide how slowly it goes in.
import { slowPush } from '../../engine/motions.js';
import { DRUGS } from '../content.js';
import { counter } from './chest.js';
import { hold, lay, aim, FINE, TOL, V3, UP, tween, lower, armView, faceView, handsView } from './common.js';

const SIDE = { L: 'left', R: 'right' };
// Fingers on a wrist: each beat shows as a small ring under the fingertips, and is heard.
function beats(L) { const ring = L.props.ring(); let last = null; return { at(point, normal, on) { ring.visible = on; if (!on) { last = null; return; } const v = L.vitals(), k = L.pulse % 1, strong = v.strength === 'strong'; if (last != null && k < last) L.sound.beat(strong); last = k; ring.position.copy(point).addScaledVector(normal, 0.004); ring.quaternion.setFromUnitVectors(V3(0, 0, 1), normal); ring.scale.setScalar(0.5 + k * 1.1); ring.material.opacity = (strong ? 0.75 : 0.22) * Math.max(0, 1 - k * 1.6); }, off() { ring.visible = false; } }; }
export const wristSpot = (L, s) => { const q = L.parts.spot(['forearm', s, 0.93], L.stage.camera.position); return { ...q, key: s }; };
const feelWrist = (L, q) => L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'two', quick: 24 });
function wrists(L) {
  const felt = new Set(L.kept?.felt), b = beats(L), h = hold(L, { sec: TOL.feelSec, where: (p) => { const x = p.hit(); return x && (x.part === 'hand' && x.u < 0.5 || x.part === 'forearm' && x.u > 0.62) ? wristSpot(L, x.side) : null; }, touch: (q) => { const now = wristSpot(L, q.key); feelWrist(L, now); b.at(now.point, now.normal, true); }, off: () => { b.off(); L.med.away('r'); }, full: (q) => { felt.add(q.key); const r = L.act({ type: 'wrist', side: q.key }); L.note(`Pulse, ${SIDE[q.key]} wrist: ${r.value}`); } });
  return { ...h, keep: () => ({ felt: [...felt] }), mark: () => { const s = ['L', 'R'].find((x) => !felt.has(x)); return s ? { at: wristSpot(L, s).point, hold: true } : null; }, view: L.flags.sitting ? handsView(L) : 'whole', how: 'Press two fingers on a wrist and hold until you can feel the beat. Then the other wrist.', spots: () => ['R', 'L'].map((s) => ({ label: `Feel his ${SIDE[s]} wrist`, run: () => h.press(wristSpot(L, s)) })), stop: () => b.off() };
}
function pulse(L) { const b = beats(L), c = counter(L, { type: 'countPulse', unit: 'beat', word: 'How many beats', view: armView(L), hand: () => { const q = wristSpot(L, 'L'); feelWrist(L, q); b.at(q.point, q.normal, true); } }); return { ...c, stop: () => b.off() }; }
function skin(L) {
  const h = hold(L, { sec: 1.2, where: (p) => { const x = p.hit(); return x && ['torso', 'neck', 'head', 'upperarm'].includes(x.part) ? { ...x, key: 'skin' } : null; }, touch: (x) => lay(L, x, 'flat'), off: () => L.med.away('r'), full: () => { const r = L.act({ type: 'skin' }).finding; L.note(`Skin under his clothing: ${r.covered.toLowerCase()}. Hands and face: ${r.handsAndFace.toLowerCase()}`); L.done(); } });
  return { ...h, view: 'chest', how: 'Press your hand on his neck or chest and hold.', spots: () => [{ label: 'Feel his skin', run: () => h.press({ ...L.parts.spot(['torso', 'R', 0.86, 20]), turn: 20, key: 'skin' }) }] };
}

// ---------- a line ----------
const vein = (L) => { const q = L.parts.spot(['forearm', 'L', 0.05], L.stage.camera.position); return { ...q, normal: q.normal.lerp(UP, 0.4).normalize() }; };
function lock(L) {
  let step = L.kept?.step || 'wipe', far = 0, last = null, k = 0, from = null, t0 = null; const w = L.props.wipe(), c = L.props.ivCath(), port = L.props.port(); const begin = () => { t0 ??= L.t; };
  const band = L.props.ivBand(); let blood = false;
  const HOW = { wipe: 'Band on. Scrub the inside of his elbow: drag back and forth.', in: 'Slide the needle in until you see blood, then run the catheter off it: drag toward his shoulder.', flush: 'Needle in sharps, band off. Screw the lock on and flush it: press and hold.' };
  const at = () => vein(L), toShoulder = () => at().along.clone().negate();
  const place = (o, lift, slide) => { const q = at(), d = toShoulder(); if (!o.parent) L.stage.scene.add(o); const y = q.normal.clone().multiplyScalar(0.96).addScaledVector(d, -0.28).normalize(), out = d.clone().negate().multiplyScalar(0.94).addScaledVector(q.normal, 0.34).normalize(); o.position.copy(q.point).addScaledVector(q.normal, lift).addScaledVector(out, slide); o.quaternion.setFromUnitVectors(UP, out); void y; return { q, out }; };
  const wipe = (q) => { begin(); L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'tips', quick: 28 }); if (last) far += Math.min(0.05, last.distanceTo(q.point)); last = q.point.clone(); if (far >= TOL.cleanM) { step = 'in'; L.med.drop('r')?.removeFromParent(); L.refresh(); } };
  const thread = (v) => { begin(); k = Math.max(k, Math.min(1, v)); if (k >= 0.45 && !blood) { blood = true; L.tell('find', 'Blood in the chamber.'); } if (k >= 1 && step === 'in') { step = 'flush'; c.removeFromParent(); band.removeFromParent(); L.sound.click(); L.refresh(); } };
  const end = () => { if (L.flags.access) return; place(port, 0.006, 0.012); port.userData.stays = true; L.props.fix(port, 'lowerarm_l'); L.flags.access = 'IV'; L.act({ type: 'access', kind: 'lock', startedAt: t0 }); L.note('Saline lock in, left arm; flushes well'); L.done(); };
  const f = hold(L, { sec: 1.4, where: (p) => { const h = p.hit(); return h && ['forearm', 'upperarm'].includes(h.part) && h.side === 'L' ? { key: 'lock' } : null; }, touch: () => place(port, 0.006, 0.012), full: end });
  return { view: armView(L, 0.1), how: () => HOW[step], keep: () => ({ step }), mark: () => { const q = at(), up = toShoulder(), s = q.point; return step === 'wipe' ? { at: s.clone().addScaledVector(up, -0.03), to: s.clone().addScaledVector(up, 0.03), both: true } : step === 'in' ? { at: s.clone().addScaledVector(up, -0.06), to: s.clone().addScaledVector(up, 0.10) } : { at: s, hold: true }; },
    async start() { L.him.cloth.sleeve = 2; if (L.kept) { if (step === 'wipe') L.med.hold('r', w, [0, 0.010, 0]); if (step === 'flush') band.removeFromParent(); return; } L.act({ type: 'veinCheck' }); L.med.hold('r', w, [0, 0.010, 0]); L.tell('find', 'You find a good vein at his elbow.'); },
    down(p) { if (step === 'flush') return f.down(p); const h = p.hit(); if (!h || h.side !== 'L' || !['forearm', 'upperarm', 'hand'].includes(h.part)) return false; from = p; last = null; if (step === 'wipe') wipe(h); return true; }, move(p) { if (step === 'flush') return f.move(p); if (!from) return; if (step === 'wipe') { const h = p.hit(); if (h) wipe(h); return; } thread(Math.hypot(p.x - from.x, p.y - from.y) / 130); }, up() { from = null; f.up(); },
    frame() { if (step === 'in') { const { q, out } = place(c, 0.004, 0.045 * (1 - k)); const g = c.position.clone().addScaledVector(out, 0.03); L.med.to('r', g, q.normal, aim(L, g, q.normal, 'r', FINE), { how: 'fine', quick: 26 }); } if (step === 'flush') { const { q } = place(port, 0.006, 0.012); L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.03), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'fine', quick: 22 }); } f.frame(); },
    spots: () => [{ wipe: { label: 'Scrub the inside of his elbow', run: async () => { for (let i = 0; i < 24 && step === 'wipe'; i++) { const q = at(); q.point.addScaledVector(q.along, ((i % 4) - 1.5) * 0.010); wipe(q); await L.wait(0.09); } } }, in: { label: 'Slide the needle in', run: () => tween(L, 1.1, thread) }, flush: { label: 'Attach the lock and flush it', run: () => f.press({ key: 'lock' }) } }[step]],
    stop() { c.removeFromParent(); band.removeFromParent(); if (!L.flags.access) port.removeFromParent(); } };
}
function io(L) {
  const d = L.props.ioDriver(), spotNow = () => { const q = L.parts.spot(['shin', 'R', 0.12, -22]); return { ...q, key: 'shin' }; }; let t0 = null; // one finger width to the inner side of the bump below the knee
  const h = hold(L, { sec: 2, where: (p) => { const x = p.hit(); return x && x.part === 'shin' && x.u < 0.45 ? { ...spotNow() } : null; }, touch: () => { t0 ??= L.t; const q = spotNow(); d.position.copy(q.point); d.quaternion.setFromUnitVectors(UP, q.normal); if (!d.parent) L.stage.scene.add(d); L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.10), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'grip', quick: 24 }); }, off: () => { d.removeFromParent(); L.med.away('r'); }, full: () => { L.act({ type: 'access', kind: 'io', startedAt: t0 }); L.flags.access ||= 'IO'; L.flags.io = true; L.sound.click(); L.note('IO needle in, right shin'); L.done(); } });
  const q0 = spotNow().point; return { ...h, async start() { L.him.cloth.shin = 1; L.sound.snip(); }, view: { eye: [q0.x + 0.12, q0.y + 0.46, q0.z - 0.46], look: [q0.x, q0.y - 0.02, q0.z], fov: 50 }, how: 'Trouser leg cut, skin cleaned. Press the driver one finger width to the inner side of the bump below his right knee, square to the bone, and hold.', spots: () => [{ label: 'Drive the needle into his right shin', run: () => h.press(spotNow()) }], stop: () => d.removeFromParent() };
}

// ---------- medicine ----------
export { DRUGS };
export const ROUTES = [['PO', 'By mouth'], ['IM', 'Into the muscle (IM)'], ['IN', 'Up the nose (IN)'], ['IV', 'Into the vein (IV)'], ['IO', 'Into the bone (IO)']], UNITS = ['mg', 'g', 'mg/kg', 'mL'];
const opts = (list) => `<option value="">Choose</option>${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}`;
function medicine(drug, name) {
  return (L) => {
    let dose = null, t0 = null, k = 0, S = [], y = null; const syr = L.props.syringe(), pills = L.props.pills();
    const give = () => { const push = ['IV', 'IO'].includes(dose.route), r = push ? slowPush(S, { minSec: TOL.slowPushSec }) : null, slow = !!r && !r.tooFast, action = { type: 'med', drug, dose: dose.dose, unit: dose.unit, route: dose.route, ...(push ? { slow, overMin: slow ? 1 : 0, startedAt: t0 } : {}) };
      if (L.check?.(action)) { k = 0; S = []; t0 = null; y = null; syr.userData.at = 0; syr.userData.set(1); return; } // Instruction: the syringe is full again, to try once more
      L.act(action); L.note(`${name}: ${dose.dose} ${dose.unit}, ${lower(ROUTES.find((x) => x[0] === dose.route)[1])}${push ? (slow ? ', slow push' : ', fast push') : ''}`); if (dose.route === 'PO') L.tell('him', 'Got it down.'); L.done(); };
    const mouth = () => { const f = L.him.face('mouth'); return { point: f.point, normal: f.normal.multiplyScalar(0.62).addScaledVector(f.up, -0.78).normalize(), key: 'mouth' }; }, nose = () => { const f = L.him.face('nose'); return { point: f.point.addScaledVector(f.up, -0.008), normal: f.normal.multiplyScalar(0.62).addScaledVector(f.up, -0.78).normalize(), key: 'nose' }; }, thigh = () => ({ ...L.parts.spot(['thigh', 'L', 0.5], L.stage.camera.position), key: 'thigh' });
    const at = { PO: mouth, IN: nose, IM: thigh }, VIEW = { PO: faceView(L), IN: faceView(L), IM: 'legs', IV: armView(L, 0.1), IO: 'legs' };
    const showAt = (q) => { if (dose.route === 'PO') { L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.012), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'pinch', quick: 18 }); return; } syr.visible = true; if (!syr.parent) L.stage.scene.add(syr); syr.position.copy(q.point).addScaledVector(q.normal, 0.006); syr.quaternion.setFromUnitVectors(UP, q.normal); L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.092), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'fine', quick: 24 }); };
    const h = hold(L, { sec: 1.5, where: (p) => { const x = p.hit(); if (!x || !dose || !at[dose.route]) return null; return (dose.route === 'IM' ? x.part === 'thigh' : x.part === 'head' || x.part === 'neck') ? at[dose.route]() : null; }, touch: (q, sec) => { showAt(q); if (dose.route !== 'PO') syr.userData.set(1 - Math.min(1, (sec || 0) / 1.5)); }, off: () => { L.med.away('r'); }, full: give });
    const lineAt = () => (dose.route === 'IO' ? L.parts.spot(['shin', 'R', 0.12, -22]) : vein(L)), plunge = (v) => { v = Math.min(1, Math.max(k, v)); if (!S.length) { t0 = L.t; S.push({ v: 0, t: L.t }); } k = v; S.push({ v: k, t: L.t }); syr.userData.set(1 - k); if (k >= 1) give(); };
    const line = () => dose && ['IV', 'IO'].includes(dose.route);
    return {
      mark: () => (!dose ? null : line() ? { at: syr.position.clone().addScaledVector(V3(0, 1, 0).applyQuaternion(syr.quaternion), 0.10), dir: [0, 1], slow: TOL.slowPushSec, wait: k || null } : { at: at[dose.route]().point, hold: true }), filled: () => (line() ? 0 : h.filled()), pushed: () => (line() ? k : null),
      how: () => (!dose ? 'Decide the dose and how to give it.' : line() ? 'Push the plunger: drag down the screen, as slowly or as fast as you mean to.' : { PO: 'Put the pills to his mouth and hold.', IN: 'Hold the sprayer at his nose and press.', IM: 'Press the needle into his thigh and hold.' }[dose.route]),
      async start() { L.sheet(`<form><p class="tl-q">${name}</p><div class="tl-form"><label>Dose<input type="number" step="any" min="0" data-f="dose" required inputmode="decimal"></label><label>Unit<select data-f="unit" required>${opts(UNITS.map((u) => [u, u]))}</select></label><label>Route<select data-f="route" required>${opts(ROUTES)}</select></label></div><div class="tl-row"><button class="primary" data-send="ok">Get it ready</button></div></form>`, { name }); },
      form(d) { if (dose || !(+d.dose > 0) || !d.unit || !d.route) return; if (d.route === 'IV' && L.flags.access !== 'IV') { L.tell('find', 'There is no line in his vein yet.'); return; } if (d.route === 'IO' && !L.flags.io) { L.tell('find', 'There is no IO needle in yet.'); return; } dose = { dose: +d.dose, unit: d.unit, route: d.route }; L.closeSheet(); if (['IV', 'IM', 'IO'].includes(dose.route)) L.flags.wrapped?.open(dose.route === 'IV' ? 1 : 2); L.view(VIEW[dose.route]); if (dose.route === 'PO') L.med.hold('r', pills, [0, 0.002, 0]); L.refresh(); },
      down(p) { if (!dose) return false; if (line()) { y = p; syr.userData.at = k; return true; } return h.down(p); }, move(p) { if (line()) { if (y && k < 1) plunge(syr.userData.at + (p.y - y.y) / 260); return; } h.move(p); }, up() { y = null; h.up(); },
      frame() { if (!dose) return; if (line()) { const q = lineAt(), out = q.normal.clone().multiplyScalar(0.75).addScaledVector(q.along, 0.6).normalize(); showAt({ ...q, normal: out }); } h.frame(); },
      spots: () => (!dose ? [] : line() ? [['Push it slowly', TOL.slowPushSec + 1], ['Push it fast', 1.5]].map(([label, sec]) => ({ label, run: async () => { const a = k, n = Math.ceil(sec / 0.1); for (let i = 1; i <= n && k < 1; i++) { await L.wait(sec / n); plunge(a + ((1 - a) * i) / n); } } })) : [{ label: { PO: 'Give him the pills', IN: 'Spray it into his nose', IM: 'Give the shot in his thigh' }[dose.route], run: () => h.press(at[dose.route]()) }]),
      stop() { syr.removeFromParent(); syr.userData.set(1); },
    };
  };
}
function disarm(L) { return { view: 'whole', how: 'You take his rifle and set it out of his reach.', async start() { L.tell('me', "I'm taking your weapon and your radio for now."); const g = L.stage.gun.position.clone(); L.med.to('r', g.clone().add(V3(0, 0.03, -0.02)), UP, V3(0, 0, 1), { how: 'grip', quick: 12 }); await L.wait(0.7); L.stage.disarm(); L.sound.metal(); await L.wait(0.7); L.flags.disarmed = true; L.act({ type: 'disarm' }); L.note('Weapon and radio out of his reach'); L.done(); } }; }

const care = (f) => f.approached;
export default [
  { id: 'wrists', tab: 'hands', label: 'Feel his wrists', when: care, bare: true, make: wrists },
  { id: 'pulse', tab: 'hands', label: 'Count his pulse', when: care, bare: true, make: pulse },
  { id: 'skin', tab: 'hands', label: 'Feel his skin', when: care, bare: true, chest: true, make: skin },
  { id: 'lock', tab: 'kit', label: 'Saline lock', when: (f) => care(f) && f.access !== 'IV', bare: true, make: lock },
  { id: 'io', tab: 'kit', label: 'IO needle', when: (f) => care(f) && !f.io, bare: 'all', make: io },
  { id: 'disarm', tab: 'move', label: 'Take his weapon', when: (f) => care(f) && !f.disarmed, make: disarm },
  ...DRUGS.map(([drug, label]) => ({ id: 'med-' + drug, tab: 'meds', label, when: care, make: medicine(drug, label) })),
];
