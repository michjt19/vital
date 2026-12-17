// config.js — data for ICT 081-000-0037 Treat a Patient With Chest Injury: measures, physiology, tolerances, errors, tools,
// quiz. Steps are built in steps.js; pure state maths in model.js. Content source: docs/doctrine-2026/content/081-000-0037.md
// (first build: variant (b) only, profile N, vented seals, dry skin, day, suitable veins; not verified).
// Licensing (D10): own-words labels + locators only; no card or checklist wording.
// Tags: [SDV] scenario design value, [MA] model assumption, [SIM] simulator (gesture / tolerance) design value: never doctrine.

export const IN = 0.0254;
const M8 = 'TCCC-CMC Module 8 checklist #TCCC-CMC-08-01 (30 MAY 26)';

export const CONFIG = {
  VERSION: '1.0.0',
  TASK: {
    title: 'Treat a Patient With Chest Injury', // as in the ICTL 68W SL1 (08 Apr 2026)
    number: '081-000-0037',
    refs: [
      { text: 'ICTL 68W SL1 (08 Apr 2026): Task 081-000-0037, Treat a Patient With Chest Injury, performance measures 1–6.' },
      { text: 'TCCC Guidelines (01 May 2026): respiration and tension pneumothorax (§5a, §5b, §5c), circulation (§6b, §6c, §6d, §6e), documentation (§19).' },
      { text: `${M8}: chest seal and needle decompression sections, with the matching Module 8 skill cards and instructions.` },
      { text: 'TCCC-CMC Module 5 TTA checklist #TCCC-CMC-TTA-05-02 (30 MAY 26): torso exposure and wound search.' },
      { text: 'TC 8-800 (07 Dec 2026), 2-34, 2-44, 2-45b, 2-45c (findings supplied when assessed; GO/NO-GO).' },
    ],
  },
  SCENARIO: { clockStart: { h: 9, m: 40 } }, // [SDV] scenario wall clock at run start
  QUIZ: { perAttempt: 10, passPct: 100 },
  WAIT_SEC: 30,      // [SIM] "wait and keep watching" moves the scenario clock on by this much
  BREATH_SEC: 3,     // [SIM] "watch the seal while the casualty breathes" runs one breath at RR 20 (TOL-SEAL-WATCH: at least one cycle)
  HOLD_STEP_SEC: 2,  // [SIM] each "keep holding" input at the hub counts this many seconds of hold
  SCORING: {
    // Sourced limits, never widened in any mode.
    LIMITS: {
      sealMarginIn: 2,               // Module 8 chest seal checklist step 7 and card note
      holdMinSec: 5, holdMaxSec: 10, // TCCC §5a(2)(4); NDC checklist step 8 (above 10 s is a fail: draft Q23)
      ndcSec: 180,                   // Module 8 NDC standard; D14 0037-3: revealed indication to needle out
    },
    W4_FLOOR_SEC: 30,                // [SIM] a success call counts only after a reassessment this long after needle out (§9.6 W5)
    HANDOVER_AFTER_SEAL_SEC: 420,    // [SDV] TACEVAC arrives 300 s after the scripted tension onset (seal + 120 s) (draft Q21)
    SEAL_MARGIN_ALLOW_IN: 0.25,      // [SIM] measurement allowance against the sourced 2 in
    SEAL_CENTRED_MARGIN_IN: 2.75,    // [SDV] margin on every side when this seal is centred on this wound
    EXHALE_GRACE_SEC: 0.2,           // [SIM] TOL-EXHALE
  },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, no error notices during the run, run clock shown. A missed critical item fixes the result as NO-GO and the run continues to hand-over; the after-action review lists every miss and the task times.',
      hints: false, coaching: false, silentErrors: true, showDistractors: true, showTimer: true, criticalFail: true, continueAfterCritical: true, showTargets: false,
      tol: { regionM: 0.085, siteM: 0.032, coverM: 0.12, hitPx: 46, snapPx: 60 }, // [SIM]
    },
    // Draft Q28: no widened values are defined for the first build. Only the grab / snap sizes differ.
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided practice, not scored. Hints and coaching, the same placement tolerances as Evaluation, no run clock.',
      hints: true, coaching: true, silentErrors: false, showDistractors: false, showTimer: false, criticalFail: false, continueAfterCritical: false, showTargets: true,
      tol: { regionM: 0.085, siteM: 0.032, coverM: 0.12, hitPx: 60, snapPx: 80 }, // [SIM]
    },
  },
};

// ---------- physiology, variant (b), profile N (content §2.5.3–2.5.5; every value [SDV], every time [MA]) ----------
export const PHYS = {
  openO1: 180, openO2: 360,              // [MA] unsealed: O0 -> O1 at 3:00, O2 at 6:00
  sealRecover: { O0: [0, 60], O1: [0, 120], O2: [90, 180] }, // [MA] seconds after a functional seal to [O1, S]
  onsetAfterSeal: 120,                   // [MA] tension (T1, left) after a functional seal
  t2After: 180, t3After: 480,            // [MA] T1 -> T2 at onset + 3:00, T2 -> T3 at onset + 8:00
  burpPause: 60,                         // [MA] a burp pauses the tension clock this long
  ndc: { firstSignSec: 30, rrDrop: 4, soundsSec: 60, spo2Per60: 3, spo2Cap: 94, settleSec: 120, t3BpAfter: '110/70' }, // [MA]
  states: { // [SDV] shown only after the matching assessment action
    O0: { distress: 'Mild to moderate: full sentences with pauses.', rr: 20, bsL: 'present', spo2: 94, radial: 'strong', hr: 104, mental: 'Alert, oriented, anxious.' },
    O1: { distress: 'Moderate and increasing: short phrases.', rr: 24, bsL: 'present', spo2: 92, radial: 'strong', hr: 110, mental: 'Alert, anxious.' },
    O2: { distress: 'Severe: a few words at a time.', rr: 28, bsL: 'present', spo2: 89, radial: 'strong', hr: 116, mental: 'Alert, anxious.' },
    S: { distress: 'Mild: full sentences.', rr: 18, bsL: 'present', spo2: 95, radial: 'strong', hr: 100, mental: 'Alert, oriented.' },
    T1: { distress: 'Moderate and increasing: short phrases.', rr: 26, bsL: 'markedly decreased', spo2: 91, radial: 'strong', hr: 112, mental: 'Alert, anxious.' },
    T2: { distress: 'Severe: one or two words, agitated.', rr: 32, bsL: 'absent', spo2: 86, radial: 'strong', hr: 126, mental: 'Alert, anxious, answers appropriately.' },
    T3: { distress: 'Severe: shallow breathing.', rr: 36, bsL: 'absent', spo2: 81, radial: 'weak', hr: 138, mental: 'Confused, slow to answer.' },
    P: { distress: 'Mild.', rr: 20, bsL: 'present', spo2: 94, radial: 'strong', hr: 104, mental: 'Alert, oriented.' },
  },
  // Displayed distress one level better, once the first success sign is due.
  eased: { T1: 'Easing: full sentences with pauses.', T2: 'Easing: short phrases.', T3: 'Easing: a few words at a time.' },
  // TCCC §5a(1) signs as used by the per-side indication rule (content §9.6 I-rule). RR cue: below 8 or above 20.
  signs: { rrLow: 8, rrHigh: 20, spo2Below: 90, sounds: ['markedly decreased', 'absent'] },
};

export const REGIONS = [
  { id: 'anterior', label: 'front of the chest' }, { id: 'axillaL', label: 'left armpit' },
  { id: 'axillaR', label: 'right armpit' }, { id: 'posterior', label: 'back' },
];

export const CALLS = [
  { id: 'open-L', t: 'Open chest wound, left' },
  { id: 'open-R', t: 'Open chest wound, right' },
  { id: 'tension-L', t: 'Suspected tension pneumothorax, left' },
  { id: 'tension-R', t: 'Suspected tension pneumothorax, right' },
  { id: 'both-L', t: 'Open chest wound and suspected tension pneumothorax, left' },
  { id: 'bilateral', t: 'Bilateral tension pneumothorax' },
  { id: 'none', t: 'No open wound or tension indication found yet; keep reassessing' },
];

export const POSITIONS = [{ id: 'comfort', t: 'Position of comfort' }, { id: 'sitting', t: 'Sitting up' }, { id: 'recovery', t: 'Recovery position, injured side down' }, { id: 'supine', t: 'Supine' }];

// ---------- measures ----------
export const MEASURES = [
  { id: 'PM1', title: 'Measure 1: Identify the chest injury' },
  { id: 'PM2', title: 'Measure 2: Treat the chest injury by the Module 8 skills' },
  { id: 'PM3', title: 'Measure 3: Assess the need for resuscitation' },
  { id: 'PM4', title: 'Measure 4: Provide the resuscitation interventions indicated' },
  { id: 'PM5', title: 'Measure 5: Monitor and reassess' },
  { id: 'PM6', title: 'Measure 6: Document on the DD 1380 and attach it' },
];
// The 3-minute decompression standard is scored at needle withdrawal (steps.js CI-39, code CIE-18) from the window the
// learner's own assessment opened (model.js reveal). It is not a runner timer: a runner timer would also fire when no
// needle is ever inserted, which the content excludes (§9.6 W3).
export const TIMERS = {};

// ---------- errors (content §9.7; AAR lines from §9.10) ----------
const C = (measure, title, aar) => ({ title, coach: aar, aar, measure, critical: true });
const L = (measure, title, aar) => ({ title, coach: aar, aar, measure, critical: false }); // logged / coaching: never changes the result
export const ERRORS = {
  WRONG_TOOL: { title: 'Wrong item for this point in care', coach: 'That item is not used here.', critical: false },
  'CIE-01': C('PM1', 'Torso not fully exposed and searched', 'Not every torso region was exposed and searched ({what}). Expose front, both armpits and back before you classify, and rake for further wounds. (TCCC §5b; M8 chest seal checklist steps 1, 10)'),
  'CIE-02': C('PM2', 'Open chest wound not sealed', 'The wound in the left upper chest was left open. TCCC seals every open or sucking chest wound, and a wound of unknown depth is handled as open. (TCCC §5b)'),
  'CIE-03': C('PM2', 'Seal placed without wiping the site', 'The seal went on without the skin being wiped. Wiping is a critical checklist item: wipe the area before placement. (M8 chest seal checklist step 5)'),
  'CIE-04': C('PM2', 'Seal not placed as required', '{what} Cover the whole wound with 2 in or more on every side, placed while the casualty breathes out. (M8 chest seal checklist step 7)'),
  'CIE-05': C('PM2', 'Adhesion or seal function not checked', 'Adhesion or seal function was not checked ({what}). Confirm it has stuck and watch it through a breath after every seal. (M8 chest seal checklist steps 8, 9)'),
  'CIE-06': C('PM2', 'Needle before the seal was burped and the casualty reassessed', 'A seal was on the left chest and the needle went in {what}. TCCC puts the seal action first: burp, reassess, and decompress only if signs persist. (TCCC §5a(2)(1), §5b; M8 NDC checklist step 3)'),
  'CIE-07': C('PM2', 'Tension persisted and no decompression was done', 'Tension signs persisted on the left and no needle decompression was completed. TCCC notes that untreated tension can progress to shock and cardiac arrest. Decompress that side. (TCCC §5a(1))'),
  'CIE-08': C('PM2', 'Decompression on the wrong side or site', 'The decompression was {what}. Correct: injured side, 5th ICS anterior axillary line or 2nd ICS midclavicular line, never medial to the nipple line. Either site is correct. (TCCC §5a(2)(4); D3)'),
  'CIE-09': C('PM2', 'Wrong decompression device', 'Device used: {what}. Decompression uses a 14 g or 10 g, 3.25 in needle/catheter unit only. (TCCC §5a(2)(4))'),
  'CIE-10': C('PM2', 'Site not cleaned with antiseptic', 'Antiseptic was in the kit and the site was not cleaned first. (M8 NDC checklist step 6)'),
  'CIE-11': C('PM2', 'Insertion technique not as required', 'Insertion: {what}. Needle at 90° to the chest wall, over the top edge of the lower rib, fully to the hub. (TCCC §5a(2)(4))'),
  'CIE-12': C('PM2', 'Hold or needle withdrawal not as required', '{what} Hold 5–10 s, withdraw the needle, leave the catheter in place. (TCCC §5a(2)(4); M8 NDC checklist step 8)'),
  'CIE-13': C('PM2', 'Decompression result not properly assessed', '{what} Success = easier breathing, a hiss of air, or SpO2 reaching 90 % or more; the SpO2 rise can take several minutes. Reassess the casualty, then decide. (TCCC §5a(3))'),
  'CIE-16': C('PM5', 'Reassessment missing', 'No reassessment {what}. Listen to the sealed side after every seal, recheck breathing after every decompression, and keep reassessing until hand-over. (TCCC §5b, §5a(5); M8 NDC checklist step 12)'),
  'CIE-18': C('PM2', 'Decompression not completed within 3 minutes', 'Needle out at {what} active (limit 3:00; Simulation Guide time not counted), timed from when your own assessment first showed an indication for decompression on that side. (M8 NDC standard; D14 0037-3)'),
  'CIE-19': C('PM3', 'Shock call not supported by your findings', '{what} Shock signs in Tactical Field Care: confusion not explained by head injury, and/or a weak or missing radial pulse. One sign is enough to call shock; ruling it out needs both checked. (TCCC §6b)'),
  'CIE-20': C('PM4', 'No access or no TXA', 'Penetrating chest wound, not in shock: {what}. TCCC lists penetrating torso trauma among casualties likely to need transfusion: place a saline lock and give TXA 2 g. (TCCC §6c, §6d(1); D16 0037-5)'),
  'CIE-21': C('PM4', 'IV fluids without shock', 'IV fluids were selected for a casualty who is not in shock. Not in shock: no IV fluids; oral fluids if conscious and able to swallow. (TCCC §6e(3); D2)'),
  'CIE-26': C('PM6', 'Practice DD 1380 incomplete', 'DD 1380 missing: {what}. Record every finding and treatment. (TCCC §19; M8 checklists, final step)'),
  'CIE-27': C('PM2', 'Decompression without an indication', 'Needle decompression on the {what} with no indication found on that side. Decompress when significant torso trauma comes with at least one sign on the TCCC list. (TCCC §5a(1))'),
  'CIE-28': C('PM1', 'Wound not checked for open or sucking signs', 'The wound was not looked at and listened to for open or sucking signs. (M8 chest seal checklist step 2)'),
  'CIE-29': C('PM1', 'Classified before the respiratory survey', 'You classified before {what}. Those are the findings the TCCC tension list uses. (TCCC §5a(1))'),
  'CIE-30': C('PM1', 'Injury classification did not match your findings', 'You called “{call}”; your findings showed “{truth}”. (TCCC §5a(1), §5b)'),
  'CIE-32': C('PM6', 'Practice DD 1380 does not match the run', 'Card entry does not match what you did or found: {what}. (TCCC §19)'),
  'CIE-33': C('PM6', 'Card not attached to the casualty', 'The DD 1380 was not attached to the casualty. (ICTL measure 6; M8 checklists, final step)'),
  'CIE-34': C('PM4', 'TXA dose or route wrong', 'TXA given as {what}. TXA is 2 g by slow IV/IO push within 3 h of injury. (TCCC §6d)'),
  'CIE-37': C('PM4', 'IO chosen when a vein was obtainable', 'IO was chosen with a usable vein there and no failed IV attempt. An 18 g IV or saline lock comes first; IO is for when an IV cannot be obtained quickly. (TCCC §6c(1)(1)–(2); D2)'),
  'CIE-N1': L('PM1', 'Gloves not on before casualty contact', 'Logged, not scored: gloves were not on before you touched the casualty. (M8 NDC checklist step 1)'),
  'CIE-N2': L('PM2', 'Casualty not positioned', 'Logged, not scored: the position {what} was not selected. (TCCC §5a(2)(3); M8 checklists)'),
  'CIE-C1': L('PM4', 'Circulation started before the chest was treated', 'Coaching: you moved to Circulation before the chest was treated. MARCH order puts Respiration first; no grade is affected. (TCCC §5, §6)'),
};

// ---------- tools (every item has an image) ----------
const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const bag = (c, t) => svg(`<rect x="11" y="9" width="26" height="33" rx="7" fill="${c}" stroke="#4a5560" stroke-width="2"/><rect x="20" y="3" width="8" height="8" rx="2" fill="#4a5560"/><text x="24" y="30" font-size="11" font-weight="700" text-anchor="middle" fill="#1d2733" font-family="system-ui,sans-serif">${t}</text>`);
const needle = (c, len) => svg(`<g transform="rotate(-40 24 24)"><rect x="${30 - len}" y="23" width="${len}" height="2" fill="#8d949c"/><rect x="30" y="17" width="14" height="14" rx="4" fill="${c}" stroke="#3a3d42" stroke-width="2"/></g>`);
export const TOOLS = [
  { id: 'gloves', label: 'Gloves', consumable: 'glovesOn', icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'shears', label: 'Trauma shears', icon: svg('<circle cx="13" cy="36" r="6" fill="none" stroke="#2b2d31" stroke-width="3"/><circle cx="35" cy="36" r="6" fill="none" stroke="#2b2d31" stroke-width="3"/><path d="M17 31L34 6M31 31L14 6" stroke="#8d949c" stroke-width="4" stroke-linecap="round"/>') },
  { id: 'look', label: 'Look / listen', icon: svg('<path d="M3 24s8-12 21-12 21 12 21 12-8 12-21 12S3 24 3 24z" fill="none" stroke="#2c4a58" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="#2c4a58"/>') },
  { id: 'steth', label: 'Stethoscope', icon: svg('<path d="M12 6v14a10 10 0 0 0 20 0V6M22 30v4a9 9 0 0 0 18 0v-6" fill="none" stroke="#2b2d31" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="23" r="6" fill="#8d949c" stroke="#2b2d31" stroke-width="2"/>') },
  { id: 'oximeter', label: 'Pulse oximeter', icon: svg('<rect x="10" y="12" width="28" height="24" rx="7" fill="#e9eef2" stroke="#3a4a55" stroke-width="2"/><rect x="16" y="18" width="16" height="10" rx="2" fill="#1d2733"/>') },
  { id: 'palpate', label: 'Palpate pulse', icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/><path d="M4 32h7l3-6 4 12 3-6h5" fill="none" stroke="#e5534b" stroke-width="2.5" stroke-linejoin="round"/>') },
  { id: 'wipe', label: 'Gauze (wipe)', icon: svg('<rect x="7" y="12" width="34" height="24" rx="4" fill="#f3eee2" stroke="#8a8676" stroke-width="2"/><path d="M13 12v24M20 12v24M28 12v24M35 12v24" stroke="#c9c3b4" stroke-width="2"/>') },
  { id: 'seal', label: 'Vented chest seal', icon: svg('<circle cx="24" cy="24" r="19" fill="#eef2f5" stroke="#8aa2b2" stroke-width="3"/><circle cx="24" cy="24" r="6" fill="#2d3136"/>') },
  { id: 'prep', label: 'Antiseptic pad', icon: svg('<rect x="8" y="12" width="32" height="24" rx="3" fill="#c9ccd0" stroke="#6b7178" stroke-width="2"/><path d="M24 17c5 6 6 9 6 11a6 6 0 0 1-12 0c0-2 1-5 6-11z" fill="#5b8fe0"/>') },
  { id: 'n14', label: '14 G × 3.25 in unit', icon: needle('#e07a2a', 27) },
  { id: 'n10', label: '10 G × 3.25 in unit', icon: needle('#6b6f45', 27) },
  { id: 'n18', label: '18 G × 1.25 in catheter', distractor: true, icon: needle('#3aa35a', 13) },
  { id: 'iv', label: '18 G saline lock kit', icon: svg('<path d="M6 34c10 0 10-20 22-20h4" fill="none" stroke="#5b8fe0" stroke-width="3"/><rect x="31" y="8" width="12" height="12" rx="3" fill="#3aa35a" stroke="#1f5c31" stroke-width="2"/><path d="M6 34v8" stroke="#8d949c" stroke-width="3"/>') },
  { id: 'io', label: 'IO device', distractor: true, icon: svg('<path d="M10 14h22v12H24v16h-9V26h-5z" fill="#e3b23c" stroke="#6e5512" stroke-width="2" stroke-linejoin="round"/><path d="M32 20h12" stroke="#8d949c" stroke-width="3"/>') },
  { id: 'lr', label: 'Lactated Ringer’s', distractor: true, icon: bag('#cfe6f5', 'LR') },
  { id: 'ns', label: 'Normal saline', distractor: true, icon: bag('#dcefe0', 'NS') },
  { id: 'hextend', label: 'Hextend', distractor: true, icon: bag('#f1e6c6', 'HEX') },
  { id: 'dd1380', label: 'Practice DD 1380', consumable: 'attached', icon: svg('<rect x="9" y="7" width="30" height="34" rx="2" fill="#efe9d8" stroke="#7d7560" stroke-width="2"/><circle cx="24" cy="12" r="2" fill="#7d7560"/><path d="M14 20h20M14 26h20M14 32h12" stroke="#7d7560" stroke-width="2"/>') },
];

// ---------- knowledge checks (content §9.11, the items that apply to this scenario) ----------
const Q = (n, step, q, c, why) => ({ id: `CIK-${n}`, step, q, c, a: 0, why });
export const QUESTION_BANK = [
  Q('01', 'CI-08', 'Which of these is NOT on the TCCC 2026 list of tension pneumothorax indications?', ['Tracheal deviation', 'SpO2 below 90 %', 'Absent or markedly decreased breath sounds on one side', 'Severe or progressive tachypnea'], 'TCCC §5a(1).'),
  Q('02', 'CI-34', 'A casualty with a penetrating chest wound has progressive respiratory distress. Do you wait for low blood pressure before needle decompression?', ['No: torso trauma plus one listed sign is enough', 'Yes, shock is required', 'Yes, wait for tracheal deviation', 'Only after SpO2 falls below 80 %'], 'TCCC §5a(1).'),
  Q('03', 'CI-14', 'Which chest seal is used first?', ['A vented seal; non-vented only if no vented seal is available', 'Always a non-vented seal', 'Gauze and tape', 'No seal until after needle decompression'], 'TCCC §5b.'),
  Q('04', 'CI-04', 'You cannot tell whether a chest wound goes into the chest. What do you do?', ['Treat it as open and seal it', 'Dress it with gauze only', 'Wait for bubbling', 'Decompress instead'], 'Module 8 chest seal skill card, step 02 note.'),
  Q('05', 'CI-14', 'What is the minimum margin of seal beyond the wound edge?', ['2 inches', '0.5 inch', 'Just to the edge', '4 inches'], 'Module 8 chest seal checklist, step 7.'),
  Q('06', 'CI-14', 'When in the breathing cycle does the seal go on?', ['While the casualty breathes out', 'While the casualty breathes in', 'During a held breath', 'Timing does not matter'], 'Module 8 chest seal checklist, step 7.'),
  Q('07', 'CI-12', 'You are about to seal a chest wound. What happens to the skin around it first?', ['It is wiped', 'Nothing: the seal goes straight on', 'It is taped', 'A second dressing is stacked on it'], 'Module 8 chest seal checklist, step 5.'),
  Q('08', 'CI-17', 'You have sealed an anterior chest wound. What else must be done for wounds?', ['Rake the back, sides and armpits for more wounds', 'Nothing: move on', 'Look only if the casualty complains', 'Go straight to needle decompression'], 'Module 8 chest seal checklist, step 10.'),
  Q('09', 'CI-20', 'Tension signs develop after a chest wound was sealed. What comes first?', ['Burp or remove the seal, then reassess', 'Push a needle through the seal', 'Add a second seal', 'Sit the casualty up and wait'], 'TCCC §5a(2)(1), §5b.'),
  Q('10', 'CI-34', 'Which needle decompression sites are correct?', ['5th ICS anterior axillary line or 2nd ICS midclavicular line, either one', '2nd ICS anterior axillary line', '5th ICS midclavicular line', '2nd ICS beside the sternum'], 'TCCC §5a(2)(4); D3.'),
  Q('11', 'CI-34', 'Which device is used for needle decompression?', ['14 g or 10 g, 3.25 in', '18 g, 1.25 in IV catheter', '14 g, 2 in', '16 g, 3.25 in'], 'TCCC §5a(2)(4).'),
  Q('12', 'CI-37', 'What is the path of the decompression needle?', ['Perpendicular, just over the top of the lower rib, to the hub', 'Under the upper rib', 'Angled toward the heart', 'Halfway in'], 'TCCC §5a(2)(4).'),
  Q('13', 'CI-39', 'The decompression needle has reached the hub. What next?', ['Hold 5–10 s, then withdraw the needle and leave the catheter', 'Withdraw at once', 'Hold for 30 s', 'Remove needle and catheter together'], 'TCCC §5a(2)(4).'),
  Q('14', 'CI-40', 'Which is a sign that needle decompression worked?', ['Breathing improves, air hisses out, or SpO2 reaches 90 % or more', 'The trachea moves back to midline', 'SpO2 reads 100 % within seconds', 'Pain at the site'], 'TCCC §5a(3).'),
  Q('15', 'CI-40', 'One minute after a decompression that hissed and eased breathing, SpO2 is still 87 %. What does that mean?', ['The rise can take several minutes: keep reassessing', 'It failed: repeat at once', 'Remove the catheter', 'Switch sides'], 'TCCC §5a(3).'),
  Q('20', 'CI-51', 'What are the Tactical Field Care signs of hemorrhagic shock?', ['Altered mentation without brain injury and/or a weak or absent radial pulse', 'Systolic pressure below 90, on its own', 'Heart rate above 100, on its own', 'Respiratory rate above 20, on its own'], 'TCCC §6b.'),
  Q('21', 'CI-53', 'Penetrating chest wound, casualty not in shock. What is indicated for circulation?', ['A saline lock and TXA 2 g, with no IV fluids', '1 L of Lactated Ringer’s', 'No access at all', 'Hextend 500 mL'], 'TCCC §6c, §6d(1), §6e(3).'),
];
