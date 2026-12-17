// config.js — data for ICT 081-000-0125 Treat Massive Hemorrhage: variants, measures, timers, errors, tools, tolerances,
// quiz. Steps are built in steps.js; pure state maths in model.js. Content source: docs/doctrine-2026/content/081-000-0125.md
// (approved under D19, grading per D20; not verified). Licensing (D10, D17 L1): own-words labels + locators only.
// Tags: [SDV] scenario design value, [MA] model assumption, [SIM] simulator (gesture) design value: never doctrine.

export const IN = 0.0254;
const M6 = 'TCCC-CMC Module 6 checklist #TCCC-CMC-12-01 (16 NOV 20)';

export const CONFIG = {
  VERSION: '1.0.0',
  TASK: {
    title: 'Treat Massive Hemorrhage', // exactly as in the ICTL 68W SL1 (08 Apr 2026)
    number: '081-000-0125',
    refs: [
      { text: 'ICTL 68W SL1 (08 Apr 2026): Task 081-000-0125, Treat Massive Hemorrhage, performance measures 1–4.' },
      { text: 'TCCC Guidelines (01 May 2026): massive hemorrhage (§3a, §3b, §3d), tourniquet reassessment and conversion (§6g), documentation (§19).' },
      { text: `${M6}: sections 1–8 (limb tourniquets, wound packing, XSTAT, neck, axillary and inguinal control), with the matching Module 6 skill cards SC-08 to SC-16.` },
      { text: 'TCCC-CMC Module 9 checklist #TCCC-CMC-09-03 (30 MAY 26): Tourniquet Conversion.' },
      { text: 'TCCC-CMC Module 5 TTA checklist #TCCC-CMC-TTA-05-02 (30 MAY 26): blood sweep.' },
      { text: 'TC 8-800 (07 Dec 2026), 1-29, 2-34, 2-44, 2-45b, 2-45c (findings supplied when assessed; GO/NO-GO).' },
    ],
  },
  SCENARIO: { clockStart: { h: 14, m: 20 } }, // [SDV] scenario wall clock at run start
  // Sourced limits. Never widened in any mode (D17 L2(c)).
  LIMITS: { pressSec: 180 /* TCCC §3b; CL §4/7 */, releaseSec: 60 /* M9 Conv 10 */ },
  PRESS_STEP_SEC: 30, // [SIM] "keep holding" advances the scenario clock by this much
  RELEASE: { steps: 5, waitSec: 15 }, // [SIM] a full release is 5 loosening inputs (15 s apart = 1 minute); "watch" advances 15 s
  QUIZ: { perAttempt: 10, passPct: 100 },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, no error notices during the run, run clock shown. Every checklist step counts (GO / NO-GO). A miss fixes the result as NO-GO and the run continues to the end; the after-action review lists every miss and the task times.',
      hints: false, coaching: false, silentErrors: true, showDistractors: true, showTimer: true, criticalFail: true, continueAfterCritical: true, showTargets: false,
      tol: { activeM: 0.035, regionM: 0.14, marginIn: 0.25, slackMin: 0.85, hitPx: 46, snapPx: 70 },
    },
    // D17 L2(c), D19 Q21: no widened values are defined for the first build. Only the grab / snap sizes differ.
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided practice, not scored. Hints, coaching and target rings, the same placement tolerances as Evaluation, no run clock.',
      hints: true, coaching: true, silentErrors: false, showDistractors: false, showTimer: false, criticalFail: false, continueAfterCritical: false, showTargets: true,
      tol: { activeM: 0.035, regionM: 0.14, marginIn: 0.25, slackMin: 0.85, hitPx: 60, snapPx: 100 },
    },
  },
};

// ---------- placement bands (content §8.4) ----------
export const TQ_BAND_IN = { min: 2, max: 3 }; // TCCC §3a; CL §1/6, §2/6, §3/5. Margin tol.marginIn is [SDV].
export const GAUZE_BAND_IN = { min: 1, max: 2 }; // CL §4/6, §5/9, §6/7, §7/8, §8/7. Margin tol.marginIn is [SDV].
export const TQ2 = { bandWidthM: 0.038, maxGapM: 0.02 }; // [SDV] side-by-side = proximal, within one band width plus gap

// ---------- physiology and device response (content §2.3; all values SDV / MA, approved D19 Q6/Q7) ----------
export const PHYS = {
  profileA: { U0: 0 }, profileB: { U0: 240 }, pA: 0.5, // [SDV] 50/50 seeded split
  S2_AT: 420, S3_AT: 600, // [MA] Profile B only; Profile A holds at S0 (Q15 hold)
  states: { // [SDV] shown only after the matching action
    S0: { mental: 'Alert, oriented, answers appropriately; anxious.', radial: 'present, strong', hr: 104, rr: 20, skin: 'Normal colour, warm.' },
    S1: { mental: 'Alert, anxious, answers appropriately.', radial: 'present, weak', hr: 124, rr: 24, skin: 'Pale, cool, sweaty.' },
    S2: { mental: 'Confused, slow to answer, responds to your voice.', radial: 'weak, thready', hr: 136, rr: 28, skin: 'Pale, cool, clammy.' },
    S3: { mental: 'Responds only to pain.', radial: null, hr: null, rr: 30, skin: 'Grey, cold.' },
  },
  tq: { overClothingCap: 0.8, jointFloor: 0.4 }, // [MA]
  ratchet: { bleed: 8, pulse: 10, clothBleed: 10, clothPulse: 12, max: 16 }, // [SDV] clicks
  bf: { pressure: 0.3, earlyLift: 0.5, poorPack: 0.3, looseBandage: 0.2, recurrence: 0.15, pddOff: 0.3, convFail: 0.3 }, // [MA] / [SDV]
  recurSec: 120, looseSec: 60, // [MA]
  wrap: { loose: 0.5, tight: 0.88, turns: 3 }, // [SDV] bandage tension band; [SIM] turns that cover the pad
  pack: { fillSec: 4, inPerSec: 0.4, maxIn: 3 }, // [SIM] cavity fills in 4 s of holding, then the gauze stands proud
  xstat: { xs30: 0.7, xs12: 0.3, inPerSec: 0.5, cavityIn: 0.4, maxIn: 3 }, // [SIM] one applicator adds up to this many inches
};

// ---------- variants (content §2.2). Only variants built to a usable 3D standard are listed: V9–V11 are not offered. ----------
export const VARIANTS = {
  V1: { label: 'Two-handed windlass tourniquet', sheet: 1, kind: 'tq', dev: 'windlass', region: 'extremities', site: 'Left thigh', classes: ['limb'], materials: ['windlass'],
    brief: 'Fragments from an improvised device. The casualty is behind cover and bleeding through the left trouser leg. Your aid bag holds two windlass tourniquets, hemostatic gauze and a pressure bandage.' },
  V2: { label: 'Two-handed ratchet tourniquet', sheet: 2, kind: 'tq', dev: 'ratchet', region: 'extremities', site: 'Right forearm', classes: ['limb'], materials: ['ratchet'],
    brief: 'Gunshot wound. The casualty is behind cover and bleeding through the right sleeve. Your aid bag holds two ratchet tourniquets (no windlass tourniquet), gauze and a bandage.' },
  V3: { label: 'Improvised limb tourniquet', sheet: 3, kind: 'tq', dev: 'improvised', region: 'extremities', site: 'Left lower leg', classes: ['limb'], materials: ['improvised'],
    brief: 'A wall section collapsed on the casualty’s left lower leg, which is bleeding heavily through the trouser leg. Both issued tourniquets were used on another casualty; none is available. You have cravats, rods and whatever is in the bag.' },
  V4: { label: 'Wound packing and pressure bandage', sheet: 4, kind: 'pack', region: 'extremities', site: 'Right upper arm, near the shoulder', classes: ['pack'], materials: ['gauze'],
    brief: 'Fragment wound. The casualty is bleeding through the right sleeve high on the arm. Your aid bag holds hemostatic gauze, plain gauze, a pressure bandage and tourniquets.' },
  V5: { label: 'XSTAT (or hemostatic gauze)', sheet: 5, kind: 'xstat', region: 'inguinal', site: 'Left groin crease', classes: ['pack', 'narrow'], materials: ['gauze', 'xstat'],
    brief: 'Single small-calibre gunshot. The casualty is bleeding through the trousers at the left groin. Your aid bag holds XSTAT 30, XSTAT 12, hemostatic gauze and a pressure dressing. There is no junctional tourniquet in the kit.' },
  V6: { label: 'Neck hemorrhage control', sheet: 6, kind: 'neck', region: 'neck', site: 'Left side of the neck', classes: ['pack', 'junctional'], materials: ['gauze'],
    brief: 'A vehicle window shattered next to the casualty. Heavy bleeding soaks the collar on the left. Your aid bag holds hemostatic gauze, XSTAT, a 6-inch elastic bandage, tape and cravats.' },
  V7: { label: 'Axillary hemorrhage control', sheet: 7, kind: 'axilla', region: 'axillae', site: 'Right armpit', classes: ['pack', 'junctional'], materials: ['gauze'],
    brief: 'Fragment wound. Blood is soaking the uniform under the casualty’s right arm, which is lying against the body. Your aid bag holds hemostatic gauze, an elastic bandage, 3-inch tape and cravats.' },
  V8: { label: 'Inguinal control with an improvised pressure device', sheet: 8, kind: 'pdd', dev: 'windlass', region: 'inguinal', site: 'Right groin crease', classes: ['junctional', 'pack'], materials: ['gauze'],
    brief: 'Fragment wound. The casualty is bleeding heavily through the trousers at the right groin. There is no junctional tourniquet. Your aid bag holds hemostatic gauze, items that could serve as a pressure device and two limb tourniquets.' },
};
export const VARIANT_IDS = Object.keys(VARIANTS);

export const REGION_IDS = ['neck', 'axillae', 'inguinal', 'anterior', 'posterior', 'extremities'];
export const REGION_LABEL = { neck: 'neck', axillae: 'armpits', inguinal: 'groin', anterior: 'front of the trunk', posterior: 'back', extremities: 'arms and legs' };

export const CLASSES = [
  { id: 'limb', t: 'Limb bleed where a tourniquet can sit 2–3 in above it' },
  { id: 'pack', t: 'Not suitable for a limb tourniquet: pack it and press' },
  { id: 'junctional', t: 'Junctional bleed (neck, armpit or groin)' },
  { id: 'narrow', t: 'Deep, narrow wound tract at the groin' },
];
export const MATERIALS = [
  { id: 'windlass', t: 'CoTCCC windlass tourniquet', in: ['V1', 'V4', 'V5', 'V6', 'V7', 'V8'] },
  { id: 'ratchet', t: 'CoTCCC ratchet tourniquet', in: ['V2'] },
  { id: 'improvised', t: 'Improvised tourniquet', in: VARIANT_IDS },
  { id: 'gauze', t: 'Hemostatic gauze', in: VARIANT_IDS },
  { id: 'xstat', t: 'XSTAT', in: ['V5', 'V6'] },
];

// ---------- measures, scored task timers ----------
export const MEASURES = [
  { id: 'PM1', title: 'Measure 1: Identify massive hemorrhage during MARCH' },
  { id: 'PM2', title: 'Measure 2: Control massive hemorrhage for the wound presented' },
  { id: 'PM3', title: 'Measure 3: Reassess interventions as needed' },
  { id: 'PM4', title: 'Measure 4: Document on the DD 1380 and attach it' },
];
// D14 0125-1, D19 Q11: both tourniquet windows start at gloves-on. Simulation Guide time is excluded (runner).
export const TIMERS = {
  tq1: { label: 'Tourniquet: gloves on to slack out', limitSec: 60, code: 'MH_E_TQ1_TIME' },
  tq3: { label: 'Tourniquet: gloves on to time marked', limitSec: 180, code: 'MH_E_TQ3_TIME' },
  pack90: { label: 'Junctional packing: first gauze to packing finished', limitSec: 90, code: 'MH_E_PACK90' },
};

// ---------- errors (content §4, §8.6) ----------
// D20: in this task every checklist step is GO/NO-GO. `critical: true` = a C item or Doctrine error (listed as critical);
// `nogo: true` = a non-C checklist item: it fails its measure all the same, and the AAR shows it as a NO-GO item.
const C = (measure, title, aar) => ({ title, coach: aar, aar, measure, critical: true });
const N = (measure, title, aar) => ({ title, coach: aar, aar, measure, critical: false, nogo: true });
export const ERRORS = {
  WRONG_TOOL: { title: 'Wrong item for this step', coach: 'That item is not used at this step.', critical: false },
  MH_E_NO_BSI: N('PM1', 'Gloves not on before casualty contact', `Put gloves on before you touch the casualty. (${M6}, step 1)`),
  MH_E_SWEEP_INCOMPLETE: C('PM1', 'Blood sweep incomplete', 'Not every region was swept ({missing}). Sweep neck, armpits, groin, front, back and limbs. (M5 TTA checklist; TCCC §3a)'),
  MH_E_WRONG_REGION: C('PM1', 'Control started on a region that is not bleeding', 'Find the region that is bleeding first, then start control there. (M5 TTA; TCCC §3a)'),
  MH_E_NOT_EXPOSED: C('PM1', 'Wound not exposed before treatment', 'Cut away the clothing and look at the wound before you treat it. (CL step 2; TC 8-800 2-45b)'),
  MH_E_CLASS: C('PM1', 'Wound class or device did not match the wound', 'Match the method to the wound: a limb tourniquet where one fits 2–3 in above the bleed, packing and pressure where it does not. (TCCC §3a, §3b)'),
  MH_E_SHOCK_MISSING: C('PM1', 'Shock check not done', 'Check mental status and feel the radial pulse: those are the TCCC shock findings. ({missing}; TCCC §3d)'),
  MH_E_NO_BRIDGE: C('PM2', 'No direct pressure while the device was readied', 'Hold direct pressure on the bleed until the device or packing is on. (CL step 3; TCCC §3b)'),
  MH_E_TQ_OVER_CLOTHING: C('PM2', 'Tourniquet over clothing', 'In Tactical Field Care the tourniquet goes directly on skin. (TCCC §3a)'),
  MH_E_TQ_DIST: C('PM2', 'Tourniquet not 2–3 in above the bleed', 'Tourniquet measured {x} in above the wound. Place it 2–3 in above the bleeding site. (TCCC §3a; CL §1/6, §2/6, §3/5)'),
  MH_E_TQ_JOINT: C('PM2', 'Tourniquet site on a joint', 'Move an improvised tourniquet 2–3 in above the joint. (SC-14 04; CL §3/5)'),
  MH_E_SLACK: C('PM2', 'Slack left in the band', 'Take all the slack out before you tighten. (CL §1/7, §2/7, §8/14)'),
  MH_E_BAND_CLIPS: C('PM2', 'Band fastened over the rod clips', 'Fasten the band back on itself and keep it clear of the clips. (CL §1/8)'),
  MH_E_ENDPOINT: C('PM2', 'Device left short of its endpoint', 'Still bleeding, or a distal pulse where the sheet requires none, means the device is not done. ({what}; CL §1/9, §2/8, §3/9, §8/15; SC-13 13; SC-14 08)'),
  MH_E_NOT_LOCKED: C('PM2', 'Device not locked or secured in place', 'Lock the rod or ratchet so the pressure holds. (CL §1/11, §2/10, §3/10)'),
  MH_E_DEVICE_STEP: C('PM2', 'Device application step not done as required', '{what}'),
  MH_E_STEP_OMITTED: N('PM2', 'Checklist step left out', 'This step is on the checklist for the wound presented; in this task a missed step is a NO-GO. ({what}; ICTL standard: every step; D20)'),
  MH_E_IMPROV_AVAILABLE: C('PM1', 'Improvised tourniquet while an issued one was available', 'Use the issued tourniquet. Improvise only when none is available. (SC-14 CAUTION)'),
  MH_E_IMPROV_MATERIAL: N('PM2', 'Unsuitable improvised material', 'Use a strap over 40 in long folded at least 2 in wide and a rod about ¼–1 in thick and 4–6 in long. (SC-14 03; CL §3/4)'),
  MH_E_SEQ: C('PM2', 'Steps done out of the required order', 'Pack, hold 3 minutes, reassess under pressure, then pad and wrap. (CL §4/5–12, §6/5–12, §7/6–12, §8/5–11)'),
  MH_E_TQ1_TIME: C('PM2', 'Slack not out within 1 minute', 'Gloves on to slack out took longer than 1:00. Drill the sequence hands-on. (CL §1/10, §2/9; D14)'),
  MH_E_TQ3_TIME: C('PM2', 'Tourniquet not finished and time-marked within 3 minutes', 'Gloves on to time marked took longer than 3:00. (CL §1/14, §2/12)'),
  MH_E_PACK90: C('PM2', 'Packing not finished within 90 seconds', 'Packing took longer than 1:30. Pack continuously. (CL §6/6, §7/7, §8/6)'),
  MH_E_PRESS_SHORT: C('PM2', 'Pressure held less than 3 minutes', 'Pressure was held {t}. Hold 3 full minutes without lifting. (TCCC §3b; CL §4/7, §6/8, §7/9, §8/8)'),
  MH_E_PACK: C('PM2', 'Packing not over the source, or not 1–2 in above the skin', '{what} Pack to the most active bleed and build the material 1–2 in above the skin. (CL §4/5–6, §5/5–9, §6/5–7, §7/6–8, §8/5–7)'),
  MH_E_BANDAGE: C('PM2', 'Bandage step not done as required', '{what}'),
  MH_E_SWATHE: C('PM2', 'Arm not swathed', 'Secure the upper arm to the chest. For the neck wound either side is accepted. (CL §6/17, §7/16; D14 0125-3)'),
  MH_E_XSTAT_SITE: C('PM2', 'XSTAT used at an excluded site', 'XSTAT is not for the neck. Pack with hemostatic gauze there. (SC-16 CAUTION)'),
  MH_E_NO_REASSESS: C('PM3', 'No reassessment under pressure', 'Look at the wound for bleeding while you keep pressure on. (CL §4/8, §6/9, §7/10, §8/9)'),
  MH_E_NOT_REPACKED: N('PM3', 'Bleeding persisted and the wound was not repacked', 'If it is still bleeding, repack and hold another 3 minutes. (CL §4/9, §6/10, §7/11, §8/10)'),
  MH_E_REASSESS_OMITTED: N('PM3', 'Reassessment step left out', 'Keep looking at the wound for further bleeding. ({what}; CL §6/18, §7/17)'),
  MH_E_PULSE_UNCHECKED: C('PM3', 'Distal pulse not checked', 'Feel for a pulse beyond the tourniquet or bandage. (TCCC §6g(1); CL §4/14)'),
  MH_E_PULSE_PERSISTS: C('PM3', 'Bleeding or distal pulse left uncorrected', 'Still bleeding or still a distal pulse is not done. Tighten, then add a second tourniquet side-by-side. (TCCC §3a, §6g(1))'),
  MH_E_TQ2_DISTAL: C('PM3', 'Second tourniquet placed below the first', 'A second tourniquet sits side-by-side with the first, never distal to it. (TCCC §3a; D16 0125-6)'),
  MH_E_BANDAGE_TIGHT: C('PM3', 'Pulse lost under the bandage and not corrected', 'If the pulse below the bandage is gone, loosen it and reapply. (CL §4/14; SC-10 13)'),
  MH_E_TRAINING_SCAR: C('PM3', 'Tourniquet loosened to check it', 'Do not loosen a tourniquet right after applying it to see whether it works. TC 8-800 names this a training scar. (TC 8-800 2-44 Note)'),
  MH_E_XSTAT_REMOVED: C('PM3', 'XSTAT removed', 'Leave XSTAT in place; add more XSTAT or a dressing on top. (TCCC §3b)'),
  MH_E_NO_DECISION: C('PM3', 'No keep-or-convert decision', 'Every limb tourniquet is reassessed for conversion once bleeding is controlled. (TCCC §6g(2))'),
  MH_E_CONVERT_CONTRA: C('PM3', 'Converted a tourniquet that should have been kept', 'This casualty was in shock. Conversion needs all three: not in shock, the wound can be watched, not an amputation. Keep the tourniquet. (TCCC §6g(2))'),
  MH_E_CONVERT_MISSED: C('PM3', 'Conversion indicated and not done', 'Not in shock, the wound can be watched, no amputation: conversion was indicated. (TCCC §6g(2))'),
  MH_E_CONV: C('PM3', 'Conversion step not done as required', '{what}'),
  MH_E_CONV_STEP: N('PM3', 'Conversion checklist step left out', 'This step is on the conversion checklist; in this task a missed step is a NO-GO. ({what}; D20)'),
  MH_E_TIME_MARK: C('PM4', 'Tourniquet time not marked in an accepted place', 'Write the time with a permanent marker where the sheet puts it: the tourniquet or the forehead (improvised: the forehead). (TCCC §6a(2), §6g(3); CL §1/14, §2/12, §3/12)'),
  MH_E_CARD: C('PM4', 'Practice DD 1380 incomplete or wrong', 'Check the card: {what}. (TCCC §6g(3), §19; CL final step; M9 Conv 12)'),
  MH_E_CARD_NOT_ATTACHED: C('PM4', 'Card not attached to the casualty', 'Attach the completed card to the casualty. (ICTL measure 4; CL final step)'),
};

// ---------- tools (every item has an image) ----------
const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const is = (...v) => (s) => v.includes(s.variant);
const band = (c) => svg(`<ellipse cx="24" cy="27" rx="16" ry="11" fill="none" stroke="${c}" stroke-width="7"/><rect x="7" y="12" width="34" height="5" rx="2.5" fill="#16171a" transform="rotate(-12 24 14)"/>`);
export const TOOLS = [
  { id: 'gloves', label: 'Gloves', consumable: 'glovesOn', icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'sweep', label: 'Blood sweep', consumable: null, icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/><path d="M5 10h12M31 10h12M11 5l-6 5 6 5M37 5l6 5-6 5" fill="none" stroke="#c9302c" stroke-width="2.5"/>') },
  { id: 'shears', label: 'Trauma shears', consumable: null, icon: svg('<circle cx="13" cy="36" r="6" fill="none" stroke="#2b2d31" stroke-width="3"/><circle cx="35" cy="36" r="6" fill="none" stroke="#2b2d31" stroke-width="3"/><path d="M17 31L34 6M31 31L14 6" stroke="#8d949c" stroke-width="4" stroke-linecap="round"/>') },
  { id: 'press', label: 'Direct pressure', consumable: null, icon: svg('<rect x="12" y="14" width="24" height="24" rx="8" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2"/><path d="M24 3v10M19 8l5 5 5-5M6 43h36" fill="none" stroke="#1d3b6e" stroke-width="2.5"/>') },
  { id: 'palpate', label: 'Palpate pulse', consumable: null, icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/><path d="M4 32h7l3-6 4 12 3-6h5" fill="none" stroke="#e5534b" stroke-width="2.5" stroke-linejoin="round"/>') },
  { id: 'look', label: 'Look / listen', consumable: null, icon: svg('<path d="M3 24s8-12 21-12 21 12 21 12-8 12-21 12S3 24 3 24z" fill="none" stroke="#2c4a58" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="#2c4a58"/>') },
  { id: 'tq', label: 'Windlass tourniquet', consumable: null, when: is('V1', 'V4', 'V5', 'V6', 'V7', 'V8'), icon: band('#a88a5c') },
  { id: 'ratchet', label: 'Ratchet tourniquet', consumable: null, when: is('V2'), icon: band('#3f4a38') },
  { id: 'cravat', label: 'Cravat', consumable: null, when: is('V3', 'V6', 'V7'), icon: svg('<path d="M4 14h40L24 40z" fill="#6f7a4c" stroke="#3f4729" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'gauze', label: 'Hemostatic gauze', consumable: null, icon: svg('<rect x="7" y="12" width="34" height="24" rx="4" fill="#f3eee2" stroke="#8a8676" stroke-width="2"/><path d="M13 12v24M20 12v24M28 12v24M35 12v24" stroke="#c9c3b4" stroke-width="2"/>') },
  { id: 'bandage', label: 'Pressure / elastic bandage', consumable: null, icon: svg('<rect x="6" y="13" width="24" height="24" rx="3" fill="#ebe6d6" stroke="#7a7565" stroke-width="2"/><rect x="11" y="18" width="14" height="14" fill="#556030"/><path d="M30 19h12v12H30" fill="#ebe6d6" stroke="#7a7565" stroke-width="2"/>') },
  { id: 'tape', label: '3-inch tape', consumable: null, when: is('V6', 'V7'), icon: svg('<circle cx="24" cy="24" r="17" fill="#e7e2d3" stroke="#7a7565" stroke-width="2"/><circle cx="24" cy="24" r="7" fill="#fff" stroke="#7a7565" stroke-width="2"/>') },
  { id: 'xstat', label: 'XSTAT applicator', consumable: null, when: is('V5', 'V6'), icon: svg('<rect x="17" y="10" width="14" height="28" rx="4" fill="#e9eef2" stroke="#3a4a55" stroke-width="2"/><path d="M24 2v8M16 3h16M24 38v8" stroke="#3a4a55" stroke-width="3"/>') },
  { id: 'pdd', label: 'Round pressure object', consumable: null, when: is('V8'), icon: svg('<circle cx="24" cy="24" r="16" fill="#8d949c" stroke="#3a3d42" stroke-width="2"/>') },
  { id: 'marker', label: 'Permanent marker', consumable: null, icon: svg('<g transform="rotate(35 24 24)"><rect x="19" y="3" width="10" height="31" rx="3" fill="#202124"/><rect x="19" y="3" width="10" height="9" rx="3" fill="#4a4e55"/><path d="M20 34h8l-2 8h-4z" fill="#0b0b0b"/></g>') },
  { id: 'dd1380', label: 'Practice DD 1380', consumable: 'attached', icon: svg('<rect x="9" y="7" width="30" height="34" rx="2" fill="#efe9d8" stroke="#7d7560" stroke-width="2"/><circle cx="24" cy="12" r="2" fill="#7d7560"/><path d="M14 20h20M14 26h20M14 32h12" stroke="#7d7560" stroke-width="2"/>') },
];

// ---------- knowledge checks (content §8.10) ----------
const Q = (n, step, q, c, why) => ({ id: `MHQ${n}`, step, q, c, a: 0, why });
export const QUESTION_BANK = [
  Q(1, 'V1-06', 'In Tactical Field Care, where does a limb tourniquet go?', ['On skin, 2–3 in above the bleeding site', 'High and tight over the uniform', 'Directly over the wound', 'Below the wound'], 'TCCC §3a.'),
  Q(2, 'RA-01', 'The first limb tourniquet has not controlled the bleeding. What next?', ['A second tourniquet side-by-side with the first', 'A second tourniquet below the first', 'Take it off and start again', 'Pack around the tourniquet'], 'TCCC §3a; D16 0125-6.'),
  Q(3, 'V1-09', 'What is the endpoint for a limb tourniquet?', ['Bleeding stopped and no distal pulse', 'Bleeding slowed', 'The casualty reports pain', 'Three turns of the rod'], 'TCCC §6g(1).'),
  Q(4, 'V4-07', 'How long is pressure held after packing with hemostatic gauze?', ['At least 3 minutes', '30 seconds', '1 minute', 'No pressure is needed with Combat Gauze'], 'TCCC §3b; CL §4/7.'),
  Q(5, 'V5-08', 'XSTAT has been placed and the wound is still bleeding. What do you do?', ['Leave it in and add more XSTAT or a dressing on top', 'Remove it and repack with gauze', 'Remove it and apply a limb tourniquet', 'Do nothing further'], 'TCCC §3b.'),
  Q(6, 'V5-10', 'Under TCCC 2026, manual pressure after XSTAT is:', ['Optional', 'Mandatory for 10 minutes', 'Prohibited', 'Only for wounds above the clavicle'], 'TCCC §3b; D14 0125-2.'),
  Q(7, 'H-05', 'A junctional tourniquet is in the kit and ready to go on. What do you do?', ['Apply it now', 'Finish 3 minutes of pressure first', 'Wait for the bleeding to slow', 'Pack until the cavity is full first'], 'TCCC §3b; D16 0125-5.'),
  Q(8, 'V4-04', 'Which statement about hemostatic dressings is right?', ['Combat Gauze is first choice; Celox or ChitoGauze are acceptable', 'Only Combat Gauze may be used', 'Plain gauze is preferred', 'XSTAT is the choice for neck wounds'], 'TCCC §3b(1); SC-16 CAUTION.'),
  Q(9, 'RA-06', 'Which casualty should NOT have a limb tourniquet converted?', ['One with a weak radial pulse', 'One who is alert with a strong radial pulse', 'One whose tourniquet has been on 40 minutes', 'One whose wound can be watched'], 'TCCC §6g(2): conversion requires that the casualty is not in shock.'),
  Q(10, 'RA-06', 'Which pair of time limits applies to tourniquet conversion?', ['Try to convert within 2 hours; after 6 hours do not remove it without monitoring and lab capability', 'Convert every 20 minutes', 'Only at Role 3', 'Never in Tactical Field Care'], 'TCCC §6g(2).'),
  Q(11, 'V1-06', 'A buddy put a tourniquet on over the uniform under fire and it is still needed. What do you do in TFC?', ['Put a new one on skin 2–3 in above the bleed, then loosen the first', 'Remove the first, then reapply', 'Leave it as it is', 'Add another over the uniform'], 'TCCC §6g(1).'),
  Q(12, 'CV-10', 'How is a tourniquet released during a conversion?', ['Slowly over 1 minute while watching the wound', 'All at once', 'Over 10 seconds', 'By removing it completely'], 'M9 Conversion step 10.'),
  Q(13, 'DOC-02', 'Which tourniquet times belong on the casualty card?', ['Application, re-application, conversion and removal', 'Application only', 'None until evacuation', 'Removal only'], 'TCCC §6g(3).'),
  Q(14, 'H-04', 'Which findings point to hemorrhagic shock in TFC?', ['Confusion not explained by a head injury, a weak or absent radial pulse, or both', 'Systolic pressure under 90 and nothing else', 'Heart rate over 100 and nothing else', 'Pale skin and nothing else'], 'TCCC §3d.'),
  Q(15, 'V3-04', 'When is an improvised limb tourniquet appropriate?', ['Only when no CoTCCC-recommended tourniquet is available', 'It is always preferred', 'When the casualty asks for one', 'Only in Care Under Fire'], 'SC-14 CAUTION.'),
  Q(16, 'V3-04', 'Which strap is suitable for an improvised limb tourniquet?', ['A cravat over 40 in long, folded at least 2 in wide', 'A bootlace', 'A zip tie', 'Wire'], 'SC-14 03.'),
  Q(17, 'V1-07', 'What are the time standards for the windlass tourniquet checklist?', ['Slack out within 1 minute; whole process within 3 minutes', '3 minutes to get the slack out', 'There is no time standard', '30 seconds in total'], 'CL §1/10, §1/14; D14 0125-1.'),
  Q(18, 'V6-07', 'How long do you have to finish packing a neck, armpit or groin wound on the Module 6 checklist?', ['90 seconds', '3 minutes', '5 minutes', 'There is no limit'], 'CL §6/6, §7/7, §8/6.'),
  Q(19, 'V4-06', 'How far should packed gauze stand above the skin?', ['1–2 inches', 'Flush with the skin', 'Below the skin', '4 inches'], 'CL §4/6.'),
  Q(20, 'V4-14', 'The pulse below a new pressure bandage is gone. What do you do?', ['Loosen the bandage and reapply it', 'Leave it', 'Add a tourniquet', 'Elevate the limb only'], 'CL §4/14; SC-10 13.'),
  Q(21, 'V8-11', 'Where does an improvised pressure device go for a groin bleed?', ['In the inguinal gutter, while pressure on the dressing is kept', 'Over the iliac crest', 'On the thigh well below the groin', 'Over the opposite groin'], 'CL §8/11; SC-13.'),
  Q(22, 'RA-01', 'Is it correct to loosen a tourniquet right after placing it, to check that it was needed or works?', ['No: that is a training scar', 'Yes, every time', 'Yes, if it hurts', 'Only in Care Under Fire'], 'TC 8-800 2-44 Note.'),
];
