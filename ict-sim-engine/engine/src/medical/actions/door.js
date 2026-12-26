// door.js — before the medic touches him: gloves, a look over the room, his friend, walking over, and how sick he looks. DA 7741 lines 6 and 7a.
import { FRIEND } from '../content.js';
import { speak, later } from '../../lane/moves.js';
import { before, see, V3 } from './common.js';

function gloves(L) {
  const up = (k) => { for (const [s, x] of [['l', -0.10], ['r', 0.10]]) { const q = before(L, [x, -0.17 + 0.02 * k, 0.44]); L.med.to(s, q.point, q.F.clone().multiplyScalar(-1), q.U.clone().addScaledVector(q.R, s === 'l' ? 0.25 : -0.25).normalize(), { how: 'open', quick: 12 }); } };
  return { how: 'You take a pair from the box and pull them on.', frame: () => up(1), async start() { L.sound.paper(); await L.wait(0.7); L.med.gloves(true); L.sound.glove(); await L.wait(0.55); L.sound.glove(); await L.wait(0.45); L.flags.gloves = true; L.act({ type: 'gloves' }); L.note('Gloves on'); L.done(); } };
}
// The medic's eyes go round the room: the door, the floor, the table.
const ROUND = [{ eye: [-0.62, 1.60, -2.12], look: [1.75, 1.25, 1.3], fov: 56 }, { eye: [-0.62, 1.60, -2.12], look: [0.9, 0.2, -0.6], fov: 60 }, { eye: [-0.62, 1.60, -2.12], look: [-1.7, 0.95, 0.5], fov: 56 }];
const look = (L) => ({ how: 'You look over the whole room.', async start() { for (const v of L.flags.approached ? [] : ROUND) await L.view(v, L.reduced ? 0 : 1.1); const r = L.act({ type: 'look' }); L.flags.looked = true; L.note(r.value); if (!L.flags.approached) await L.view('door', L.reduced ? 0 : 0.8); L.done(); } });
function friend(L) {
  const asked = new Set(); return { view: 'friend', how: 'Pick what you say to his friend.', end: 'Stop', chips: () => FRIEND.map(([id, label]) => ({ id, label, off: asked.has(id) })), chip(id) { const q = FRIEND.find(([k]) => k === id); if (!q || asked.has(id)) return; asked.add(id); L.tell('me', q[1]); const v = L.act({ type: 'friend', topic: id }).value; later(L, 0.8, () => { L.tell('friend', v); L.note(q[3]); if (asked.size === FRIEND.length) later(L, 1.4, L.done); }); }, stop() { if (!L.flags.approached) L.view('door'); } };
}
const approach = (L) => ({ how: 'You walk over to him.', async start() { L.sound.steps(4); await L.view('front', L.reduced ? 0 : 1.9); L.act({ type: 'approach' }); L.flags.approached = true; L.done(); } });
const impression = (L) => speak(L, 'Look at him. How sick is he?', [
  ['sick', 'He looks sick. This cannot wait.', () => { L.act({ type: 'impression', pick: 'sick' }); L.note('First look: sick. Fast breathing, swollen lips'); }],
  ['well', 'He looks fine. No hurry.', () => { L.act({ type: 'impression', pick: 'well' }); L.note('First look: well'); }],
], { view: L.flags.approached ? see(L, 'whole') : 'door' });

export default [
  { id: 'gloves', tab: 'kit', label: 'Put gloves on', when: (f) => !f.gloves, make: gloves },
  { id: 'look', tab: 'move', label: 'Look over the room', when: (f) => !f.looked, make: look },
  { id: 'friend', tab: 'talk', label: 'Talk to his friend', when: (f) => !f.crew, make: friend },
  { id: 'approach', tab: 'move', label: 'Walk over to him', when: (f) => !f.approached, make: approach },
  { id: 'impression', tab: 'hands', label: 'How sick does he look?', when: (f) => !f.flat, make: impression },
];
export { V3 };
