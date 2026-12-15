// config.js — single source of truth: CONFIG, MODES, ERRORS, TOOLS, STEPS, QUESTION_BANK.
// Validators are pure functions of (event, state, tolerances, A). No validator touches the DOM or renderer.
import { AN, radiusAt, axisY, ryAt, zcAt, PULSE_SITES } from './anatomy.js';

export const IN = 0.0254;
export const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const CONFIG = {
  VERSION: '0.9.0-demo',
  TASK: {
    // Additional skill (Non-ICT), decisions.md D4: no task number.
    title: 'Limb Tourniquet (Two-Handed Windlass)',
    refs: [
      // Citations paraphrased in our own words (licensed sources are cited, never reproduced — D10). Second-TQ placement:
      // TCCC (D0 rank 1) says side-by-side; the CMC card note differs and is logged, not displayed (D15) — README §6 row 33.
      { id: 'TCCC-GL', text: 'TCCC Guidelines (CoTCCC/JTS, 01 May 2026) §3 Massive Hemorrhage: limb TQ directly on skin 2–3 in above the bleeding site; if the first TQ does not control bleeding, a second TQ side-by-side with the first.' },
      { id: 'TCCC-GL-6g', text: 'TCCC Guidelines (CoTCCC/JTS, 01 May 2026) §6g Tourniquet Reassessment: check the distal pulse (no amputation); if bleeding or a distal pulse persists, tighten further or add a second TQ side-by-side with the first, to eliminate both bleeding and the distal pulse.' },
      { id: 'CMC-M6', text: 'TCCC-CMC Module 6 skill card — Two-Handed (Windlass) TQ Application in TFC (Deployed Medicine, as posted Dec 2026). The rod is secured with the windlass safety strap.' },
      { id: 'CMC-M6-SI', text: 'TCCC-CMC Module 6 Massive Hemorrhage Control in TFC, Skill Instructions (Deployed Medicine) — improvised limb TQ step 04: when bleeding is at a joint, the site moves 2–3 in above the joint.' },
    ],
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
    ref: 'CMC Mod 6 TQ card — BSI before casualty contact', stateChanges: ['glovesOn = true', 'gloves consumed'],
    onDrop: (ev) => (ev.target === 'hands' ? { ok: true } : null),
    apply(s) { s.glovesOn = true; },
    remediation: { title: 'BSI before contact', desc: 'Don gloves before contact with blood or body fluids. It costs seconds and protects you.', hints: ['Gloves are the first item from your kit.', 'Drop them on the “Your hands” zone at the top-left of the scene.'] },
  },
  {
    id: 'S2', title: 'Identify the life-threatening bleed', camera: 'full', tap: true,
    instruction: 'Tap the source of LIFE-THREATENING bleeding.',
    ref: 'TCCC GL 2026 §3 — MARCH: massive hemorrhage first', stateChanges: ['bleedIdentified = true'],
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
    ref: 'TCCC GL 2026 §3 — 2–3 in above the wound, on skin / CMC Mod 6 Skill Instructions — above the joint when bleeding is at a joint', stateChanges: ['tqPlaced = true', 'tqX = drop position', 'tension = 0'],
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
    ref: 'CMC Mod 6 TQ card — pull band as tightly as possible', stateChanges: ['tension = pull', 'bandSecured = true'],
    onHandleEnd: (ev, s, tol) => (s.tension >= tol.tensionMin ? { ok: true, set: { tension: 0.92 } } : { neutral: 'Band still loose.', coach: 'Pull the free end farther out, away from the limb, then let go.' }),
    apply(s, A, res) { s.tension = res?.set ? res.set.tension : 0.92; s.bandSecured = true; },
    remediation: { title: 'All slack out first', desc: 'The band must be as tight as possible before the windlass is used — the windlass only finishes the job.', hints: ['Pull the tab straight out, away from the limb.', 'Watch the band close down onto the skin before you let go.'] },
  },
  {
    id: 'S5', title: 'Twist & seat the windlass', camera: 'tq', handle: 'rod',
    instruction: 'Grab the rod and circle it to twist until bright red bleeding STOPS — then let go. The rod seats in the CLIP as you release.',
    ref: 'CMC Mod 6 TQ card — twist until bleeding stops; lock rod in windlass clip',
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
    ref: 'CMC Mod 6 TQ card — secure the rod with the windlass safety strap', stateChanges: ['strapPose follows the drag along the strap hinge arc', 'on release ≥ CONFIG.TQ.strapAccept: strapSecured = true'],
    onHandleEnd: (ev, s) => (ev.onTarget ? { ok: true } : { neutral: 'Strap not secured.', coach: 'Swing the strap farther over the rod — past halfway — then let go.' }),
    apply(s) { s.strapSecured = true; s.strapPose = 1; },
    remediation: { title: 'Strap it down', desc: 'The strap keeps the rod from popping out of the clip during movement and evacuation.', hints: ['Grab anywhere on the strap hanging beside the clip.', 'Swing it up and over the rod; release past halfway.'] },
  },
  {
    id: 'S7', title: 'Check the distal pulse', camera: 'foot', tools: ['palpate'],
    instruction: 'Drag PALPATE to a distal pulse site on the foot, then report what you feel.',
    ref: 'TCCC GL 2026 §6g Tourniquet Reassessment — eliminate bleeding AND the distal pulse', stateChanges: ['palpating = true → decision', 'pulseChecked = true'],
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
    remediation: { title: 'No pulse = effective TQ', desc: 'A distal pulse after TQ application means arterial flow continues; tighten further or add a 2nd TQ side-by-side with the first (TCCC 2026 §6g).', hints: ['Feel the top of the foot or behind the inner ankle.', 'A pulse that persists after bleeding stops is still a fail.'] },
  },
  {
    id: 'S8', title: 'Record the time', camera: 'tq', tools: ['marker'],
    instruction: 'Drag the MARKER onto the tourniquet time label.',
    ref: 'CMC Mod 6 TQ card / TCCC GL 2026 — time of application on TQ and DD 1380', stateChanges: ['timeMarked = clock'],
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

// ---------- Question bank (20) — every item maps to a step and carries an explanation ----------
const TF = ['True', 'False'];
export const QUESTION_BANK = [
  { id: 'Q01', step: 'S3', q: 'Tactical Field Care, bleeding site identified on the mid-thigh. Where does the limb tourniquet go?', c: ['Directly on skin, 2–3 in above the bleeding site', 'Over the uniform, as high on the limb as possible', 'Directly over the wound', '1 in below the wound to trap venous return'], a: 0, why: 'In TFC the TQ goes on skin 2–3 in proximal to the bleeding site. High-and-tight over the uniform is the Care Under Fire technique.' },
  { id: 'Q02', step: 'S3', q: 'The wound is 1 in below the knee. Where should the tourniquet be placed?', c: ['On the thigh above the knee — never over the joint', 'Directly over the kneecap', '2–3 in below the wound', 'Exactly 2 in above the wound, even if that is on the knee'], a: 0, why: 'A TQ is never placed over a joint. When 2–3 in above the wound would land on the joint, go above the joint.' },
  { id: 'Q03', step: 'S3', q: 'During Care Under Fire, where is a hasty tourniquet placed?', c: ['High and tight on the limb, over the uniform', '2–3 in above the wound, directly on skin', 'Distal to the wound', 'Wherever the wound is already exposed'], a: 0, why: 'Under fire there is no time to expose the wound: go high and tight over the uniform, then reassess in TFC.' },
  { id: 'Q04', step: 'S3', q: 'A hasty TQ was placed over the uniform during CUF. You are now in TFC and the TQ is still needed. What do you do?', c: ['Replace it with a TQ applied directly on skin 2–3 in above the bleeding site', 'Leave it — a placed TQ is never adjusted', 'Remove it and use direct pressure only', 'Add a 2nd TQ on top of the first, over the uniform'], a: 0, why: 'TCCC: in TFC, replace a TQ placed over the uniform with one applied on skin 2–3 in above the bleeding site.' },
  { id: 'Q05', step: 'S3', q: 'First-line treatment for life-threatening bleeding from a wound amenable to a limb tourniquet:', c: ['Limb tourniquet', 'Pressure dressing only', 'Elevate the limb and observe', 'Wound packing, then wait 3 min before considering a TQ'], a: 0, why: 'For life-threatening extremity hemorrhage anatomically amenable to a TQ, the limb tourniquet comes first.' },
  { id: 'Q06', step: 'S4', q: 'Before you twist the windlass, how tight should the self-adhering band be?', c: ['As tight as possible, all slack removed', 'Just snug — the windlass does the tightening', 'Loose enough to slide two fingers under', 'It does not matter if you twist enough'], a: 0, why: 'Pull the band as tight as possible first. The windlass only has a few turns of travel.' },
  { id: 'Q07', step: 'S4', q: 'The most likely result of leaving slack in the band before twisting:', c: ['More turns needed and possible failure to occlude arterial flow', 'Faster hemorrhage control', 'Less pain with the same effect', 'Protection of underlying nerves'], a: 0, why: 'A loose band uses up windlass travel; the TQ may never occlude arterial inflow.' },
  { id: 'Q08', step: 'S5', q: 'While twisting the windlass, when do you stop tightening?', c: ['When bleeding stops AND the distal pulse is eliminated', 'After exactly three turns', 'When the casualty reports pain', 'When bleeding slows to an ooze'], a: 0, why: 'Endpoint is no bleeding and no distal pulse — not a turn count, not pain.' },
  { id: 'Q09', step: 'S5', q: 'True or False: A properly applied tourniquet is usually painful, and pain is not a reason to loosen it.', c: TF, tf: true, a: 0, why: 'True. TQs hurt. Manage pain separately; never loosen an effective TQ for comfort.' },
  { id: 'Q10', step: 'S5', q: 'True or False: Loosen a tourniquet every 15–20 minutes to restore circulation to the limb.', c: TF, tf: true, a: 1, why: 'False. Periodic loosening causes repeated blood loss. Leave it on until a medical provider converts or removes it.' },
  { id: 'Q11', step: 'S5', q: 'After the windlass is locked, bright red bleeding continues. Next action?', c: ['Tighten further and/or apply a 2nd TQ side-by-side with the first', 'Remove the first TQ and reapply it', 'Pack the wound, then loosen the TQ', 'Elevate the limb and wait'], a: 0, why: 'TCCC 2026 (§3, §6g): if bleeding is not controlled, tighten further or apply a second TQ side-by-side with the first.' },
  { id: 'Q12', step: 'S5', q: 'You are twisting the windlass and bright red bleeding has just stopped. What do you do with the rod?', c: ['Seat it in the windlass clip immediately', 'Let go of it and inspect the wound', 'Record the time on the label', 'Cover the TQ with the trouser leg'], a: 0, why: 'Lock the rod immediately so it cannot unwind and restart the bleed.' },
  { id: 'Q13', step: 'S6', q: 'Why secure the windlass strap after the rod is in the clip?', c: ['Keeps the rod from coming out of the clip during movement', 'It tightens the band further', 'It is where the time is written', 'Only needed for arm tourniquets'], a: 0, why: 'Movement and evacuation can dislodge the rod; the strap locks it in.' },
  { id: 'Q14', step: 'S7', q: 'For a thigh tourniquet, where do you check the distal pulse?', c: ['Top of the foot (dorsalis pedis) or behind the inner ankle (posterior tibial)', 'Femoral pulse in the groin', 'Radial pulse at the wrist', 'Carotid pulse'], a: 0, why: 'Distal = below the TQ. For the leg: dorsalis pedis or posterior tibial.' },
  { id: 'Q15', step: 'S7', q: 'Bleeding has stopped, but you still feel a distal pulse. What does this mean?', c: ['Arterial flow is not fully occluded — tighten further or add a 2nd TQ', 'The TQ is correct; continue', 'Loosen it — a pulse means it is too tight', 'The pulse no longer matters once bleeding stops'], a: 0, why: 'A persistent distal pulse means the TQ is not fully occluding; that can worsen bleeding and compartment pressure.' },
  { id: 'Q16', step: 'S8', q: 'What must be documented after applying the tourniquet?', c: ['Time of application — on the TQ and on the DD Form 1380 (TCCC Card)', 'Only the casualty’s name on the band', 'Nothing until arrival at a Role 2', 'Only the number of windlass turns'], a: 0, why: 'Time of application drives downstream decisions on conversion and removal.' },
  { id: 'Q17', step: 'S8', q: 'True or False: After application, cover the tourniquet with clothing to keep it clean.', c: TF, tf: true, a: 1, why: 'False. Leave the TQ exposed and visible so every provider sees it and its time.' },
  { id: 'Q18', step: 'S2', q: 'Bright red blood spurts from the thigh; there is a large road-rash on the shin. Treat which first?', c: ['The thigh — massive hemorrhage is first (M in MARCH)', 'The abrasion — it is larger', 'Airway first, then bleeding', 'Whichever is closer to you'], a: 0, why: 'In TCCC, massive hemorrhage is addressed before airway (MARCH). Surface area is irrelevant.' },
  { id: 'Q19', step: 'S2', q: 'Which finding indicates life-threatening extremity bleeding?', c: ['Pulsatile or steady bleeding with blood pooling on the ground', 'Slow capillary oozing that has clotted', 'Bruising without an open wound', 'Dried blood on clothing'], a: 0, why: 'Pulsatile/steady flow and pooling signal life-threatening hemorrhage.' },
  { id: 'Q20', step: 'S1', q: 'In Tactical Field Care, when are gloves (BSI) applied?', c: ['Before contact with blood or body fluids', 'Only if the casualty is known to be infectious', 'After the TQ is applied', 'Never in a tactical setting'], a: 0, why: 'BSI comes before contact; it takes seconds and protects the provider.' },
];
