// checks.js — everything the medic checks: does he answer, airway, breathing, breath sounds, skin, pulse, bleeding, and the vital signs.
// A finding is shown only after its own check. DA 7741 lines 7, 9 and 10.
import { FOUND } from '../content.js';
import { counter, beats, later } from '../../lane/moves.js';
import { hold, lay, rub, on, see, aim, chin, atChin, isHead, armsOpen, before, fist, lower, TOL, V3, UP } from './common.js';

const AVPU = { A: 'alert', V: 'answers to voice, confused' };
const speech = (L, f) => { if (f?.speech) L.note(`He speaks in: ${f.speech.toLowerCase()}`); };
const says = (L, f) => { L.speaks(f); speech(L, f); };
const avpu = (L) => ({ view: see(L, 'face'), how: 'You talk to him and watch how he answers.', async start() { L.tell('me', 'Look at me. What is your name? Where are you?'); await L.wait(1.5); const r = L.act({ type: 'avpu' }); L.note(`Mental state: ${r.value}, ${AVPU[r.value]}`); says(L, r.finding); L.done(); } });
const how = (L) => ({ view: see(L, 'face'), how: 'You ask him how he feels.', async start() { L.tell('me', 'How do you feel now?'); await L.wait(1.3); says(L, L.act({ type: 'how' }).finding); L.done(); } });
function airway(L) {
  const h = hold(L, { sec: TOL.airwaySec, where: (p) => (isHead(p.hit()) ? chin(L) : null), touch: () => atChin(L), off: () => L.med.away('r'), full: () => { const r = L.act({ type: 'airway' }); L.note(`Airway: ${lower(r.value)}`); says(L, r.finding); L.done(); } });
  return { ...h, mark: () => ({ at: chin(L).point, hold: true }), view: see(L, 'face'), how: 'Press and hold his chin. Look in his mouth and listen to him breathe.', spots: () => [{ label: 'Hold his chin and look', run: () => h.press(chin(L)) }] };
}
const breaths = (L) => counter(L, { type: 'countBreaths', unit: 'breath', word: 'How many breaths', view: () => see(L, 'chest') });

// ---------- listening ----------
const SIDE = { L: 'left', R: 'right' };
const chestAt = (L, s) => ({ ...on(L, ['torso', s, 0.56, 26], { bare: true }), key: s });
function listen(L) {
  const head = L.props.stethHead(), heard = new Set(L.kept?.heard); let side = null;
  const h = hold(L, { sec: () => 60 / L.vitals().rr, where: (p) => { const b = p.hit(); if (!b || b.part !== 'torso' || b.high < 0.36 || Math.abs(b.turn) > 70 || Math.abs(b.turn) < 7) return null; const s = L.him.skinAt(b.point, b.normal, { bare: true, lift: 0.10 }); return { point: s.point, normal: s.part ? s.normal : b.normal, key: b.turn > 0 ? 'L' : 'R' }; },
    touch: (q) => { side = q.key; L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'pinch', quick: 28, press: -0.016 }); L.steth({ level: 0.42 }); }, off: () => { side = null; L.steth(null); },
    full: (q) => { heard.add(q.key); const r = L.act({ type: 'listen', side: q.key }); L.note(`Breath sounds, ${SIDE[q.key]}: ${r.value}`); if (heard.size === 2) L.done(); } });
  return { ...h, keep: () => ({ heard: [...heard] }), count: () => [heard.size, 2], mark: () => { const s = ['L', 'R'].find((x) => !heard.has(x)); return s ? { at: chestAt(L, s).point, hold: true } : null; }, view: see(L, 'chest'), how: 'Shirt up. Press the stethoscope on one side of his chest for a full breath, then the other side.',
    async start() { L.him.bare(true); L.sound.cloth(); L.props.tray.take('stethHead'); L.med.hold('r', head, [0, 0.016, 0]); },
    frame() { h.frame(); if (!head.parent) return; if (!side) { const q = before(L, [0.19, -0.12, 0.50]); L.med.to('r', q.point, UP, q.F.setY(0).normalize(), { how: 'pinch', quick: 10 }); } L.props.stethTube(head.getWorldPosition(V3()), UP, L.stage.camera); },
    spots: () => ['L', 'R'].filter((s) => !heard.has(s)).map((s) => ({ label: `Listen on his ${SIDE[s]}`, run: () => h.press(chestAt(L, s)) })), stop() { L.him.bare(false); L.props.tray.back('stethHead'); } };
}

// ---------- skin, pulse, bleeding ----------
function skin(L) {
  const at = () => { const f = L.him.face('brow'); return { point: f.point, normal: f.normal, key: 'skin' }; }, h = hold(L, { sec: TOL.skinSec, where: (p) => { const x = p.hit(); return x && ['head', 'neck', 'upperarm', 'forearm'].includes(x.part) ? { ...x, ...(x.part === 'head' ? at() : {}), key: 'skin' } : null; }, touch: (x) => lay(L, x, 'flat', { quick: 18 }), off: () => L.med.away('r'), full: () => { const r = L.act({ type: 'skin' }); L.note(`Skin: ${r.color.toLowerCase()}, ${r.temperature}, ${r.condition}`); L.done(); } });
  return { ...h, mark: () => ({ at: at().point, hold: true }), view: see(L, 'face'), how: 'Lay your hand on his forehead or his arm and hold. Look at the color.', spots: () => [{ label: 'Feel his skin', run: () => h.press(at()) }] };
}
export const wrist = (L) => ({ ...on(L, ['forearm', 'L', 0.93], { bare: true }), key: 'L' });
function pulse(L) { const b = beats(L), c = counter(L, { type: 'countPulse', unit: 'beat', word: 'How many beats', view: see(L, 'arm'), prep: () => armsOpen(L), hand: () => { if (L.him.moving()) return; const q = wrist(L); L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'two', quick: 24 }); b.at(q.point, q.normal, true); } }), form = c.form; return { ...c, form(d) { const r = L.log.filter((e) => e.type === 'countPulse').at(-1)?.result; form(d); if (r) L.note(`Pulse feels ${r.rhythm} and ${r.strength}`); }, stop: () => b.off() }; }
const AREA = { arms: ['Arms', { of: ['armL0', 'armL1', 'armL2', 'armL3', 'armR0', 'armR1', 'armR2', 'armR3'], need: 4, go: [['upperarm', 'L', 0.6], ['forearm', 'L', 0.4], ['forearm', 'R', 0.5], ['upperarm', 'R', 0.7]] }], body: ['Chest and belly', { of: ['chestL0', 'chestL1', 'chestR0', 'chestR1', 'bellyL0', 'bellyL1', 'bellyR0', 'bellyR1'], need: 4, go: [['torso', 'L', 0.8, 30], ['torso', 'R', 0.6, 30], ['torso', 'L', 0.3, 25]] }], legs: ['Legs', { of: ['legL0', 'legL1', 'legL2', 'legL3', 'legR0', 'legR1', 'legR2', 'legR3'], need: 5, go: [['thigh', 'L', 0.4], ['shin', 'L', 0.4], ['thigh', 'R', 0.6], ['shin', 'R', 0.5]] }] };
function bleeding(L) { const s = rub(L, { places: Object.fromEntries(Object.entries(AREA).map(([k, [, p]]) => [k, p])), how: 'flat', name: (id) => AREA[id][0], found: () => { if (s.done.size === 3) { const r = L.act({ type: 'bleeding' }); L.note(lower(r.value).replace(/^no/, 'No')); L.done(); } } }); return { ...s, view: see(L, 'whole'), how: 'Run your hand over his arms, his body and his legs. Look for blood.', async start() { await armsOpen(L); } }; }

// ---------- vital signs ----------
// Cuff on, pump it up past where the beat stops, then let it down and listen for the first and the last beat.
const PUMP_TO = 165, FALL = 9; // mmHg, and mmHg a second. [SIM] let down faster than on a real patient
function bp(L) {
  let step = L.flags.cuff ? 'pump' : 'wrap', mm = 0, down = false, last = null; const bulb = L.props.bulb(), upper = () => ({ ...L.parts.spot(['upperarm', 'R', 0.60], L.stage.camera.position), key: 'cuff' });
  const HOW = { wrap: 'Wrap the cuff round his right upper arm: press on it and hold.', pump: 'Press and hold to pump the cuff up, well past the last beat you hear.', fall: 'Now let the air out and listen. The first beat is the top number, the last beat the bottom one.' };
  const wrapped = () => { L.props.cuff(); L.flags.cuff = true; L.sound.strap(); step = 'pump'; L.med.away('r'); L.med.drop('r')?.removeFromParent(); L.refresh(); };
  const h = hold(L, { sec: 1.0, where: (p) => { const x = p.hit(); return x && x.part === 'upperarm' && x.side === 'R' ? upper() : null; }, touch: (q) => lay(L, q, 'flat', { quick: 18 }), off: () => { if (step === 'wrap') L.med.away('r'); }, full: wrapped });
  const read = () => { const r = L.act({ type: 'bp' }); L.note(`Blood pressure: ${r.sys} over ${r.dia}`); L.done(); };
  const pump = (dt) => { mm = Math.min(PUMP_TO + 6, mm + dt * 62); if (Math.floor(mm / 22) !== last) { last = Math.floor(mm / 22); L.sound.pump(); } if (mm >= PUMP_TO) { step = 'fall'; down = false; last = null; L.refresh(); } };
  return {
    view: see(L, 'armR'), how: () => HOW[step], filled: () => (step === 'wrap' ? h.filled() : step === 'pump' ? mm / PUMP_TO : 0), keep: () => ({ step }), mark: () => (step === 'wrap' ? { at: upper().point, hold: true } : step === 'pump' ? { at: bulb.getWorldPosition(V3()), hold: true } : null),
    async start() { await armsOpen(L); if (step === 'wrap') L.med.hold('r', L.props.cuffRoll(), [0.02, 0.02, 0]); L.props.tray.take('cuffRoll'); },
    down(p) { if (step === 'wrap') return h.down(p); if (step === 'pump') { down = true; return true; } return false; }, move(p) { if (step === 'wrap') h.move(p); }, up() { if (step === 'wrap') h.up(); down = false; },
    // dt here is run time, not the picture's step, so the air goes just as fast on a slow computer.
    frame(_, v, dt) {
      if (step === 'wrap') { h.frame(); return; } if (!bulb.parent) L.stage.scene.add(bulb);
      const q = before(L, [-0.13, -0.075, 0.42]); bulb.position.copy(q.point); bulb.quaternion.copy(L.stage.camera.quaternion); fist(L, q.point.clone().addScaledVector(q.U, -0.05), q.U.clone(), 0, 'l', 30); L.props.hose(q.point.clone().addScaledVector(q.U, -0.072)); const c = L.parts.spot(['forearm', 'R', 0.03], L.stage.camera.position); L.med.to('r', c.point, c.normal, aim(L, c.point, c.normal), { how: 'pinch', quick: 18 });
      if (step === 'pump') { if (down) pump(dt); else mm = Math.max(0, mm - dt * 3); } else { mm -= dt * FALL; const k = L.pulse % 1, on2 = mm <= v.sys && mm >= v.dia; if (on2 && last != null && k < last) L.sound.beat(v.strength === 'strong'); last = k; if (mm < v.dia - 12) { mm = 0; read(); return; } } bulb.userData.gauge(Math.max(0, mm));
    },
    spots: () => ({ wrap: [{ label: 'Wrap the cuff on his right arm', run: () => h.press(upper()) }], pump: [{ label: 'Pump it up', run: async () => { while (step === 'pump') { pump(0.1); await L.wait(0.1); } } }], fall: [] })[step],
    stop() { bulb.removeFromParent(); L.props.hose(null); if (!L.flags.cuff) L.props.tray.back('cuffRoll'); },
  };
}
const fingerOf = (L) => { const a = L.him.joint('index_02_r'), b = L.him.joint('index_03_r'); return { point: b.clone().lerp(a, -0.35), along: b.clone().sub(a).normalize() }; };
function oxOn(L) {
  const o = L.props.oximeter(), up = () => { const x = fingerOf(L).along.negate(), c = L.stage.camera.position.clone().sub(fingerOf(L).point).normalize(), u = c.addScaledVector(x, -c.dot(x)).normalize(); return { x, u, z: x.clone().cross(u) }; };
  const fit = () => { const f = fingerOf(L), { x, u, z } = up(); o.removeFromParent(); L.med.drop('r'); o.position.copy(f.point); o.quaternion.setFromRotationMatrix(L.basis(x, u, z)); L.stage.scene.add(o); o.userData.stays = true; L.props.fix(o, 'index_02_r'); L.flags.ox = o; L.sound.click(); L.act({ type: 'oxOn' }); L.note('Oximeter on, right hand'); L.always(() => { if (L.flags.ox) o.userData.show(L.oxNow()); }); L.done(); };
  const h = hold(L, { sec: 0.7, where: (p) => { const x = p.hit(), f = L.stage.onScreen(fingerOf(L).point), b = L.stage.canvasBox(), near = f && Math.hypot(f.x + b.left - p.x, f.y + b.top - p.y) < 46; return near || (x && x.part === 'hand' && x.side === 'R') ? { key: 'hand' } : null; }, touch: () => { const f = fingerOf(L), { u } = up(); L.med.to('r', f.point, u, aim(L, f.point, u), { how: 'pinch', quick: 22 }); }, full: fit });
  return { ...h, mark: () => ({ at: fingerOf(L).point, hold: true }), view: see(L, 'armR'), how: 'Clip the oximeter on a finger of his right hand: press on his fingers and hold a moment.', async start() { await armsOpen(L); L.him.pointing(true); L.props.tray.take('oximeter'); o.userData.show(null); L.med.hold('r', o, [0.012, 0, 0]); }, spots: () => [{ label: 'Clip it on his finger', run: () => h.press({ key: 'hand' }) }], stop() { if (!L.flags.ox) { L.him.pointing(false); L.props.tray.back('oximeter'); } } };
}
function oxRead(L) { let done = false, t = 0; const f = fingerOf(L).point, c = V3(0.02, 0.30, -0.22), view = { eye: f.clone().add(c).toArray(), look: f.toArray(), fov: 34 }; return { view, how: 'Read the number on the little screen.', down: () => false, frame(dt) { if (L.stage.moving()) return; t += dt; if (!done && t > 0.8 && L.oxNow() != null) { done = true; const r = L.act({ type: 'oxRead' }); L.note(`Oxygen level: ${r.value}%`); later(L, 0.9, L.done); } } }; }
function temp(L) {
  const o = L.props.thermometer(), at = () => { const f = L.him.face('brow'); return { point: f.point.addScaledVector(f.normal, 0.012), normal: f.normal, up: f.up, key: 'brow' }; }; let read = null;
  const show = (q) => { if (!o.parent) L.stage.scene.add(o); const y = q.normal.clone().multiplyScalar(0.55).addScaledVector(q.up, 0.55).normalize(), cam = L.stage.camera.position.clone().sub(q.point).normalize(), z = cam.addScaledVector(y, -cam.dot(y)).normalize(); o.visible = true; o.position.copy(q.point); o.quaternion.setFromRotationMatrix(L.basis(y.clone().cross(z), y, z)); const g = q.point.clone().addScaledVector(y, 0.115); L.med.to('r', g, z.negate(), y.clone().negate(), { how: 'pinch', quick: 24 }); };
  const h = hold(L, { sec: TOL.tempSec, where: (p) => (p.hit()?.part === 'head' ? at() : null), touch: () => show(at()), off: () => { if (read == null) o.visible = false; L.med.away('r'); }, full: async () => { const r = L.act({ type: 'temp' }); read = r.value; o.userData.show(read); L.sound.beep(); L.note(`Temperature: ${read} °F`); await L.wait(0.8); L.done(); } });
  return { ...h, mark: () => (read == null ? { at: at().point, hold: true } : null), view: see(L, 'face'), how: 'Hold the thermometer at his forehead until it beeps.', async start() { L.props.tray.take('thermometer'); o.userData.show(null); }, spots: () => [{ label: 'Take his temperature', run: () => h.press(at()) }], stop() { o.removeFromParent(); L.props.tray.back('thermometer'); } };
}
function checkGear(L) {
  const at = () => { const f = L.him.face('mouth'); return { point: f.point.addScaledVector(f.normal, L.flags.mask === 'nrb' ? 0.05 : 0.01), normal: f.normal, key: 'mask' }; }, h = hold(L, { sec: TOL.gearSec, where: (p) => (isHead(p.hit()) ? at() : null), touch: (q) => lay(L, q, 'tips', { quick: 18 }), off: () => L.med.away('r'), full: () => { const r = L.act({ type: 'checkGear' }); L.note(r.value + (L.flags.iv ? ` ${FOUND.line}` : '')); L.done(); } });
  return { ...h, mark: () => ({ at: at().point, hold: true }), view: see(L, 'face'), how: 'Put your hand on his mask. Look at the seal, the bag and the line.', spots: () => [{ label: 'Check his mask and line', run: () => h.press(at()) }] };
}

const care = (f) => f.approached;
export default [
  { id: 'avpu', tab: 'talk', label: 'Check how he answers', when: care, make: avpu },
  { id: 'how', tab: 'talk', label: 'Ask how he feels', when: care, make: how },
  { id: 'airway', tab: 'hands', label: 'Look in his mouth', when: care, make: airway },
  { id: 'breaths', tab: 'hands', label: 'Count his breathing', when: care, make: breaths },
  { id: 'pulse', tab: 'hands', label: 'Count his pulse', when: care, make: pulse },
  { id: 'skin', tab: 'hands', label: 'Feel his skin', when: care, make: skin },
  { id: 'bleeding', tab: 'hands', label: 'Look for bleeding', when: care, fold: 'all', make: bleeding },
  { id: 'listen', tab: 'kit', label: 'Stethoscope', when: care, fold: 'chest', make: listen },
  { id: 'bp', tab: 'kit', label: 'Blood pressure cuff', when: care, make: bp },
  { id: 'oxOn', tab: 'kit', label: 'Oximeter', when: (f) => care(f) && !f.ox, make: oxOn },
  { id: 'oxRead', tab: 'hands', label: 'Read the oximeter', when: (f) => care(f) && !!f.ox, make: oxRead },
  { id: 'temp', tab: 'kit', label: 'Thermometer', when: care, make: temp },
  { id: 'checkGear', tab: 'hands', label: 'Check his mask and line', when: (f) => care(f) && !!(f.mask || f.iv), make: checkGear },
];
