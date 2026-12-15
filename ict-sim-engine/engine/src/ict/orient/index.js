// ict/orient — Orientation (not an ICT, not an Additional skill). One-time part of first-run onboarding (decisions.md D4):
// launched only from the end of the first-run tour, never from Help, Records, the catalog or an ICT-style route.
// Teaches every graded control on a 3D casualty + windlass tourniquet scene. The scene, anatomy, gestures and validators
// are this folder's own frozen copy (base.js, config.js, scene.js, anatomy.js — copied from the tourniquet package at D4)
// so changes to the tourniquet skill cannot break onboarding.
// Never recorded as GO/NO-GO; completion is logged as `orientation.completed` (event name and package id unchanged).
import tq from './base.js';
import { clamp } from '../../engine/util.js';

const T = (id) => tq.STEPS.find((s) => s.id === id);
const GUIDED = { ...tq.MODES.instructional, id: 'instructional', label: 'Guided', blurb: 'Orientation — hints on, nothing graded.', criticalFail: false, bloodLossFailMl: 0,
  tol: { ...tq.MODES.instructional.tol } };
const PRESS_S = 2; // seconds of continuous hold required in the HOLD lesson

// Each step wraps the real validator; `control` names the interaction being taught (required for orientation packages).
// ref: the orientation cites only itself (the copied tourniquet step refs are doctrine citations, not orientation content).
const wrap = (id, o) => { const b = T(id); return { ...b, ref: `Orientation — ${o.control.toLowerCase()} control`, ...o, id: 'O' + o.n, remediation: { ...b.remediation, ...(o.remediation || {}) } }; };
const STEPS = [
  { id: 'O1', n: 1, control: 'Orbit', title: 'Look around the casualty', camera: 'full',
    instruction: 'Drag on empty space to ORBIT the view — swing at least 45° around the casualty.',
    ref: 'Orientation — camera control', stateChanges: ['none (camera only)'],
    onCamera: (c) => (c.turnedDeg >= 45 ? { ok: true } : null), apply() {},
    remediation: { title: 'Orbit', desc: 'Click-drag (or one-finger drag) on empty space rotates the view around the casualty.', hints: ['Start the drag on the floor, not on the casualty.', 'Keyboard: press R to recenter any time.'] } },
  { id: 'O2', n: 2, control: 'Zoom', title: 'Get a closer look', camera: 'full',
    instruction: 'ZOOM in: scroll the mouse wheel or pinch with two fingers until you are close to the casualty.',
    ref: 'Orientation — camera control', stateChanges: ['none (camera only)'],
    onCamera: (c) => (c.zoom >= 1.5 ? { ok: true } : null), apply() {},
    remediation: { title: 'Zoom', desc: 'Scroll or pinch to move closer. Close-ups make small targets easier to hit.', hints: ['Mouse: scroll wheel. Trackpad: two-finger scroll. Touch: pinch.'] } },
  wrap('S1', { n: 3, control: 'Drop zone', instruction: 'Drag the GLOVES from the kit tray at the bottom onto the YOUR HANDS tile.' }),
  wrap('S2', { n: 4, control: 'Tap', title: 'Tap a finding on the body', instruction: 'TAP the bleeding wound on the right thigh to identify it.' }),
  { id: 'O5', n: 5, control: 'Press & hold', title: 'Hold direct pressure', camera: 'full', hold: 'pressure',
    instruction: `PRESS AND HOLD the HOLD button (or Space) for ${PRESS_S} seconds, then release.`,
    ref: 'Orientation — hold control (used for powered devices and sustained actions)', stateChanges: ['pressed = true'],
    onHoldEnd: (ev, s) => (s.pressT >= PRESS_S ? { ok: true } : { neutral: 'Released early.', coach: `Released at ${s.pressT.toFixed(1)} s — hold for the full ${PRESS_S} s.` }),
    apply(s) { s.pressed = true; },
    remediation: { title: 'Press & hold', desc: 'Some actions only happen while you hold — releasing at the right moment is part of the skill.', hints: ['Keep the pointer pressed on the round HOLD button.', 'Watch the meter fill, then let go.'] } },
  wrap('S3', { n: 6, control: 'Drag onto body', instruction: 'Drag the TOURNIQUET onto the thigh, on skin, 2–3 inches ABOVE the wound (toward the hip).' }),
  wrap('S4', { n: 7, control: 'Pull a handle', instruction: 'Grab the red-tipped free end of the band and PULL it straight out, then release.' }),
  wrap('S5', { n: 8, control: 'Rotate & release', instruction: 'Grab the windlass rod and drag it in a circle until the bleeding stops, then let go — it seats in the clip.' }),
  wrap('S6', { n: 9, control: 'Swing a hinged part', instruction: 'Grab the windlass STRAP and swing it up and over the rod. Let go past halfway.' }),
];
STEPS.forEach((s) => delete s.n);

const pkg = {
  ...tq,
  id: 'orient-101', version: '1.0.0', kind: 'orientation',
  // Own TASK (not spread from the tourniquet skill): orientation has no task number and cites no doctrine.
  TASK: { title: 'Simulator orientation', short: 'Orientation', mos: ['68W'], verified: true,
    summary: 'A short guided run on a 3D casualty that teaches every control the ICT simulations grade — before your first evaluated task.',
    controls: ['<b>Orbit:</b> drag empty space. <b>Zoom:</b> scroll or pinch. <b>Recenter:</b> R or the View button.', '<b>Kit:</b> drag items from the tray onto the body or onto a drop zone.', '<b>Handles:</b> drag the highlighted part of a device. <b>Hold:</b> press and hold the round button or Space.'] },
  MODES: { evaluation: GUIDED, instructional: GUIDED },
  STEPS, OBJECTIVES: [{ text: 'Operate every graded control', steps: STEPS.map((s) => s.id) }], QUESTION_BANK: [],
  newState: (seed) => ({ ...tq.newState(seed), pressT: 0, pressing: false, pressed: false }),
  tick(api, dt) {
    const S = api.S; if (S.pressing) S.pressT = Math.min(PRESS_S + 1, S.pressT + dt);
    const b = tq.A.bleedFrac(S); S.bloodLoss = Math.min(S.bloodLoss + b * 2 * dt, 900); // visual only; no failure in orientation
  },
  holds: { pressure: { label: 'HOLD', sound: false,
    start(api) { api.S.pressing = true; api.S.pressT = 0; }, end(api) { api.S.pressing = false; },
    meter(api) { const t = api.S.pressT; return { load: clamp(t / PRESS_S, 0, 1), text: api.S.pressing ? `${Math.min(t, PRESS_S).toFixed(1)} / ${PRESS_S}.0 s` : 'Hold time' }; } } },
  hud(api) { const b = tq.A.bleedFrac(api.S); return `<span class="bleed ${b > 0 ? 'on' : 'off'}">${b > 0 ? 'Bleeding' : 'Controlled'}</span>`; },
  instructionExtra(api) { return `<p class="kbd"><b>Control:</b> ${api.step.control}</p>` + (tq.instructionExtra?.(api) || ''); },
  heroTool: 'tq',
};
export default pkg;
