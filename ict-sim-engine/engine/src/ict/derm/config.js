// ict/derm/config.js — 081-68W-0125 Treat a Patient With Dermatological Complaint, as a sick-call case.
// Sources: TE&O outline 081-68W-0125 (report date 27 Feb 2026, public release) for the measures and performance steps;
// MEDCOM Pam 40-7-21 (ADTMC) J-6 for athlete's foot (pp. 122-123) and J-9 for boils (pp. 128-129): red flags, treatment and advice.
// Patient lines, vital signs and findings are SIMULATED scenario values, not clinical thresholds.
// Two different patients (Sam, 2026-12-21, D26): CASES holds what each one says, shows and needs; CARE holds the words that
// belong to one protocol. A list item with `for` is offered only to patients on those protocols; one without is offered to all.
// Sam ruled (2026-12-18): recheck interval 15 minutes for these stable patients; SF 600 style practice entry.
// Sam ruled (2026-12-21, D25): allergies are checked before any medicine (Pam 40-7-21 p. 14 note 5) and a self-care patient is
// reviewed with the supervising NCO before disposition (Pam pp. 11-12, Minor-Care Protocol). Missing either is NO-GO.

export const VERSION = '0.5.0';

export const TASK = {
  id: '081-68W-0125', number: '081-68W-0125', verified: false, mos: ['68W'],
  title: 'Treat a Patient With Dermatological Complaint', short: 'Dermatological complaint',
  summary: 'A sick-call visit: assess a skin complaint, pick the ADTMC protocol, treat, decide where the patient goes and document it.',
  conditions: 'You are a 68W Combat Medic Specialist assigned to a Battalion Aid Station or Medical Treatment Facility in a garrison or operational environment. The patient requires a dermatological exam. You have access to MEDCOM Pam 40-7-21 (ADTMC), local SOPs, medications, IV fluids, Class VIII medical supplies, and electronic medical record documentation systems.',
  standards: 'Treat a patient with dermatological complaint IAW MEDCOM Pam 40-7-21 (ADTMC) and local SOPs. Focused examination is completed based on chief complaint. Appropriate ADTMC protocol is identified and applied. Treatment is provided based on assessment findings. Patient disposition is determined and return-to-duty instructions are provided. All care is properly documented in the electronic medical record.',
  cautions: ['Failure to identify signs of sepsis, respiratory distress, or gangrene may result in serious patient harm or death. Immediately notify medical provider of any critical findings.', 'Ensure proper infection control procedures when examining patients with dermatological complaints. Monitor for signs of respiratory distress and sepsis.'],
  refs: ['TE&O 081-68W-0125 Treat a Patient With Dermatological Complaint (27 Feb 2026)', 'MEDCOM Pam 40-7-21, Algorithm-Directed Troop Medical Care, J-6 (pp. 122-123), J-9 (pp. 128-129) and the screening and disposition rules (pp. 11-14)'],
  equipment: ['Exam gloves', 'Vital signs equipment', 'ADTMC (MEDCOM Pam 40-7-21)', 'SF 600 practice entry'],
  scopeIn: ["Athlete's foot (J-6): a self-care patient", 'Boils (J-9): a patient with a red flag'],
  scopeOut: ['The other J-protocols'],
};

export const MEASURES = [
  { id: 'M1', title: 'Performed focused assessment using the appropriate ADTMC protocol' },
  { id: 'M2', title: 'Provided dermatological focused treatment' },
  { id: 'M3', title: 'Identified patient disposition and return-to-duty instructions' },
  { id: 'M4', title: 'Completed documentation of the encounter' },
];
export const STEPS = MEASURES.map((m, i) => ({ id: `P${i + 1}`, title: ['Assess', 'Treat', 'Disposition', 'Document'][i], ref: `TE&O 081-68W-0125 step ${i + 1}` }));
export const OBJECTIVES = MEASURES.map((m, i) => ({ text: m.title, steps: [`P${i + 1}`] }));

// critical: true = the TE&O's "NO-GO if any step is failed". critical: false = context added around the steps, shown in
// the review but never fails a measure.
const E = (measure, critical, title, coach) => ({ measure, critical, title, coach });
export const ERRORS = {
  DERM_NO_GLOVES: E('M1', false, 'Gloves not put on', 'Put gloves on before you examine a skin complaint.'),
  DERM_NO_VITALS: E('M1', true, 'First vital signs not taken', 'Take a full set of vital signs at every visit. An abnormal one means Provider Now, and your recheck needs something to compare to.'), // D27
  DERM_NOT_ASKED: E('M1', true, 'A required question was not asked', 'Ask about medication, fever, pain and where it is.'),
  DERM_NOT_LOOKED: E('M1', true, 'Affected area not examined', 'Uncover the sore area and look at it.'),
  DERM_RED_FLAG_MISSED: E('M1', true, 'A red flag was not screened', 'Screen every red flag the protocol lists.'),
  DERM_ALLERGY_NOTED: E('M1', false, 'Allergies not asked', 'Ask every patient about allergies and record them. The provider needs to know.'), // no medicine given (D27)
  DERM_PROTOCOL: E('M1', true, 'Wrong ADTMC protocol', 'Match the protocol to the chief complaint and what you see.'),
  DERM_TREATMENT: E('M2', true, 'Wrong treatment', 'Give what the protocol allows. If there is a red flag, hold treatment and send the patient to a provider now.'),
  DERM_NO_ALLERGY: E('M2', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'),
  DERM_RELIEF: E('M2', true, 'Symptom relief and prevention advice incomplete or wrong', 'Give the advice the protocol lists, and nothing that could cause harm.'),
  DERM_NO_RECHECK: E('M2', true, 'Patient not rechecked', 'Recheck vital signs and symptoms.'),
  DERM_INTERVAL: E('M2', true, 'Wrong recheck interval', 'For this stable patient recheck every 15 minutes.'),
  DERM_INTERVAL_5: E('M2', false, 'Recheck set at 5 minutes', 'The task allows every 5 or 15 minutes. For a stable patient, this trainer teaches 15.'), // TE&O 2c allows 5 or 15 (D27)
  DERM_DISPOSITION: E('M3', true, 'Wrong disposition', 'Any red flag or abnormal vital sign means Provider Now. With none, minor care and return to duty.'),
  DERM_SENT_HIGHER: E('M3', false, 'Sent higher than the protocol calls for', 'You may always send a patient higher if something worries you. Here the protocol calls for self-care.'), // Pam p. 8 para 15b, p. 12 (D33, D34)
  DERM_NO_REVIEW: E('M3', true, 'Self-care patient not reviewed with the supervising NCO', 'Review a self-care patient with your supervising NCO before they leave.'),
  DERM_RTD: E('M3', true, 'Return-to-duty instructions or follow-up wrong or incomplete', 'Tell the patient to come back if the treatment does not work, symptoms get worse, or new symptoms appear. No activity limits.'),
  DERM_DOC_MISSING: E('M4', true, 'Documentation incomplete', 'Fill in every field.'),
  DERM_DOC_WRONG: E('M4', true, 'Documentation does not match the visit', 'Record what you found and what you actually did.'),
  // Evaluation order rules (decisions D24, D27), following TE&O steps 1 → 2 → 3 → 4. Order inside the assessment is free.
  // A red-flag patient may be held and referred as soon as the red flag is found.
  DERM_ORDER_TREAT: E('M2', true, 'Treated before the assessment was finished', 'Ask the required questions, pick the protocol, check its red flags and take vital signs before you treat.'),
  DERM_ORDER_DISPO: E('M3', true, 'Disposition decided too early', 'Treat first, then decide where the patient goes.'),
  DERM_ORDER_NOTE: E('M4', true, 'Note written before the disposition', 'Write the note after the disposition, so it records the whole visit.'),
  // Wrong picks that are noted for the learner and never fail a measure (Sam, 2026-12-18).
  DERM_IRRELEVANT: E('M1', false, 'Asked a question that does not help here', 'Keep your questions on the skin complaint and its red flags.'),
  DERM_WRONG_TOOL: E('M1', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this exam needs, where it belongs.'),
  DERM_WRONG_REMOVE: E('M1', false, 'Removed or asked to remove the wrong clothing', 'Expose only the area you need to examine.'),
};

// What the shared player (engine/caseplayer.js) needs from this task: which of the codes above it uses, and its own words.
export const CODES = { wrongTool: 'DERM_WRONG_TOOL', docMissing: 'DERM_DOC_MISSING', intervalNote: 'DERM_INTERVAL_5', summary: ['DERM_RED_FLAG_MISSED', 'DERM_TREATMENT'] };
export const COPY = { evalComplaint: 'a skin complaint', patientsNote: 'Two patients, two different skin complaints.', toolSteps: 'Gloves and the watch are used by tapping them.' };
// Tapping a covered part of the body asks to take that item off (a wrong one here is noted, never NO-GO).
export const TAP_REMOVES = { torso: 'top', thigh: 'shorts' };

// The Evaluation results show the learner's own order (engine/casekit.js, orderReview). step = the TE&O step each action belongs
// to. ORDER_CODES = the action an order error points at. Shown only: the order rules themselves are in logic.js.
export const ORDER = [
  { key: 'questions', step: 1, label: 'Asked every required question' },
  { key: 'protocol', step: 1, label: 'Picked a protocol' },
  { key: 'gloves', step: 1, label: 'Put gloves on' },
  { key: 'flags', step: 1, label: 'Checked every red flag' },
  { key: 'vitals', step: 1, label: 'Took the first vital signs' },
  { key: 'treatment', step: 2, label: 'Decided the treatment' },
  { key: 'recheck', step: 2, label: 'Rechecked the patient' },
  { key: 'disposition', step: 3, label: 'Decided the disposition' },
  { key: 'note', step: 4, label: 'Started the note' },
];
export const ORDER_CODES = { DERM_NO_GLOVES: 'gloves', DERM_NO_ALLERGY: { late: 'treatment' }, DERM_ORDER_TREAT: 'treatment', DERM_NO_RECHECK: 'recheck', DERM_ORDER_DISPO: 'disposition', DERM_ORDER_NOTE: 'note' };

// The opening question. Its reply is the case's complaint; the follow-ups appear after it. Never graded on its own.
export const OPENER = { id: 'opener', label: 'So what brings you in today?' };

// Questions the medic may ask, in the order an interview would offer them (order is not graded). need: 'M1' = required by TE&O step 1a note; 'M2' = required before medicine is given; 'flag' = a red flag of the patient's protocol; none = context only.
// The 'flag' questions are offered at the red-flag step, after the protocol; the rest at the first step. Off-topic ones at both.
// topic = the question's subject in a few words, for Instruction's "Still to do" line.
export const QUESTIONS = [
  { id: 'where', label: 'Where exactly is it?', need: 'M1', topic: 'where it is' },
  { id: 'howlong', label: 'How long has this been going on?' },
  { id: 'pain', label: 'Is it painful? Could it be sunburn?', need: 'M1', topic: 'pain or sunburn' },
  { id: 'boots', label: 'What are your feet like during the day?', for: ['J-6'] },
  { id: 'start', label: 'Do you remember anything starting it?', for: ['J-9'] },
  { id: 'fever', label: 'Have you had a fever?', need: 'M1', topic: 'fever' },
  { id: 'meds', label: 'Are you taking any medication?', need: 'M1', topic: 'medication' },
  { id: 'allergies', label: 'Do you have any allergies?', need: 'M2', topic: 'allergies' },
  { id: 'diabetes', label: 'Do you have diabetes?', need: 'flag', topic: 'diabetes', for: ['J-6'] },
  { id: 'immune', label: 'Any condition or medicine that weakens your immune system?', need: 'flag', topic: 'the immune system', for: ['J-6'] },
  { id: 'antibiotics', label: 'Have you been taking antibiotics for it?', need: 'flag', topic: 'antibiotics', for: ['J-9'] },
  { id: 'spread', label: 'Has it grown fast, over hours?', need: 'flag', topic: 'fast growth', for: ['J-9'] },
  { id: 'device', label: 'Do you have any medical device inside your body?', need: 'flag', topic: 'medical devices in the body', for: ['J-9'] },
  { id: 'ears', label: 'Any ringing in your ears?', wrong: true },
  { id: 'vision', label: 'Has your vision changed?', wrong: true },
  { id: 'teeth', label: 'When was your last dental exam?', wrong: true },
  { id: 'sleep', label: 'Do you snore at night?', wrong: true },
];

// ADTMC protocols exactly as listed in the TE&O.
export const PROTOCOLS = [
  'Unknown Cause of Skin Disorder/Complaint', 'Acne', 'Shaving Problem-Pseudofolliculitis Barbae (Ingrown Hairs)', 'Dandruff (Scaling of the Scalp)', 'Hair Loss',
  "Athlete's Foot (Tinea Pedis)", 'Jock Itch (Tinea Cruris)', 'Scaling, Depigmented Spots on Chest, Back, and Upper Arms (Tinea Versicolor)', 'Boils', 'Fever Blisters (Cold Sores)',
  'Skin Abrasion/Laceration', 'Suture Removal', 'Drug Rash, Contact Dermatitis', 'Burns/Sunburn', 'Friction Blisters on Feet',
  'Corns on Feet', 'Plantar Warts', 'Ingrown Toenail',
].map((t, i) => ({ v: `J-${i + 1}`, t: `J-${i + 1} ${t}` }));

// The pamphlet's own pages for J-1 to J-18 (pp. 112-147): each protocol has its instructions, then its algorithm on the next page.
// Shown by "View ADTMC Algorithm" (decisions D28). note = shown under the algorithm.
export const ADTMC_SOURCE = 'MEDCOM Pam 40-7-21, 13 November 2019';
const ADTMC_NOTES = { 'J-6': 'This chart covers lotion, ointment, powder and spray. For cream, see Instructions.', 'J-17': 'The pamphlet titles this page Cutaneous Warts.' };
export const ADTMC_PAGES = PROTOCOLS.map((p, i) => ({ ...p, note: ADTMC_NOTES[p.v],
  algorithm: { src: `assets/adtmc/j-${i + 1}-algorithm.webp`, page: 113 + 2 * i }, instructions: { src: `assets/adtmc/j-${i + 1}-instructions.webp`, page: 112 + 2 * i } }));

export const TREATMENTS = [
  { v: 'antifungal', t: 'Antifungal cream' },
  { v: 'steroid', t: 'Steroid cream' },
  { v: 'antibiotic', t: 'Antibiotic by mouth' },
  { v: 'compress', t: 'Warm, moist compress' },
  { v: 'refer', t: 'Hold treatment: a red flag is present' },
];
export const SIGS = [
  { v: 'once', t: 'One time only' },
  { v: 'bid7', t: 'Twice a day for one week' },
  { v: 'qid30', t: 'Four times a day for one month' },
  { v: 'q4h', t: '20 minutes, every four hours' },
];
export const RELIEF = [
  { v: 'dry', t: 'Keep feet clean and dry', ok: true, for: ['J-6'] },
  { v: 'socks', t: 'Change socks regularly', ok: true, for: ['J-6'] },
  { v: 'shoes', t: 'Wear ventilated shoes and alternate pairs', ok: true, for: ['J-6'] },
  { v: 'powder', t: 'Use antifungal powder daily', ok: true, for: ['J-6'] },
  { v: 'public', t: 'Protect feet in public places', ok: true, for: ['J-6'] },
  { v: 'noshare', t: 'Do not share shoes', ok: true, for: ['J-6'] },
  { v: 'wrap', t: 'Wrap the feet airtight overnight', ok: false, for: ['J-6'] },
  { v: 'share', t: 'Borrow a buddy’s shower shoes', ok: false, for: ['J-6'] },
  { v: 'leave', t: 'Leave it alone: draining is done in the clinic', ok: true, for: ['J-9'] },
  { v: 'squeeze', t: 'Squeeze it to drain it', ok: false, for: ['J-9'] },
  { v: 'leftover', t: 'Take leftover antibiotics', ok: false, for: ['J-9'] },
];
export const DISPOSITIONS = [
  { v: 'rtd', t: 'Self-care and return to duty' },
  { v: 'provider', t: 'Provider Now' },
  { v: 'evac', t: 'Evacuate without telling a provider' },
];
// Who reviews a self-care patient with the medic before they leave (D25). Shown only when self-care is chosen.
export const REVIEWS = [
  { v: 'leader', t: 'The patient’s squad leader' },
  { v: 'nco', t: 'Supervising NCO' },
  { v: 'none', t: 'No review needed' },
];
export const RETURN_IF = [
  { v: 'noresponse', t: 'Come back if the medicine is not working', ok: true },
  { v: 'worse', t: 'Come back if symptoms get worse', ok: true },
  { v: 'new', t: 'Come back if new symptoms appear', ok: true },
  { v: 'never', t: 'No need to come back', ok: false },
];
export const ACTIVITY = [
  { v: 'none', t: 'No activity changes' },
  { v: 'noboots', t: 'No boots for 72 hours' },
  { v: 'quarters', t: 'Quarters for 24 hours' },
];
// allowed = not the case's answer, but the TE&O permits it: noted, never failed (D27).
export const INTERVALS = [{ v: '5', t: 'Every 5 minutes', allowed: true }, { v: '15', t: 'Every 15 minutes' }, { v: '60', t: 'Every hour' }, { v: 'none', t: 'No need to recheck' }];
// What the medic can ask while rechecking; only 'now' is the symptom check (its reply is the case's `now`). The other two
// have nothing to do with a skin complaint or how the patient feels, so calling them wrong is always fair (D26).
export const RECHECK_ASKS = [
  { id: 'quarters', label: 'Are you left-handed?', wrong: true, answer: 'No, right-handed.' },
  { id: 'now', label: 'How does it feel now? Any new symptoms?' },
  { id: 'weekend', label: 'Do you wear glasses?', wrong: true, answer: 'Just for reading.' },
];

// Chief complaints offered in the note.
export const COMPLAINTS = [
  { v: 'rash', t: 'Rash on the arms' },
  { v: 'feet', t: 'Itchy, peeling feet' },
  { v: 'lump', t: 'Sore lump on the knee' },
  { v: 'blister', t: 'Friction blisters' },
];
// by = the question that uncovers the finding; askOnly = looking does not show it.
export const FINDINGS = [
  { v: 'peeling', t: 'Peeling, cracked skin between the toes', for: ['J-6'] },
  { v: 'redness', t: 'Mild redness', for: ['J-6'] },
  { v: 'ulcer', t: 'Ulcer or bad odor', for: ['J-6'] },
  { v: 'noulcer', t: 'No ulcer, no bad odor', for: ['J-6'] },
  { v: 'diabetes', t: 'Diabetic', by: 'diabetes', askOnly: true, for: ['J-6'] },
  { v: 'lump', t: 'Firm, red, tender lump', for: ['J-9'] },
  { v: 'joint', t: 'Over a joint', by: 'where', for: ['J-9'] },
  { v: 'eschar', t: 'Black center or red streaks', for: ['J-9'] },
  { v: 'noeschar', t: 'No black center, no red streaks', for: ['J-9'] },
  { v: 'allergy', t: 'Allergic to penicillin', by: 'allergies', askOnly: true, for: ['J-9'] },
  { v: 'fever', t: 'Fever' },
];

// The words that belong to one protocol. coach replaces the general ERRORS wording for a patient on it.
export const CARE = {
  'J-6': {
    lookHow: 'Ask about the J-6 red flags, then take off only what you need and tap a foot to look closely.',
    tap: 'Tap a bare foot on the patient to look closely.',
    covered: { why: 'The foot is still covered.', right: 'Take off the boots and socks first.' },
    remove: { why: 'You do not need that off for a foot complaint.', right: 'Take off the boots, then the socks.' },
    flagAsks: 'Ask about diabetes and the immune system.',
    flagWhy: 'This patient has a J-6 red flag.',
    relief: 'Clean and dry, fresh socks, ventilated shoes, antifungal powder, covered feet in public, no shared shoes.',
    order: 'Finish the assessment (questions, protocol, red flags, vital signs), treat, recheck, decide the disposition, then write the note.',
    means: {
      ask: 'An itchy, peeling rash between the toes. No fever, no medication and no allergies to work around.',
      protocol: 'J-6 is Athlete’s Foot. Its page tells you which red flags to look for and what you may give.',
      gloves: 'Your hands are covered. You can examine the feet now.',
      look: 'No diabetes, no weak immune system, no ulcer, no bad odor. No red flag so far, so self-care is still possible.',
      vitals: 'All four are normal. With no red flag either, this is a self-care patient.',
      treat: 'The cream treats the fungus. The advice keeps it from coming back.',
      recheck: 'Vital signs are still normal and nothing new has come up, so you can decide the disposition.',
      disposition: 'Self-care, reviewed with your NCO, with clear reasons to come back. J-6 needs no activity changes.',
      note: 'The note matches the visit. Whoever reads it next knows what you found, gave and decided.',
    },
    coach: {
      DERM_NOT_LOOKED: 'Take the boot and sock off and look at the foot.',
      DERM_RED_FLAG_MISSED: 'J-6 red flags: diabetes, a weakened immune system, and significant erosions, ulcers or bad odor.',
      DERM_TREATMENT: 'J-6: antifungal cream twice a day for one week, unless a red flag sends the patient to a provider now.',
      DERM_RELIEF: 'Keep feet clean and dry, change socks, wear ventilated shoes and alternate them, use antifungal powder daily, protect feet in public places, do not share shoes.',
      DERM_DISPOSITION: "A J-6 red flag means Provider Now. With none, athlete's foot is self-care and return to duty. A provider is always told before anyone is evacuated.",
      DERM_SENT_HIGHER: 'No red flag and normal vital signs: J-6 calls for self-care and return to duty. On the job you may always send a patient higher if something worries you (ADTMC p. 12).',
    },
  },
  'J-9': {
    lookHow: 'Ask about the J-9 red flags, then take off only what you need and tap the sore knee to look closely.',
    tap: 'Tap the bare knee on the patient to look closely.',
    recheckHow: 'The provider is told right away. While you wait, recheck the patient and set how often.',
    covered: { why: 'The knee is still covered.', right: 'Take off the dressing first.' },
    remove: { why: 'You do not need that off for a knee complaint.', right: 'Take off the dressing.' },
    flagAsks: 'Ask about antibiotics, fast growth and medical devices inside the body.',
    flagWhy: 'The boil is over a joint. That is a J-9 red flag.',
    relief: 'Leave it alone. A boil is drained in the clinic.',
    order: 'Pick the protocol and find the red flag. Then hold treatment and send for the provider right away, finish the questions and vital signs, recheck while you wait, and write the note last.',
    whyBy: { treat: 'With a red flag the provider decides the treatment, not you. Holding is the right action, not a missing one.' },
    means: {
      ask: 'A sore lump on the front of the knee, and a penicillin allergy the provider must know about.',
      protocol: 'J-9 is Boils. Its page tells you which red flags to look for and what you may give.',
      gloves: 'Your hands are covered. You can examine the knee now.',
      look: 'The boil is over a joint. That is a J-9 red flag, so this patient sees a provider now.',
      vitals: 'All four are normal, but normal vital signs do not cancel a red flag.',
      treat: 'Treatment is held because of the red flag. The provider decides what happens next.',
      recheck: 'No change. You now have a second set of vital signs to give the provider.',
      disposition: 'Provider Now. The red flag decides this, not how well the patient looks.',
      note: 'The note matches the visit. The provider can see the red flag, the allergy and what you did.',
    },
    coach: {
      DERM_NOT_LOOKED: 'Take the dressing off and look at the knee.',
      DERM_RED_FLAG_MISSED: 'J-9 red flags: over a joint, over the tailbone or on the palm; a black center; getting worse on antibiotics; fever or other body-wide signs (SIRS). Fast growth, spreading skin infection or a medical device inside the body also mean Provider Now.',
      DERM_TREATMENT: 'J-9 minor care is a warm, moist compress for 20 minutes every four hours. With a red flag, hold treatment and get a provider now. Set up for incision and drainage if the provider asks.',
      DERM_RELIEF: 'Tell the patient to leave the boil alone. Draining is done in the clinic by trained staff.',
      DERM_DISPOSITION: 'A boil over a joint is a J-9 red flag: Provider Now, even when the vital signs are normal.',
      DERM_NO_VITALS: 'Take a full set of vital signs. They screen for fever and other body-wide signs (SIRS), which mean Provider Now, and your recheck needs something to compare to.',
      DERM_ORDER_TREAT: 'Pick the protocol and find a red flag first. Then you can hold treatment right away. Any other treatment needs the required questions and vital signs first.',
      DERM_ORDER_DISPO: 'Find the red flag first. Then send the patient to the provider right away.',
    },
  },
};

// redFlag = the finding that sends the patient to a provider (none for a self-care patient).
// expose = what comes off, in order; site = the part to examine and treat, siteName = its words in a sentence.
// readings = [first, recheck] for each vital-sign item: a little different but still normal, as real repeat readings are.
// vitalsNote = the note's choices for the first set of vital signs; 'base' is the right one, and must match readings.
// scene = how the 3D patient looks. Both patients are stable, so Sam's 15-minute recheck applies to both (D23).
export const CASES = [
  { id: 'A', label: 'Patient A', protocol: 'J-6', treatment: 'antifungal', sig: 'bid7', interval: '15', disposition: 'rtd',
    complaint: '“My feet itch and the skin between my toes is peeling.”', noteComplaint: 'feet',
    look: 'Peeling, cracked skin with mild redness between the toes. No ulcer, no bad odor.', findings: ['peeling', 'redness', 'noulcer'],
    expose: ['boots', 'socks'], site: 'foot', siteName: 'the feet', now: 'Still itchy. No new symptoms.',
    answers: { ears: 'No. Why?', vision: 'No, I see fine.', teeth: 'A few months ago, I think.', sleep: 'Not that I know of.',
      howlong: 'About a week.', where: 'Between my toes, both feet.', pain: 'No, it just itches and burns a little. Not sunburn.',
      fever: 'No fever.', meds: 'No, nothing.', allergies: 'None that I know of.', diabetes: 'No.', immune: 'No.', boots: 'Boots all day, socks usually damp.' },
    readings: { cuff: ['BP 118/76', 'BP 118/78'], spo2: ['HR 72, SpO2 99%', 'HR 76, SpO2 98%'], thermo: ['Temp 98.4 °F', 'Temp 98.6 °F'], watch: ['RR 14', 'RR 16'] },
    vitalsNote: [{ v: 'high', t: 'BP 138/86, HR 72, RR 14, SpO2 99%, 98.4 °F' }, { v: 'base', t: 'BP 118/76, HR 72, RR 14, SpO2 99%, 98.4 °F' }, { v: 'hot', t: 'BP 118/76, HR 92, RR 14, SpO2 99%, 100.8 °F' }],
    scene: { site: 'foot', look: 'a' } },
  { id: 'B', label: 'Patient B', protocol: 'J-9', treatment: 'refer', sig: '', interval: '15', disposition: 'provider',
    complaint: '“I’ve got a sore, red lump and it isn’t going away.”', noteComplaint: 'lump',
    look: 'A firm, red, tender lump over the left kneecap, about 2 cm across. Nothing draining, no black center, no red streaks.', findings: ['lump', 'joint', 'noeschar', 'allergy'], redFlag: 'joint',
    expose: ['dressing'], site: 'knee', siteName: 'the lump on the knee', now: 'Still sore, about the same. No new symptoms.',
    answers: { ears: 'No, nothing like that.', vision: 'No, it’s fine.', teeth: 'Last spring.', sleep: 'My roommate says no.',
      howlong: 'Three days, maybe four.', where: 'Right on the front of my left knee. I put a dressing over it.', pain: 'Yeah, it’s sore. Maybe a 3 out of 10. It’s not sunburn.',
      fever: 'No. No chills either.', meds: 'I’m not on anything.', allergies: 'Penicillin. I broke out in hives.', start: 'Not really. I was kneeling a lot at the range.',
      antibiotics: 'No, I haven’t taken anything.', spread: 'No, it came up slowly.', device: 'No, nothing like that.' },
    readings: { cuff: ['BP 116/74', 'BP 118/76'], spo2: ['HR 80, SpO2 98%', 'HR 78, SpO2 99%'], thermo: ['Temp 98.8 °F', 'Temp 98.9 °F'], watch: ['RR 16', 'RR 15'] },
    vitalsNote: [{ v: 'base', t: 'BP 116/74, HR 80, RR 16, SpO2 98%, 98.8 °F' }, { v: 'hot', t: 'BP 116/74, HR 98, RR 16, SpO2 98%, 101.2 °F' }, { v: 'high', t: 'BP 136/84, HR 80, RR 16, SpO2 98%, 98.8 °F' }],
    scene: { site: 'knee', look: 'b' } },
];
// Added to every patient's vital-signs choices, for a learner who did not take a full first set.
export const VITALS_NONE = { v: 'none', t: 'Not taken, or not a full set' };

// The instrument tray. parts = where on the patient the item belongs ([] = anywhere); site = it belongs on the area being
// treated, which differs by patient; vital = it gives a reading (the values are the case's `readings`);
// coach = Instruction-only words after the sign, for an item whose use is not obvious from its name.
// margin = px around that part that still count as it, for a small part resting on a big one (a hand on the thigh).
// self = used by the medic, not placed on the patient: tapping it in the tray uses it (gloves go on, the watch times breaths).
export const TOOLS = [
  { id: 'shears', label: 'Shears' },
  { id: 'gloves', label: 'Exam gloves', parts: [], self: true },
  { id: 'tourniquet', label: 'Tourniquet' },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], margin: 16, where: 'a finger', vital: true, sign: 'Pulse and oxygen' },
  { id: 'antibiotic', label: 'Antibiotic pills', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: true, sign: 'Blood pressure' },
  { id: 'antifungal', label: 'Antifungal cream', treat: true, site: true },
  { id: 'needle', label: 'Chest needle' },
  { id: 'thermo', label: 'Thermometer', parts: ['head'], where: 'the mouth', vital: true, sign: 'Temperature' },
  { id: 'compress', label: 'Warm compress', treat: true, site: true },
  { id: 'steroid', label: 'Steroid cream', treat: true, site: true },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: true, sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
];
export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
// Which of these is right to take off is the case's `expose`.
export const REMOVALS = [
  { id: 'top', label: 'PT shirt' },
  { id: 'boots', label: 'Boots' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'dressing', label: 'Dressing', for: ['J-9'] },
  { id: 'socks', label: 'Socks' },
];

// Evaluation (decisions D24): after the brief, one list of actions, shown in alphabetical order so the list does not
// teach the sequence. Each opens its own screen; the learner returns to the list and picks the next. Any order, any
// number of times; the order rules in logic.js grade the sequence. 'talk' and 'examine' are Evaluation-only screens.
export const ACTIONS = [
  { id: 'talk', label: 'Talk to the patient' },
  { id: 'protocol', label: 'Look up the ADTMC protocol' },
  { id: 'examine', label: 'Examine the patient' },
  { id: 'vitals', label: 'Take vital signs' },
  { id: 'treat', label: 'Give treatment' },
  { id: 'recheck', label: 'Recheck the patient' },
  { id: 'disposition', label: 'Decide disposition' },
  { id: 'note', label: 'Write the note' },
];

// Instruction walks these in this order (decisions D24). stage = which of the four TE&O measures (0-3) the step belongs to.
// The order follows TE&O step 1: name the protocol from the chief complaint (1a), then apply it: screen its red flags
// and examine (1b). why = shown in Instruction until the step is right, then CARE.means says what was learned (CARE.whyBy
// replaces why for one protocol). The red-flag questions (need: 'flag') are asked at the 'look' step, the others at 'ask'.
export const FLOW = [
  { id: 'ask', stage: 0, title: 'Ask about the complaint', how: 'Start with what brings them in. Then ask where it is, whether it hurts (not sunburn), about fever, medication and allergies.',
    why: 'The complaint tells you which protocol to open. Medication and allergies decide what is safe to give (ADTMC p. 14).' },
  { id: 'protocol', stage: 0, title: 'Pick the protocol', how: 'Name the ADTMC protocol that matches the chief complaint. You can look them up with View ADTMC Algorithm.',
    why: 'Each protocol has its own red flags and its own treatment. The wrong page means you check for the wrong things.' },
  { id: 'gloves', stage: 0, title: 'Glove up', how: 'Infection control before you touch the patient. Click Exam gloves in the tray.',
    why: 'The task calls for infection control with every skin complaint. Gloves protect you and the patient.' },
  { id: 'look', stage: 0, title: 'Check for red flags', how: 'Ask about the red flags, then uncover the area and look closely.', // CARE.lookHow is shown instead
    why: 'One red flag means the patient sees a provider now, not self-care (ADTMC p. 14).' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.',
    why: 'An abnormal vital sign also means Provider Now (ADTMC p. 14), and this first set is what you compare the recheck to.' },
  { id: 'treat', stage: 1, title: 'Treat', how: 'Give what the protocol allows for this patient: the treatment, how often, and the advice. If there is a red flag, hold treatment.',
    why: 'The protocol sets what a medic may give and how often. Anything else needs a provider.' },
  { id: 'recheck', stage: 1, title: 'Recheck', how: 'Take the vital signs again, ask about symptoms, and set how often you will recheck.',
    why: 'A patient can change while you are with them. A second set next to the first shows it.' },
  { id: 'disposition', stage: 2, title: 'Decide where they go', how: 'Choose the disposition. If they return to duty, review them with your supervising NCO first, then give return instructions and any activity changes.',
    why: 'A red flag or abnormal vital sign means Provider Now. With neither, it is self-care, and your NCO reviews it before they leave (ADTMC pp. 11-12).' },
  { id: 'note', stage: 3, title: 'Write the note', how: 'Record what you found and what you did. Fill in every field, then submit the entry.',
    why: 'The next medic or provider knows only what you wrote. Record what happened, not what you meant to do.' },
];
