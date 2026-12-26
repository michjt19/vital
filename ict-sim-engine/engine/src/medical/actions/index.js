// index.js — every action the medic can pick in the medical lane. Order here is the order in each row on the screen; it is grouped by kind, not
// by the order of care, so the row never gives away what comes next.
import door from './door.js';
import checks from './checks.js';
import treat from './treat.js';
import leave from './leave.js';

export const ACTIONS = [...door, ...checks, ...treat, ...leave];
// Evaluation: what can be done at the part of him that is pressed. Every action that belongs there is listed, in the row's own order, so the list
// never hints at what is needed.
const PLACE = {
  head: ['His head', 'impression avpu how airway skin temp checkGear oxygen med-diphenhydramine med-albuterol ask'], neck: ['His neck', 'skin oxygen'],
  chest: ['His chest', 'breaths listen bleeding cover'], belly: ['His belly', 'bleeding cover epi'],
  arm: ['His left arm', 'pulse skin bleeding iv epi'], armR: ['His right arm', 'bp oxOn oxRead skin bleeding stinger cold epi med-hydrocortisone'], leg: ['His leg', 'epi bleeding med-diphenhydramine flat sit'], foot: ['His foot', 'bleeding'],
};
export const placeOf = (h) => (h.part === 'torso' ? (h.high > 0.42 ? 'chest' : 'belly') : ['upperarm', 'forearm', 'hand'].includes(h.part) ? (h.side === 'R' ? 'armR' : 'arm') : h.part === 'thigh' || h.part === 'shin' ? 'leg' : h.part);
export const actionsAt = (h, flags) => { const [name, ids] = PLACE[placeOf(h)], set = ids.split(' '); return { name, items: ACTIONS.filter((a) => set.includes(a.id) && a.when(flags)).map(({ id, label }) => ({ id, label })) }; };
