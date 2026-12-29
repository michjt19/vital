// ict/gyn/config.js — 081-68W-0165 Treat a Patient with Gynecological Complaint, as a sick-call case.
// Sources: TE&O outline 081-68W-0165 (report date 27 Feb 2026, public release) for the measures, performance steps, warning and
// caution; MEDCOM Pam 40-7-21 (ADTMC) I-2 (pp. 104-105), I-3 (pp. 106-107) and I-4 (pp. 108-109) for red flags, treatment and
// advice; pp. 11-14 for dispositions, vital-sign ranges, last period, allergies and test orders; p. 183 for ibuprofen.
// Patient lines, vital signs and findings are SIMULATED scenario values, not clinical thresholds.
// Three patients (Sam, 2026-12-21, D29): CASES holds what each one says, shows and needs; CARE holds the words that belong to one
// protocol. A list item with `for` is offered only to patients on those protocols; one without is offered to all.
// She stays in PT uniform throughout and there is no pelvic, genital or breast exam: a provider does that (D29).
// NEED SOURCE: how to examine the belly at sick call (order, depth). It is therefore never graded; only that it was checked is.

export const VERSION = '0.1.0';

export const TASK = {
  id: '081-68W-0165', number: '081-68W-0165', verified: false, mos: ['68W'],
  title: 'Treat a Patient with Gynecological Complaint', short: 'Gynecological complaint',
  summary: 'A sick-call visit: ask plainly and privately, run the pregnancy test, catch the patient who cannot wait, treat, decide where she goes and document it.',
  conditions: 'You are a 68W Combat Medic Specialist assigned to a Battalion Aid Station or Medical Treatment Facility in a garrison or operational environment. A patient presents with a gynecological complaint and requires a gynecological examination. You have access to MEDCOM Pam 40-7-21 (ADTMC), local SOPs, medications, Class VIII medical supplies, and electronic medical record documentation systems. In this simulation you do not do a pelvic, genital or breast exam: a provider does that. She stays in uniform.', // last two sentences are VITAL's own; the TE&O's prerequisite task (0250) and MOPP 4 line are left out
  standards: 'Treat a female patient with gynecological complaint IAW MEDCOM Pam 40-7-21 (ADTMC) and local SOPs. The correct ADTMC gynecological protocol is identified and applied based on chief complaint. Focused assessment identifies red flag conditions requiring immediate provider notification. Appropriate treatment and symptomatic relief measures are provided within scope of practice. Patient disposition is correctly determined, return-to-duty or follow-up instructions are provided, and all care is properly documented in the electronic medical record.',
  cautions: ['Failure to identify signs of sepsis, or pregnancy may result in serious patient harm or death. Immediately notify medical provider of any critical findings.', 'Ensure proper infection control procedures when examining patients with gynecological complaints. Monitor for signs of fever and pregnancy.'],
  refs: ['TE&O 081-68W-0165 Treat a Patient with Gynecological Complaint (27 Feb 2026)', 'MEDCOM Pam 40-7-21, Algorithm-Directed Troop Medical Care, I-2 (pp. 104-105), I-3 (pp. 106-107), I-4 (pp. 108-109), the screening and disposition rules (pp. 11-14) and ibuprofen (p. 183)'],
  equipment: ['Exam gloves', 'Urine pregnancy test', 'Vital signs equipment', 'ADTMC (MEDCOM Pam 40-7-21)', 'SF 600 practice entry'],
  scopeIn: ['Period cramps (I-3): a self-care patient', 'Suspected pregnancy (I-2): a patient with a red flag', 'Itching and irritation (I-4): a patient with a red flag'],
  scopeOut: ['Any pelvic, genital or breast exam: a provider does that', 'I-1, I-5 and I-6 as patients'],
};

export const MEASURES = [
  { id: 'M1', title: 'Performed focused assessment using appropriate ADTMC protocol for gynecological complaints' },
  { id: 'M2', title: 'Provided gynecological focused treatment' },
  { id: 'M3', title: 'Identified patient disposition and return to duty instructions' },
  { id: 'M4', title: 'Completed documentation of medical encounter IAW ADTMC or local SOPs' },
];
export const STEPS = MEASURES.map((m, i) => ({ id: `P${i + 1}`, title: ['Assess', 'Treat', 'Disposition', 'Document'][i], ref: `TE&O 081-68W-0165 step ${i + 1}` }));
export const OBJECTIVES = MEASURES.map((m, i) => ({ text: m.title, steps: [`P${i + 1}`] }));

// critical: true = the TE&O's "NO-GO if any step is failed". critical: false = noted in the review, never fails a measure (D29).
const E = (measure, critical, title, coach) => ({ measure, critical, title, coach });
export const ERRORS = {
  GYN_NO_PRIVACY: E('M1', false, 'Privacy or a chaperone not offered', 'Close the curtain and offer a female chaperone before the exam. A chaperone should be present when medic and patient are of different genders, per local policy.'), // TE&O special conditions
  GYN_NOT_ASKED: E('M1', true, 'A required question was not asked', 'Ask about pain, fever and medication.'), // TE&O 1a note and caution; Pam p. 13 note 2h, p. 14 note 5
  GYN_LMP_NOT_ASKED: E('M1', true, 'Last period not asked', 'Ask every female patient when her last period started, and write it down.'), // Pam p. 13 note 3
  GYN_ORDER_PROTOCOL: E('M1', false, 'Protocol picked before hearing the complaint', 'Ask what brings her in first. The chief complaint tells you which protocol to use.'), // TE&O 1a
  GYN_PROTOCOL: E('M1', true, 'Wrong ADTMC protocol', 'Match the protocol to the chief complaint.'),
  GYN_NO_GLOVES: E('M1', false, 'Gloves not put on', 'Put gloves on before you handle the sample or examine her.'), // TE&O caution; noted as in D24
  GYN_NO_ORDER: E('M1', false, 'Provider not told before the pregnancy test', 'Tell the provider the protocol calls for a test before you run it. Local protocols decide how it is ordered.'), // Pam p. 14 note 7
  GYN_NO_TEST: E('M1', true, 'Pregnancy test not run', '"Check hCG" is the first thing on this protocol’s chart. Run it every time.'), // charts pp. 105, 107, 109
  GYN_RED_FLAG_MISSED: E('M1', true, 'A red flag was not screened', 'Ask about every red flag the protocol lists.'),
  GYN_BELLY_NOT_CHECKED: E('M1', true, 'Belly not checked', 'Check all four areas of her belly. The task calls the abdominal exam critical for finding a serious condition.'), // TE&O remarks
  GYN_NO_VITALS: E('M1', true, 'First vital signs not taken', 'Take a full set at every visit. An abnormal one means Provider Now, and your recheck needs something to compare to.'), // Pam pp. 13-14; D27
  GYN_ALLERGY_NOTED: E('M1', false, 'Allergies not asked', 'Ask every patient about allergies and record them. The provider needs to know.'), // no medicine given (D27)
  GYN_TREATMENT: E('M2', true, 'Wrong treatment', 'Give what the protocol allows. If there is a red flag, hold treatment and send her to a provider now.'),
  GYN_NO_ALLERGY: E('M2', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'), // Pam p. 14 note 5
  GYN_NO_NSAID_CHECK: E('M2', true, 'Did not check that ibuprofen is safe for her', 'Before ibuprofen, ask about asthma, stomach bleeding, and any bad reaction to aspirin or another NSAID.'), // contraindications before a medicine, Pam p. 14 note 5; ibuprofen's own, p. 183
  GYN_COMPRESS: E('M2', false, 'Warm compress used on a patient with a red flag', 'This protocol does not list a warm compress. With a red flag, hold treatment and get a provider now.'), // only a medicine is a NO-GO (D29)
  GYN_RELIEF: E('M2', true, 'Advice incomplete or wrong', 'Give the advice the protocol lists, and nothing that could cause harm.'),
  GYN_NO_RECHECK: E('M2', true, 'Patient not rechecked', 'Recheck vital signs and symptoms.'), // TE&O 2c
  GYN_DISPOSITION: E('M3', true, 'Wrong disposition', 'A red flag or an abnormal vital sign means Provider Now. An item in the chart’s second diamond means AEM Now. With neither, self-care and return to duty.'),
  GYN_SENT_HIGHER: E('M3', false, 'Sent higher than the protocol calls for', 'You may always send a patient higher if something worries you. Here the protocol calls for self-care.'), // Pam p. 8 para 15b, p. 12 (D33)
  GYN_NO_REVIEW: E('M3', true, 'Self-care patient not reviewed with the supervising NCO', 'Review a self-care patient with your supervising NCO before she leaves.'), // Pam pp. 11-12
  GYN_RTD: E('M3', true, 'Return-to-duty instructions or follow-up wrong or incomplete', 'Give the protocol’s activity changes, and tell her to come back if the medicine is not controlling it, symptoms get worse, or something new appears.'),
  GYN_DOC_MISSING: E('M4', true, 'Documentation incomplete', 'Fill in every field.'),
  GYN_DOC_WRONG: E('M4', true, 'Documentation does not match the visit', 'Record what you found and what you actually did.'),
  // Evaluation order rules (D24, D27, D29), following TE&O steps 1 → 2 → 3 → 4. A red-flag patient may be held and referred as soon
  // as the red flag is found.
  GYN_ORDER_TREAT: E('M2', true, 'Treated before the assessment was finished', 'Ask the required questions, pick the protocol, run the test, check the red flags and take vital signs before you treat.'),
  GYN_ORDER_DISPO: E('M3', true, 'Disposition decided too early', 'Treat first, then decide where she goes.'),
  GYN_ORDER_NOTE: E('M4', true, 'Note written before the disposition', 'Write the note after the disposition, so it records the whole visit.'),
  // Wrong picks that are noted for the learner and never fail a measure.
  GYN_IRRELEVANT: E('M1', false, 'Asked a question that does not help here', 'Keep your questions on her complaint and its red flags.'),
  GYN_WRONG_TOOL: E('M1', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this exam needs, where it belongs.'),
};

// What the shared player (engine/caseplayer.js) needs from this task: which of the codes above it uses, and its own words.
export const CODES = { wrongTool: 'GYN_WRONG_TOOL', docMissing: 'GYN_DOC_MISSING', summary: ['GYN_RED_FLAG_MISSED', 'GYN_TREATMENT'] };
export const COPY = { evalComplaint: 'a gynecological complaint', patientsNote: 'Three patients, three different problems. What is right for one is wrong for the next. She stays in uniform the whole visit.', toolSteps: 'Gloves and the watch are used by tapping them.' };
export const DONE = { privacy: 'Privacy offered', test: 'Pregnancy test done', look: 'Red flags checked' };
// Kinds of pick that are kept as a list (the player adds or removes one at a time).
export const LISTS = ['privacy', 'test', 'belly'];
// This task's own controls in the Simulation Guide.
export const CONTROLS = [
  ['Look around', 'Drag on empty space (one finger on touch), or press Move view and use its buttons.'],
  ['Zoom', 'Scroll wheel, trackpad or pinch, or the plus and minus buttons in Move view.'],
  ['Use an item', 'Drag it from the tray onto the patient, or tap it and then tap the patient. With a keyboard, press Enter on it and choose where it goes.'],
  ['Gloves and watch', 'Tap them in the tray. They are not placed on the patient.'],
  ['Pregnancy test', 'Put it in her hand. She takes it to the restroom and brings back the sample.'],
  ['Belly check', 'Ask her to lie back, then tap each of the four areas over her shirt. Buttons in the panel do the same thing.'],
  ['ADTMC', 'View ADTMC Algorithm (top right) opens the pamphlet pages for the protocol you picked, or the full list before you pick one. It keeps your place if you close it.'],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];

// The Evaluation results show the learner's own order (engine/casekit.js, orderReview). step = the TE&O step each action belongs
// to. ORDER_CODES = the action an order error points at. Shown only: the order rules themselves are in logic.js.
export const ORDER = [
  { key: 'privacy', step: 1, label: 'Offered privacy and a chaperone' },
  { key: 'complaint', step: 1, label: 'Asked what brings her in' },
  { key: 'questions', step: 1, label: 'Asked every required question' },
  { key: 'protocol', step: 1, label: 'Picked a protocol' },
  { key: 'gloves', step: 1, label: 'Put gloves on' },
  { key: 'test', step: 1, label: 'Ran the pregnancy test' },
  { key: 'flags', step: 1, label: 'Checked every red flag and her belly' },
  { key: 'vitals', step: 1, label: 'Took the first vital signs' },
  { key: 'treatment', step: 2, label: 'Decided the treatment' },
  { key: 'recheck', step: 2, label: 'Rechecked the patient' },
  { key: 'disposition', step: 3, label: 'Decided the disposition' },
  { key: 'note', step: 4, label: 'Started the note' },
];
// { late: key } = only when it was done too late; never done at all is its own miss, not an order mistake.
export const ORDER_CODES = { GYN_NO_PRIVACY: 'privacy', GYN_ORDER_PROTOCOL: 'protocol', GYN_NO_GLOVES: 'gloves', GYN_NO_ORDER: { late: 'test' }, GYN_NO_ALLERGY: { late: 'treatment' }, GYN_NO_NSAID_CHECK: { late: 'treatment' }, GYN_ORDER_TREAT: 'treatment', GYN_NO_RECHECK: 'recheck', GYN_ORDER_DISPO: 'disposition', GYN_ORDER_NOTE: 'note' };

export const OPENER = { id: 'opener', label: 'So what brings you in today?' };

// need: 'M1' = required of every patient (last period has its own error code); 'M2' = required before medicine is given; 'flag' = a
// red flag or decision point of the patient's protocol; none = context only. topic = the subject, for "Still to do".
export const QUESTIONS = [
  { id: 'howlong', label: 'How long has this been going on?' },
  { id: 'lmp', label: 'When did your last period start?', need: 'M1', topic: 'her last period' },
  { id: 'pain', label: 'How bad is the pain, from 0 to 10?', need: 'M1', topic: 'how bad the pain is' },
  { id: 'fever', label: 'Have you had a fever?', need: 'M1', topic: 'fever' },
  { id: 'meds', label: 'Are you taking any medication, birth control included?', need: 'M1', topic: 'medication' },
  { id: 'allergies', label: 'Do you have any allergies?', need: 'M2', topic: 'allergies' },
  { id: 'nsaid', label: 'Any asthma, stomach bleeding, or a bad reaction to aspirin or ibuprofen?', need: 'M2', for: ['I-3'], topic: 'asthma, stomach bleeding and aspirin reactions' }, // p. 183
  // I-2 red flags (p. 105): a positive test AND pelvic pain, an ectopic pregnancy before, or bleeding.
  { id: 'pelvic', label: 'Any pain low in your belly?', need: 'flag', for: ['I-2'], topic: 'pain low in the belly' },
  { id: 'ectopic', label: 'Have you ever had an ectopic pregnancy, one outside the womb?', need: 'flag', for: ['I-2'], topic: 'a past ectopic pregnancy' },
  { id: 'spotting', label: 'Any bleeding or spotting?', need: 'flag', for: ['I-2'], topic: 'bleeding' },
  // I-3 red flags and decision points (p. 107).
  { id: 'assault', label: 'I ask everyone this: did someone hurt you, or was this from an assault?', need: 'flag', for: ['I-3'], topic: 'assault' },
  { id: 'injury', label: 'Any injury to your belly or hips?', need: 'flag', for: ['I-3'], topic: 'injury' },
  { id: 'bleeding', label: 'How heavy is it, how many days does it last, and how often does it come?', need: 'flag', for: ['I-3'], topic: 'how heavy and how regular her periods are' },
  { id: 'usual', label: 'Are these your usual cramps, and can you still do your job?', need: 'flag', for: ['I-3'], topic: 'whether this is usual for her' },
  { id: 'oneside', label: 'Is any of the pain off to one side?', need: 'flag', for: ['I-3'], topic: 'one-sided pain' },
  // I-3 and I-4 (pp. 107, 109).
  { id: 'intercourse', label: 'Any pain with intercourse?', need: 'flag', for: ['I-3', 'I-4'], topic: 'pain with intercourse' },
  // I-4 (p. 109).
  { id: 'sidepain', label: 'Any pain low in your belly, off to one side or when you exercise?', need: 'flag', for: ['I-4'], topic: 'one-sided pain' },
  { id: 'discharge', label: 'Any discharge that is not normal for you?', need: 'flag', for: ['I-4'], topic: 'discharge' },
  { id: 'iud', label: 'Do you have an IUD?', need: 'flag', for: ['I-4'], topic: 'an IUD' },
  { id: 'recurrent', label: 'Have you had this before, or been treated for it?', need: 'flag', for: ['I-4'], topic: 'having had this before' },
  { id: 'sores', label: 'Any sores or lumps in the genital area?', need: 'flag', for: ['I-4'], topic: 'sores or lumps' },
  { id: 'ears', label: 'Any ringing in your ears?', wrong: true },
  { id: 'vision', label: 'Has your vision changed?', wrong: true },
  { id: 'teeth', label: 'When was your last dental exam?', wrong: true },
  { id: 'sleep', label: 'Do you snore at night?', wrong: true },
];

// ADTMC protocols exactly as listed in the TE&O.
export const PROTOCOLS = [
  'Breast Problems', 'Suspected Pregnancy', 'Menstrual Problems, Vaginal Bleeding', 'Vaginal Discharge, Itching, Irritation, or Pain',
  'Request for PAP or Routine Pelvic Examination', 'Request for Information on Contraception',
].map((t, i) => ({ v: `I-${i + 1}`, t: `I-${i + 1} ${t}` }));

// The pamphlet's own pages for I-1 to I-6 (pp. 102-111), shown by "View ADTMC Algorithm" (decisions D28). I-1 to I-4 have their
// instructions, then their algorithm on the next page. I-5 and I-6 print both on one page, so both tabs show that page.
export const ADTMC_SOURCE = 'MEDCOM Pam 40-7-21, 13 November 2019';
const onePage = 'The pamphlet prints the instructions and the algorithm for this protocol on one page.';
export const ADTMC_PAGES = PROTOCOLS.map((p, i) => {
  const src = (kind) => `assets/adtmc/i-${i + 1}-${kind}.webp`, instructions = { src: src('instructions'), page: i < 5 ? 102 + 2 * i : 111 };
  return { ...p, instructions, ...(i < 4 ? { algorithm: { src: src('algorithm'), page: 103 + 2 * i } } : { algorithm: instructions, note: onePage }) };
});

// Offered once each on the privacy screen. done = what happens; the chaperone's reply is the patient's own (CASES).
export const PRIVACY = [{ v: 'curtain', t: 'Close the curtain', done: 'The curtain is closed.' }, { v: 'chaperone', t: 'Offer a female chaperone' }];
// The pregnancy test, in order. The second is done by putting the test in her hand (TOOLS 'cup').
export const TESTS = [{ v: 'order', t: 'Tell the provider the protocol calls for a pregnancy test', done: 'Provider: “Go ahead. Let me know the result.”' }, { v: 'cup', t: 'Pregnancy test', done: 'She goes to the restroom and brings back the sample. You run the test.' }];
// The four areas of the belly, named by HER right and left.
export const AREAS = [{ v: 'ru', t: 'Right upper' }, { v: 'lu', t: 'Left upper' }, { v: 'rl', t: 'Right lower' }, { v: 'll', t: 'Left lower' }];

// extra = never the treatment decision: right beside it for one patient (CASES alsoOk), only noted for the others.
export const TREATMENTS = [
  { v: 'ibuprofen', t: 'Ibuprofen 200 mg tablets' },
  { v: 'fluconazole', t: 'Fluconazole' },
  { v: 'metronidazole', t: 'Metronidazole' },
  { v: 'compress', t: 'Warm compress', extra: true },
  { v: 'refer', t: 'Hold treatment: a red flag is present' },
];
// prn6 = ADTMC drug instructions, p. 183; "for up to 7 days", I-3 chart, p. 107.
export const SIGS = [
  { v: 'once', t: 'One time only' },
  { v: 'prn6', t: '2 tablets every 6 hours as needed, up to 7 days' },
  { v: 'q4h4', t: '4 tablets every 4 hours until it stops' },
  { v: 'bid7', t: 'Twice a day for 7 days' },
];
// ok = must be given (self-care) or allowed (referred); optional = allowed, never required; neither = could cause harm.
export const RELIEF = [
  { v: 'food', t: 'Take it with food', ok: true, for: ['I-3'] }, // p. 107
  { v: 'max', t: 'No more than 8 tablets (1,600 mg) in a day', ok: true, for: ['I-3'] }, // p. 183
  { v: 'stomach', t: 'It can cause heartburn, stomach pain or dizziness', ok: true, for: ['I-3'] }, // p. 183; side effects are part of giving a medicine, p. 14 note 5
  { v: 'heat', t: 'A warm compress on the belly can help too', optional: true, for: ['I-3'] }, // "may also be placed", p. 107
  { v: 'double', t: 'Double the dose if it still hurts', for: ['I-3'] },
  { v: 'othernsaid', t: 'Add naproxen if ibuprofen is not enough', for: ['I-3'] }, // the chart gives one NSAID, not two
  { v: 'nonsaid', t: 'Do not take ibuprofen or naproxen', ok: true, for: ['I-2'] }, // p. 104
  { v: 'noalcohol', t: 'Do not drink alcohol', ok: true, for: ['I-2'] }, // p. 104
  { v: 'motrin', t: 'Take ibuprofen if the pain gets worse', for: ['I-2'] },
  { v: 'stay', t: 'Stay here: a provider will see you now', ok: true, for: ['I-2', 'I-4'] },
  { v: 'otc', t: 'Try a yeast cream from the store first', for: ['I-4'] },
];
export const DISPOSITIONS = [
  { v: 'rtd', t: 'Self-care and return to duty' },
  { v: 'aem', t: 'AEM Now (Advanced Enlisted Medic)' },
  { v: 'provider', t: 'Provider Now' },
  { v: 'evac', t: 'Evacuate without telling a provider' },
];
export const REVIEWS = [
  { v: 'leader', t: 'The patient’s squad leader' },
  { v: 'nco', t: 'Supervising NCO' },
  { v: 'none', t: 'No review needed' },
];
export const RETURN_IF = [ // p. 107, "RTC if…"
  { v: 'noresponse', t: 'Come back if the medicine is not controlling it', ok: true },
  { v: 'worse', t: 'Come back if symptoms get worse', ok: true },
  { v: 'new', t: 'Come back if new symptoms appear', ok: true },
  { v: 'never', t: 'No need to come back', ok: false },
];
export const ACTIVITY = [
  { v: 'none', t: 'No activity changes' },
  { v: 'i3', t: 'Cardio at her own pace and distance for 3 days; restroom access every hour' }, // p. 107
  { v: 'quarters', t: 'Quarters for 24 hours' },
];
// What the medic can ask while rechecking; only 'now' is the symptom check (its reply is the case's `now`).
export const RECHECK_ASKS = [
  { id: 'quarters', label: 'Are you left-handed?', wrong: true, answer: 'No, right-handed.' },
  { id: 'now', label: 'How do you feel now? Any new symptoms?' },
  { id: 'weekend', label: 'Do you wear glasses?', wrong: true, answer: 'Just for reading.' },
];

export const COMPLAINTS = [
  { v: 'burning', t: 'Burning when she urinates' },
  { v: 'cramps', t: 'Period cramps' },
  { v: 'itching', t: 'Itching and irritation' },
  { v: 'late', t: 'Late period' },
];
export const LMP = [{ v: 'd1', t: 'Started yesterday' }, { v: 'w2', t: '2 weeks ago' }, { v: 'w6', t: '6 weeks ago' }, { v: 'none', t: 'Not asked' }];
export const HCG = [{ v: 'negative', t: 'Negative' }, { v: 'positive', t: 'Positive' }, { v: 'none', t: 'Not done' }];
// This task's own note fields, shown after the vital signs. answer = what an honest note says for what this learner did.
export const NOTE_EXTRA = [
  { id: 'lmp', label: 'Last period', options: () => LMP, answer: (c, a) => (a.asked.includes('lmp') ? c.lmp : 'none') },
  { id: 'hcg', label: 'Pregnancy test (urine hCG)', options: () => HCG, answer: (c, a) => (a.tested ? c.hcg : 'none') },
];
// How each finding is uncovered: by = a question; area = one belly area; belly = all four areas; tool = a vital-sign item.
export const FINDINGS = [
  { v: 'cramps', t: 'Her usual cramps, still doing her job', by: 'usual', for: ['I-3'] },
  { v: 'normalflow', t: 'Normal flow, regular periods', by: 'bleeding', for: ['I-3'] },
  { v: 'soft', t: 'Belly soft, no pain to one side', belly: true, for: ['I-3'] },
  { v: 'heavy', t: 'Heavy bleeding', for: ['I-3'] },
  { v: 'leftpain', t: 'Pain low on the left side', by: 'pelvic', area: 'll', for: ['I-2'] },
  { v: 'nobleed', t: 'No bleeding or spotting', by: 'spotting', for: ['I-2'] },
  { v: 'bleeding', t: 'Vaginal bleeding', for: ['I-2'] },
  { v: 'discharge', t: 'Discharge that is not normal for her', by: 'discharge', for: ['I-4'] },
  { v: 'nosores', t: 'No sores or lumps', by: 'sores', for: ['I-4'] },
  { v: 'sores', t: 'Sores or lumps', for: ['I-4'] },
  { v: 'fever', t: 'Fever', tool: 'thermo' },
];

// The words that belong to one protocol. whyBy replaces the step's general why; means = what the finished step tells you about this
// patient; dispoWhy = why a wrong disposition is wrong for her; coach replaces the general ERRORS wording.
export const CARE = {
  'I-3': {
    askHow: 'Start with what brings her in. Then ask about her last period, how bad the pain is, fever, medication, allergies, and anything that makes a pain reliever unsafe for her.',
    lookHow: 'Ask about each I-3 red flag. Then ask her to lie back and tap all four areas of her belly, over the shirt. Feel for a belly that is hard instead of soft (ADTMC p. 55), and for pain in one spot or off to one side.',
    // Shown under her answer, in Instruction only (pp. 106, 183).
    askNotes: { nsaid: 'A yes to any of these means no ibuprofen until a provider decides (ADTMC p. 183).', assault: 'Her answer is no. If it is ever yes: tell the provider at once, do not leave her alone, and ask if she would prefer a female medic or provider.' },
    flagAsks: 'Ask about assault, injury, one-sided pain, pain with intercourse, how heavy it is, and whether this is usual for her.',
    flagWhy: 'She has an I-3 red flag.',
    relief: 'With food, no more than 8 tablets a day, and what side effects to expect. A warm compress is fine too.',
    dispoWhy: { aem: 'AEM Now is for a new problem, failed self-care, pain that began after age 25, a cycle under 21 or over 35 days, heavy bleeding, cramps getting worse, or pain that stops her working. She has none of these. On the job you may always send a patient higher if something worries you (ADTMC p. 12).', provider: 'There is no red flag here, and her vital signs are normal. On the job you may always send a patient higher if something worries you (ADTMC p. 12).', evac: 'There is no red flag here, and a provider is always told before anyone is evacuated.' },
    order: 'Finish the assessment (privacy, questions, protocol, gloves, telling the provider, pregnancy test, red flags and belly, vital signs). Then treat, recheck, decide the disposition, and write the note last.',
    whyBy: {
      test: '"Check hCG" is the first box on the I-3 chart. Bleeding does not rule out pregnancy, and pregnancy with bleeding needs to be seen right away (ADTMC p. 106).',
      look: 'Any I-3 red flag means Provider Now. Some change the answer to AEM Now. You can only send her back to duty after all of them are ruled out (ADTMC p. 107).',
      treat: 'For cramps, I-3 allows an NSAID such as ibuprofen, as needed, with food, for up to 7 days. A warm compress may be added (ADTMC p. 107).',
    },
    means: {
      privacy: 'She said no to a chaperone. If you are a different gender, your local policy may still require one for the exam. She knows the visit is private, so you can ask hard questions now.',
      ask: 'Period cramps, pain 4 of 10. Pain of 5 or 6 goes to an AEM, 7 or more to a provider (ADTMC p. 13). Her period started yesterday, on time. No fever, no medicines, no allergies, and nothing that rules out ibuprofen.',
      protocol: 'I-3 covers period problems. Its page tells you what to rule out and what you may give.',
      gloves: 'You are ready to handle the sample and examine her.',
      test: 'Negative. No pregnancy red flag today, and ibuprofen is still possible.',
      look: 'Same cramps since her teens, no pain to one side, belly soft. Her flow is normal: heavy is more than one pad every 2 hours, and irregular is a cycle under 21 or over 35 days (ADTMC p. 107). No red flag so far.',
      vitals: 'All four are normal. With no red flag, nothing on the AEM list and a negative test, this is a self-care patient.',
      treat: 'She knows how much to take, how often, the daily limit and what side effects to expect.',
      recheck: 'Nothing got worse and her vital signs are still normal, so you can decide the disposition.',
      disposition: 'Self-care, reviewed with your NCO, with the I-3 activity changes and clear reasons to come back.',
      note: 'The note matches the visit, including her last period and the test result.',
    },
    coach: {
      GYN_NO_TEST: '"Check hCG" is the first box on the I-3 chart. Bleeding does not rule out pregnancy.',
      GYN_RED_FLAG_MISSED: 'I-3 red flags: sexual assault, trauma, severe pain, pregnancy. Pain off to one side, pain with intercourse, and bleeding after menopause or for more than 10 days when not on birth control also mean Provider Now. A new problem, failed self-care, pain that began after age 25, a cycle under 21 or over 35 days, heavy bleeding, cramps getting worse, or pain that stops her working means AEM Now.',
      GYN_TREATMENT: 'I-3 cramps: ibuprofen 200 mg, 2 tablets every 6 hours as needed, with food, for up to 7 days. A warm compress may be added.',
      GYN_RELIEF: 'Take it with food, no more than 8 tablets (1,600 mg) in a day, and it can cause heartburn, stomach pain or dizziness.',
      GYN_DISPOSITION: 'No red flag, normal vital signs and a negative test: self-care and return to duty. A provider is always told before anyone is evacuated.',
      GYN_SENT_HIGHER: 'No red flag, normal vital signs and a negative test: I-3 calls for self-care and return to duty. On the job you may always send a patient higher if something worries you (ADTMC p. 12).',
      GYN_RTD: 'I-3: cardio at her own pace and distance for 3 days, and restroom access every hour. Come back if the medicine is not controlling it, symptoms get worse, or something new appears.',
    },
  },
  'I-2': {
    lookHow: 'Ask about each I-2 red flag. Then ask her to lie back and tap all four areas of her belly, over the shirt. Feel for a belly that is hard instead of soft (ADTMC p. 55), and for pain in one spot or off to one side.',
    recheckHow: 'The provider is told right away. While you wait, take the vital signs again and ask how she feels.',
    flagAsks: 'Ask about pain low in the belly, a past ectopic pregnancy, and bleeding.',
    flagWhy: 'A positive test with pain low on one side is an I-2 red flag.',
    relief: 'Have her stay. No alcohol, and no ibuprofen or naproxen.',
    dispoWhy: { aem: 'AEM Now is for a positive test with no other symptoms. She has pain low on the left side.', rtd: 'A positive test with pain low on one side is an I-2 red flag.', evac: 'The provider has to know. A positive test with pain low on one side is an I-2 red flag.' },
    order: 'Offer privacy, ask what brings her in, pick the protocol, put gloves on, tell the provider, run the pregnancy test and find the pain on the left side. Then hold treatment and send for the provider right away. Finish the questions, red flags and vital signs, recheck while you wait, and write the note last.',
    whyBy: {
      test: '"Check hCG" is the first box on the I-2 chart, and it decides everything after it. A late period alone does not tell you.',
      look: 'With a positive test, pain low in the belly, a past ectopic pregnancy or bleeding is a red flag: Provider Now. An ectopic pregnancy can be life-threatening.',
      treat: 'With a red flag the provider decides the treatment, not you. I-2 also says no ibuprofen or other NSAIDs.',
    },
    means: {
      privacy: 'She asked for a chaperone, so a female chaperone joins you and stays for the exam (not shown here). She knows the visit is private, so you can ask hard questions now.',
      ask: 'Two weeks late, last period 6 weeks ago, and some pain. A last period over 28 days ago means the provider is contacted (ADTMC p. 13).',
      protocol: 'I-2 covers a suspected pregnancy. Its page tells you what to rule out next.',
      gloves: 'You are ready to handle the sample and examine her.',
      test: 'Positive. Report it to the provider now: the provider handles what follows from the result (ADTMC p. 14). Pain, bleeding or a past ectopic pregnancy would make this an emergency.',
      look: 'A positive test and pain low on the left side is an I-2 red flag. It could be an ectopic pregnancy. Tell the provider now, not at the end. The next steps are what you do while the provider is on the way.',
      vitals: 'All four are normal, but normal vital signs do not cancel a red flag.',
      treat: 'Treatment is held because of the red flag. No ibuprofen: I-2 says to avoid it.',
      recheck: 'No change. You have a second set of vital signs to give the provider.',
      disposition: 'Provider Now. The positive test and the pain decide this, not how well she looks.',
      note: 'The note shows the provider her last period, the positive test, and the pain on the left side.',
    },
    coach: {
      GYN_LMP_NOT_ASKED: 'Ask when her last period started. Over 28 days ago means the provider is contacted.',
      GYN_NO_TEST: '"Check hCG" is the first box on the I-2 chart. Without it you cannot find the red flag.',
      GYN_RED_FLAG_MISSED: 'I-2 red flags: a positive test with pelvic pain, a past ectopic pregnancy, or vaginal bleeding.',
      GYN_TREATMENT: 'I-2: hold treatment when there is a red flag, and get a provider now. Never ibuprofen, naproxen or ketorolac.',
      GYN_RELIEF: 'Have her stay for the provider. I-2: no alcohol, and no ibuprofen, naproxen or other NSAIDs.',
      GYN_DISPOSITION: 'A positive test with pain low on one side is an I-2 red flag: Provider Now, even when her vital signs are normal. AEM Now is only for a positive test with no other symptoms.',
      GYN_ORDER_TREAT: 'Pick the protocol, run the test and find the pain first. Then you can hold treatment right away.',
      GYN_ORDER_DISPO: 'Find the red flag first: the positive test and the pain low on the left. Then send her to the provider right away.',
    },
  },
  'I-4': {
    lookHow: 'Ask about each I-4 red flag. Then ask her to lie back and tap all four areas of her belly, over the shirt. Feel for a belly that is hard instead of soft (ADTMC p. 55), and for pain in one spot or off to one side.',
    recheckHow: 'The provider is told right away. While you wait, take the vital signs again and ask how she feels.',
    flagAsks: 'Ask about discharge, one-sided pain, pain with intercourse, an IUD, having had this before, and sores or lumps.',
    flagWhy: 'She has an I-4 red flag.',
    relief: 'Have her stay. A provider will see her now.',
    dispoWhy: { aem: 'AEM Now is for patients without a red flag. She has one.', rtd: 'She has an I-4 red flag.', evac: 'The provider has to know. She has an I-4 red flag.' },
    order: 'Offer privacy, ask what brings her in, pick the protocol and find the discharge or the fever. Then hold treatment and send for the provider right away. Put gloves on, tell the provider and run the pregnancy test. Finish the questions, red flags and vital signs, recheck while you wait, and write the note last.',
    whyBy: {
      test: '"Check hCG" is the first box on the I-4 chart. Infections and some medicines are riskier in pregnancy (ADTMC p. 108).',
      look: 'It is easy to call this a yeast infection and hand over a pill. Discharge, one-sided pain, pain with intercourse or fever means a provider has to examine her.',
      vitals: 'She says no fever "that I know of". People miss their own fevers, and a fever is an I-4 red flag. Measure it.',
      treat: 'With a red flag the provider decides the treatment, not you. A fever here can mean a serious infection (ADTMC p. 108).',
    },
    means: {
      privacy: 'She asked for a chaperone, so a female chaperone joins you and stays for the exam (not shown here). She knows the visit is private, so you can ask hard questions now.',
      ask: 'A few days of itching, pain 3 of 10, last period 2 weeks ago. "Not that I know of" is not the same as no fever.',
      protocol: 'I-4 covers itching, irritation and discharge. Its page tells you what to rule out and what you may give.',
      gloves: 'You are ready to handle the sample and examine her.',
      test: 'Negative. No pregnancy red flag today. The others still have to be checked.',
      look: 'Discharge is on the I-4 list, so a provider has to examine her. You do not do that exam. Tell the provider now, not at the end. The next steps are what you do while the provider is on the way.',
      vitals: 'Temp 101.2 °F is a fever: 100.4 or higher. Heart rate 96 is abnormal too, because ADTMC uses over 90 (p. 13). Either one alone means Provider Now, and fever is also an I-4 red flag.',
      treat: 'Treatment is held because of the red flags. This is not a simple yeast infection.',
      recheck: 'She still has a fever and a fast pulse. Give the provider both sets.',
      disposition: 'Provider Now. Fever with discharge can be a serious infection.',
      note: 'The note shows the provider the discharge, the fever, and the negative test.',
    },
    coach: {
      GYN_NOT_ASKED: 'Ask about pain, fever and medication. Then measure her temperature anyway.',
      GYN_NO_TEST: '"Check hCG" is the first box on the I-4 chart. Infections and some medicines are riskier in pregnancy.',
      GYN_RED_FLAG_MISSED: 'I-4 red flags: fever, pregnancy, pain off to one side, pain with intercourse. Discharge, an IUD, having had this before, and sores or lumps also mean Provider Now.',
      GYN_NO_VITALS: 'Take a full set of vital signs. She does not know she has a fever, and a fever is an I-4 red flag.',
      GYN_TREATMENT: 'I-4: hold treatment when there is a red flag, and get a provider now. Fluconazole or metronidazole is not yours to give here.',
      GYN_RELIEF: 'Have her stay for the provider. Do not send her to buy something first.',
      GYN_DISPOSITION: 'Fever and discharge are both on the I-4 list: Provider Now.',
      GYN_ORDER_TREAT: 'Pick the protocol and find a red flag first: the discharge or the fever. Then you can hold treatment right away.',
      GYN_ORDER_DISPO: 'Find the red flag first: the discharge or the fever. Then send her to the provider right away.',
    },
  },
};

// redFlag = what has to be found before she can be held or referred: the test result (test: true) and any of these findings.
// alsoOk = an item that may be given as well, never instead. belly = what she says when each area is pressed;
// feel = what the hand finds, once all four are checked.
// readings = [first, recheck]; vitalsNote's 'base' must match the first set. scene = how the 3D patient looks.
export const CASES = [
  { id: 'A', label: 'Patient A', protocol: 'I-3', treatment: 'ibuprofen', sig: 'prn6', disposition: 'rtd', activity: 'i3', alsoOk: ['compress'],
    complaint: '“My period cramps are bad today. I was hoping you could give me something.”', noteComplaint: 'cramps', lmp: 'd1', hcg: 'negative',
    findings: ['cramps', 'normalflow', 'soft'], expose: [], site: 'belly', siteName: 'her belly', now: 'About the same so far. Nothing new.', chaperone: 'I’m okay, but thanks for asking.',
    answers: { ears: 'No. Why?', vision: 'No, I see fine.', teeth: 'A few months ago, I think.', sleep: 'Not that I know of.',
      howlong: 'Since yesterday, when my period started.', lmp: 'Yesterday. Right on time.', pain: 'Maybe a 4 out of 10.', fever: 'No fever.', meds: 'No, nothing. I haven’t taken anything for this yet.', allergies: 'None.', nsaid: 'No, none of that. I’ve taken ibuprofen before and it was fine.',
      assault: 'No, nothing like that. It’s just my period.', injury: 'No.', bleeding: 'Normal for me. Three or four pads a day, four or five days, every four weeks.', usual: 'Yeah, same cramps I’ve had since I was 14. I can still work.',
      oneside: 'No, it’s right in the middle.', intercourse: 'No.' },
    belly: { ru: 'That’s fine.', lu: 'That’s fine too.', rl: 'A little crampy. It doesn’t hurt more there.', ll: 'Same. Just crampy in the middle.' }, feel: 'Soft in all four areas. No one spot is worse.',
    readings: { cuff: ['BP 112/72', 'BP 114/74'], spo2: ['HR 74, SpO2 99%', 'HR 72, SpO2 98%'], thermo: ['Temp 98.4 °F', 'Temp 98.5 °F'], watch: ['RR 14', 'RR 15'] },
    vitalsNote: [{ v: 'high', t: 'BP 136/84, HR 74, RR 14, SpO2 99%, 98.4 °F' }, { v: 'base', t: 'BP 112/72, HR 74, RR 14, SpO2 99%, 98.4 °F' }, { v: 'hot', t: 'BP 112/72, HR 94, RR 14, SpO2 99%, 100.9 °F' }],
    scene: { site: 'belly', look: 'c' } },
  { id: 'B', label: 'Patient B', protocol: 'I-2', treatment: 'refer', sig: '', disposition: 'provider', redFlag: { test: true, any: ['leftpain'] },
    complaint: '“My period is two weeks late. That never happens.”', noteComplaint: 'late', lmp: 'w6', hcg: 'positive',
    findings: ['leftpain', 'nobleed'], expose: [], site: 'belly', siteName: 'her belly', now: 'Still sore, about the same. Nothing new.', chaperone: 'Yes, please. I’d like that.',
    answers: { ears: 'No, nothing like that.', vision: 'No, it’s fine.', teeth: 'Last spring.', sleep: 'My roommate says no.',
      howlong: 'It should have come two weeks ago.', lmp: 'Six weeks ago. I’m usually like clockwork.', pain: 'It aches some. Maybe a 3 out of 10.', fever: 'No.', meds: 'Just a multivitamin.', allergies: 'No, no allergies.',
      pelvic: 'Yeah. Low down, on my left side. It started a couple of days ago.', ectopic: 'No. I’ve never been pregnant.', spotting: 'No, nothing.' },
    belly: { ru: 'Fine.', lu: 'Fine.', rl: 'That’s okay.', ll: 'Ow. That’s the spot. It’s sore there.' }, feel: 'Soft, but sore low on the left side.',
    readings: { cuff: ['BP 116/74', 'BP 114/72'], spo2: ['HR 84, SpO2 98%', 'HR 86, SpO2 98%'], thermo: ['Temp 98.6 °F', 'Temp 98.7 °F'], watch: ['RR 16', 'RR 16'] },
    vitalsNote: [{ v: 'base', t: 'BP 116/74, HR 84, RR 16, SpO2 98%, 98.6 °F' }, { v: 'hot', t: 'BP 116/74, HR 98, RR 16, SpO2 98%, 101.0 °F' }, { v: 'high', t: 'BP 138/86, HR 84, RR 16, SpO2 98%, 98.6 °F' }],
    scene: { site: 'belly', look: 'd' } },
  { id: 'C', label: 'Patient C', protocol: 'I-4', treatment: 'refer', sig: '', disposition: 'provider', redFlag: { any: ['discharge', 'fever'] },
    complaint: '“I’ve had vaginal itching and irritation for a few days. I think it’s a yeast infection.”', noteComplaint: 'itching', lmp: 'w2', hcg: 'negative',
    findings: ['discharge', 'nosores', 'fever'], expose: [], site: 'belly', siteName: 'her belly', now: 'About the same. Nothing new.', chaperone: 'Yes, that would help.',
    answers: { ears: 'No, not at all.', vision: 'No, same as always.', teeth: 'Before I came here.', sleep: 'I hope not.',
      howlong: 'Three or four days.', lmp: 'Two weeks ago. It was normal.', pain: 'It’s more itchy than sore. Maybe a 3 out of 10.', fever: 'Not that I know of.', meds: 'No, I’m not taking anything.', allergies: 'Nope.',
      discharge: 'Yeah, there’s some. More than usual, and it’s not normal for me.', sidepain: 'No, nothing like that.', intercourse: 'No, no pain.', iud: 'No.', recurrent: 'No, first time.', sores: 'No, I haven’t seen anything.' },
    belly: { ru: 'That’s fine.', lu: 'Fine.', rl: 'No, that doesn’t hurt.', ll: 'No, that’s okay.' }, feel: 'Soft in all four areas. No soreness.',
    readings: { cuff: ['BP 118/76', 'BP 116/74'], spo2: ['HR 96, SpO2 98%', 'HR 94, SpO2 98%'], thermo: ['Temp 101.2 °F', 'Temp 101.0 °F'], watch: ['RR 18', 'RR 17'] },
    vitalsNote: [{ v: 'normal', t: 'BP 118/76, HR 76, RR 18, SpO2 98%, 98.6 °F' }, { v: 'high', t: 'BP 142/90, HR 96, RR 18, SpO2 98%, 98.6 °F' }, { v: 'base', t: 'BP 118/76, HR 96, RR 18, SpO2 98%, 101.2 °F' }],
    scene: { site: 'belly', look: 'e' } },
];
export const VITALS_NONE = { v: 'none', t: 'Not taken, or not a full set' };

// The instrument tray. Same fields as the skin task's (ict/derm/config.js). test = the item records this test step when placed.
export const TOOLS = [
  { id: 'shears', label: 'Shears' },
  { id: 'gloves', label: 'Exam gloves', parts: [], self: true },
  { id: 'cup', label: 'Pregnancy test', test: true, parts: ['hand'], margin: 16, where: 'her hand' },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], margin: 16, where: 'a finger', vital: true, sign: 'Pulse and oxygen' },
  { id: 'fluconazole', label: 'Fluconazole', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: true, sign: 'Blood pressure' },
  { id: 'ibuprofen', label: 'Ibuprofen', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'tourniquet', label: 'Tourniquet' },
  { id: 'thermo', label: 'Thermometer', parts: ['head'], where: 'the mouth', vital: true, sign: 'Temperature' },
  { id: 'compress', label: 'Warm compress', treat: true, site: true },
  { id: 'metronidazole', label: 'Metronidazole', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: true, sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
];
export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
export const REMOVALS = []; // nothing comes off in this task

// Evaluation (D24): one list of actions, shown in alphabetical order so the list does not teach the sequence.
export const ACTIONS = [
  { id: 'privacy', label: 'Offer privacy and a chaperone' },
  { id: 'talk', label: 'Talk to the patient' },
  { id: 'protocol', label: 'Look up the ADTMC protocol' },
  { id: 'test', label: 'Run a pregnancy test' },
  { id: 'examine', label: 'Examine the patient' },
  { id: 'vitals', label: 'Take vital signs' },
  { id: 'treat', label: 'Give treatment' },
  { id: 'recheck', label: 'Recheck the patient' },
  { id: 'disposition', label: 'Decide disposition' },
  { id: 'note', label: 'Write the note' },
];

// Instruction walks these in this order. stage = which of the four TE&O measures (0-3) the step belongs to. Inside the assessment:
// privacy first (TE&O special conditions), complaint → protocol (1a), then apply it (1b): the chart starts with the test, then its
// red flags. why = shown until the step is right, then CARE.means says what was learned.
export const FLOW = [
  { id: 'privacy', stage: 0, title: 'Offer privacy', how: 'Before any question, tap Close the curtain, then tap Offer a female chaperone.',
    why: 'These questions are personal. A patient who feels safe tells you the truth, and the task calls for privacy and a chaperone per local policy.' },
  { id: 'ask', stage: 0, title: 'Ask about the complaint', how: 'Start with what brings her in. Then ask about her last period, how bad the pain is, fever, medication and allergies.',
    why: 'The complaint tells you which protocol to open. Every female patient’s last period is recorded, and medication and allergies decide what is safe to give (ADTMC pp. 13-14).' },
  { id: 'protocol', stage: 0, title: 'Pick the protocol', how: 'Choose the ADTMC protocol that matches her chief complaint. View ADTMC Algorithm, top right, shows every page.',
    why: 'Each protocol has its own red flags and its own treatment. The wrong page means you check for the wrong things.' },
  { id: 'gloves', stage: 0, title: 'Glove up', how: 'Click Exam gloves in the tray.',
    why: 'You are about to handle a urine sample and examine her. The task calls for infection control.' },
  { id: 'test', stage: 0, title: 'Run the pregnancy test', how: 'Tap Tell the provider first. Then drag Pregnancy test from the tray into her hand and read the result.',
    why: '"Check hCG" is the first box on the chart. Do it before anything else on the page.' },
  { id: 'look', stage: 0, title: 'Check for red flags', how: 'Ask about each red flag, then check her belly.', // CARE.lookHow is shown instead
    why: 'One red flag means she sees a provider now, not self-care (ADTMC p. 14).' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.',
    why: 'One abnormal sign means Provider Now: temperature 100.4 °F or higher, or 97 or lower; heart rate under 60 or over 90; breathing 8 or less, or over 20; SpO2 under 93%; BP 130/80 or higher (ADTMC pp. 13-14). You compare the recheck to this set.' },
  { id: 'treat', stage: 1, title: 'Treat', how: 'Give what the protocol allows for this patient: the treatment, how often, and the advice. If there is a red flag, tap Hold treatment.',
    why: 'The protocol sets what a medic may give and how often. Anything else needs a provider.' },
  { id: 'recheck', stage: 1, title: 'Recheck', how: 'Take the vital signs again and ask how she feels now.',
    why: 'A patient can change while you are with her. A second set next to the first shows it.' },
  { id: 'disposition', stage: 2, title: 'Decide where she goes', how: 'Choose the disposition. If she returns to duty, review her with your supervising NCO first, then give return instructions and activity changes.',
    why: 'Anything in the chart’s first diamond, or an abnormal vital sign, is Provider Now. Anything in the second diamond is AEM Now, a medic with more training. With neither, it is self-care, and your NCO reviews her before she leaves (ADTMC pp. 11-14).' },
  { id: 'note', stage: 3, title: 'Write the note', how: 'Record what you found and what you did, including her last period and the test result. Fill in every field, then submit the entry.',
    why: 'The next medic or provider knows only what you wrote. Record what happened, not what you meant to do.' },
];
