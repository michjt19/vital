// ORIENTATION COPY (decisions.md D4, 2026-12-14): the one-time onboarding orientation's own copy of the tourniquet scene
// configuration (anatomy, physics helpers, tolerances, errors, tools and step validators), taken from src/ict/tq/config.js
// at D4 so changes to the tourniquet skill can never break onboarding. Do not import from src/ict/tq/ here.
// The orientation is not an ICT and not an Additional skill: this copy carries no task number, no doctrine citations
// (refs: [], step refs name the control being taught) and no question bank. Clinical-looking text left in error and
// remediation messages only supports the control lessons; it is not doctrine content of the orientation.
// Validators are pure functions of (event, state, tolerances, A). No validator touches the DOM or renderer.
import { AN, radiusAt, axisY, ryAt, zcAt, PULSE_SITES } from './anatomy.js';

export const IN = 0.0254;
export const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const CONFIG = {
  VERSION: '0.9.0-demo',
  TASK: {
    title: 'Simulator orientation', // no task number: the orientation is onboarding, not an ICT (D4)
    refs: [],
  },
  SCENARIO: { clockStart: { h: 14, m: 20 }, initialLossMl: 250, bleedMlPerSec: 18, heartRate: 124, site: 'R thigh' },
  ANATOMY: { woundX: -0.20, abrasionX: 0.235, joints: [{ name: 'knee', x: 0.0, half: 0.06 }], tqMinX: -0.55 },
  TQ: { looseOffset: 0.022, baseTurns: 1.0, turnsPerTensionLoss: 6.0, pulseExtraTurns: 0.35, rodLength: 0.11,
        bandWidth: 0.038, pullForFullTension: 0.10, maxTurns: 4.5, seatIn: 2.5, strapAccept: 0.6 },
  QUIZ: { perAttempt: 10, passPct: 100 },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, standard tolerances, timer on, safety-critical errors = immediate NO-GO.',
      hints: false, coaching: false, showDistractors: true, showTimer: true, criticalFail: true, showTargets: false, bloodLossFailMl: 2000,
      tol: { tqMinIn: 1.0, tqMaxIn: 5.0, angleDeg: 30, hitPx: 46, snapPx: 70, tensionMin: 0.55, woundRadiusM: 0.06, pulseRadiusPx: 80 },
    },
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided. Hints, coaching feedback, wider tolerances, no time pressure, no failure.',
      hints: true, coaching: true, showDistractors: false, showTimer: false, criticalFail: false, showTargets: true, bloodLossFailMl: null,
      tol: { tqMinIn: 0.75, tqMaxIn: 8.0, angleDeg: 40, hitPx: 60, snapPx: 100, tensionMin: 0.45, woundRadiusM: 0.08, pulseRadiusPx: 100 },
    },
  },
};

// ---------- Derived anatomy/physics helpers (pure) ----------
const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

export const A = {
  get woundX() { return AN.woundX; }, get woundPos() { return AN.wound; }, get abrPos() { return AN.abr; }, radiusAt, axisY, ryAt, zcAt, PULSE_SITES, AN,
  distToWound: (p) => d3(p, AN.wound),
  distToAbrasion: (p) => d3(p, AN.abr),
  proxIn: (x) => (AN.woundX - x) / IN, // + = proximal (toward hip)
  inJoint: (x) => (Math.abs(x - AN.knee.x) <= AN.knee.half ? { name: 'knee', ...AN.knee } : null),
  twist: (angle) => Math.abs(angle) / TAU,
  tBleed: (s) => CONFIG.TQ.baseTurns + (1 - s.tension) * CONFIG.TQ.turnsPerTensionLoss,
  tPulse: (s) => A.tBleed(s) + CONFIG.TQ.pulseExtraTurns,
  bleedFracAt(s, angle) {
    if (!s.tqPlaced || !s.bandSecured) return 1;
    const f = 1 - A.twist(angle) / A.tBleed(s);
    return f <= 0.02 ? 0 : Math.pow(f, 1.4);
  },
  bleedFrac: (s) => A.bleedFracAt(s, s.rodAngle),
  pulsePresent: (s) => !(s.tqPlaced && s.bandSecured && A.twist(s.rodAngle) >= A.tPulse(s)),
  alignErr(angle) { let a = angle - Math.PI / 2; return a - Math.PI * Math.round(a / Math.PI); },
  nextAlignedAtLeast(turns) { const k = Math.ceil((turns * TAU - Math.PI / 2) / Math.PI); return Math.PI / 2 + k * Math.PI; },
  // Clip seat on release: the nearest clip position (rod in line with the limb) if it still occludes; otherwise the next
  // seat in the twist direction (always tighter, never looser). Seating is part of finishing the twist, not a separate act.
  // Never seats LOOSER in a way that changes the clinical picture: a back-snap is allowed only if bleeding stays stopped
  // AND an eliminated distal pulse stays eliminated.
  seatAngle(s, angle) {
    const near = angle - A.alignErr(angle), pulseGone = A.twist(angle) >= A.tPulse(s);
    if (A.bleedFracAt(s, near) === 0 && (!pulseGone || A.twist(near) >= A.tPulse(s))) return near;
    const sg = angle < 0 ? -1 : 1; return sg * A.nextAlignedAtLeast(Math.abs(angle) / TAU);
  },
  clockString(t) {
    const m0 = CONFIG.SCENARIO.clockStart.h * 60 + CONFIG.SCENARIO.clockStart.m + Math.floor(t / 60);
    return `${String(Math.floor(m0 / 60) % 24).padStart(2, '0')}${String(m0 % 60).padStart(2, '0')}`;
  },
};

// ---------- Errors ----------
export const ERRORS = {
  WRONG_LIMB: { title: 'Wrong limb', coach: 'Apply the tourniquet to the injured, bleeding leg (the right thigh).', critical: false },
  WRONG_TOOL: { title: 'Wrong item / out of sequence', coach: 'That item is not used at this step. Re-read the step instruction.', critical: false },
  TQ_FIRST: { title: 'Wrong intervention for this bleed', coach: 'Life-threatening extremity bleeding amenable to a tourniquet: apply a limb TQ first — not a pressure dressing.', critical: false },
  ABRASION: { title: 'Not the life-threatening injury', coach: 'That is a superficial abrasion. Treat massive hemorrhage first (M in MARCH).', critical: false },
  NO_BLEED: { title: 'No life-threatening bleeding there', coach: 'Look for pulsatile or steady bleeding with blood pooling.', critical: false },
  TQ_DISTAL: { title: 'Tourniquet placed distal to the wound', coach: 'A TQ below (or on) the wound cannot stop arterial inflow. Always go proximal — toward the heart.', critical: true },
  TQ_JOINT: { title: 'Tourniquet over a joint', coach: 'Never place a TQ over a joint. Move it onto the limb segment above the joint.', critical: false },
  TQ_CLOSE: { title: 'Too close to the wound', coach: 'Seat the band 2–3 in above the wound on intact tissue.', critical: false },
  TQ_FAR: { title: 'Too far above the wound for TFC', coach: 'In Tactical Field Care place it 2–3 in above the wound, directly on skin. “High and tight” is the Care Under Fire technique.', critical: false },
  BAND_LOOSE: { title: 'Band fastened with slack', coach: 'Pull the self-adhering band as tight as possible before fastening. A loose band needs more turns and may never occlude.', critical: false },
  PULSE_MISSED: { title: 'Distal pulse present — reported absent', coach: 'You felt a pulse. Arterial flow is not fully occluded: tighten further (or apply a 2nd TQ) until the distal pulse is gone.', critical: true },
  PULSE_FALSE: { title: 'Distal pulse misread', coach: 'No pulse was present. The tourniquet is effective — continue.', critical: false },
  HEMORRHAGE_TIME: { title: 'Hemorrhage not controlled in time', coach: 'Estimated blood loss exceeded the scenario limit before bleeding was controlled.', critical: true },
};

// ---------- Tools (each has an image — no imageless items) ----------
const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
export const TOOLS = [
  { id: 'gloves', label: 'Gloves', consumable: 'glovesOn',
    icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'tq', label: 'Tourniquet', consumable: null,
    icon: svg('<ellipse cx="24" cy="27" rx="16" ry="11" fill="none" stroke="#a88a5c" stroke-width="7"/><rect x="7" y="12" width="34" height="5" rx="2.5" fill="#16171a" transform="rotate(-12 24 14)"/><rect x="20" y="9" width="8" height="8" rx="1.5" fill="#c9302c"/>') },
  { id: 'dressing', label: 'Pressure dressing', consumable: null, distractor: true,
    icon: svg('<rect x="6" y="13" width="24" height="24" rx="3" fill="#ebe6d6" stroke="#7a7565" stroke-width="2"/><rect x="11" y="18" width="14" height="14" fill="#556030"/><path d="M30 19h12v12H30" fill="#ebe6d6" stroke="#7a7565" stroke-width="2"/>') },
  { id: 'palpate', label: 'Palpate pulse', consumable: null,
    icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/><path d="M4 32h7l3-6 4 12 3-6h5" fill="none" stroke="#e5534b" stroke-width="2.5" stroke-linejoin="round"/>') },
  { id: 'marker', label: 'Marker', consumable: null,
    icon: svg('<g transform="rotate(35 24 24)"><rect x="19" y="3" width="10" height="31" rx="3" fill="#202124"/><rect x="19" y="3" width="10" height="9" rx="3" fill="#4a4e55"/><path d="M20 34h8l-2 8h-4z" fill="#0b0b0b"/></g>') },
];

// ---------- Steps ----------
// Contract per step: id, title, instruction, tool | handle, camera (scene context), ref, stateChanges (documented),
// validator(s) returning {ok}|{error}|{coach,neutral}|{palpate}|{regress}|null, apply(s,A,res) = explicit state mutation,
// remediation {title, desc, hints[]}. apply(s,A,null) is used for instructor skip & remedial fast-forward.
export const STEPS = [
  {
    id: 'S1', title: 'Take BSI precautions', camera: 'full', tools: ['gloves'], zoneCue: ['hands'],
    instruction: 'Drag the gloves onto YOUR HANDS.',
    ref: 'Orientation — drop zone control', stateChanges: ['glovesOn = true', 'gloves consumed'],
    onDrop: (ev) => (ev.target === 'hands' ? { ok: true } : null),
    apply(s) { s.glovesOn = true; },
    remediation: { title: 'BSI before contact', desc: 'Don gloves before contact with blood or body fluids. It costs seconds and protects you.', hints: ['Gloves are the first item from your kit.', 'Drop them on the “Your hands” zone at the top-left of the scene.'] },
  },
  {
    id: 'S2', title: 'Identify the life-threatening bleed', camera: 'full', tap: true,
    instruction: 'Tap the source of LIFE-THREATENING bleeding.',
    ref: 'Orientation — tap control', stateChanges: ['bleedIdentified = true'],
    onTap(ev, s, tol, A) {
      const dW = ev.point ? A.distToWound(ev.point) : Infinity, dA = ev.point ? A.distToAbrasion(ev.point) : Infinity, pW = ev.px(A.woundPos), pA = ev.px(A.abrPos);
      if ((dW <= tol.woundRadiusM || pW <= tol.snapPx) && !(dA < dW && pA < pW)) return { ok: true };   // general area of the bleed
      if (dA <= 0.06 || pA <= tol.snapPx) return { error: 'ABRASION' };                                     // chose the wrong finding
      return ev.point ? { error: 'NO_BLEED' } : null;
    },
    apply(s) { s.bleedIdentified = true; },
    remediation: { title: 'Find the bleed that kills', desc: 'Pulsatile or steady bleeding with blood pooling is life-threatening. A road-rash abrasion is not.', hints: ['Look where blood is spurting and pooling.', 'It is on the front of the thigh, not the shin.'] },
  },
  {
    id: 'S3', title: 'Position the tourniquet', camera: 'thigh', tools: ['tq'], wrongTool: { dressing: 'TQ_FIRST' },
    instruction: 'Drag the tourniquet onto the thigh, directly on skin, 2–3 in ABOVE the wound.',
    ref: 'Orientation — drag onto body control', stateChanges: ['tqPlaced = true', 'tqX = drop position', 'tension = 0'],
    onDrop(ev, s, tol, A) {
      if (ev.target !== 'limb') return null;
      if (ev.side === 'l' || !['thigh', 'leg'].includes(ev.part)) return { error: 'WRONG_LIMB' };
      const x = ev.point[0], prox = A.proxIn(x);
      if (prox < 0) return { error: 'TQ_DISTAL' };
      if (A.inJoint(x)) return { error: 'TQ_JOINT' };
      if (prox < tol.tqMinIn) return { error: 'TQ_CLOSE' };
      if (prox > tol.tqMaxIn || x < AN.hipX + 0.02) return { error: 'TQ_FAR' };
      // Accepted region → seated at the standard 2.5 in above the wound (CONFIG.TQ.seatIn); the offset is logged, not penalized.
      return { ok: true, set: { tqX: A.woundX - CONFIG.TQ.seatIn * IN }, snapCm: Math.abs(prox - CONFIG.TQ.seatIn) * 2.54 };
    },
    apply(s, A, res) { s.tqPlaced = true; s.tqX = res?.set ? res.set.tqX : A.woundX - CONFIG.TQ.seatIn * IN; s.tension = 0; },
    remediation: { title: '2–3 inches above, on skin', desc: 'In TFC the TQ goes directly on skin 2–3 in proximal to the wound, never over a joint.', hints: ['Proximal = toward the hip.', 'Two to three finger-widths above the wound edge is about right.', 'If you are on the wound or below it, the TQ cannot work.'] },
  },
  {
    id: 'S4', title: 'Remove slack & secure the band', camera: 'band', handle: 'tail',
    instruction: 'Grab the free end of the band and PULL it away from the limb, then release to fasten.',
    ref: 'Orientation — pull a handle control', stateChanges: ['tension = pull', 'bandSecured = true'],
    onHandleEnd: (ev, s, tol) => (s.tension >= tol.tensionMin ? { ok: true, set: { tension: 0.92 } } : { neutral: 'Band still loose.', coach: 'Pull the free end farther out, away from the limb, then let go.' }),
    apply(s, A, res) { s.tension = res?.set ? res.set.tension : 0.92; s.bandSecured = true; },
    remediation: { title: 'All slack out first', desc: 'The band must be as tight as possible before the windlass is used — the windlass only finishes the job.', hints: ['Pull the tab straight out, away from the limb.', 'Watch the band close down onto the skin before you let go.'] },
  },
  {
    id: 'S5', title: 'Twist & seat the windlass', camera: 'tq', handle: 'rod',
    instruction: 'Grab the rod and circle it to twist until bright red bleeding STOPS — then let go. The rod seats in the CLIP as you release.',
    ref: 'Orientation — rotate & release control',
    stateChanges: ['rodAngle = accumulated twist', 'on release with bleeding stopped: rodAngle → A.seatAngle (nearest occluding clip seat)', 'rodLocked = true'],
    // Tradeoff (documented): twist and clip-seat are one continuous motion in practice, so they are one graded step.
    // Releasing before bleeding stops leaves the rod unseated (neutral) — the learner keeps twisting.
    onHandleEnd(ev, s, tol, A) {
      if (A.bleedFrac(s) > 0) return { neutral: 'Bleeding continues — rod not seated.', coach: 'Bright red bleeding continues. Keep circling the rod until it stops, then let go.' };
      const seat = A.seatAngle(s, s.rodAngle);
      return { ok: true, set: { rodAngle: seat }, snapDeg: Math.abs(seat - s.rodAngle) / DEG };
    },
    apply(s, A, res) { s.rodAngle = res?.set ? res.set.rodAngle : A.seatAngle(s, Math.sign(s.rodAngle || 1) * (A.tPulse(s) + 0.02) * TAU); s.rodLocked = true; },
    remediation: { title: 'Twist until it stops — then seat it', desc: 'Turn the windlass until bright red bleeding stops, then seat the rod in the clip right away so it cannot unwind.', hints: ['Grab the rod and drag it in a circle.', 'Watch the bleeding indicator — let go the moment it reads CONTROLLED.', 'A tight band means fewer turns.'] },
  },
  {
    id: 'S6', title: 'Secure the windlass strap', camera: 'tq', handle: 'strap',
    instruction: 'Grab the windlass STRAP and swing it over the rod. Let go once it is most of the way over — it fastens itself.',
    ref: 'Orientation — swing a hinged part control', stateChanges: ['strapPose follows the drag along the strap hinge arc', 'on release ≥ CONFIG.TQ.strapAccept: strapSecured = true'],
    onHandleEnd: (ev, s) => (ev.onTarget ? { ok: true } : { neutral: 'Strap not secured.', coach: 'Swing the strap farther over the rod — past halfway — then let go.' }),
    apply(s) { s.strapSecured = true; s.strapPose = 1; },
    remediation: { title: 'Strap it down', desc: 'The strap keeps the rod from popping out of the clip during movement and evacuation.', hints: ['Grab anywhere on the strap hanging beside the clip.', 'Swing it up and over the rod; release past halfway.'] },
  },
  {
    id: 'S7', title: 'Check the distal pulse', camera: 'foot', tools: ['palpate'],
    instruction: 'Drag PALPATE to a distal pulse site on the foot, then report what you feel.',
    ref: '', stateChanges: ['palpating = true → decision', 'pulseChecked = true'],
    onDrop(ev) {
      if (ev.target === 'pulse') return { panel: 'pulse', ctx: { site: ev.site } };
      if (ev.target === 'limb') return { neutral: 'No distal pulse site there.', coach: 'Leg distal pulses: top of the foot (dorsalis pedis) or behind the inner ankle (posterior tibial).' };
      return null;
    },
    onDecision(choice, s, tol, A) {
      const present = A.pulsePresent(s);
      if (choice === 'absent') return present ? { error: 'PULSE_MISSED' } : { ok: true };
      return present ? { regress: 'S5', neutral: 'Pulse present — windlass unlocked for further tightening.', coach: 'Correct — a pulse means arterial flow continues. Unlocked: twist further, re-seat, re-strap, re-check.' } : { error: 'PULSE_FALSE' };
    },
    regressState(s) { s.rodLocked = false; s.strapSecured = false; s.strapPose = 0; s.palpating = false; },
    apply(s) { s.pulseChecked = true; s.palpating = false; },
    remediation: { title: 'No pulse = effective TQ', desc: 'A distal pulse after TQ application means arterial flow continues; tighten further or add a 2nd TQ.', hints: ['Feel the top of the foot or behind the inner ankle.', 'A pulse that persists after bleeding stops is still a fail.'] },
  },
  {
    id: 'S8', title: 'Record the time', camera: 'tq', tools: ['marker'],
    instruction: 'Drag the MARKER onto the tourniquet time label.',
    ref: '', stateChanges: ['timeMarked = clock'],
    onDrop: (ev) => (ev.target === 'label' ? { ok: true } : null),
    apply(s, A) { s.timeMarked = A.clockString(s.simTime); },
    remediation: { title: 'Time it', desc: 'Write the time of application on the TQ label and the DD Form 1380. Leave the TQ visible.', hints: ['The white label is on the band, beside the windlass.'] },
  },
];

export const OBJECTIVES = [
  { text: 'Identify life-threatening extremity hemorrhage', steps: ['S2'] },
  { text: 'Place the TQ on skin 2–3 in proximal to the wound, not over a joint', steps: ['S3'] },
  { text: 'Remove band slack and secure the band before using the windlass', steps: ['S4'] },
  { text: 'Tighten until bleeding stops and the distal pulse is eliminated', steps: ['S5', 'S7'] },
  { text: 'Seat the rod in the clip and secure the windlass strap', steps: ['S5', 'S6'] },
  { text: 'Document the time of application', steps: ['S8'] },
];

// No question bank: the orientation has no knowledge check (D4).
export const QUESTION_BANK = [];
