// index.js — every action the medic can pick in the trauma lane. Order here is the order in each row on the screen; it is grouped by
// kind, not by the order of care, so the row never gives away what comes next.
import scene from './scene-safety.js';
import bleeding from './bleeding.js';
import chest from './chest.js';
import needle from './needle.js';
import circulation from './circulation.js';
import exam from './exam.js';
import pack from './package.js';

// Evaluation: what can be done at the part of him that is pressed. Every action that belongs there is listed, in the row's own order, so the list
// never hints at what is needed.
const PLACE = {
  head: ['His head', 'airway ask avpu reassure sweep exam'], neck: ['His neck', 'airway sweep skin exam'],
  chest: ['His chest', 'open seal listen clean needle count rake check burp sealOff skin sweep heat roll back sit exam'], belly: ['His belly', 'open sweep insulate enclose roll back exam'],
  arm: ['His arm', 'limbs sweep dress tourniquet lock attach oxOn exam'], hand: ['His wrist and hand', 'wrists pulse oxOn oxRead exam'], leg: ['His leg', 'limbs sweep dress tourniquet io exam'], foot: ['His foot', 'limbs exam'],
};
export const placeOf = (h) => (h.part === 'torso' ? (h.high > 0.42 ? 'chest' : 'belly') : h.part === 'upperarm' || (h.part === 'forearm' && h.u < 0.7) ? 'arm' : h.part === 'forearm' || h.part === 'hand' ? 'hand' : h.part === 'thigh' || h.part === 'shin' ? 'leg' : h.part);
export const actionsAt = (h, flags) => { const [name, ids] = PLACE[placeOf(h)], set = ids.split(' '); return { name, items: ACTIONS.filter((a) => set.includes(a.id) && a.when(flags)).map(({ id, label }) => ({ id, label })) }; };

export const ACTIONS = [...scene, ...bleeding, ...chest, ...needle, ...circulation, ...exam, ...pack];
