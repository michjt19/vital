// guide.js — the in-run "Simulation Guide" (decisions.md D4). Pure: no DOM; the runner (runner.js)
// and the sick-call player (caseplayer.js) render and wire it, and the Help page renders the same lists (main.js, #helpCtl and
// #helpCaseCtl) so both places always show identical content.
//
// What it is: a pop-up listing the simulator controls, available in every package run (ICT, Additional skill),
// sick-call task and practice lane. Opening it PAUSES the run; closing resumes exactly where it was.
//
// What "paused" means in a hands-on run (enforced in runner.js, R.setFixed / R.setFrame):
//   - the sim clock (S.simTime) does not advance, so the run timer, the lane clock and lane time limits (which are the
//     sum of run sim times, lanes.js) all stop;
//   - pkg.tick() is not called, so casualty physiology, bleeding / blood loss and hold timers stop;
//   - scene.step() and the scene animation clock stop (breathing, particles);
//   - simulator keyboard shortcuts are ignored and the modal covers every pointer control.
// In a sick-call task nothing in the patient changes with time, so paused means: the pop-up covers the panel and the patient,
// and the time it was open is taken off the run time (caseplayer.js, elapsed).
// In graded runs (evaluation mode, including every lane task) the total time the guide was open is recorded on the
// run.completed event as `guidePausedSec` (optional field, append-only; older records lack it) and shown in the AAR.

// The list of hands-on simulator controls: shown in the Simulation Guide pop-up and on Help & tutorials ("Controls").
// [term, ...parts] — a string part is text, an array part is keyboard keys (shown as <kbd>).
export const GUIDE_CONTROLS = [
  ['Orbit', 'Drag on empty space (one finger on touch).'],
  ['Zoom', 'Scroll wheel, trackpad, or pinch.'],
  ['Recenter', 'The View button, or press', ['R']],
  ['Use kit', 'Drag an item from the kit tray onto the casualty or a drop zone (Your hands, Your eyes, Patient record). Wrong item = logged error.'],
  ['Tap', 'Tap the casualty to identify a finding.'],
  ['Handles', 'Drag the highlighted part of a device — pull, slide or circle it.'],
  ['Hold', 'Press and hold the round button, or hold', ['Space'], '; release at the right moment.'],
  ['Hints', 'Practice (instructional) mode only: the Hint buttons on the step card.'],
  ['Instructor', 'Instructor / debug panel (voids GO for the run):', ['D']],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];
// The controls of a sick-call task (caseplayer.js). It has no kit handles, holds or shortcut keys, so it has its own list.
export const CASE_CONTROLS = [
  ['Look around', 'Drag on empty space (one finger on touch), or press Move view and use its buttons.'],
  ['Zoom', 'Scroll wheel, trackpad or pinch, or the plus and minus buttons in Move view.'],
  ['Use an item', 'Drag it from the tray onto the patient, or tap it and then tap the patient. With a keyboard, press Enter on it and choose where it goes.'],
  ['Gloves and watch', 'Tap them in the tray. They are not placed on the patient.'],
  ['ADTMC', 'View ADTMC Algorithm (top right) opens the pamphlet pages for the protocol you picked, or the full list before you pick one. It keeps your place if you close it.'],
  ['Examine', 'When you are examining, tap clothing or a dressing to take it off and tap the skin to look closely. Or choose the area from the list in the panel.'],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];

// HTML for a list (<dt>/<dd> pairs). esc = the app's HTML escaper (passed in so this module stays DOM-free).
export const controlsHtml = (esc, list = GUIDE_CONTROLS) => list.map(([term, ...parts]) => `<dt>${esc(term)}</dt><dd>${parts.map((x) => (Array.isArray(x) ? x.map((k) => `<kbd>${esc(k)}</kbd>`).join(' ') : esc(x))).join(' ')}</dd>`).join('');

// Explicit pause accounting. now() returns milliseconds (performance.now in the app; injected in tests).
// open() starts counting (no-op if already open); close() stops it and returns the seconds of that opening;
// total is every completed opening plus the current one; reset() is called at the start of each run.
export function createPauseClock(now = () => performance.now()) {
  let t0 = null, total = 0;
  const cur = () => (t0 === null ? 0 : Math.max(0, now() - t0) / 1000);
  return {
    open() { if (t0 === null) t0 = now(); },
    close() { const d = cur(); t0 = null; total += d; return d; },
    reset() { t0 = null; total = 0; },
    get isOpen() { return t0 !== null; },
    get total() { return total + cur(); },
  };
}

// Recorded value: seconds, one decimal (what run.completed stores).
export const pausedRec = (sec) => Math.round((Number.isFinite(sec) && sec > 0 ? sec : 0) * 10) / 10;
// AAR line, e.g. "Simulation Guide open: 00:42 (clock paused)". fmt = mm:ss formatter.
export const pausedText = (sec, fmt) => (sec > 0 ? `Simulation Guide open: ${fmt(sec)} (clock paused)` : 'Simulation Guide: not opened');
