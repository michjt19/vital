// player.js — trauma lane 1, put together: its rules, scene, actions, coach and words, handed to the shared lane player (lane/player.js).
// What only this lane has is here: how pale and blue he looks, shells landing close, and what covers him. Training aid; supplements hands-on training.
import { createLane } from '../lane/player.js';
import { IDS, SPEECH } from './content.js';
import { newState, apply } from './state.js';
import * as P from './physiology.js';
import { finalize } from './score.js';
import { loadLane } from './scene/assets.js';
import { createStage } from './scene/stage.js';
import { makeParts } from './scene/parts.js';
import { makeProps } from './scene/props.js';
import { TONE } from './scene/soldier.js';
import { createSound } from './audio.js';
import { ACTIONS, actionsAt } from './actions/index.js';
import { arrive } from './actions/scene-safety.js';
import { place } from './actions/common.js';
import { STAGES, STEPS, FIXES, KIT, SHEET, END, summary } from './coach-steps.js';
import { cite } from './review.js';
import { WORDS } from './words.js';

const NEAR_SEC = [32, 40], clamp = (v) => Math.min(1, Math.max(0, v)), copy = (o) => ({ ...o });
// Once a heat pad lies over his closed shirt, both are folded back for work on his chest and put back after.
const chestOpen = (me, yes) => { const h = me.flags.heatMesh; if (!h || !me.flags.heatOverShirt) return; h.visible = !yes; me.him.cloth.front = yes ? 1 : 0; };

const TRAUMA = {
  IDS, SPEECH, ACTIONS, actionsAt, words: WORDS, rules: { newState, apply, P, finalize, ends: ['handoff'] }, lesson: { STAGES, STEPS, FIXES, KIT, cite, summary, sheet: SHEET, end: END },
  files: () => loadLane(), stage: createStage, parts: makeParts, props: makeProps, sound: createSound, arrive,
  first(me) { me.him.go('down', 0); me.stage.setLife({ rate: 20, effort: 0.3 }); },
  effort: (v) => clamp((v.rr - 18) / 16),
  tint(me, v, k) { TONE.value.x += ((v.confused ? 0.9 : 0) - TONE.value.x) * k; TONE.value.y += (clamp((93 - v.spo2) / 12) - TONE.value.y) * k; },
  // now and then a shell lands close: sound and shaking only
  frame(me) { if (me.t > (me.shell ??= me.t + 9)) { me.shell = me.t + NEAR_SEC[0] + Math.random() * NEAR_SEC[1]; const k = 0.45 + Math.random() * 0.55; me.sound.near(); me.stage.jolt(k); } },
  hear: (me) => ({ near: me.stage.view() === 'cover' ? 0 : 1 }),
  talk(me, who, text) { if (who === 'leader') me.stage.squad?.talk('leader', 0.6 + text.length * 0.05); },
  snap: (me, api) => ({ pose: place(api), cloth: copy(me.him.cloth), armor: copy(me.him.armor), blood: [...me.him.marks.blood.value] }),
  undo(me, s) { Object.assign(me.him.cloth, s.cloth); Object.assign(me.him.armor, s.armor); s.blood.forEach((v, i) => { me.him.marks.blood.value[i] = v; }); me.him.pointing(!!me.flags.ox); me.him.go(s.pose, 0); },
  uncover(me, action) { if (action.bare) me.flags.wrapped?.open(action.bare === 'all' ? 2 : 1); if (action.chest) chestOpen(me, true); }, // the blanket is folded back to his thighs, or all the way, for the work
  cover(me) { me.flags.wrapped?.open(0); chestOpen(me, false); },
};
export const createTraumaLane = (deps) => createLane(TRAUMA, deps);
