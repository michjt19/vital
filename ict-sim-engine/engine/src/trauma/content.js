// content.js — every number and sentence of trauma lane 1, as data only. DRAFT: not approved, not verified, not live.
// Training aid; supplements hands-on training. Change values here, not in the rules files.
// Sources (docs/doctrine-2026): LANE = content/trauma-lane-01.md (draft 3); MODEL = content/trauma-lane-01-physiology.md;
// SCORE = content/trauma-lane-01-scoring.md; D38 / D39 = decisions.md.
// Labels: [SDV] story value, [MA] model timing, [SIM] simulator tolerance, § = TCCC Guidelines 01 May 2026.
// SDV, MA and SIM values are never shown as doctrine.

// Saved ids (SCORE 7): `run` is the lane's one entry in lane.started `order`. `title` is fixed, never typed.
export const IDS = { run: 'lane-trauma-01', lane: 'trauma-01', scenario: 'trauma-01', kind: 'trauma', v: 1, ver: 1, title: 'Trauma lane 1: trench assault' };

// ---------- the four parts of the lane, for the start page: [name, what the medic does in it] ----------
// Names as on DA 7742 (steps 8 to 11), the Practice lanes card and the review. Nothing here says what is wrong with him, because Evaluation starts from the same page.
export const PHASES = [
  ['Care under fire', 'Return fire, look for life-threatening bleeding on his arms and legs, and move him to cover.'],
  ['Tactical field care', 'Treat what can kill him first, in order: bleeding, airway, breathing, circulation. Then tell the leader, recheck him and treat his pain.'],
  ['Detailed physical exam', 'Examine him from head to toe for anything you missed.'],
  ['Tactical evacuation care', 'Keep him warm, check him again, fill in the casualty card, secure him to the litter and hand him over.'],
];

// ---------- vital signs (LANE §2 table, MODEL 2.1) [SDV] ----------
const v = (rr, spo2, hr, strength, sys, dia) => ({ rr, spo2, hr, strength, sys, dia });
export const VITALS = {
  O0: v(20, 94, 104, 'strong', 126, 80), O1: v(24, 92, 110, 'strong', 124, 80), O2: v(28, 89, 116, 'strong', 122, 78),
  S: v(18, 95, 100, 'strong', 128, 78), E: v(20, 94, 104, 'strong', 126, 80),
  T1: v(26, 91, 112, 'strong', 122, 80), T2: v(32, 86, 126, 'strong', 108, 72), T3: v(36, 81, 138, 'weak', 78, 50),
  P: v(20, 94, 104, 'strong', 124, 78),
};

// How many words he can manage. rank orders them from easiest to hardest.
export const SPEECH = {
  full: { text: 'Full sentences', rank: 0 }, pauses: { text: 'Sentences with pauses', rank: 1 }, short: { text: 'Short phrases', rank: 2 },
  few: { text: 'A few words at a time', rank: 3 }, oneTwo: { text: 'One or two words', rank: 4 }, confused: { text: 'Confused, slow', rank: 5 },
};
export const SPEECH_REASON = ['short', 'few', 'oneTwo']; // clears "no sign found" but starts no clock (D39; SCORE G14)

const NORMAL_SKIN = 'Warm, dry, normal colour', SHOCK_SKIN = 'Pale, cool, sweaty';
export const HANDS_FACE = 'Cold and wet'; // every state: the trench, not shock (MODEL A15)
const w = (speech, leftSounds, depth, mental, says, does, extra = {}) => ({ speech, leftSounds, depth, mental, skin: NORMAL_SKIN, avpu: 'A', confused: false, says, does, ...extra });
// MODEL 2.2 findings and 2.3 words [SDV]. depth is the size of the breath, both sides together.
export const WORDS = {
  ARR: w('pauses', 'present', 1, 'Alert, oriented, anxious', "I can't get my breath...", 'Crawls a few feet, then cannot go on'),
  O0: w('pauses', 'present', 1, 'Alert, oriented, anxious', "I can't get my breath... It's my side.", 'Holds his left side, wants to sit up'),
  O1: w('short', 'present', 1, 'Alert, anxious', 'Hard... to breathe.', 'Leans forward'),
  O2: w('few', 'present', 1, 'Alert, anxious', "Can't... get air.", "Grips the medic's sleeve"),
  S: w('full', 'present', 1, 'Alert, oriented', "That's better. My side still hurts.", 'Settles, helps when asked'),
  E: w('pauses', 'present', 1, 'Alert, oriented', 'Still here... It still hurts.', 'Helps, a little slower'),
  T1: w('short', 'markedly decreased', 0.85, 'Alert, anxious', 'Getting... harder.', 'Restless'),
  T2: w('oneTwo', 'absent', 0.7, 'Alert, anxious, answers appropriately', "Can't... breathe.", 'Agitated, tries to sit up'),
  T3: w('confused', 'absent', 0.5, 'Confused, slow to answer', 'What...?', 'Head drops, stops helping', { skin: SHOCK_SKIN, avpu: 'V', confused: true }),
  P: w('full', 'present', 1, 'Alert, oriented', 'I can breathe again.', 'Calm, helps when asked'),
};
export const EASIER = { says: 'Easier...', does: 'Stops struggling' };
export const EASED_SPEECH = { T1: 'pauses', T2: 'short', T3: 'few' }; // one step easier at first relief (MODEL 2.4)
export const RIGHT_SOUNDS = 'present';
export const TRACHEA = 'Midline', NECK_VEINS = 'Flat';

// ---------- stage times and timings, seconds (MODEL 1, 3, 4) [MA] ----------
export const TIMES = {
  openO1: 180, openO2: 360, hold: 120, settle: 60, early: 120, tension: 300, worse: 480, shock: 780,
  burpPause: 60, catheterRevert: 60,
  handoffAfterTension: 180,     // with both wounds sealed, handoff is offered this long after tension starts [SDV]
  sealLift: 15,                 // an unwiped seal is seen lifting from here (MODEL A8)
  oxFirst: 10, oxLag: 30,       // MODEL A12
  ketamineOnset: 240,           // MODEL A17
};
export const RELIEF = { first: 30, sounds: 60, done: 120, shockDone: 300, spo2PerMin: 3, spo2Cap: 94, shockBp: [110, 70], minHold: 5 };
export const PAIN = { start: 7, afterKetamine: 3 };

// Start of care (MODEL A1): he is set down in the dugout, or the first sweep, exposing or treatment anywhere else,
// whichever comes first. Nothing worsens before it.
export const CARE_STARTS = ['setDown', 'sweep', 'rake', 'expose', 'seal', 'sealOff', 'burp', 'position', 'needleHub', 'access', 'med', 'dress', 'warm'];

// ---------- limits ----------
export const LIMITS = {
  total: 1800,        // 12g, from step 8b (Sheet; TTA)
  life: 420,          // 12a, step 8b to the radial check after the chest is treated (Sheet; D38)
  needle: 180,        // first sign to needle at the hub (M8; D38)
  signRate: 20,       // a sign is MORE than this many breaths a minute (LANE §2; M8)
  signSpo2: 90,       // a sign is a shown value UNDER this (§5a(1))
  reassessAfterNeedle: 30, // [SIM] from the chest task (SCORE 9i)
  analgesicRepeat: 1800,   // a repeat inside 30 minutes fails 9j (§11)
  examNeed: 14, examOf: 20, // Sheet 10h
  cardRates: 2,             // [SIM] 11c: breathing rates, with their times, on the casualty card
};
export const COUNT_SECONDS = [15, 30, 60];
export const COUNT_EPS = 0.000001; // MODEL 4.1

// ---------- wound, seal and needle geometry ----------
export const GEOMETRY = {
  woundDiaCm: 0.9,        // [SDV] LANE §7
  sealRadiusCm: 6.2,      // [SDV]
  marginCm: 5.08,         // 2 inches past the wound edge (M8 chest seal 7)
  marginAllowCm: 0.635,   // [SIM] 0.25 inch measurement allowance, as in the chest task
  needleAreaCm: 3.2,      // [SDV] radius of the grading area round either site
  sites: ['AAL5', 'MCL2'], side: 'L',
  gauges: [14, 10], lengthIn: 3.25, holdMinSec: 5, holdMaxSec: 10, // §5a(2)(4); D3
};

// ---------- medications (SCORE 9j, 11d; §11, §12) ----------
const d = (dose, unit, routes, more = {}) => ({ dose, unit, routes, ...more });
export const DOSES = {
  txa: [d(2, 'g', ['IV', 'IO'], { slow: true })],
  acetaminophen: [{ min: 1000, max: 1300, unit: 'mg', routes: ['PO'] }],
  meloxicam: [d(15, 'mg', ['PO'])],
  suzetrigine: [d(100, 'mg', ['PO'])],
  ketamine: [d(100, 'mg', ['IM']), d(50, 'mg', ['IN']), d(25, 'mg', ['IV', 'IO'], { minOverMin: 1 }), { min: 0.2, max: 0.3, unit: 'mg/kg', routes: ['IV', 'IO'], minOverMin: 1 }],
  esketamine: [d(14, 'mg', ['IN']), d(28, 'mg', ['IN'])],
  cefadroxil: [d(1, 'g', ['PO'])],
  cephalexin: [d(500, 'mg', ['PO'])],
  ceftriaxone: [d(2, 'g', ['IV', 'IO', 'IM'])],
};
export const DRUGS = [['txa', 'TXA (tranexamic acid)'], ['ketamine', 'Ketamine'], ['acetaminophen', 'Acetaminophen'], ['meloxicam', 'Meloxicam'], ['suzetrigine', 'Suzetrigine'], ['cefadroxil', 'Cefadroxil'], ['ceftriaxone', 'Ceftriaxone'], ['ns', 'IV fluid, 500 mL']]; // what is in the bag, as the medic reads it
export const PACK = ['acetaminophen', 'meloxicam', 'suzetrigine'];
export const KETAMINES = ['ketamine', 'esketamine'];
export const ANTIBIOTICS = ['cefadroxil', 'cephalexin', 'ceftriaxone'];
export const PILL_ANTIBIOTICS = ['cefadroxil', 'cephalexin'];
export const FLUSHES = ['flush']; // a saline flush through the lock is neither IV fluid nor a medication
export const FLUIDS = ['ns', 'lr', 'crystalloid', 'hextend']; // any of these is an error here (D2; §6e(3))

export const LINE3 = 'urgentSurgical', LINE4_OK = ['none', 'wholeBlood'], LINE4_SHOCK = 'wholeBlood', LINE5 = 'oneLitter';

// ---------- aid bag [SDV]: a number is how many; true means on hand. No blood, calcium, cuff or benzodiazepine ----------
export const AID_BAG = {
  gloves: true, traumaShears: true, tourniquets: true, hemostaticGauze: true, pressureDressings: true, ventedChestSeals: 4, needles325in: 4,
  antiseptic: true, stethoscope: true, oximeter: true, penlight: true, salineLockAndIvKit: true, salineFlushes: true, syringes: true, nasalAtomizer: true,
  ioKit: true, txa: true, ivFluid500mL: 1, ketamine: true, woundMedicationPack: true, cefadroxil: true, ceftriaxone: true,
  hypothermiaKit: true, eyeShield: true, marker: true, casualtyCard: true, sharpsContainer: true,
};

// ---------- what a look or a feel finds ----------
export const SWEEP_AREAS = ['neck', 'armpitL', 'armpitR', 'groin', 'armL', 'armR', 'legL', 'legR', 'torsoFront', 'torsoBack'];
export const SWEEP_FOUND = { torsoFront: 'Blood, left side', torsoBack: 'Blood, left side of the back', armL: 'Oozing cut, forearm' };
export const RAKE_AREAS = ['front', 'armpitL', 'armpitR', 'back'];
export const LIMBS = ['LA', 'RA', 'LL', 'RL'];
export const EXPOSE_FOUND = { front: 'Entry wound, left ribs below the armpit', back: 'Entry wound, left side of the back at shoulder-blade level' };
export const EXAM_FOUND = { armLookL: 'Cut, oozing, left forearm', legLookL: 'Scrape and bruise, left knee', trachea: TRACHEA, veins: NECK_VEINS };
// Chest and back in the exam: what is there now. covered: the wound has not been uncovered yet. [SDV]
export const WOUND_FOUND = { sealed: 'Seal on, left side. No other wounds', open: 'Open wound, left side', covered: 'Wet with blood, left side' };
export const AIRWAY_FOUND = 'Mouth clear; he is talking';
export const HISTORY = { // LANE §1
  allergies: 'No allergies', meds: 'No medications', history: 'No medical history', lastIntake: 'Ate six hours ago', events: 'Shot twice while firing round the corner',
};
export const SAY = { hiss: 'Hiss of air.', noRush: 'No rush of air.', notYet: 'Not yet. Keep working on him.' };
export const SEAL_STATE = { open: 'Open wound, sucks air', working: 'Seal stuck, vents', lifting: 'Edge lifting', bubbling: 'Bubbling at the edge', in: 'Catheter in place', out: 'No catheter' };

// ---------- head-to-toe points (SCORE section 1): each entry is 1 point; every check in it must be done ----------
export const EXAM_POINTS = [
  ['10a(1)', ['head']], ['10a(2)', ['pupilL', 'pupilR']], ['10a(3)', ['mouth', 'nose', 'ears']],
  ['10b(1)', ['neckLook']], ['10b(2)', ['cspine']], ['10b(3)', ['trachea']], ['10b(4)', ['veins']],
  ['10c(1)', ['chest']], ['10c(2)', ['listenL', 'listenR']], // listen = any stethoscope check after the chest is treated
  ['10d(1)', ['abdomen']], ['10d(2)', ['pelvis']], ['10d(3)', ['genitals']],
  ['10e(1)', ['legLookL', 'legLookR']], ['10e(2)', ['legFeelL', 'legFeelR']],
  ['10e(3)', ['legMoveL', 'legMoveR', 'legSenseL', 'legSenseR', 'legPulseL', 'legPulseR']],
  ['10f(1)', ['armLookL', 'armLookR']], ['10f(2)', ['armFeelL', 'armFeelR']],
  ['10f(3)', ['armMoveL', 'armMoveR', 'armSenseL', 'armSenseR', 'wristL', 'wristR']], // the arm pulse is the wrist
  ['10g(1)', ['backLook']], ['10g(2)', ['backFeel']],
];

// ---------- scoring lines: [sheet number, our short name, critical, source]. 'na' = nothing to do in this scenario ----------
const L = (id, name, source, critical = false, na = false) => ({ id, name, source, critical, na });
const NA = (id, name, source) => L(id, name, source, false, true);
export const LINES = [
  L('8a', 'Return fire', 'CUF §1; TTA'), L('8b', 'Tell him to fight, move, treat himself', 'CUF §2, §3; Sheet'),
  L('8c', 'Set security, then move up', '§1; TTA; Sheet'), L('8d', 'Look for life-threatening limb bleeding', 'CUF §6; Sheet'),
  L('8e', 'Move him to cover', 'CUF §3; D38'),
  L('9a', 'Gloves', 'TTA; Sheet'), L('9b', 'Responsiveness, chief complaint, early shock check', '§3d; TTA; Sheet'),
  L('9c', 'Blood sweep', 'TTA; Sheet'), L('9d(1)', 'Check the airway', '§4a; TTA'), NA('9d(2)', 'Airway adjunct', '§4f; Lane'),
  L('9d(3)', 'Airway position', '§4c'), L('9e(1)', 'Open the armor, expose the torso', 'TTA; Sheet'),
  L('9e(2)', 'Seal both chest wounds', '§5b; M8 chest seal 5 to 9'), L('9e(3)', 'Assess breathing', '§5c; TTA; Sheet'),
  L('9e(4)', 'Feel the chest for more wounds', 'M8 chest seal 10; Sheet'),
  L('9e(5)', 'Watch his breathing; needle when the signs call for it', '§5a(2) to (4); M8 needle 3 to 9; D3; D38'),
  L('9e(6)', 'Position to help breathing', 'M8 chest seal 11; Sheet'), NA('9f(1)', 'Other bleeding, tourniquet replacement', 'Lane'),
  L('9f(2)', 'Radial pulses, vascular access, TXA', '§6b, §6c, §6d, §6e(3); D2; D16'), NA('9g', 'Wrap junctional wounds', 'Lane'),
  L('9h', 'Lines 3, 4 and 5 to the leader', '§18b; TTA; D2; D38'), L('9i', 'Reassess what was done', 'TTA; §5a(4), §5b; Lane section 2'),
  L('9j', 'Allergies, then pain control', 'TTA; §11b, §11c; D38'),
  L('10a(1)', 'Head: look and feel', '§14; TTA; Sheet'), L('10a(2)', 'Pupils', 'TTA; Sheet'), L('10a(3)', 'Mouth, nose, ears', 'Sheet'),
  NA('10a(4)', 'Manage head injuries', 'Lane'), L('10b(1)', 'Neck: look for wounds', '§14; Sheet'), L('10b(2)', 'Feel the neck bones', 'Sheet'),
  L('10b(3)', 'Trachea', 'Sheet'), L('10b(4)', 'Neck veins', 'Sheet'), NA('10b(5)', 'Manage neck injuries', '§4h; Lane'),
  L('10c(1)', 'Chest: look and feel', '§14; Sheet'), L('10c(2)', 'Listen to both lungs', '§5a(1); Sheet'), L('10c(3)', 'Manage chest injuries', '§5b; TTA'),
  L('10d(1)', 'Abdomen', '§14; Sheet'), L('10d(2)', 'Pelvis', 'Sheet'), L('10d(3)', 'Genitals and perineum', 'Sheet'),
  NA('10d(4)', 'Manage abdomen, pelvis', '§6a(1); Lane'),
  L('10e(1)', 'Legs: look', '§14; Sheet'), L('10e(2)', 'Legs: feel', 'Sheet'), L('10e(3)', 'Legs: movement, feeling, pulse', 'Sheet'),
  NA('10e(4)', 'Legs: splint, tourniquet conversion', '§6g(2), §16; Lane'), NA('10e(5)', 'Manage leg injuries', 'Lane'),
  L('10f(1)', 'Arms: look', '§14; Sheet'), L('10f(2)', 'Arms: feel', 'Sheet'), L('10f(3)', 'Arms: movement, feeling, pulse', 'Sheet'),
  NA('10f(4)', 'Arms: splint, tourniquet conversion', '§6g(2), §16; Lane'), L('10f(5)', 'Manage arm injuries', '§13; Lane'),
  L('10g(1)', 'Back and buttocks: look', '§14; Sheet'), L('10g(2)', 'Back and buttocks: feel', 'Sheet'), L('10g(3)', 'Manage back injuries', '§5b; TTA'),
  L('10h', 'Exam total', 'Sheet'),
  L('11a', 'Prevent heat loss, load him', '§7; Sheet'), L('11b', 'Reassess', 'TTA; Sheet'),
  L('11c', 'AMPLE, baseline vitals, paperwork', 'Sheet; §18c, §19, §20a; TTA'), L('11d', 'Antibiotic', '§12; D14'),
  L('11e', 'Secure him to the litter', '§20b to d; TTA'), L('11f', 'Reassure and keep reassessing', '§18a; TTA; Lane section 2'),
  L('12a', 'Life threats treated in 7 minutes', 'Sheet; D38', true), L('12b', 'Both radial pulses, at 9f(2)', 'Sheet; D38', true),
  L('12c', 'Bleeding, airway, breathing, circulation, in order', 'Sheet; TTA; D38', true), L('12d', 'Tell the leader', 'Sheet; §18b', true),
  L('12e', '14 of 20 on the exam', 'Sheet', true), L('12f', 'Prepare to prevent hypothermia', 'Sheet; §7', true),
  L('12g', 'Finish in 30 minutes', 'Sheet; TTA', true), L('12h', 'Record the two times', 'Sheet', true),
];

// ---------- review sentences (SCORE 6.1, 6.2): code → [line, critical, sentence, source] ----------
const C = (line, text, source) => ({ line, critical: false, text, source });
const K = (line, text, source, textShock) => ({ line, critical: true, text, source, ...(textShock ? { textShock } : {}) }); // textShock: if he was in shock
export const CODES = {
  'TL1-12A-SEAL': K('12a', 'A chest wound was still open at 7 minutes; every open chest wound needs a seal right away.', 'Sheet; §5b'),
  'TL1-12A-7MIN': K('12a', 'Both wounds were sealed, but both his wrists had not been felt by the 7 minute mark, and that check is what stops the clock.', 'Sheet; D38'),
  'TL1-12A-NDC': K('12a', 'A check showed signs of tension and a correct needle was not in within 3 minutes; untreated tension can lead to shock and a stopped heart.', '§5a(1); M8; D38'),
  'TL1-12A-SHOCK': K('12a', 'Pressure built in his chest until he went into shock, and no check had caught it; repeat his breathing checks after sealing.', '§5a(1), §5b; D38'),
  'TL1-12A-HANDOFF': K('12a', 'You handed him off with tension still untreated; without a needle it can lead to shock and a stopped heart.', '§5a(1); D38'),
  'TL1-12A-LOST': K('12a', 'A chest seal was off or lifted when you handed him over; both wounds must stay covered.', '§5b'),
  'TL1-12B': K('12b', 'You did not feel both wrists after covering his chest wounds; a weak or missing pulse there is a sign of shock.', 'Sheet; §6b'),
  'TL1-12C-AIR': K('12c', 'You went to the airway or chest out of order; the sheet wants heavy bleeding first, then airway, then breathing.', 'Sheet; TTA'),
  'TL1-12C-MISSING': K('12c', 'You never swept for blood or never checked his airway; the sheet wants the whole sequence done, not only in order.', 'Sheet; TTA'),
  'TL1-12C-OPEN': K('12c', 'You started circulation care while a chest wound was still open; breathing comes before circulation.', 'Sheet; TTA; D38'),
  'TL1-12C-TENSION': K('12c', 'You found tension, then moved on to circulation before the needle; relieving his chest comes first.', 'D38; §5a'),
  'TL1-12D': K('12d', 'The leader never got your evacuation request, and he needs it to arrange the way out.', '§18b'),
  'TL1-12E': K('12e', 'You earned fewer than 14 of 20 exam points, and wounds you do not look for go untreated.', 'Sheet; §14'),
  'TL1-12F': K('12f', 'He was handed off without full protection from the cold; ground, wind and wet all take heat from him.', 'Sheet; §7'),
  'TL1-12G': K('12g', 'Handoff came after 30 minutes, the longest the sheet allows.', 'Sheet; TTA'),
  'TL1-12H': K('12h', 'No time was recorded, because both wrists were never felt after his chest wounds were covered.', 'Sheet'),
  'TL1-X-FLUID': K('9f(2)', 'You gave IV fluid; he needs none when he is not in shock.', '§6e(2), §6e(3); D2', 'You gave IV fluid; his shock came from trapped air, so the needle was the fix, and shock from bleeding is treated with blood.'),
  'TL1-X-NEEDLE': K('9e(5)', 'You put a needle in his chest with no sign of tension found; count, listen and read the oximeter first.', '§5a(1); D38'),
  'TL1-X-NEEDLE-SIDE': K('9e(5)', 'You put a needle in the right side of his chest or closer to the breastbone than the nipple line; both wounds are on his left.', '§5a(2)(4); D3'),

  'TL1-8A': C('8a', 'You moved before returning fire; under fire, that comes first.', 'CUF §1'),
  'TL1-8B': C('8b', 'You did not tell him to fight, move or treat himself; he may be able to help before you reach him.', 'CUF §2, §3'),
  'TL1-8C': C('8c', 'You moved up before security was set, with enemy still in the trench.', '§1; Sheet'),
  'TL1-8D': C('8d', 'You did not look over all four limbs; heavy limb bleeding is the one wound to stop under fire.', 'CUF §6'),
  'TL1-8E': C('8e', 'You started chest care in the open; get him to cover first.', 'CUF §3'),
  'TL1-9A': C('9a', 'You swept for blood without gloves; put them on when the situation allows.', 'TTA'),
  'TL1-9B-ASK': C('9b', 'You did not ask what was wrong; his answer gives his mental state and his main problem at once.', 'Sheet; §3d'),
  'TL1-9B-SHOCK': C('9b', 'You skipped the early shock check; his mental state and wrist pulse tell you early if he is losing too much blood.', '§3d; TTA'),
  'TL1-9C': C('9c', 'Part of the blood sweep was missed, and bleeding you do not feel for can go unseen.', 'TTA; §3a'),
  'TL1-9C-BACK': C('9c', 'You did not sweep his back, where the second bullet went in.', 'TTA; Lane'),
  'TL1-9D1': C('9d(1)', 'You did not check his airway; talking is a good sign, but look and listen too.', '§4a; Sheet'),
  'TL1-9D3': C('9d(3)', 'You did not let him choose his position; an awake casualty takes the one that best protects his airway.', '§4c'),
  'TL1-9E1': C('9e(1)', 'You did not look at both the front and back of his chest; armor and clothing hide wounds.', 'TTA'),
  'TL1-9E2-MISSED': C('9e(2)', 'One chest wound never got a working seal; each one needs its own.', '§5b'),
  'TL1-9E2-WIPE': C('9e(2)', 'You did not wipe the skin first, and a seal does not stick to blood and mud.', 'M8 chest seal 5'),
  'TL1-9E2-EDGE': C('9e(2)', 'The seal did not reach 2 inches past the wound all round, so air could get in at the edge.', 'M8 chest seal 7'),
  'TL1-9E2-BREATH': C('9e(2)', 'The seal went on as he breathed in; place it on the out-breath.', 'M8 chest seal 7'),
  'TL1-9E2-CHECK': C('9e(2)', 'You did not check that the seal stuck and worked through a breath, and a loose seal does nothing.', 'M8 chest seal 8, 9'),
  'TL1-9E3': C('9e(3)', 'You did not count, listen and use the oximeter; these first numbers are what later checks are compared with.', '§5c; TTA; Lane'),
  'TL1-9E4': C('9e(4)', 'You did not feel all the way round his chest; more wounds can hide at the armpits and back.', 'M8 chest seal 10'),
  'TL1-9E5-NONE': C('9e(5)', 'Tension built and no needle treated it.', '§5a(1), §5a(2)'),
  'TL1-9E5-BURP': C('9e(5)', 'You went to the needle without burping a seal; letting trapped air out at the seal is the first step.', '§5a(2)(1); M8 needle 3'),
  'TL1-9E5-CLEAN': C('9e(5)', 'You did not clean the needle site; Module 8 makes that a required step when antiseptic is on hand.', 'M8 needle 6'),
  'TL1-9E5-SITE': C('9e(5)', 'The needle was outside both correct sites or on the wrong side; use the 5th space at the front armpit line or the 2nd at the middle of the collarbone, on the injured side, never closer to the breastbone than the nipple line.', '§5a(2)(4); D3'),
  'TL1-9E5-UNIT': C('9e(5)', 'That needle was the wrong size or already used; use a new 14 or 10 gauge, 3.25 inch unit.', '§5a(2)(4), §5a(4)(1)'),
  'TL1-9E5-ANGLE': C('9e(5)', 'The needle did not go straight in, over the top of the lower rib and all the way to the hub, so it did not do its job.', '§5a(2)(4)'),
  'TL1-9E5-HOLD': C('9e(5)', 'You did not hold the needle for 5 to 10 seconds; the air needs that time to get out.', '§5a(2)(4)'),
  'TL1-9E5-CATH': C('9e(5)', 'The catheter came out with the needle; it should stay in.', '§5a(2)(4)'),
  'TL1-9E5-CHECK': C('9e(5)', 'You did not check whether the needle worked; if it did not, he needs a second one.', '§5a(3), §5a(4)'),
  'TL1-9E6': C('9e(6)', 'You did not help him into a position that makes breathing easier.', 'M8 chest seal 11'),
  'TL1-9F2-WRIST': C('9f(2)', 'Both wrists were not felt after his chest wounds were covered; a weak or missing pulse there is a sign of shock.', 'Sheet; §6b'),
  'TL1-9F2-LOCK': C('9f(2)', 'No saline lock went in; with a chest wound he may need blood or IV medication soon.', '§6c(1)'),
  'TL1-9F2-TXA': C('9f(2)', 'TXA was missed or given wrong; a chest wound like this calls for 2 g by slow IV or IO push, within 3 hours of injury.', '§6d'),
  'TL1-9H': C('9h', 'Line 3, 4 or 5 was wrong or missing: he is Urgent Surgical, one litter, with "None" or whole blood on Line 4, and only whole blood once he is in shock.', 'TTA; Lane; D38'),
  'TL1-9H-SHOCK': C('9h', 'He was in shock and you did not ask for whole blood on Line 4.', 'D2; D38'),
  'TL1-9I': C('9i', 'You did not recheck his breathing after the seals or after the needle; one good reading does not mean he stays that way.', 'TTA; §5a(4)(3), §5b'),
  'TL1-9J-ALLERGY': C('9j', 'You gave a medication before asking about allergies.', 'TTA'),
  'TL1-9J-PACK': C('9j', 'He did not get the full medication pack; a casualty who cannot fight gets it as well as ketamine.', '§11b'),
  'TL1-9J-KET': C('9j', 'Ketamine or esketamine was missed, repeated too soon, or given at a dose or route outside the guidelines.', '§11b'),
  'TL1-9J-SAFE': C('9j', 'You gave ketamine without recording his mental state first and taking his weapon; the drug can change his mental state.', '§11c(1), §11c(3); M15'),
  // SCORE 6.2: "Not checked: (the missed checks in this region)." followed by the reason.
  ...Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((r) => [`TL1-10${r.toUpperCase()}`, C(`10${r}`, 'Not checked: {missed}. The exam is where wounds nobody has found yet turn up.', 'Sheet; §14')])),
  'TL1-10F5': C('10f(5)', 'The forearm cut was left without a dressing.', '§13'),
  'TL1-11A': C('11a', "A warming step was missed or he was not on the litter; TCCC calls for early, strong steps to keep a casualty's heat in.", '§7a'),
  'TL1-11A-SKIN': C('11a', 'The heat source was on bare skin, which can burn him.', '§7d'),
  'TL1-11B': C('11b', 'You did not recheck breathing, seals, catheter and pulses after moving him; a move can undo your work.', 'TTA; Sheet'),
  'TL1-11C-AMPLE': C('11c', 'You did not finish his history: allergies, medications, past history, last food or drink, what happened.', 'Sheet'),
  'TL1-11C-VITALS': C('11c', 'You did not take a full set of baseline vitals, so the next medic cannot see a change.', 'Sheet; §19a'),
  'TL1-11C-CARD': C('11c', 'The casualty card was missing, not attached, or did not match what you did.', '§19, §20a'),
  'TL1-11C-MIST': C('11c', 'You did not give the MIST report: how he was hurt, the injuries, the signs, the treatment.', '§18c; TTA'),
  'TL1-11D': C('11d', 'He did not get the right antibiotic; every open combat wound needs one, however soon he leaves.', '§12a'),
  'TL1-11E': C('11e', 'Straps or loose ends were left undone; everything on him must be secured before he is moved.', '§20b to d'),
  'TL1-11F': C('11f', 'You did not talk to him and check his breathing once more before handoff; relief from a needle may not last.', '§18a; §5a(5)'),
};

// ---------- notes (SCORE 6.3): shown, never fail a line or the run ----------
const N = (text, source) => ({ text, source });
export const NOTES = {
  'TL1-N-OPEN': N('His signs allowed a needle, but the cause was a chest wound still open; the seal comes first.', 'D38; §5b'),
  'TL1-N-RIGHT': N('Both bullets went into his left side, so the next needle belonged there too; think about the other side only when the injury and what you find point to it.', '§5a(4)(1), §5a(4)(2)'),
  'TL1-N-EARLY': N('He was already better when that needle went in; recheck first, and remember SpO2 can take several minutes to come back.', '§5a(3)(3)'),
  'TL1-N-SHOCKLATE': N('Do the early shock check right after the sweep, before the airway.', '§3d; TTA'),
  'TL1-N-SITTING': N('He was sitting for the needle; lay him on his back or in the recovery position.', '§5a(2)(3)'),
  'TL1-N-IO': N('Try for a vein first when you can get one quickly.', '§6c'),
  'TL1-N-CEFT': N('He could swallow, so pills were enough; ceftriaxone is for when he cannot.', '§12b, §12c'),
  'TL1-N-PAIN': N('Breathing comes before pain medication when he is struggling to breathe.', 'Lane section 1'),
  'TL1-N-LEADER': N('Tell the leader when he changes, not only once.', '§18b'),
  'TL1-N-EXTRA': N('He did not need the tourniquet, collar or binder you put on.', 'CUF §6; §4h; §6a(1)'),
};
export const LANE_NOTES = [ // SCORE 6.4. `when`: shown only if that is true of the run
  { when: 'tension', text: 'Your seals were not the problem. Tension can build after a good seal, so the job is to keep checking (§5b).' },
  { when: 'tension', text: 'Either seal could be burped. Burping often helps. This casualty is built not to respond (D38).' },
  { when: 'hiss', text: 'You heard air, but the needle came out too soon or the catheter came with it. A hiss is a good sign; the recheck is what tells you it held (§5a(3), §5a(4)(3)).' },
  { text: 'The trachea and neck veins stayed normal the whole time. They are not on the list of signs, so do not wait for them (§5a(1); Lane 10b).' },
  { when: 'noShock', text: '"None" and whole blood were both right on Line 4. A chest wound like this often leads to a need for blood, so asking early is sound (§6d(1); D38).' },
  { when: 'paused', text: 'VITAL pauses the 7 minutes while you treat tension. A live evaluator may count it differently (D38).' },
  { when: 'ketamine', text: 'Here only his pain changes. The real drug can raise his pulse and blood pressure and change his mental state, which makes shock harder to judge. Watch his airway, breathing and circulation closely. Jerking eye movement (nystagmus) means he has had enough (§11b, §11c(4); M15).' },
  { when: 'slowPush', text: 'Ten seconds counts as a slow push here. For real, push TXA over about 1 minute, and IV or IO ketamine over 1 minute (§11b; M10).' },
  { when: 'exam', text: 'Here the exam goes over his uniform. For real, uncover each part and look at the skin (M17; D40).' },
  { text: 'Here his armor stays off. TCCC wants protective gear kept on him or with him when that can be done (§7b; D40).' },
  { text: 'The trench is wet. TCCC wants wet clothing replaced when you can. He has nothing dry here, so the lane does not grade it (§7c).' },
  { text: 'Table scenarios have an 85% minimum. This practice run is not scored that way (TC 8-800 2-49).' },
];
export const TEXT = {
  go: 'Practice GO', nogo: 'Practice NO-GO', aid: 'Training aid. Supplements hands-on training. Not a Table result.',
  missed: (n) => (n === 1 ? '1 step missed' : `${n} steps missed`),
  exam: (pts) => `${pts} of ${LIMITS.examOf}, ${LIMITS.examNeed} needed`,
  sameCause: 'Same cause.',
};
