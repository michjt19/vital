// exam.js — head-to-toe by hand: look, feel, penlight, move and feeling, foot pulses. Each thing checked is passed on by its own id
// (content.js EXAM_POINTS). Pressing and holding on a part checks what can be checked there in that way, one after another.
import { rub, hold, lay, NAMES, V3, UP, aim, FINE, atChin, faceView, legsView, handsView, reachable } from './common.js';
import { wristSpot } from './circulation.js';

const EACH = 0.9; // [SIM] seconds a look or a test takes
const S = { L: 'Left', R: 'Right' };
const NAME = { head: 'Head', mouth: 'Mouth', nose: 'Nose', ears: 'Ears', neckLook: 'Neck, wounds', veins: 'Neck veins', cspine: 'Neck bones', trachea: 'Trachea', chest: 'Chest', abdomen: 'Belly', pelvis: 'Pelvis', genitals: 'Groin and genitals', backLook: 'Back and buttocks, look', backFeel: 'Back and buttocks, feel',
  ...Object.fromEntries(['L', 'R'].flatMap((s) => [[`pupil${s}`, `${S[s]} pupil`], ...['arm', 'leg'].flatMap((m) => [['Look', 'look'], ['Feel', 'feel'], ['Move', 'movement'], ['Sense', 'feeling'], ['Pulse', 'foot pulse']].map(([k, t]) => [`${m}${k}${s}`, `${S[s]} ${m}, ${t}`]))])) };
const MODES = [['look', 'Look'], ['feel', 'Feel'], ['light', 'Penlight'], ['move', 'Move and feeling'], ['pulse', 'Foot pulse']];
const AREAS = [['top', 'Head and neck', 'face'], ['mid', 'Trunk and arms', 'whole'], ['legs', 'Legs', 'legs'], ['feet', 'Feet', 'feet']];
// what each held look or test covers, by the part under the hand
const LOOK = { head: () => ['mouth', 'nose', 'ears'], neck: () => ['neckLook', 'veins'], upperarm: (s) => [`armLook${s}`], forearm: (s) => [`armLook${s}`], hand: (s) => [`armLook${s}`], thigh: (s) => [`legLook${s}`], shin: (s) => [`legLook${s}`], foot: (s) => [`legLook${s}`] };
const FEEL = { head: { of: ['head', 'face', 'scalp'], need: 2, go: [['head', '', 0.2], ['head', '', 0.9, 70]] }, cspine: { of: ['nape'], need: 1, go: [['neck', '', 0.5, 170]] }, trachea: { of: ['throat'], need: 1, go: [['neck', '', 0.4]] },
  chest: { of: ['chestL0', 'chestL1', 'chestR0', 'chestR1'], need: 3, go: [['torso', 'R', 0.8, 30], ['torso', 'L', 0.8, 30], ['torso', 'L', 0.55, 30]] }, abdomen: { of: ['bellyL0', 'bellyL1', 'bellyR0', 'bellyR1'], need: 3, go: [['torso', 'L', 0.34, 25], ['torso', 'R', 0.34, 25], ['torso', 'R', 0.2, 25], ['torso', 'L', 0.2, 25]] },
  pelvis: { of: ['hipL', 'hipR'], need: 2, go: [['torso', 'L', 0.05, 45], ['torso', 'R', 0.05, 45]] }, genitals: { of: ['groin'], need: 1, go: [['torso', 'L', 0.0, 0]] } };
const limb = (n, s, part) => ({ of: [0, 1, 2, 3].map((i) => `${n}${s}${i}`), need: 3, go: part.map(([p, u]) => [p, s, u]) });
for (const s of ['L', 'R']) { FEEL[`armFeel${s}`] = limb('arm', s, [['upperarm', 0.25], ['upperarm', 0.75], ['forearm', 0.25], ['forearm', 0.8]]); FEEL[`legFeel${s}`] = limb('leg', s, [['thigh', 0.25], ['thigh', 0.75], ['shin', 0.25], ['shin', 0.8]]); }
const BACK = { backFeel: { of: ['back0', 'back1', 'seat'], need: 3, go: [['torso', 'L', 0.75, 150], ['torso', 'L', 0.35, 150], ['torso', 'L', 0.03, 150]] } };

function exam(L) {
  const rolled = () => !!L.flags.rolled, doneAt = { ...L.kept?.doneAt }; let mode = L.kept?.mode || 'look', area = L.kept?.area || 'top', busy = null; const pen = L.props.penlight();
  const check = (id) => { if (doneAt[id]) return; doneAt[id] = L.t; const r = L.act({ type: 'exam', check: id }).finding; L.note(`${NAME[id]}: ${r.value[0].toLowerCase()}${r.value.slice(1)}`); };
  const run = async (list) => { for (const id of list) { await L.wait(EACH); check(id); } };
  const eyes = (s) => L.him.face('eye' + s);
  const foot = (s) => { const q = L.parts.spot(['foot', s, 0.35], L.stage.camera.position); return q; };
  // which checks a press starts, and how the hand shows it
  const plan = (h) => {
    if (!h) return null;
    if (mode === 'look') { if (h.part === 'torso') return rolled() ? { key: 'back', ids: ['backLook'], h } : null; const f = LOOK[h.part]; return f ? { key: h.part + h.side, ids: f(h.side), h } : null; }
    if (mode === 'light') { if (h.part !== 'head') return null; const s = eyes('L').point.distanceTo(h.point) <= eyes('R').point.distanceTo(h.point) ? 'L' : 'R'; return { key: 'eye' + s, ids: [`pupil${s}`], eye: s, h }; }
    if (mode === 'move') { const m = h.part === 'hand' || (h.part === 'forearm' && h.u > 0.8) ? 'arm' : h.part === 'foot' || (h.part === 'shin' && h.u > 0.85) ? 'leg' : null; return m ? { key: m + h.side, ids: [`${m}Move${h.side}`, `${m}Sense${h.side}`], say: m === 'arm' ? 'Squeeze my fingers. Can you feel me touching you?' : 'Push your foot against my hand. Can you feel me touching you?', h } : null; }
    if (mode === 'pulse') return h.part === 'foot' || (h.part === 'shin' && h.u > 0.85) ? { key: 'foot' + h.side, ids: [`legPulse${h.side}`], h: foot(h.side), beat: true } : null;
    return null;
  };
  const show = (P) => { if (P.eye) { const e = eyes(P.eye), k = Math.sin(L.t * 3) * 0.03; pen.visible = true; if (!pen.parent) L.stage.scene.add(pen); const p = e.point.clone().addScaledVector(e.normal, 0.10).add(V3(k, 0, 0)); pen.position.copy(p); pen.quaternion.setFromUnitVectors(UP, e.normal.clone().addScaledVector(V3(0, 0, -1), 0.5).normalize()); L.med.to('r', p.clone().addScaledVector(e.normal, 0.06), e.normal, aim(L, p, e.normal, 'r', FINE), { how: 'fine', quick: 22 }); return; } if (mode === 'look' && P.h.part === 'head') { atChin(L); return; } if (mode === 'look') { L.med.to('r', P.h.point, P.h.normal, aim(L, P.h.point, P.h.normal), { how: 'tips', quick: 16 }); return; } lay(L, P.h, mode === 'pulse' ? 'two' : 'grip', { quick: 18 }); };
  const go = (P) => { busy = P.key; if (P.say && !doneAt[P.ids[0]]) L.tell('me', P.say); let i = 0, t = L.t; P.tick = () => { show(P); if (i < P.ids.length && L.t - t >= EACH) { check(P.ids[i++]); t = L.t; if (P.say && i === P.ids.length) L.tell('him', 'Yeah.'); } }; return P; };
  let now = null, sweep = null; const end = () => { now = null; busy = null; pen.visible = false; L.med.away('r'); };
  const feeling = () => (sweep && sweep.back === rolled() ? sweep : (sweep = { back: rolled(), ...rub(L, { kept: L.kept?.back === rolled() ? L.kept?.feel : null, places: rolled() ? BACK : FEEL, how: 'flat', name: (id) => `Feel: ${NAME[id].replace(', feel', '').toLowerCase()}`, found: check }) }));
  const HOW = { look: 'Press and hold on a part to look it over.', feel: 'Run your hand over a part, all the way along.', light: 'Press on an eye and hold to shine the light.', move: 'Press on a hand or a foot. Ask him to move it and whether he feels you.', pulse: 'Boot loosened. Slide two fingers in on top of a foot and hold.' };
  const PARTS = { look: rolled() ? [['torso', 'L', 0.6, 150]] : [['head', ''], ['neck', ''], ['forearm', 'L'], ['forearm', 'R'], ['thigh', 'L'], ['thigh', 'R']], light: [['L'], ['R']], move: [['hand', 'L'], ['hand', 'R'], ['foot', 'L'], ['foot', 'R']], pulse: [['foot', 'L'], ['foot', 'R']] };
  const WORD = { head: 'face and ears', neck: 'neck', torso: 'back and buttocks', forearm: 'arm', thigh: 'leg', hand: 'hand', foot: 'foot' };
  const label = (q) => { const s = mode === 'light' ? q[0] : q[1]; return mode === 'light' ? `Light in his ${S[s].toLowerCase()} eye` : `${{ look: 'Look at', move: 'Test', pulse: 'Feel the pulse in' }[mode]} his ${s && q[0] !== 'torso' ? `${S[s].toLowerCase()} ` : ''}${WORD[q[0]]}`; };
  const target = (q) => plan(mode === 'light' ? { part: 'head', point: eyes(q[0]).point, normal: UP } : { ...L.parts.spot(q[0] === 'torso' ? q : [q[0], q[1], 0.5], L.stage.camera.position), u: 0.5 }); // what a press on that place would check
  const left = (ok) => (PARTS[mode] || []).filter((q) => ok(label(q)) && target(q).ids.some((id) => !doneAt[id]));
  const hold1 = async (P) => { go(P); show(P); await run(P.ids); if (P.say) L.tell('him', 'Yeah.'); end(); };
  return {
    keep: () => ({ mode, area, doneAt: { ...doneAt }, back: rolled(), feel: sweep?.keep() }), filled: () => (now ? Math.min(1, now.ids.filter((id) => doneAt[id]).length / now.ids.length) : 0),
    mark: (ok = () => true) => { if (mode === 'feel') return feeling().mark(ok); const q = left(ok)[0]; if (!q) return null; const P = target(q); return { at: P.eye ? eyes(P.eye).point : reachable(L, (h) => plan(h)?.key === P.key) || P.h.point, hold: true }; },
    count: (ok = () => true) => { if (mode === 'feel') return feeling().count(ok); const all = (PARTS[mode] || []).filter((q) => ok(label(q))); return [all.length - left(ok).length, all.length]; },
    view: rolled() ? 'back' : faceView(L), how: () => HOW[mode], end: 'Stop exam',
    chips: () => [...MODES.filter(([k]) => !rolled() || k === 'look' || k === 'feel').map(([id, label]) => ({ id, label, on: mode === id })), ...(rolled() ? [] : AREAS.map(([id, label]) => ({ id, label, on: area === id })))],
    chip(id) { if (MODES.some(([k]) => k === id)) { mode = id; end(); if (area === 'mid' && L.flags.sitting) L.view(id === 'move' ? handsView(L) : 'sat'); } const a = AREAS.find(([k]) => k === id); if (a) { area = id; L.flags.wrapped?.open(id === 'legs' || id === 'feet' ? 2 : 1); L.view(id === 'top' ? faceView(L) : !L.flags.sitting ? a[2] : id === 'mid' ? 'sat' : legsView(L, id === 'feet')); } },
    down(p) { if (mode === 'feel') return feeling().down(p); const P = plan(p.hit()); if (!P) return false; now = go(P); show(P); return true; }, move(p) { if (mode === 'feel') return feeling().move(p); if (!now) return; const P = plan(p.hit()); if (!P) return end(); if (P.key !== busy) now = go(P); }, up() { if (mode === 'feel') return feeling().up(); end(); }, frame() { now?.tick(); },
    spots: () => (mode === 'feel' ? feeling().spots() : (PARTS[mode] || []).map((q) => ({ label: label(q), run: () => hold1(target(q)) }))),
    stop() { pen.removeFromParent(); },
  };
}
export default [{ id: 'exam', tab: 'hands', label: 'Head-to-toe exam', when: (f) => f.approached, bare: true, chest: true, make: exam }];
export { NAMES, hold, wristSpot };
