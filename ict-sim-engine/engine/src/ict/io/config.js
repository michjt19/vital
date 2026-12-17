// config.js — data for ICT 081-000-0238 Place an Intraosseous Device: sites, variants, physiology tables, scoring
// (measures, errors, timer), tools, quiz. Steps are built in steps.js. Content source: docs/doctrine-2026/content/
// 081-000-0238.md (approved under D18; not verified). Licensing (D10, D17 L1): own-words labels + locators only.
// Values marked [SDV] are scenario design values and [SIM] simulator design values (D18 Q10, Q16, Q21): never doctrine.

export const DEG = Math.PI / 180;

// ---------- locators (content §0) ----------
export const SRC = {
  SI: 'CMC Module 10 Skill Instructions (#TCCC-CMC-09-01, 09 FEB 22)',
  CL: 'CMC Module 10 Skills Assessment Checklist (#TCCC-CMC-12-01, MAR 2022)',
  SC40: 'CMC card Tibia Intraosseous (EZ-IO) (TCCC-CMC-SC-40, 30 APR 25)',
  TCCC: 'TCCC Guidelines (01 May 2026)',
  OL: 'ICT outline 081-000-0238 (Mar 2026)',
};

export const CONFIG = {
  VERSION: '2.0.0',
  TASK: {
    title: 'Place an Intraosseous Device', // exactly as in the ICTL 68W SL1 (08 Apr 2026)
    number: '081-000-0238',
    refs: [
      { text: 'ICTL 68W SL1 (08 Apr 2026) — Task 081-000-0238, Place an Intraosseous Device; ICT task outline (Mar 2026): conditions, standards, measures 1–3, WARNING and DANGER notes.' },
      { text: 'TCCC Guidelines (01 May 2026), Tactical Field Care: shock recognition (6b), IV/IO access (6c(1)), not in shock (6e(3)), warmed fluids (7h), documentation (19).' },
      { text: `${SRC.SI} — EZ-IO Humerus, EZ-IO Proximal/Anterior Tibia, EZ-IO Distal Tibia, Administration of IV and IO Fluids.` },
      { text: `${SRC.CL} — EZ-IO Humerus, Proximal Tibia, Distal Tibia and IV/IO Fluids sections (C = critical item).` },
      { text: `${SRC.SC40}, steps 01–19.` },
      { text: 'TC 8-800 (07 Dec 2026), 1-29, 2-34, 2-44, 2-45b, 2-45c (findings supplied when assessed; GO/NO-GO measures).' },
      { text: 'CMC Module 20 Radial Pulse Assessment card (#TCCC-CMC-SC-54…56, 30 AUG 2025), steps 04–06 (count 15 s, multiply by 4).' },
    ],
  },
  SCENARIO: { clockStart: { h: 14, m: 20 } }, // [SDV] scenario wall clock at run start (documentation "time placed")
  DRILL: { cortexMinMm: 5, cortexMaxMm: 8, rateCortexMmS: 3.2, ratePostMmS: 8 }, // [SIM] teaching model, not a publication standard
  STYLET_TURNS: 1.0, PULL_OFF_M: 0.03, PLUNGER_TRAVEL_M: 0.055, NEEDLE_M: 0.035, // [SIM] gesture geometry
  SYRINGE_ML: 10,
  // Flush accepted at ≥ 10 mL for EZ-IO (D14 0238-3; D18 Q21). A sourced limit: the same in both modes, never widened.
  // (FAST1 5 mL, D18 Q21, applies when the sternal site is built; it is not offered in this build.)
  FLUSH_ACCEPT_ML: 10,
  ASPIRATE_FRAC: 0.08, // [SIM] plunger pulled back this fraction of its travel = aspiration performed
  QUIZ: { perAttempt: 10, passPct: 100 },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, standard tolerances, run clock shown. A critical miss fixes the result as NO-GO and the run continues to the end; the after-action review lists every miss and the IO access time.',
      hints: false, coaching: false, showDistractors: true, showTimer: true, criticalFail: true, continueAfterCritical: true, showTargets: false, retryOverdrill: false,
      tol: { siteRadiusM: 0.035, cleanRadiusM: 0.05, armTolM: 0.07, aimDeg: 20, overTolMm: 5, hitPx: 46, snapPx: 70 },
    },
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided practice, not scored. Hints, coaching, 3D aim guide, wider simulator tolerances (never the sourced limits), no run clock; a drilling error resets the needle.',
      hints: true, coaching: true, showDistractors: false, showTimer: false, criticalFail: false, continueAfterCritical: false, showTargets: true, retryOverdrill: true,
      tol: { siteRadiusM: 0.05, cleanRadiusM: 0.07, armTolM: 0.1, aimDeg: 30, overTolMm: 10, hitPx: 60, snapPx: 100 },
    },
  },
};

// ---------- measures, timer ----------
export const MEASURES = [
  { id: 'M1', title: 'Measure 1 — Identify the need for emergency IO access' },
  { id: 'M2', title: 'Measure 2 — Perform IO access IAW the JTS skill sheet' },
  { id: 'M3', title: 'Measure 3 — Document the procedure (SF 600, DD 1380 or EMR)' },
];
// 3-minute IO access standard (SI "Standard"; D14 0238-4). Window ruled by D18 Q1 (design rule): first M2 action after
// the "Establish IO" decision → flush complete. Not displayed during the run (D17 L4); reported in the AAR.
export const TIMERS = { io: { label: 'IO access', limitSec: 180, code: 'OVER_TIME' } };

// ---------- sites (D14 0238-1, D16 0238-7) ----------
// Offered: right humerus, left humerus, right proximal tibia, right distal tibia. The left leg is never offered (the V1
// casualty's left limb has a tourniquet; D16 0238-7). The sternal site (FAST1) is NOT offered in this build: its device
// steps are not engineered yet, and a half-working site is never offered.
export const SITES = {
  R_HU: { id: 'R_HU', label: 'Right humerus', sheet: 'HU', side: 'r', limb: 'arm', angle: 45, tissueM: 0.018, landmark: 'proximal humerus, 1 cm above the surgical neck', angleText: '45° to the plane of the arm' },
  L_HU: { id: 'L_HU', label: 'Left humerus', sheet: 'HU', side: 'l', limb: 'arm', angle: 45, tissueM: 0.018, landmark: 'proximal humerus, 1 cm above the surgical neck', angleText: '45° to the plane of the arm' },
  R_PT: { id: 'R_PT', label: 'Right proximal tibia', sheet: 'PT', side: 'r', limb: 'leg', angle: 0, tissueM: 0.008, landmark: 'one finger width medial to the tibial tuberosity', angleText: '90° to the bone surface' },
  R_DT: { id: 'R_DT', label: 'Right distal tibia', sheet: 'DT', side: 'r', limb: 'leg', angle: 0, tissueM: 0.006, landmark: 'two finger widths proximal to the medial malleolus', angleText: '90° to the bone surface' },
};
export const OFFERED = ['R_HU', 'L_HU', 'R_PT', 'R_DT'];

// Contraindication seeds: outline WARNING items only (content §1.3). Finding text is shown only after the learner looks at
// or palpates that site (D11). "Prosthetic limb or joint" is in the WARNING list but not seeded here: the content gives
// no finding description for it, and none is invented.
export const CONTRA = {
  fracture: { finding: 'Obvious deformity of this bone.', warning: 'fracture of the target bone' },
  ortho: { finding: 'Healed surgical scar over the site; hardware felt under the skin.', warning: 'prior orthopaedic procedure' },
  infection: { finding: 'Red, warm skin with drainage over the site.', lowLight: 'Warm skin with drainage over the site; colour not reliably seen in this light.', warning: 'infection over the site' },
  landmarks: { finding: 'You cannot locate the bony landmarks at this site.', warning: 'landmarks not locatable' },
  recentIO: { finding: 'A fresh IO puncture dressing at this site.', warning: 'IO at the same site within the past 24 hours' },
  tissue: { finding: 'Thick soft tissue over the site.', warning: 'excessive tissue over the site' },
};
export const CONTRA_POOL = Object.keys(CONTRA);

// ---------- variants (content §1.2; V8 reserved, never reused) ----------
// correct: the M1 decision. shock: hemorrhagic shock (D2 crystalloid error applies). expectNext: §3.6 at HU17/PT16/DT16.
export const VARIANTS = {
  V1: { label: 'Hemorrhagic shock, blood on hand', correct: 'io', shock: true, tq: true },
  V2: { label: 'Hemorrhagic shock, no blood on hand', correct: 'io', shock: true, tq: true },
  V3: { label: 'Burns over 20% TBSA, no vein quickly obtainable', correct: 'io', shock: false, tq: false },
  V4: { label: 'Hypothermic polytrauma', correct: 'io', shock: true, tq: true },
  V5: { label: 'Not in shock, able to swallow, no IV medications needed', correct: 'none', shock: false, tq: false },
  V6: { label: 'A vein is readily obtainable', correct: 'iv', shock: false, tq: false },
  V7: { label: 'Low light (night)', correct: 'io', shock: true, tq: true },
};
export const VARIANT_IDS = Object.keys(VARIANTS);
export const expectNext = (S) => (S.variant === 'V3' ? 'run' : VARIANTS[S.variant].shock ? (S.blood ? 'blood' : 'patent') : null);

// Scenario brief (no findings: those are revealed only by assessment, D11). Fictional, original (content §1.1).
const SETTING = 'Combat Outpost Ketter (fictional), motor pool. An indirect-fire round detonated near a vehicle bay; one casualty was hit by fragments. No current enemy contact. A Combat Lifesaver is present. Ground CASEVAC is en route.';
export function briefOf(S) {
  const v = S.variant;
  if (v === 'V3') return 'Combat Outpost Ketter (fictional). One burn casualty. No current enemy contact. Ground CASEVAC is en route.';
  const inj = VARIANTS[v].tq ? ' High left-thigh fragment wound with a buddy-applied, time-marked limb tourniquet; left-flank fragment wound, dressed.' : v === 'V6' ? ' Penetrating fragment wound to the torso, dressed.' : '';
  const env = v === 'V4' ? ' The casualty is lying on cold, wet ground in the wind.' : v === 'V7' ? ' Night: limited visibility.' : '';
  const blood = VARIANTS[v].shock ? (S.blood ? ' One unit of cold-stored low-titer O whole blood is in a cooler (given under 081-000-1025, not in this task).' : ' No blood products are on hand.') : '';
  return SETTING + inj + env + blood;
}

// ---------- physiology (content §8A; all numbers [SDV], approved under D18 Q10/Q16) ----------
// Fixed state per variant + one timed transition. No randomness. Findings appear only after the matching action.
const V1S = { radial: 'weak', hr: 128, carotid: null, mental: 'Awake; answers in short, slow phrases; does not know the day or where he is; cannot recall the blast.', rr: 24, rrText: 'unlaboured, equal chest rise', bp: '82/50', spo2: '94%',
  colour: 'Pale', feel: 'Skin cool and moist.', head: 'No head injury seen or felt.', veins: { r: 'veins flat, not seen and not felt', l: 'veins flat, not seen and not felt' }, pallor: 0.6 };
export const PHYSIO = {
  states: {
    V1: V1S, V2: V1S, V7: V1S,
    V4: { ...V1S, spo2: null, spo2Text: 'No reliable reading.', feel: 'Torso skin cold to touch; shivering.', look: 'Uniform wet; shivering.' },
    V3: { radial: 'normal', hr: 104, carotid: null, mental: 'Alert and oriented; in pain.', rr: 22, rrText: 'unlaboured', bp: '128/78', spo2: '97%', colour: null, feel: null, head: 'No head injury seen or felt. No facial burns.',
      look: 'Burns: whole left arm, front of the chest and upper back.', veins: { r: 'veins flat, not seen and not felt', l: 'left forearm skin burned and swollen; no vein seen or felt' }, pallor: 0, burnedArm: 'l' },
    V5: { radial: 'normal', hr: 88, carotid: null, mental: 'Alert and oriented; swallows normally.', rr: 16, rrText: 'unlaboured', bp: '126/80', spo2: '98%', colour: 'Normal colour', feel: 'Skin warm.', head: 'No head injury seen or felt.', veins: { r: 'veins collapsed; none found', l: 'veins collapsed; none found' }, pallor: 0 },
    // V6: the content gives no SpO2, skin colour or skin feel value; none is invented (the oximeter shows no value).
    V6: { radial: 'normal', hr: 100, carotid: null, mental: 'Alert and oriented.', rr: 18, rrText: 'unlaboured', bp: '124/76', spo2: null, spo2Text: 'No value is set for this scenario.', colour: null, feel: null, head: 'No head injury seen or felt.', veins: { r: 'a full antecubital vein, seen and felt', l: 'a full antecubital vein, seen and felt' }, pallor: 0 },
  },
  // Untreated course in shock variants: one step at 10:00 of scenario time, cancelled by a patent IO (flush complete).
  transitions: [{ id: 'decline_10min', at: 600, variants: ['V1', 'V2', 'V4', 'V7'], unless: 'linePatent',
    set: { radial: 'absent', carotid: 140, mental: 'Responds only to a loud voice, with moans; not oriented.', rr: 28, bp: '70/40', pallor: 0.8 } }],
};

// ---------- errors (content §7, §8B.8–8B.9) ----------
// measure: the ICTL measure a critical miss fails. aar: what · why · correct action (placeholders filled from the detail).
export const ERRORS = {
  WRONG_TOOL: { title: 'Wrong item / out of sequence', coach: 'That item is not used at this step. Re-read the step instruction.', critical: false },
  WRONG_ZONE: { title: 'PPE placed on the wrong area', coach: 'Retired check (BSI is a task condition); kept so older records display.', critical: false },
  ARM_POSITION: { title: 'Arm not positioned', coach: 'Rest the hand on the belly with the arm against the side: the upper arm turns inward and the site stands out more.', critical: false, measure: 'M2' },
  WRONG_SITE: { title: 'Not the landmark for the chosen site', coach: 'Feel for the landmark of the site you chose before you clean or insert.', critical: false, measure: 'M2' },
  NOT_CLEANED: { title: 'Insertion point outside the cleaned area', coach: 'Clean the insertion site, then insert only through the skin you cleaned.', critical: false, measure: 'M2' },
  WRONG_NEEDLE: { title: 'Wrong needle set for this site', coach: 'Retired check (no longer scored); kept so older records display.', critical: false },
  OVERDRILL: { title: 'Drilled past the give', coach: 'Stop as soon as resistance gives way. Excessive force can go through the opposite cortex and cause extravasation.', critical: true, measure: 'M2',
    aar: 'You kept drilling after the give. Excessive force can go through the opposite cortex and cause extravasation. Stop as soon as resistance gives way.' },
  SHARPS: { title: 'Stylet not placed in sharps', coach: 'Put the stylet straight into the sharps container.', critical: false, measure: 'M2' },
  AIR_LINE: { title: 'Unprimed extension set connected', coach: 'Fill the extension set with saline, keeping it clean (sterile), before connecting.', critical: true, measure: 'M2',
    aar: 'The extension set was not primed before connection. Fill it with saline, keeping it clean (sterile), before connecting.' },
  MISREAD: { title: 'Site check read incorrectly', coach: 'Look at and feel the site after the flush. If fluid is leaking into the tissue, stop using that access and get new access.', critical: false, measure: 'M2' },
  DOC_ERROR: { title: 'Entry does not match the procedure', coach: 'Document the findings and treatments as they happened.', critical: true, measure: 'M3',
    aar: 'Your entry does not match the procedure: {field}. Document all findings and treatments.' },
  NEED_UNASSESSED: { title: 'Access decided without the needed checks', coach: 'Check at least one shock sign (radial pulse or mental status) before deciding, and look for a vein before choosing IO.', critical: true, measure: 'M1',
    aar: 'You decided on access without the needed checks ({missing}). Check at least one shock sign (radial pulse or mental status) before any decision, and look for a vein before choosing IO.' },
  NEED_MISSED: { title: 'IV/IO need missed', coach: 'The casualty meets the IV/IO indication and no vein is quickly obtainable: IO is the access.', critical: true, measure: 'M1',
    aar: 'The casualty met the IV/IO indication and no vein was quickly obtainable. IO is the access when IV is not quickly obtainable.' },
  NO_INDICATION: { title: 'Access placed with no indication', coach: 'Not in shock, able to swallow, no IV medications needed: no IV/IO and no IV fluids.', critical: true, measure: 'M1',
    aar: 'No shock, able to swallow, no IV meds needed: no IV/IO and no IV fluids; PO fluids if conscious and able to swallow.' },
  IV_OBTAINABLE: { title: 'IO chosen when a vein was obtainable', coach: 'A vein is readily obtainable: an IV is preferred; IO is for when IV is not quickly obtainable.', critical: true, measure: 'M1',
    aar: 'A vein was readily obtainable. An 18 g IV or saline lock is preferred; IO is for when IV is not quickly obtainable.' },
  TUBING_NOT_PREPARED: { title: 'Bag and tubing not made ready', coach: 'Make the fluid bag and tubing ready before IO access: clamp closed, covers off, spiked, line primed.', critical: true, measure: 'M2',
    aar: 'The fluid bag and tubing were not made ready before IO access ({missing}). Every IO sheet treats this as a critical step.' },
  SITE_NOT_ASSESSED: { title: 'Chosen site not assessed', coach: 'Look at and feel each site you might use before choosing it.', critical: false, measure: 'M2' },
  CONTRA_SITE: { title: 'IO placed at a contraindicated site', coach: 'This site has a finding the outline lists as a contraindication. Choose a site without one.', critical: true, measure: 'M2',
    aar: 'You placed the IO at a site with this finding: {finding} The outline lists {warning} as a contraindication. Assess every site you might use and pick one without a contraindication.' },
  INSERTED_OFF_SITE: { title: 'Needle inserted off the landmark', coach: 'Insert at the landmark of the chosen site.', critical: true, measure: 'M2',
    aar: 'The needle went in outside the landmark: {landmark}.' },
  ANGLE_OFF: { title: 'Insertion angle off', coach: 'Humerus: 45° to the plane of the arm. Tibia: 90° to the bone surface.', critical: true, measure: 'M2',
    aar: 'Insertion angle was {deg}° from perpendicular to the bone surface. Humerus: 45° to the plane of the arm. Tibia: 90° to the bone surface.' },
  NOT_SECURED: { title: 'Hub not secured', coach: 'Secure the hub with the stabilizer, or a bulky dressing and tape.', critical: true, measure: 'M2',
    aar: 'The hub was left unsecured, so it could be pulled out while you treat or move the casualty. Use the stabilizer, or a bulky dressing and tape.' },
  FLUSH_NO_ASPIRATE: { title: 'Flushed before aspirating', coach: 'Draw back on the syringe first, then flush.', critical: true, measure: 'M2',
    aar: 'You pushed the flush before drawing back on the syringe. Draw back first, then flush.' },
  FLUSH_VOLUME: { title: 'Flush volume short', coach: 'EZ-IO: a rapid 10 mL flush.', critical: true, measure: 'M2',
    aar: 'Flush was {ml} mL. EZ-IO: 10 mL rapid.' },
  NO_INFIL_CHECK: { title: 'Site not checked after the flush', coach: 'Look at and feel the site after the flush before the line is used.', critical: true, measure: 'M2',
    aar: 'You did not look at and feel the site after the flush. Check it for fluid leaking into the tissue or other problems before the line is used.' },
  CRYSTALLOID_SHOCK: { title: 'Crystalloid run for hemorrhagic shock', coach: 'Hemorrhagic shock: prepare the line for blood products; saline only primes and flushes.', critical: true, measure: 'M2',
    aar: 'Crystalloid was run for hemorrhagic shock. Prepare the line for blood products; saline only primes and flushes. Transfusion is 081-000-1025.' },
  OVER_TIME: { title: 'IO access over 3 minutes', coach: 'The standard is IO access within 3 minutes.', critical: true, measure: 'M2',
    aar: 'IO access took {active} (limit 3:00; Simulation Guide pauses not counted).' },
  DOC_INCOMPLETE: { title: 'Required entry field missing', coach: 'Record the site, the time placed and what was given.', critical: true, measure: 'M3',
    aar: 'Missing: {field}.' },
  DOC_NOT_ATTACHED: { title: 'DD 1380 not attached', coach: 'Attach the completed DD 1380 to the casualty.', critical: true, measure: 'M3',
    aar: 'The DD 1380 was not attached to the casualty.' },
};

// ---------- tools ----------
const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const cart = (c) => svg(`<rect x="14" y="6" width="20" height="36" rx="4" fill="#eef0f2" stroke="#5c6a74" stroke-width="2"/><rect x="18" y="10" width="12" height="10" rx="2" fill="${c}"/><path d="M24 22v16" stroke="#9aa6ae" stroke-width="2"/>`);
export const TOOLS = [
  { id: 'palpate', label: 'Palpate / assess', consumable: null, icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'look', label: 'Look / count', consumable: null, icon: svg('<path d="M3 24s8-12 21-12 21 12 21 12-8 12-21 12S3 24 3 24z" fill="none" stroke="#2c4a58" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="#2c4a58"/>') },
  { id: 'bpcuff', label: 'BP cuff', consumable: null, icon: svg('<rect x="6" y="14" width="26" height="16" rx="3" fill="#3a5f8a" stroke="#1f3550" stroke-width="2"/><circle cx="38" cy="30" r="7" fill="#e9eef2" stroke="#1f3550" stroke-width="2"/><path d="M32 22c6 0 6 4 6 8" fill="none" stroke="#1f3550" stroke-width="2"/>') },
  { id: 'pulseox', label: 'Pulse oximeter', consumable: null, icon: svg('<rect x="10" y="12" width="28" height="22" rx="8" fill="#e9eef2" stroke="#3a4a55" stroke-width="2"/><rect x="16" y="17" width="16" height="9" rx="2" fill="#1d2a33"/><path d="M18 22h3l2-3 2 6 2-3h3" fill="none" stroke="#7fe08a" stroke-width="1.5"/>') },
  { id: 'alcohol', label: 'Alcohol / povidone-iodine pad', consumable: 'cleaned', icon: svg('<rect x="8" y="10" width="32" height="28" rx="3" fill="#f2efe6" stroke="#8a8676" stroke-width="2"/><path d="M12 14l24 20" stroke="#c9302c" stroke-width="2"/>') },
  { id: 'cartY', label: 'EZ-IO cartridge (yellow)', consumable: 'cart', icon: cart('#e8c32a') },
  { id: 'cartB', label: 'EZ-IO cartridge (blue)', consumable: 'cart', icon: cart('#3b7bd4') },
  { id: 'driver', label: 'EZ-IO powered driver', consumable: 'seatPos', icon: svg('<rect x="9" y="8" width="20" height="24" rx="5" fill="#2b2d31"/><rect x="13" y="30" width="11" height="13" rx="3" fill="#3a3d42"/><rect x="29" y="15" width="8" height="8" rx="2" fill="#2b2d31"/><path d="M37 19h9" stroke="#ccc" stroke-width="1.6"/>') },
  { id: 'steady', label: 'Steadying hand', consumable: 'steadied', icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'stab', label: 'EZ-IO stabilizer', consumable: 'secured', icon: svg('<circle cx="24" cy="24" r="17" fill="#e9f1f7" stroke="#5c7d93" stroke-width="2.5"/><circle cx="24" cy="24" r="5" fill="#2f3a42"/>') },
  { id: 'bulky', label: 'Bulky dressing + tape', consumable: 'secured', icon: svg('<rect x="8" y="12" width="32" height="24" rx="4" fill="#f4f2ec" stroke="#8a8676" stroke-width="2"/><path d="M4 20h40M4 28h40" stroke="#c9c3b4" stroke-width="4"/>') },
  { id: 'extP', label: 'Extension set', consumable: 'extOn', icon: svg('<path d="M8 38c10-2 6-26 20-26h10" fill="none" stroke="#9cc9dc" stroke-width="5" stroke-linecap="round"/><rect x="36" y="8" width="8" height="8" rx="1" fill="#eaeaea"/><circle cx="9" cy="38" r="4" fill="#e8c32a"/>') },
  { id: 'syringe', label: '10 mL saline syringe', consumable: 'flushDone', icon: svg('<rect x="6" y="19" width="28" height="10" rx="2" fill="#dff2fb" stroke="#4d6f80" stroke-width="2"/><rect x="8" y="21" width="18" height="6" fill="#7fc7e8"/><path d="M34 24h8M2 17v14M2 24h4" stroke="#4d6f80" stroke-width="2.5"/>') },
  { id: 'sf600', label: 'SF 600', consumable: 'form', icon: svg('<rect x="10" y="5" width="28" height="38" rx="2" fill="#f2efe6" stroke="#8a8676" stroke-width="2"/><path d="M15 13h18M15 19h18M15 25h12M15 31h16" stroke="#7a7666" stroke-width="2"/>') },
  { id: 'dd1380', label: 'DD 1380', consumable: 'attached', icon: svg('<rect x="9" y="7" width="30" height="34" rx="2" fill="#efe9d8" stroke="#7d7560" stroke-width="2"/><circle cx="24" cy="12" r="2" fill="#7d7560"/><path d="M14 20h20M14 26h20M14 32h12" stroke="#7d7560" stroke-width="2"/>') },
  { id: 'emr', label: 'EMR (electronic record)', consumable: 'form', icon: svg('<rect x="8" y="8" width="32" height="26" rx="3" fill="#2b3a46"/><rect x="11" y="11" width="26" height="20" fill="#cfe3ef"/><path d="M14 16h20M14 21h20M14 26h12" stroke="#5c7d93" stroke-width="2"/><rect x="18" y="36" width="12" height="4" fill="#2b3a46"/>') },
];

// ---------- knowledge check (content §8B.10: 25 items; Q01, Q07, Q16, Q18, Q20 retired, ids never reused) ----------
const TF = ['True', 'False'];
export const QUESTION_BANK = [
  { id: 'Q02', step: 'HU1', q: 'How is the arm positioned for a humerus IO?', c: ['Hand resting on the belly, arm against the side', 'Arm abducted 90°', 'Hand behind the head', 'Palm up at the side'], a: 0, why: 'Hand on the belly with the arm against the side (CMC Module 10 Skill Instructions, EZ-IO Humerus step 04).' },
  { id: 'Q03', step: 'HU1', q: 'Why rest the hand on the belly before a humerus IO?', c: ['It turns the upper arm inward so the insertion site stands out more', 'It reduces flush pain', 'It lets fluid drain', 'It is needed only for children'], a: 0, why: 'The arm turns inward and the site stands out more (Skill Instructions, EZ-IO Humerus step 04 note, paraphrased).' },
  { id: 'Q04', step: 'HU2', q: 'Where is the humerus insertion site?', c: ['1 cm above the surgical neck, found from the greater tubercle', 'The middle of the deltoid', 'The acromion', 'Mid-shaft of the humerus'], a: 0, why: 'Proximal humerus, 1 cm above the surgical neck (Skill Instructions, EZ-IO Humerus step 05).' },
  { id: 'Q05', step: 'X1', q: 'Which finding is a contraindication to IO placement in that bone?', c: ['Fracture of the target bone', 'Shock', 'No IV quickly obtainable', 'Burned skin over the site'], a: 0, why: 'Fracture of the target bone is on the outline WARNING list. Shock and no quick IV are indications (TCCC 6c(1)(2)); burned skin is not a contraindication (TCCC 15h).' },
  { id: 'Q06', step: 'X1', q: 'True or False: An IO may be placed at a site that had an IO within the past 24 hours.', c: TF, tf: true, a: 1, why: 'False. An IO at the same site within the past 24 hours is on the outline WARNING list.' },
  { id: 'Q09', step: 'HU7', q: 'At what angle is the humerus IO needle inserted?', c: ['45° to the plane of the arm', '90° to the skin', '15° toward the elbow', '45° toward the head'], a: 0, why: '45° to the plane of the arm (Skill Instructions, EZ-IO Humerus step 10). 90° is the tibia rule.' },
  { id: 'Q10', step: 'HU9', q: 'When do you stop drilling?', c: ['As soon as resistance gives way', 'When the hub reaches the skin', 'After 10 seconds', 'When blood appears at the hub'], a: 0, why: 'Stop at the give (Skill Instructions, EZ-IO Humerus step 12 note; outline DANGER note).' },
  { id: 'Q11', step: 'HU9', q: 'What pressure do you use while drilling?', c: ['Firm, even pressure toward the bone', 'Maximum force', 'Pressure only after the give', 'No pressure'], a: 0, why: 'Firm, even pressure; excessive force can go through the opposite cortex and cause extravasation (Skill Instructions, EZ-IO Humerus step 12; outline DANGER note).' },
  { id: 'Q12', step: 'HU10', q: 'How is the stylet removed?', c: ['Unscrew it counterclockwise', 'Pull it straight out', 'Turn it clockwise', 'Leave it in'], a: 0, why: 'Unscrew the stylet counterclockwise (Skill Instructions, EZ-IO Humerus step 13).' },
  { id: 'Q13', step: 'HU11', q: 'Where does the stylet go once removed?', c: ['Into a sharps container', 'On the casualty’s chest', 'Back into its packaging', 'On the ground'], a: 0, why: 'Straight into a sharps container (Skill Instructions, EZ-IO Humerus step 14).' },
  { id: 'Q14', step: 'HU12', q: 'What is the stabilizer for?', c: ['It protects the hub from being pulled out while the casualty is treated or moved', 'It applies pressure to marrow bleeding', 'It marks the time of insertion', 'It is used only on the tibia'], a: 0, why: 'It keeps the hub from being pulled out during treatment or movement (Skill Instructions, EZ-IO Humerus step 15 note, paraphrased).' },
  { id: 'Q15', step: 'P3', q: 'Before connection, the extension set is:', c: ['Filled with saline, kept clean (sterile)', 'Left dry', 'Clamped and empty', 'Filled with lidocaine'], a: 0, why: 'Prime the extension set with saline (Skill Instructions, EZ-IO Humerus step 03; checklist item 4, critical).' },
  { id: 'Q17', step: 'HU16', q: 'After the flush, what do you look for at the site?', c: ['Bleeding, puffiness, or a change in colour or warmth', 'The needle standing firm', 'A flush that moves freely', 'A flash on aspiration'], a: 0, why: 'Check the site for bleeding, puffiness, colour or warmth change (checklist, TXA section item 7; Skill Instructions, EZ-IO Humerus step 18).' },
  { id: 'Q21', step: 'N4', q: 'Casualty in shock, no vein quickly obtainable. Which access?', c: ['IO', 'Keep sticking until two IVs fail', 'No access; wait for CASEVAC', 'IV Hextend'], a: 0, why: 'IO when IV access is not quickly obtainable (TCCC 6c(1)(2)).' },
  { id: 'Q22', step: 'N4', q: 'Not in shock, alert, able to swallow, no medications needed. What access?', c: ['No IV/IO; PO fluids', 'An IO just in case', '1 L LR', 'Saline lock plus a bolus'], a: 0, why: 'Not in shock: no IV fluids; PO fluids if conscious and able to swallow (TCCC 6e(3); D2).' },
  { id: 'Q23', step: 'N4', q: 'Casualty in shock with a good antecubital vein. Which access?', c: ['An 18 g IV or saline lock', 'IO first', 'Sternal IO', 'No access'], a: 0, why: 'An 18 g IV or saline lock is preferred (TCCC 6c(1)(1)).' },
  { id: 'Q24', step: 'HU17', q: 'IO placed for hemorrhagic shock with blood on hand. What next?', c: ['Prepare the line for blood products; saline only primes and flushes', 'A 1 L LR bolus', 'Hextend 500 mL', 'NS wide open'], a: 0, why: 'Blood products for hemorrhagic shock; crystalloid is an error (D2; D16 0238-6). Transfusion is 081-000-1025.' },
  { id: 'Q25', step: 'HU15', q: 'After connecting the EZ-IO extension set, what do you do?', c: ['Aspirate, then give a rapid 10 mL flush', 'Flush, then aspirate', 'A 1 mL test flush', 'Start the infusion without a flush'], a: 0, why: 'Aspirate, then flush 10 mL rapidly (checklist, EZ-IO Humerus item 18; D14 0238-3).' },
  { id: 'Q26', step: 'HU4', q: 'Which EZ-IO cartridge is typical for the humerus?', c: ['Yellow', 'Blue (typical for the tibia)', 'Any: the driver sets the depth', 'Pink'], a: 0, why: 'Yellow is typical for the humerus; blue is typical for the tibia (Skill Instructions, EZ-IO Humerus step 07 note; Proximal Tibia step 06 note).' },
  { id: 'Q27', step: 'HU12', q: 'No stabilizer available. How do you secure the hub?', c: ['A bulky dressing and tape', 'Leave it unsecured', 'Hold the hub by hand', 'Remove the IO'], a: 0, why: 'Bulky dressing and tape (Skill Instructions, EZ-IO Humerus step 15 note).' },
  { id: 'Q28', step: 'HU15', q: 'What is the CMC standard time for IO access?', c: ['Within 3 minutes', '1 minute', '5 minutes', '10 minutes'], a: 0, why: 'IO access within 3 minutes (Skill Instructions, EZ-IO "Standard"). 5 minutes is the saline lock standard.' },
  { id: 'Q29', step: 'PT1', q: 'Where is the proximal tibia insertion site?', c: ['One finger width medial to the tibial tuberosity', 'On the tuberosity itself', 'Lateral to the tuberosity', 'On the patella'], a: 0, why: 'One finger width medial to the tibial tuberosity (card SC-40 step 04; checklist, Proximal Tibia item 5).' },
  // Q30 is about the sternal FAST1 device, whose site is not built yet; it is linked to the EZ-IO flush step (closest
  // engineered step) until the sternal steps exist.
  { id: 'Q30', step: 'HU15', q: 'FAST1 (sternal) flush volume after aspiration?', c: ['5 mL', '10 mL', '1 mL', 'None'], a: 0, why: '5 mL (card SC-41 step 13; checklist, FAST1 item 14).' },
  { id: 'Q31', step: 'DOC1', q: 'On which forms may the procedure be documented (Measure 3)?', c: ['SF 600, DD 1380 or the EMR', 'DD 1380 only', 'SF 600 only', 'None in Tactical Field Care'], a: 0, why: 'ICT outline 081-000-0238, measure 3.' },
  { id: 'Q32', step: 'DOC3', q: 'When the DD 1380 is used, what do you do with it?', c: ['Document findings and treatments and attach it to the casualty', 'Keep it in the aid bag', 'Hand it to CASEVAC only', 'Fill it out after evacuation'], a: 0, why: 'Document and attach it to the casualty (Skill Instructions, EZ-IO Humerus step 20; checklist item 21).' },
];

// Retired step ids (S1–S14 of the 1.x package) → current steps, so stored runs still render (content §7).
export const LEGACY_STEPS = {
  S1: { title: 'Don BSI (retired)' }, S2: { to: 'HU1' }, S3: { to: 'HU2' }, S4: { to: 'HU4' }, S5: { to: 'HU7' }, S6: { to: 'HU9' }, S7: { to: 'HU10' },
  S8: { to: 'HU10' }, S9: { to: 'HU11' }, S10: { to: 'HU12' }, S11: { to: 'HU13' }, S12: { to: 'HU15' }, S13: { to: 'HU16' }, S14: { to: 'DOC2' },
};
