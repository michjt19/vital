// words.js — medical lane 1: the words on its screen that are not part of the scenario's rules (content.js). Shown by lane/screen.js.
import { PHASES, TAKEOVER } from './content.js';

export const WORDS = {
  kind: 'medical', name: 'Medical lane', view: 'The aid station and the patient, seen through your eyes', resume: 'Back to the patient', loading: 'Getting the aid station ready',
  tabs: [['hands', 'Hands'], ['kit', 'Equipment'], ['meds', 'Medicine'], ['talk', 'Talk'], ['move', 'Move'], ['note', 'Note']],
  who: { him: 'Patient', me: 'You', friend: 'His friend', desk: 'Ambulance desk', provider: 'On-call provider', crew: 'Ambulance crew', find: '' },
  // The Simulation Guide list for this lane (D4: the guide explains the controls, never the medicine).
  controls: [
    ['Choose', 'Press any part of him to see what you can do there, or open one of the menus at the bottom.'],
    ['Use your hands', 'Press and drag on the patient. Your hand follows. Some steps need you to press and hold.'],
    ['Buttons', 'Use buttons lists each hand movement as a button, for a keyboard or a small screen.'],
    ['Look around', 'Drag on empty space, or press', ['←'], ['→'], ['↑'], ['↓']],
    ['Put away', 'The button on the strip, or press', ['Esc']],
    ['My notes', 'Everything you have found so far, with the time you found it.'],
    ['Exit', 'The Exit button (top left). A run you leave is saved as left early, with no result.'],
  ],
  kicker: 'Medical lane 1', title: 'Sick call after hours',
  blurb: 'A weekday evening at the battalion aid station. Sick call ended hours ago and the physician assistant has gone home. You are the medic on duty, alone, with an on-call provider and an ambulance desk one phone call away.',
  test: 'The same patient with the clock on and nobody to tell you what comes next. You get a practice GO or NO-GO, with every missed step explained.',
  notice: '',
  phases: PHASES,
  from: 'Front desk', call: ["It's ten past seven. Sick call is long over and you're the only medic here.", 'A Soldier just walked in with a rash.', 'He wants something for the itching.'],
  ending: (how) => (how === 'takeover' ? `Twenty minutes have passed. ${TAKEOVER}` : 'The ambulance crew has him. The doors close and they drive to the hospital.'),
};
