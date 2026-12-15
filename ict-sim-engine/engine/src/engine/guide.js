// guide.js — the in-run "Simulation Guide" (decisions.md D4). Pure: no DOM; the runner renders and wires it, and the
// Help page renders the same control list (main.js, #helpCtl) so both places always show identical content.
//
// What it is: a pop-up listing the simulator controls, available in every package run (ICT, Additional skill) and in
// practice lanes. Opening it PAUSES the run; closing resumes exactly where it was.
//
// What "paused" means (enforced in runner.js, R.setFixed / R.setFrame — nowhere else):
//   - the sim clock (S.simTime) does not advance, so the run timer, the lane clock and lane time limits (which are the
//     sum of run sim times, lanes.js) all stop;
//   - pkg.tick() is not called, so casualty physiology, bleeding / blood loss and hold timers stop;
//   - scene.step() and the scene animation clock stop (breathing, particles);
//   - simulator keyboard shortcuts are ignored and the modal covers every pointer control.
// In graded runs (evaluation mode, including every lane task) the total time the guide was open is recorded on the
// run.completed event as `guidePausedSec` (optional field, append-only; older records lack it) and shown in the AAR.

// The single list of simulator controls: shown in the Simulation Guide pop-up and on Help & tutorials ("Controls").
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

// HTML for the list (<dt>/<dd> pairs). esc = the app's HTML escaper (passed in so this module stays DOM-free).
export const controlsHtml = (esc) => GUIDE_CONTROLS.map(([term, ...parts]) => `<dt>${esc(term)}</dt><dd>${parts.map((x) => (Array.isArray(x) ? x.map((k) => `<kbd>${esc(k)}</kbd>`).join(' ') : esc(x))).join(' ')}</dd>`).join('');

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
