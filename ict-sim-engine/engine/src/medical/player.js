// player.js — medical lane 1, put together: its rules, scene, actions, coach and words, handed to the shared lane player (lane/player.js).
// What only this lane has is here: how his skin and lips look, the ambulance crew arriving, the on-call provider at 20 minutes, and what
// covers him. Training aid; supplements hands-on training.
import { createLane } from '../lane/player.js';
import { IDS, SPEECH, CREW, LIMITS } from './content.js';
import { newState, apply, crewHere } from './state.js';
import * as P from './physiology.js';
import { finalize } from './score.js';
import { loadLane } from '../trauma/scene/assets.js';
import { createStage, LITTER_Z } from './scene/stage.js';
import { makeParts } from '../trauma/scene/parts.js';
import { createSound } from './audio.js';
import { ACTIONS, actionsAt } from './actions/index.js';
import { STAGES, STEPS, FIXES, KIT, SHEET, END, summary } from './coach-steps.js';
import { cite } from './review.js';
import { WORDS } from './words.js';
import { THREE } from '../engine/render.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
// His hair is a picture inside patient.json; the other pictures come with the trauma lane's loader.
const files = async () => { const D = await loadLane('assets/', { light: false }), hair = new Image(); await new Promise((ok, no) => { hair.onload = ok; hair.onerror = () => no(new Error('patient hair: picture did not load')); hair.src = D.patient.textures.hair; }); return { ...D, img: { ...D.img, hair } }; };
// How his body shows what physiology.js works out: hives, flush, swelling, pale, blue lips, sweat, drowsy.
function tint(me, v, k) {
  const u = me.him.look, to = { hives: v.hives, swell: v.swollen, pale: v.pale, flush: (1 - v.pale) * v.hives, sweat: v.pale, blue: clamp((92 - v.spo2) / 12) };
  for (const [n, x] of Object.entries(to)) u[n].value += (x - u[n].value) * k; me.him.state.drowsy += ((v.confused ? 1 : 0) - me.him.state.drowsy) * k;
}
// The crew walks in with the litter once it has been 6 minutes since the call. They appear only where the medic is not looking.
function crewArrives(me) {
  me.flags.crew = true; const quiet = me.rush; if (!quiet) { me.sound.door(); me.sound.wheels(); }
  for (const c of me.stage.crew) me.stage.whenUnseen(c.spot.position.clone().setY(1.2), () => { c.spot.visible = true; });
  me.stage.whenUnseen(new THREE.Vector3(0, 0.8, LITTER_Z), () => { const g = me.props.litter(); g.position.set(0, 0, LITTER_Z); g.userData.rail(0); me.stage.scene.add(g); });
  me.stage.whenUnseen(me.stage.friend.spot.position.clone().setY(1.2), () => { me.stage.friend.spot.visible = false; }); // his friend steps out of their way
  if (!quiet) { me.screen.say('crew', CREW.here); me.stage.crew[0].say(2.4); if (!me.act && !me.busy) me.stage.goView('tray', 0.6).then((there) => there && me.stage.goView('crew', 0.9)); } // empty hands: the medic looks round as the door opens
}

const MEDICAL = {
  IDS, SPEECH, ACTIONS, actionsAt, words: WORDS, rules: { newState, apply, P, finalize, ends: ['handoff', 'takeover'] }, lesson: { STAGES, STEPS, FIXES, KIT, cite, summary, sheet: SHEET, end: END },
  files, stage: createStage, parts: makeParts, props: (stage) => stage.things, sound: createSound,
  arrive(L) { L.stage.setView('door'); },
  first(me) { me.him.go('sitting', 0); tint(me, P.vitalsAt([], 0), 1); me.stage.setLife({ rate: 24, effort: 0.4 }); },
  effort: (v) => clamp((v.rr - 14) / 20),
  tint,
  frame(me, dt, act) {
    if (!me.running || me.over) return;
    if (!me.flags.crew && crewHere(me.state.log, me.t) && (me.mode === 'test' || me.coach?.step?.crew)) crewArrives(me); // Instruction: they come in at the step that needs them
    if (me.mode === 'test' && me.t >= LIMITS.end) act({ type: 'takeover' }); // 20 minutes: the on-call provider takes over
  },
  hear: (me, v) => ({ near: me.flags.approached ? 1 : 0.25, wheezy: v.id === 'P2' ? 0.25 : v.id === 'P1' ? 0.7 : 1, quiet: v.id === 'R3' ? 1 : v.id === 'R2' ? 0.6 : 0 }),
  talk(me, who, text) { const sec = 0.5 + text.length * 0.05; if (who === 'him') me.him.say(sec); else if (who === 'friend') me.stage.friend.say(sec); else if (who === 'crew') me.stage.crew[0].say(sec); },
  snap: (me) => ({ pose: me.him.pose().replace('…', ''), kit: me.props.snap(), cover: me.flags.cover?.C.now ?? null }),
  undo(me, s) { me.props.restore(s.kit); me.him.pointing(!!me.flags.ox); me.him.bare(false); me.him.go(s.pose, 0); if (s.cover != null) me.flags.cover.show(s.cover); },
  uncover(me, action) { if (action.fold === 'chest') me.flags.cover?.fold(0.5); else if (action.fold === 'all') me.flags.cover?.fold(0); }, // the blanket is folded back for the work
  cover(me) { me.flags.cover?.fold(1); if (me.him.sat() && me.him.pose().startsWith('open')) me.him.go('sitting', 0.9); },
};
export const createMedicalLane = (deps) => createLane(MEDICAL, deps);
