// words.js — trauma lane 1: the words on its screen that are not part of the scenario's rules (content.js). Shown by lane/screen.js.
import { PHASES } from './content.js';

export const WORDS = {
  kind: 'trauma', name: 'Trauma lane', view: 'The trench and the casualty, seen through your eyes', resume: 'Back to the casualty', loading: 'Getting the trench ready',
  tabs: [['hands', 'Hands'], ['kit', 'Aid bag'], ['meds', 'Medicine'], ['talk', 'Talk'], ['move', 'Move'], ['card', 'Card']],
  who: { him: 'Casualty', me: 'You', leader: 'Platoon leader', team: 'Security', find: '' },
  // The Simulation Guide list for this lane (D4: the guide explains the controls, never the medicine).
  controls: [
    ['Choose', 'Press any part of him to see what you can do there, or open one of the menus at the bottom.'],
    ['Use your hands', 'Press and drag on the casualty. Your hand follows. Some steps need you to press and hold.'],
    ['Reach under', 'Drag low along his near side to slide your hand under his back.'],
    ['Buttons', 'Use buttons lists each hand movement as a button, for a keyboard or a small screen.'],
    ['Look around', 'Drag on empty space, or press', ['←'], ['→'], ['↑'], ['↓']],
    ['Put away', 'The button on the strip, or press', ['Esc']],
    ['My notes', 'Everything you have found so far, with the time you found it.'],
    ['Exit', 'The Exit button (top left). A run you leave is saved as left early, with no result.'],
  ],
  kicker: 'Trauma lane 1', title: 'Trench assault',
  blurb: 'Late winter, late afternoon. Your platoon holds a trench line. Enemy drones are overhead, so nobody moves in the open. A Soldier has just been hit around the next corner, and you are the medic.',
  test: 'The same casualty with the clock on and nobody to tell you what comes next. You get a practice GO or NO-GO, with every missed step explained.',
  notice: 'Gunfire and explosions: turn the sound off at the top right. Muzzle flashes at the start: turn on Reduce motion in Settings first to remove them.',
  phases: PHASES,
  from: 'Platoon leader, on the radio', call: ['One down around the next corner, hit less than a minute ago.', "Enemy still in the trench. He's awake and yelling.", 'No aircraft. Ground evacuation after dark, four hours at the earliest.'],
  ending: () => 'Hours later, after dark, the litter team is here. You hand him over.',
};
