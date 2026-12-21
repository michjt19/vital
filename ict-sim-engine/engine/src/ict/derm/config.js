// ict/derm/config.js — 081-68W-0125 Treat a Patient With Dermatological Complaint, as a sick-call case.
// Sources: TE&O outline 081-68W-0125 (report date 27 Feb 2026, public release) for the measures and performance steps;
// MEDCOM Pam 40-7-21 (ADTMC) J-6 for athlete's foot: red flags, treatment, prevention and return advice.
// Patient lines, vital signs and findings are SIMULATED scenario values, not clinical thresholds.
// Sam ruled (2026-12-18): recheck interval 15 minutes for these stable patients; SF 600 style practice entry.
// Sam ruled (2026-12-21, D25): allergies are checked before any medicine (Pam 40-7-21 p. 14 note 5) and a self-care patient is
// reviewed with the supervising NCO before disposition (Pam pp. 11-12, Minor-Care Protocol). Missing either is NO-GO.

export const VERSION = '0.3.0';

export const TASK = {
  id: '081-68W-0125', number: '081-68W-0125', verified: false, mos: ['68W'],
  title: 'Treat a Patient With Dermatological Complaint', short: 'Dermatological complaint',
  summary: 'A sick-call visit: assess a skin complaint, pick the ADTMC protocol, treat, decide where the patient goes and document it.',
  conditions: 'You are a 68W Combat Medic Specialist assigned to a Battalion Aid Station or Medical Treatment Facility in a garrison or operational environment. The patient requires a dermatological exam. You have access to MEDCOM Pam 40-7-21 (ADTMC), local SOPs, medications, IV fluids, Class VIII medical supplies, and electronic medical record documentation systems.',
  standards: 'Treat a patient with dermatological complaint IAW MEDCOM Pam 40-7-21 (ADTMC) and local SOPs. Focused examination is completed based on chief complaint. Appropriate ADTMC protocol is identified and applied. Treatment is provided based on assessment findings. Patient disposition is determined and return-to-duty instructions are provided. All care is properly documented in the electronic medical record.',
  cautions: ['Failure to identify signs of sepsis, respiratory distress, or gangrene may result in serious patient harm or death. Immediately notify medical provider of any critical findings.', 'Ensure proper infection control procedures when examining patients with dermatological complaints. Monitor for signs of respiratory distress and sepsis.'],
  refs: ['TE&O 081-68W-0125 Treat a Patient With Dermatological Complaint (27 Feb 2026)', 'MEDCOM Pam 40-7-21, Algorithm-Directed Troop Medical Care, J-6 and the screening and disposition rules (pp. 11-14)'],
  equipment: ['Exam gloves', 'Vital signs equipment', 'ADTMC (MEDCOM Pam 40-7-21)', 'SF 600 practice entry'],
  scopeIn: ["Athlete's foot (J-6): one self-care patient and one with a red flag"],
  scopeOut: ['The other J-protocols (not built yet)'],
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
  DERM_NO_VITALS: E('M1', false, 'No baseline vital signs', 'Take a set of vital signs so your recheck has something to compare to.'),
  DERM_NOT_ASKED: E('M1', true, 'A required question was not asked', 'Ask about medication, fever, pain and where it is.'),
  DERM_NOT_LOOKED: E('M1', true, 'Affected area not examined', 'Take the boot and sock off and look at the foot.'),
  DERM_RED_FLAG_MISSED: E('M1', true, 'A J-6 red flag was not screened', 'J-6 red flags: diabetes, a weakened immune system, and significant erosions, ulcers or bad odor.'),
  DERM_PROTOCOL: E('M1', true, 'Wrong ADTMC protocol', 'Match the protocol to the chief complaint and what you see.'),
  DERM_TREATMENT: E('M2', true, 'Wrong treatment', 'J-6: antifungal cream twice a day for one week, unless a red flag sends the patient to a provider now.'),
  DERM_NO_ALLERGY: E('M2', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'),
  DERM_RELIEF: E('M2', true, 'Symptom relief and prevention advice incomplete or wrong', 'Keep feet clean and dry, change socks, wear ventilated shoes and alternate them, use antifungal powder daily, protect feet in public places, do not share shoes.'),
  DERM_NO_RECHECK: E('M2', true, 'Patient not rechecked', 'Recheck vital signs and symptoms.'),
  DERM_INTERVAL: E('M2', true, 'Wrong recheck interval', 'For this stable patient recheck every 15 minutes.'),
  DERM_DISPOSITION: E('M3', true, 'Wrong disposition', "A J-6 red flag means Provider Now. With none, athlete's foot is self-care and return to duty."),
  DERM_NO_REVIEW: E('M3', true, 'Self-care patient not reviewed with the supervising NCO', 'Review a self-care patient with your supervising NCO before they leave.'),
  DERM_RTD: E('M3', true, 'Return-to-duty instructions or follow-up wrong or incomplete', 'Tell the patient to come back if the cream does not work, symptoms get worse, or new symptoms appear. No activity limits.'),
  DERM_DOC_MISSING: E('M4', true, 'Documentation incomplete', 'Fill in every field.'),
  DERM_DOC_WRONG: E('M4', true, 'Documentation does not match the visit', 'Record what you found and what you actually did.'),
  // Evaluation order rules (decisions D24), following TE&O steps 1 → 2 → 3 → 4. Order inside the assessment is free.
  DERM_ORDER_TREAT: E('M2', true, 'Treated before the assessment was finished', 'Pick the protocol and check the J-6 red flags before you treat.'),
  DERM_ORDER_DISPO: E('M3', true, 'Disposition decided before treatment', 'Treat first, then decide where the patient goes.'),
  DERM_ORDER_NOTE: E('M4', true, 'Note written before the disposition', 'Write the note after the disposition, so it records the whole visit.'),
  // Wrong picks that are noted for the learner and never fail a measure (Sam, 2026-12-18).
  DERM_IRRELEVANT: E('M1', false, 'Asked a question that does not help here', 'Keep your questions on the skin complaint and its red flags.'),
  DERM_WRONG_TOOL: E('M1', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this exam needs, where it belongs.'),
  DERM_WRONG_REMOVE: E('M1', false, 'Removed or asked to remove the wrong clothing', 'Expose only the area you need to examine.'),
};

// The opening question. Its reply is the case's complaint; the follow-ups appear after it. Never graded on its own.
export const OPENER = { id: 'opener', label: 'So what brings you in today?' };

// Questions the medic may ask, in the order an interview would offer them (order is not graded). need: 'M1' = required by TE&O step 1a note; 'M2' = required before medicine is given; 'flag' = J-6 red flag; none = context only.
// The 'flag' questions are offered at the red-flag step, after the protocol; the rest at the first step. Off-topic ones at both.
export const QUESTIONS = [
  { id: 'where', label: 'Where exactly is it?', need: 'M1' },
  { id: 'howlong', label: 'How long has this been going on?' },
  { id: 'pain', label: 'Is it painful? Could it be sunburn?', need: 'M1' },
  { id: 'boots', label: 'What are your feet like during the day?' },
  { id: 'fever', label: 'Have you had a fever?', need: 'M1' },
  { id: 'meds', label: 'Are you taking any medication?', need: 'M1' },
  { id: 'allergies', label: 'Do you have any allergies?', need: 'M2' },
  { id: 'diabetes', label: 'Do you have diabetes?', need: 'flag' },
  { id: 'immune', label: 'Any condition or medicine that weakens your immune system?', need: 'flag' },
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

export const TREATMENTS = [
  { v: 'antifungal', t: 'Antifungal cream' },
  { v: 'steroid', t: 'Steroid cream' },
  { v: 'antibiotic', t: 'Antibiotic by mouth' },
  { v: 'refer', t: 'No medicine: a red flag is present' },
];
export const SIGS = [
  { v: 'once', t: 'One time only' },
  { v: 'bid7', t: 'Twice a day for one week' },
  { v: 'qid30', t: 'Four times a day for one month' },
];
export const RELIEF = [
  { v: 'dry', t: 'Keep feet clean and dry', ok: true },
  { v: 'socks', t: 'Change socks regularly', ok: true },
  { v: 'shoes', t: 'Wear ventilated shoes and alternate pairs', ok: true },
  { v: 'powder', t: 'Use antifungal powder daily', ok: true },
  { v: 'public', t: 'Protect feet in public places', ok: true },
  { v: 'noshare', t: 'Do not share shoes', ok: true },
  { v: 'wrap', t: 'Wrap the feet airtight overnight', ok: false },
  { v: 'share', t: 'Borrow a buddy’s shower shoes', ok: false },
];
export const DISPOSITIONS = [
  { v: 'rtd', t: 'Self-care and return to duty' },
  { v: 'provider', t: 'Provider Now' },
  { v: 'evac', t: 'Evacuate to higher care' },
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
export const INTERVALS = [{ v: '5', t: 'Every 5 minutes' }, { v: '15', t: 'Every 15 minutes' }, { v: '60', t: 'Every hour' }, { v: 'none', t: 'No need to recheck' }];
// What the medic can ask while rechecking; only 'now' is the symptom check.
// The two distractor questions are draft wording (2026-12-19), pending SME review.
export const RECHECK_ASKS = [
  { id: 'quarters', label: 'Have you had any headaches lately?', wrong: true, answer: 'No, not really.' },
  { id: 'now', label: 'How do your feet feel now? Any new symptoms?', answer: 'Still itchy. No new symptoms.' },
  { id: 'weekend', label: 'How has your appetite been?', wrong: true, answer: 'Normal, I guess.' },
];

export const FINDINGS = [
  { v: 'peeling', t: 'Peeling, cracked skin between the toes' },
  { v: 'redness', t: 'Mild redness' },
  { v: 'ulcer', t: 'Ulcer or bad odor' },
  { v: 'noulcer', t: 'No ulcer, no bad odor' },
  { v: 'diabetes', t: 'Diabetic' },
  { v: 'fever', t: 'Fever' },
];

const COMMON = {
  complaint: '“My feet itch and the skin between my toes is peeling.”',
  vitals: 'HR 72 · BP 118/76 · RR 14 · SpO2 99% · Temp 98.4 °F (simulated)',
  recheck: 'Stable: vital signs still normal, still itching, no new symptoms.',
  look: 'Peeling, cracked skin with mild redness between the toes. No ulcer, no bad odor.',
  protocol: 'J-6',
  findings: ['peeling', 'redness', 'noulcer'],
};
const ANSWERS = {
  ears: 'No. Why?', vision: 'No, I see fine.', teeth: 'A few months ago, I think.', sleep: 'Not that I know of.',
  howlong: 'About a week.', where: 'Between my toes, both feet.', pain: 'No, it just itches and burns a little. Not sunburn.',
  fever: 'No fever.', meds: 'No, nothing.', allergies: 'None that I know of.', diabetes: 'No.', immune: 'No.', boots: 'Boots all day, socks usually damp.',
};
export const CASES = [
  { id: 'A', label: 'Patient A', ...COMMON, answers: ANSWERS, treatment: 'antifungal', disposition: 'rtd' },
  { id: 'B', label: 'Patient B', ...COMMON, answers: { ...ANSWERS, diabetes: 'Yes. I’m diabetic.' }, treatment: 'refer', disposition: 'provider', findings: [...COMMON.findings, 'diabetes'] },
];

// The instrument tray. parts = where on the patient the item belongs ([] = anywhere); vital = reading it gives;
// recheck = its reading at the recheck, a little different but still normal, as real repeat readings are;
// coach = Instruction-only words after the sign, for an item whose use is not obvious from its name.
// self = used by the medic, not placed on the patient: tapping it in the tray uses it (gloves go on, the watch times breaths).
export const TOOLS = [
  { id: 'shears', label: 'Shears' },
  { id: 'gloves', label: 'Exam gloves', parts: [], self: true },
  { id: 'tourniquet', label: 'Tourniquet' },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], where: 'a finger', vital: 'HR 72, SpO2 99%', recheck: 'HR 76, SpO2 98%', sign: 'Pulse and oxygen' },
  { id: 'antibiotic', label: 'Antibiotic pills', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: 'BP 118/76', recheck: 'BP 122/78', sign: 'Blood pressure' },
  { id: 'antifungal', label: 'Antifungal cream', treat: true, parts: ['foot'], where: 'the feet' },
  { id: 'needle', label: 'Chest needle' },
  { id: 'thermo', label: 'Thermometer', parts: ['head'], where: 'the mouth', vital: 'Temp 98.4 °F', recheck: 'Temp 98.6 °F', sign: 'Temperature' },
  { id: 'steroid', label: 'Steroid cream', treat: true, parts: ['foot'], where: 'the feet' },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: 'RR 14', recheck: 'RR 16', sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
];
export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
export const REMOVALS = [
  { id: 'top', label: 'PT shirt', wrong: true },
  { id: 'boots', label: 'Boots' },
  { id: 'shorts', label: 'Shorts', wrong: true },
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
// and examine (1b). The red-flag questions (need: 'flag') are asked at the 'look' step, the others at 'ask'.
export const FLOW = [
  { id: 'ask', stage: 0, title: 'Ask about the complaint', how: 'Start with what brings them in. Then ask where it is, whether it hurts (not sunburn), about fever, medication and allergies.' },
  { id: 'protocol', stage: 0, title: 'Pick the protocol', how: 'Name the ADTMC protocol that matches the chief complaint.' },
  { id: 'gloves', stage: 0, title: 'Glove up', how: 'Infection control before you touch the patient. Click Exam gloves in the tray.' },
  { id: 'look', stage: 0, title: 'Check for red flags', how: 'Ask about the J-6 red flags, then take off only what you need and tap a foot to look closely.' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.' },
  { id: 'treat', stage: 1, title: 'Treat', how: 'Give what the protocol allows for this patient: the medicine, how often, and the advice.' },
  { id: 'recheck', stage: 1, title: 'Recheck', how: 'Take the vital signs again, ask about symptoms, and set how often you will recheck.' },
  { id: 'disposition', stage: 2, title: 'Decide where they go', how: 'Choose the disposition. If they return to duty, review them with your supervising NCO first, then give return instructions and any activity changes.' },
  { id: 'note', stage: 3, title: 'Write the note', how: 'Record what you found and what you did.' },
];
