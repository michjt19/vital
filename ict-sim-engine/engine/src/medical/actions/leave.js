// leave.js — talking to him, the phone, the note, and handing him to the ambulance crew. DA 7741 lines 7h, 7i, 8, 10e to 10g.
import { ASK, PROVIDER, ORDERS, DESK, CREW, NOTE_DONE, NOTE_PLAN, NOTE_PROBLEM } from '../content.js';
import { report } from '../report.js';
import { LITTER_Z } from '../scene/stage.js';
import { pull, reply, later, spoken, pick, boxes } from '../../lane/moves.js';
import { see, before, tween, V3, UP } from './common.js';

function ask(L) {
  const asked = new Set(L.log.filter((e) => e.type === 'ask' && e.result.answered).map((e) => e.topic)); let busy = false;
  return { view: see(L, 'face'), how: 'Pick a question.', end: 'Stop asking', chips: () => ASK.map(([id, , q]) => ({ id, label: q, off: busy || asked.has(id) })), chip(id) { const q = ASK.find((x) => x[0] === id); if (!q || busy || asked.has(id)) return; busy = true; L.tell('me', q[2]); const r = L.act({ type: 'ask', topic: id }); later(L, 0.7, () => { busy = false; if (r.answered) { asked.add(id); L.tell('him', r.value); L.note(q[4]); } else L.tell('find', r.value); L.refresh(); }); } };
}
// The phone in the medic's hand while they talk; eyes stay on him.
function phone(L, who, lines) {
  const o = L.props.phone(); let said = false;
  return { view: see(L, 'over'), how: `The ${who} is on the line. Pick what you say.`, end: 'Hang up', chips: () => (said ? [] : lines.map(([id, label]) => ({ id, label }))), chip(id) { const l = lines.find((x) => x[0] === id); if (!l || said) return; said = true; L.tell('me', l[1]); l[2](); L.refresh(); later(L, 1.7, L.done); },
    async start() { o.userData.show(who === 'on-call provider' ? 'On-call' : 'Ambulance', who === 'on-call provider' ? 'provider' : 'desk'); L.stage.scene.add(o); L.sound.dial(); },
    frame() { const q = before(L, [-0.185, -0.075, 0.40]), t = q.F.clone().negate(); o.position.copy(q.point); o.quaternion.copy(L.stage.camera.quaternion); o.rotateY(0.35); L.med.to('l', q.point.clone().addScaledVector(q.R, -0.012).addScaledVector(q.U, -0.045), t, q.U.clone().addScaledVector(q.R, 0.45).normalize(), { how: 'open', quick: 26 }); }, stop() { o.removeFromParent(); L.sound.click(); } };
}
const call = (urgency, text, note) => [urgency, text, (L) => { L.act({ type: 'ambulance', urgency }); L.note(note); reply(L, 'desk', DESK[urgency]); }];
const CALL = [call('emergency', 'Emergency ambulance to the battalion aid station. Severe allergic reaction, trouble breathing.', 'Emergency ambulance called. About six minutes'), call('morning', 'Put him on the list for sick call in the morning.', 'Told the desk: sick call in the morning'), call('drive', "No ambulance. His friend can drive him to the emergency room.", 'Told the desk: his friend will drive him')];
const tell = (say, text) => [say, text, (L) => { L.act({ type: 'provider', say }); reply(L, 'provider', PROVIDER[say]); L.note(ORDERS[say]); }];
const TELL = [tell('severe', 'Severe allergic reaction to a bee sting. Hives, swollen lips, wheezing.'), tell('hives', "I've got a Soldier with hives from a bee sting."), tell('question', 'What should I do with him?')];
const bound = (L, list) => list.map(([id, text, f]) => [id, text, () => f(L)]);
// Told he can go, or to walk: he gets up, and the room spins.
const standing = (type, words, note) => (L) => ({ view: 'front', how: 'He starts to get up.', async start() { L.tell('me', words); const was = !!L.flags.flat; L.flags.cover?.drop(); if (L.flags.cover) L.flags.cover = null; await L.him.go('rising', L.reduced ? 0 : was ? 2.8 : 1.4); const f = L.act({ type }).finding; if (f?.notYet) L.tell('find', f.value); else { L.speaks(f); L.note(`${note}, got dizzy and ${was ? 'had to lie down again' : 'sat back down'}`); } await L.wait(1.6); await L.him.go(was ? 'lying' : 'sitting', L.reduced ? 0 : 2.0); L.done(); } });
const dismiss = standing('dismiss', 'All right. Take it easy tonight and come back if it gets worse.', 'He stood up to go');

// ---------- the note ----------
const note = (L) => { const c = L.props.clipboard(); return { view: see(L, 'over'), how: 'Fill in the note that goes with him. My notes has your times.',
  frame() { const q = before(L, [0.12, -0.115, 0.46]), y = q.F.clone().multiplyScalar(-0.86).addScaledVector(q.U, 0.51), z = q.U.clone().multiplyScalar(0.86).addScaledVector(q.F, 0.51), x = y.clone().cross(z); c.position.copy(q.point); c.quaternion.setFromRotationMatrix(L.basis(x, y, z)); L.med.to('l', q.point.clone().addScaledVector(y, -0.016).addScaledVector(z, -0.045).addScaledVector(q.R, -0.105), y, z.clone().multiplyScalar(0.55).addScaledVector(q.R, 0.83).normalize(), { how: 'open', quick: 26 }); }, stop() { c.removeFromParent(); },
  async start() { L.stage.scene.add(c); L.sound.paper(); L.sheet(`<form><p class="tl-q">Treatment note</p><div class="tl-form">${pick('problem', 'What is wrong', NOTE_PROBLEM)}</div><fieldset><legend>What you did</legend>${boxes('done', NOTE_DONE)}</fieldset><div class="tl-form">${pick('plan', 'Where he goes', NOTE_PLAN)}</div><p class="small muted">Vital signs and times are copied from My notes.</p><div class="tl-row"><button class="primary" data-send="ok">Finish the note</button></div></form>`, { name: 'Treatment note' }); }, form(d) { if (!d.problem || !d.plan) return; const action = { type: 'note', problem: d.problem, plan: d.plan, done: d.done || [] }; if (L.check?.(action)) return; L.act(action); L.flags.note = true; L.note('Treatment note written'); L.done(); } }; };

// ---------- out of the door ----------
// The crew is drawn in only where the medic is not looking. If they are still waiting for that, one glance at the tray lets them in.
const meet = (L, v) => { const hid = L.stage.waiting.length > 0; return { view: hid ? 'tray' : v, turn: async () => { if (hid) await L.view(v, L.reduced ? 0 : 0.9); } }; };
const early = (L, f) => { if (!f?.notYet) return false; L.tell('find', f.value); L.done(); return true; };
function litter(L) {
  let G = null, ready = false, x0 = 0; const slide = (k) => { L.him.spot.position.z = LITTER_Z * k; L.him.spot.position.y = 0.05 * Math.sin(Math.PI * k); for (const [s, j, x] of [['l', 'spine_01', -0.02], ['r', 'thigh_l', 0.14]]) { const q = L.him.joint(j); L.med.to(s, V3(q.x + x, q.y - 0.05, q.z - 0.13), V3(0, 0.25, -1).normalize(), V3(0, 0.3, 1).normalize(), { how: 'flat', quick: 26 }); } };
  const m = meet(L, 'litter'), p = pull(L, { view: m.view, how: () => (ready ? 'Slide him across with the crew: drag up the screen, away from you.' : 'The crew brings the litter alongside.'), label: 'Slide him onto the litter', dist: 230, grab: [0.0, 0.86, -0.24], sec: 1.4, show: (k) => { if (ready) slide(k); }, end: () => { slide(1); G.userData.rail(1); L.flags.litter = true; L.sound.cloth(); L.act({ type: 'litter' }); L.note('On the litter, lying down'); L.done(); } });
  return { ...p, mark: () => (ready ? p.mark() : null), down: (e) => ready && p.down(e), spots: () => (ready ? p.spots() : []), async start() {
    if (!L.flags.crew) { early(L, L.act({ type: 'litter' }).finding || { notYet: true }); return; } // tried before the crew is here: the rules say so, nothing moves
    await m.turn(); x0 = L.him.spot.position.z; if (!L.flags.flat) { L.tell('me', 'Lie down for me. You are not walking.'); await L.him.go('lying', L.reduced ? 0 : 2.4); L.flags.flat = true; L.act({ type: 'position', pos: 'flat', litter: true }); } G = L.props.litter(); G.position.set(0, 0, LITTER_Z); G.userData.rail(0); L.him.go('strapped', L.reduced ? 0 : 1.2); L.tell('crew', 'On your count.'); await L.wait(1.3); ready = true; L.refresh(); },
    stop() { if (!L.flags.litter && ready) { L.him.spot.position.z = x0; L.him.spot.position.y = 0; } } };
}
const walk = standing('walk', 'Stand up and walk over to the litter.', 'He stood up');
const STRAPS = [[-0.42, 'chest'], [-0.02, 'hips'], [0.46, 'legs']];
function straps(L) {
  const made = L.flags.straps ||= STRAPS.map(([x, name]) => ({ ...L.props.strap(x), name, k: 0 })); let cur = null, from = null, base = 0;
  const show = (s) => { s.on(s.k); L.med.to('r', s.at(s.k), UP, V3(0, 0, 1), { how: 'grip', quick: 28 }); }, end = () => { if (made.every((s) => s.k >= 1) && !L.flags.strapped) { L.flags.strapped = true; L.act({ type: 'straps' }); L.note('Three straps on and snug'); L.done(); } };
  const pullOn = (s, k) => { const was = s.k; s.k = Math.max(s.k, Math.min(1, k)); show(s); if (was < 1 && s.k >= 1) { L.sound.click(); cur = null; L.med.away('r'); L.refresh(); end(); } };
  return { mark: () => { const s = made.find((x) => x.k < 1); return s ? { at: s.at(s.k), dir: [0, 1] } : null; }, count: () => [made.filter((s) => s.k >= 1).length, made.length], view: 'litter', how: 'Pull each strap across him: drag from the far side toward you.', down(p) { const g = p.on(V3(0, 0.88, 0), UP); if (!g) return false; const x = g.x - L.him.spot.position.x; cur = made.filter((s) => s.k < 1).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] || null; from = p; base = cur?.k || 0; return !!cur; }, move(p) { if (cur) pullOn(cur, base + (p.y - from.y) / 170); }, up() { cur = null; L.med.away('r'); }, spots: () => made.filter((s) => s.k < 1).map((s) => ({ label: `Strap across his ${s.name}`, run: () => tween(L, 0.8, (k) => { if (s.k < 1) pullOn(s, k); }) })) };
}
const mist = (L) => { if (!L.flags.crew) return { how: 'The crew is not here yet.', async start() { early(L, L.act({ type: 'report' }).finding || { notYet: true }); } }; const m = meet(L, 'crew'); return { ...spoken(L, report(L.log), () => { L.act({ type: 'report' }); L.flags.report = true; L.note('Report given to the crew'); reply(L, 'crew', CREW.copy, 0.9); L.done(); }), view: m.view, start: m.turn }; };
const handoff = (L) => { const m = meet(L, 'crew'); return { view: L.flags.crew ? m.view : see(L, 'over'), how: 'You hand him over.', async start() { const f = L.flags.crew ? null : L.act({ type: 'handoff' }).finding; if (early(L, f)) return; await m.turn(); L.tell('me', 'He is yours. The note is with him.'); await L.wait(1.2); L.tell('crew', CREW.take); await L.wait(1.4); L.act({ type: 'handoff' }); if (!L.over()) L.done(); } }; };

const care = (f) => f.approached;
export default [
  { id: 'ask', tab: 'talk', label: 'Ask him questions', when: care, make: ask },
  { id: 'ambulance', tab: 'talk', label: 'Phone: ambulance desk', when: () => true, make: (L) => phone(L, 'ambulance desk', bound(L, CALL)) },
  { id: 'provider', tab: 'talk', label: 'Phone: on-call provider', when: () => true, make: (L) => phone(L, 'on-call provider', bound(L, TELL)) },
  { id: 'dismiss', tab: 'talk', label: 'Tell him he can go', when: (f) => care(f) && !f.litter && !f.flat, make: dismiss },
  { id: 'litter', tab: 'move', label: 'Onto the litter', when: (f) => care(f) && !f.litter, make: litter },
  { id: 'walk', tab: 'move', label: 'Walk him to the litter', when: (f) => care(f) && !f.litter, make: walk },
  { id: 'straps', tab: 'move', label: 'Strap him in', when: (f) => !!f.litter && !f.strapped, make: straps },
  { id: 'note', tab: 'note', label: 'Write the note', when: care, make: note },
  { id: 'report', tab: 'note', label: 'Give the report', when: care, make: mist },
  { id: 'handoff', tab: 'note', label: 'Hand him over', when: care, make: handoff },
];
