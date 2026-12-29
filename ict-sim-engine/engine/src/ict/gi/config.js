// ict/gi/config.js — 081-68W-0239 Treat a Patient With Gastrointestinal Complaint, as a sick-call case.
// Sources: TE&O outline 081-68W-0239 (report date 27 Feb 2026, public release) for the measures, performance steps, warning, caution and
// red flags; MEDCOM Pam 40-7-21 (ADTMC) C-1 (pp. 51-52), C-2 (pp. 53-54) and C-3 (pp. 55-56) for red flags, treatment and advice;
// pp. 11-14 for dispositions, vital-sign and pain ranges and allergies; p. 211 for loperamide, p. 213 for bismuth subsalicylate.
// Patient lines, vital signs and findings are SIMULATED scenario values, not clinical thresholds.
// Three patients (D32): CASES holds what each one says, shows and needs; CARE holds the words that belong to one protocol. A list
// item with `for` is offered only to patients on those protocols; one without is offered to all.
// NEED SOURCE: which IV fluid, how much and how fast for dehydration at sick call. No name, amount or rate is ever shown: it comes from the
// provider or the unit SOP. NEED SOURCE: the order of a belly exam at sick call. It is therefore never graded; only that it was done is.

export const VERSION = '0.1.0';

export const TASK = {
  id: '081-68W-0239', number: '081-68W-0239', verified: false, mos: ['68W'],
  title: 'Treat a Patient With Gastrointestinal Complaint', short: 'Gastrointestinal complaint',
  summary: 'A sick-call visit: ask the right questions, examine the belly, catch the patient who cannot wait, treat, decide where he goes and document it.',
  conditions: 'You are a 68W Combat Medic Specialist assigned to a Battalion Aid Station or Medical Treatment Facility in a garrison or operational environment. A patient with gastrointestinal complaints requires treatment. You have access to MEDCOM Pam 40-7-21 (ADTMC), local SOPs, medications, IV fluids, Class VIII medical supplies, and electronic medical record documentation systems. In this simulation you do not take standing vital signs, and you do not do a rectal exam: a provider does that.', // the second and last sentences are VITAL's own; the TE&O's prerequisite task (0250) and MOPP 4 line are left out
  standards: 'Treat a patient with gastrointestinal complaint, IAW MEDCOM Pam 40-7-21 (ADTMC) and local SOPs. A focused abdominal examination is completed based on chief complaint. Appropriate ADTMC protocol is identified and applied. Treatment is provided based on assessment findings. Patient disposition is determined and return-to-duty instructions are provided. All care is properly documented in the electronic medical record.',
  cautions: ['Failure to identify signs of acute abdomen, gastrointestinal bleeding, or dehydration may result in serious patient harm or death. Immediately notify medical provider of any critical findings.', 'Ensure proper infection control procedures when examining patients with gastrointestinal complaints. Monitor for signs of dehydration and electrolyte imbalance.'],
  refs: ['TE&O 081-68W-0239 Treat a Patient with Gastrointestinal Complaint (27 Feb 2026)', 'MEDCOM Pam 40-7-21, Algorithm-Directed Troop Medical Care, C-1 (pp. 51-52), C-2 (pp. 53-54), C-3 (pp. 55-56), the screening and disposition rules (pp. 11-14), loperamide (p. 211) and bismuth subsalicylate (p. 213)'],
  equipment: ['Exam gloves', 'Stethoscope', 'Vital signs equipment', 'ADTMC (MEDCOM Pam 40-7-21)', 'SF 600 practice entry'],
  scopeIn: ['Diarrhea (C-2): a self-care patient', 'Belly pain (C-3): a patient with a red flag', 'Vomiting with dehydration (C-1): a patient who needs IV fluids and a provider'],
  scopeOut: ['Starting the IV step by step', 'Orthostatic blood pressure, stool tests and any rectal exam', 'C-4 to C-7 as patients'],
};

export const MEASURES = [
  { id: 'M1', title: 'Performed focused assessment using appropriate ADTMC protocol for gastrointestinal complaints' },
  { id: 'M2', title: 'Provided gastrointestinal focused treatment' },
  { id: 'M3', title: 'Identified patient disposition and return to duty instructions' },
  { id: 'M4', title: 'Completed documentation of medical encounter IAW ADTMC or local SOPs' },
];
export const STEPS = MEASURES.map((m, i) => ({ id: `P${i + 1}`, title: ['Assess', 'Treat', 'Disposition', 'Document'][i], ref: `TE&O 081-68W-0239 step ${i + 1}` }));
export const OBJECTIVES = MEASURES.map((m, i) => ({ text: m.title, steps: [`P${i + 1}`] }));

// critical: true = the TE&O's "NO-GO if any step is failed". critical: false = noted in the review, never fails a measure (D32).
const E = (measure, critical, title, coach) => ({ measure, critical, title, coach });
export const ERRORS = {
  GI_NOT_ASKED: E('M1', true, 'A required question was not asked', 'Ask every patient how long, how bad the pain is, about blood, dizziness when he stands, fever and medication.'), // TE&O WARNING and CAUTION; Pam p. 13 note 2, p. 14 note 5; the three charts
  GI_ORDER_PROTOCOL: E('M1', false, 'Protocol picked before hearing the complaint', 'Ask what brings him in first. The chief complaint tells you which protocol to use.'), // TE&O 1a
  GI_PROTOCOL: E('M1', true, 'Wrong ADTMC protocol', 'Match the protocol to the chief complaint.'),
  GI_NO_GLOVES: E('M1', false, 'Gloves not put on', 'Put gloves on before you examine him.'), // TE&O CAUTION; noted as in D24
  GI_RED_FLAG_MISSED: E('M1', true, 'A red flag was not screened', 'Ask about every red flag and decision point the protocol lists.'),
  GI_BELLY_NOT_CHECKED: E('M1', true, 'Belly exam not finished', 'Listen with the stethoscope, press all four areas and bump the table. The task lists a rigid belly, rebound pain and absent bowel sounds as red flags.'), // TE&O Standards, Remarks and Notes
  GI_LOOK_NOTED: E('M1', false, 'Did not look him over', 'Look at his eyes, mouth and skin, and at the shape of his belly.'), // builder's call (D32); swelling is a red flag on C-1 only
  GI_NO_VITALS: E('M1', true, 'First vital signs not taken', 'Take a full set at every visit. An abnormal one means Provider Now, and your recheck needs something to compare to.'), // Pam pp. 13-14; D27
  GI_ALLERGY_NOTED: E('M1', false, 'Allergies not asked', 'Ask every patient about allergies and record them. The provider needs to know.'), // no medicine given (D27)
  GI_TREATMENT: E('M2', true, 'Wrong treatment', 'Give what the protocol calls for. If a red flag calls for no treatment from you, hold it and get a provider now.'),
  GI_IV_NOTED: E('M2', false, 'IV fluids started without a sign of dehydration', 'IV fluids are based on how dehydrated he is. The provider may still want a line; ask first.'), // TE&O 2b; builder's call (D32)
  GI_NO_ALLERGY: E('M2', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'), // Pam p. 14 note 5
  GI_NO_SALICYLATE: E('M2', true, 'Did not check that bismuth is safe for him', 'Before bismuth subsalicylate, ask about ulcers, bleeding problems, a bad reaction to aspirin, and whether he takes aspirin now.'), // contraindications before a medicine, Pam p. 14 note 5; bismuth's own, p. 213
  GI_RELIEF: E('M2', true, 'Advice incomplete or wrong', 'Give the advice the protocol lists, and nothing that could cause harm.'),
  GI_NO_RECHECK: E('M2', true, 'Patient not rechecked', 'Recheck vital signs and symptoms after you treat.'), // TE&O 2d
  GI_INTERVAL: E('M2', true, 'Wrong recheck interval', 'The task gives every 5 or 15 minutes, based on how the patient looks.'), // TE&O 2d
  GI_INTERVAL_5: E('M2', false, 'Rechecked a stable patient every 5 minutes', 'The task allows it. For a stable patient, every 15 minutes is enough.'), // D23, D27
  GI_DISPOSITION: E('M3', true, 'Wrong disposition', 'A red flag or an abnormal vital sign means Provider Now. An item in the chart’s second diamond means AEM Now. With neither, self-care and return to duty.'),
  GI_SENT_HIGHER: E('M3', false, 'Sent higher than the protocol calls for', 'You may always send a patient higher if something worries you. Here the protocol calls for self-care.'), // Pam p. 8 para 15b, p. 12 (D33)
  GI_NO_REVIEW: E('M3', true, 'Self-care patient not reviewed with the supervising NCO', 'Review a self-care patient with your supervising NCO before he leaves.'), // Pam pp. 11-12
  GI_RTD: E('M3', true, 'Return-to-duty instructions or follow-up wrong or incomplete', 'Give the protocol’s activity changes, and tell him when to come back.'),
  GI_JOB_NOTED: E('M3', false, 'Did not ask about his job', 'Ask what he does. A Soldier who handles food cannot go back to it yet.'), // C-2 activity modification, p. 54
  GI_DOC_MISSING: E('M4', true, 'Documentation incomplete', 'Fill in every field.'),
  GI_DOC_WRONG: E('M4', true, 'Documentation does not match the visit', 'Record what you found and what you actually did.'),
  // Evaluation order rules (D24, D27), following TE&O steps 1 → 2 → 3 → 4. A red-flag patient may be treated and referred as soon as the
  // danger is found.
  GI_ORDER_TREAT: E('M2', true, 'Treated before the assessment was finished', 'Ask the required questions, pick the protocol, check the red flags and his belly, and take vital signs before you treat.'),
  GI_ORDER_DISPO: E('M3', true, 'Disposition decided too early', 'Treat first, then decide where he goes.'),
  GI_ORDER_NOTE: E('M4', true, 'Note written before the disposition', 'Write the note after the disposition, so it records the whole visit.'),
  // Wrong picks that are noted for the learner and never fail a measure.
  GI_IRRELEVANT: E('M1', false, 'Asked a question that does not help here', 'Keep your questions on his complaint and its red flags.'),
  GI_WRONG_TOOL: E('M1', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this exam needs, where it belongs.'),
};

// What the shared player (engine/caseplayer.js) needs from this task: which of the codes above it uses, and its own words.
export const CODES = { wrongTool: 'GI_WRONG_TOOL', docMissing: 'GI_DOC_MISSING', summary: ['GI_RED_FLAG_MISSED', 'GI_TREATMENT'] };
export const COPY = { evalComplaint: 'a stomach or bowel complaint', patientsNote: 'Three patients, three different problems. What is right for one is wrong for the next.', toolSteps: 'Gloves and the watch are used by tapping them.',
  directions: 'Directions', lieFirst: 'Ask him to lie back first.', tapArea: 'Tap one of the four areas of his belly.' };
export const DONE = { look: 'Red flags and belly checked' };
// Kinds of pick that are kept as a list (the player adds or removes one at a time).
export const LISTS = ['belly', 'exam'];
// This task's own controls in the Simulation Guide.
export const CONTROLS = [
  ['Look around', 'Drag on empty space (one finger on touch), or press Move view and use its buttons.'],
  ['Zoom', 'Scroll wheel, trackpad or pinch, or the plus and minus buttons in Move view.'],
  ['Use an item', 'Drag it from the tray onto the patient, or tap it and then tap the patient. With a keyboard, press Enter on it and choose where it goes.'],
  ['Gloves and watch', 'Tap them in the tray. They are not placed on the patient.'],
  ['Belly exam', 'Ask him to lie back, then tap each of the four areas over his shirt. Put the stethoscope on his belly to listen. Buttons in the panel do the rest.'],
  ['IV fluids', 'Put them on his arm.'],
  ['ADTMC', 'View ADTMC Algorithm (top right) opens the pamphlet pages for the protocol you picked, or the full list before you pick one. It keeps your place if you close it.'],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];

// The Evaluation results show the learner's own order (engine/casekit.js, orderReview). step = the TE&O step each action belongs
// to. ORDER_CODES = the action an order error points at. Shown only: the order rules themselves are in logic.js.
export const ORDER = [
  { key: 'complaint', step: 1, label: 'Asked what brings him in' },
  { key: 'questions', step: 1, label: 'Asked every required question' },
  { key: 'protocol', step: 1, label: 'Picked a protocol' },
  { key: 'gloves', step: 1, label: 'Put gloves on' },
  { key: 'flags', step: 1, label: 'Checked every red flag and his belly' },
  { key: 'vitals', step: 1, label: 'Took the first vital signs' },
  { key: 'treatment', step: 2, label: 'Decided the treatment' },
  { key: 'recheck', step: 2, label: 'Rechecked the patient' },
  { key: 'disposition', step: 3, label: 'Decided the disposition' },
  { key: 'note', step: 4, label: 'Started the note' },
];
// { late: key } = only when it was done too late; never done at all is its own miss, not an order mistake.
export const ORDER_CODES = { GI_ORDER_PROTOCOL: 'protocol', GI_NO_GLOVES: { late: 'gloves' }, GI_NO_ALLERGY: { late: 'treatment' }, GI_NO_SALICYLATE: { late: 'treatment' }, GI_ORDER_TREAT: 'treatment', GI_NO_RECHECK: { late: 'recheck' }, GI_ORDER_DISPO: 'disposition', GI_ORDER_NOTE: 'note' };

export const OPENER = { id: 'opener', label: 'So what brings you in today?' };

// need: 'M1' = required of every patient: the TE&O's three dangers (acute abdomen, bleeding, dehydration) and the screening rules on Pam
// pp. 13-14; 'M2' = required before medicine is given; 'job' = noted if missed; 'flag' = a red flag or decision point of the patient's
// own protocol; none = off topic. topic = the subject, for "Still to do".
export const QUESTIONS = [
  { id: 'howlong', label: 'How long has this been going on?', need: 'M1', topic: 'how long it has lasted' }, // a decision point on all three charts
  { id: 'pain', label: 'How bad is the pain, from 0 to 10?', need: 'M1', topic: 'how bad the pain is' },
  { id: 'blood', label: 'Any blood or coffee grounds in your vomit? Any blood in your stool, or stool black like tar?', need: 'M1', topic: 'blood' },
  { id: 'dizzy', label: 'Do you get dizzy or light-headed when you stand up?', need: 'M1', topic: 'dizziness when he stands' },
  { id: 'fever', label: 'Have you had a fever?', need: 'M1', topic: 'fever' },
  { id: 'meds', label: 'Are you taking any medication?', need: 'M1', topic: 'medication' },
  { id: 'job', label: 'What is your job?', need: 'job', for: ['C-2'], topic: 'his job' }, // p. 54, activity modification
  { id: 'allergies', label: 'Do you have any allergies?', need: 'M2', topic: 'allergies' },
  { id: 'salicylate', label: 'Any ulcer, bleeding problem, or bad reaction to aspirin? Do you take aspirin now?', need: 'M2', for: ['C-2'], topic: 'ulcers, bleeding problems and aspirin' }, // p. 213
  // C-2 (p. 54).
  { id: 'count', label: 'How many loose stools in the last 24 hours?', need: 'flag', for: ['C-2'], topic: 'how many loose stools' },
  { id: 'recent', label: 'Any antibiotics or a hospital stay recently?', need: 'flag', for: ['C-2'], topic: 'recent antibiotics or a hospital stay' },
  { id: 'bowel', label: 'Any bowel disease, or weight loss you can’t explain?', need: 'flag', for: ['C-2'], topic: 'bowel disease and weight loss' },
  // C-3 (p. 56).
  { id: 'start', label: 'Where did the pain start, and where is it now?', need: 'flag', for: ['C-3'], topic: 'where the pain started and where it is now' },
  { id: 'appetite', label: 'Are you hungry? Any nausea?', need: 'flag', for: ['C-3'], topic: 'appetite and nausea' },
  { id: 'injury', label: 'Any hit or injury to your belly in the last 3 days?', need: 'flag', for: ['C-3'], topic: 'a recent injury' },
  { id: 'health', label: 'How old are you? Any health problems, a weak immune system, or heavy drinking?', need: 'flag', for: ['C-3'], topic: 'age, health problems and drinking' },
  { id: 'testes', label: 'Any pain or swelling in your testicles?', need: 'flag', for: ['C-3'], topic: 'testicle pain' },
  // C-1 (p. 52).
  { id: 'keep', label: 'Can you keep any water down?', need: 'flag', for: ['C-1'], topic: 'keeping water down' },
  { id: 'first', label: 'Did belly pain come first, before the vomiting?', need: 'flag', for: ['C-1'], topic: 'whether pain came first' },
  { id: 'neuro', label: 'Any hit to the head in the last 3 days? Any headache, confusion or vision trouble?', need: 'flag', for: ['C-1'], topic: 'a head injury, headache and confusion' },
  { id: 'history', label: 'Any diabetes or cancer treatment? What are your height and weight?', need: 'flag', for: ['C-1'], topic: 'diabetes, cancer treatment, and height and weight' },
  { id: 'chest', label: 'Any chest pain?', need: 'flag', for: ['C-1', 'C-3'], topic: 'chest pain' },
  { id: 'sunburn', label: 'Do you sunburn easily?', wrong: true },
  { id: 'lenses', label: 'Do you wear contact lenses?', wrong: true },
  { id: 'teeth', label: 'When was your last dental exam?', wrong: true },
  { id: 'knee', label: 'Do your knees click when you run?', wrong: true },
];

// ADTMC protocols exactly as listed in the TE&O.
export const PROTOCOLS = [
  'Nausea/Vomiting', 'Diarrhea', 'Abdominal and Flank Pain', 'Rectal Pain/Itching/Bleeding', 'Constipation', 'Difficulty Swallowing', 'Heartburn',
].map((t, i) => ({ v: `C-${i + 1}`, t: `C-${i + 1} ${t}` }));

// The pamphlet's own pages for C-1 to C-7 (pp. 51-64), shown by "View ADTMC Algorithm" (decisions D28): the instructions, then the
// algorithm on the next page. both = the note shows on both.
export const ADTMC_SOURCE = 'MEDCOM Pam 40-7-21, 13 November 2019';
const PAGE_NOTES = {
  'C-2': { note: 'Page 53 says food workers must not handle food until symptoms have resolved. The chart on page 54 adds 48 hours. This task uses 48 hours.', both: true },
  'C-7': { note: 'This page lists ranitidine. In April 2020 the FDA asked for all of it to be taken off the market. In November 2025 it approved a reformulated tablet. Ask your provider what to use.', both: true },
};
export const ADTMC_PAGES = PROTOCOLS.map((p, i) => ({ ...p, ...PAGE_NOTES[p.v],
  instructions: { src: `assets/adtmc/c-${i + 1}-instructions.webp`, page: 51 + 2 * i }, algorithm: { src: `assets/adtmc/c-${i + 1}-algorithm.webp`, page: 52 + 2 * i } }));

// The four areas of the belly, named by HIS right and left.
export const AREAS = [{ v: 'ru', t: 'Right upper' }, { v: 'lu', t: 'Left upper' }, { v: 'rl', t: 'Right lower' }, { v: 'll', t: 'Left lower' }];
// The rest of the exam. flag = the protocols on which leaving it out misses a red flag ('all' = the TE&O's own list); without it, noted only.
// tool = done with a tray item instead of a button. topic = its name in "Still to do", todo = in the review.
export const EXAM = [
  { v: 'look', t: 'Eyes, mouth and skin', topic: 'his eyes, mouth and skin', todo: 'look at his eyes, mouth and skin' }, // jaundice, C-3; dehydration, TE&O CAUTION
  { v: 'shape', t: 'Shape of his belly', topic: 'the shape of his belly', todo: 'look at the shape of his belly', flag: ['C-1'] }, // abdominal distension, p. 52
  { v: 'steth', t: 'Bowel sounds', topic: 'bowel sounds', todo: 'listen to his belly', flag: 'all', tool: true }, // absent bowel sounds, TE&O Notes
  { v: 'bump', t: 'Bump the table', topic: 'pain when the table is bumped', todo: 'bump the table', flag: 'all' }, // rebound tenderness, TE&O Notes; "bump chair", pp. 55-56
];

export const TREATMENTS = [
  { v: 'bismuth', t: 'Bismuth subsalicylate liquid', med: true }, // C-2, 1st line
  { v: 'loperamide', t: 'Loperamide 2 mg tablets', med: true }, // C-2, 2nd line, after the provider is asked
  { v: 'bisacodyl', t: 'Bisacodyl 5 mg tablets', med: true }, // a laxative, C-5
  { v: 'ibuprofen', t: 'Ibuprofen 200 mg tablets', med: true },
  { v: 'fluids', t: 'IV fluids' }, // TE&O 2b
  { v: 'refer', t: 'Hold treatment: a red flag is present' },
];
export const SIGS = [
  { v: 'bid7', t: 'Twice a day for 7 days' },
  { v: 'order', t: 'Fluid and rate from the provider or your SOP' }, // NEED SOURCE for a fluid, amount or rate
  { v: 'h1', t: '30 mL every hour as needed, no more than 8 doses in 24 hours, up to 2 days' }, // p. 213
  { v: 'fast', t: 'As much as he can take until he feels better' },
];
// ok = must be given (self-care) or allowed (referred); optional = allowed, never required; neither = could cause harm.
export const RELIEF = [
  { v: 'clear', t: 'Clear liquids for 24 hours: broth, juice, sports drinks, soda with no caffeine', ok: true, for: ['C-2'] }, // p. 53
  { v: 'aspirin', t: 'Take aspirin if your stomach cramps', for: ['C-2'] }, // a second salicylate, p. 213
  { v: 'brat', t: 'Then plain food: bananas, rice, applesauce, toast', ok: true, for: ['C-2'] }, // p. 53
  { v: 'wash', t: 'Wash your hands after the bathroom and before you eat', ok: true, for: ['C-2'] }, // p. 53
  { v: 'coffee', t: 'Coffee and energy drinks will keep your strength up', for: ['C-2'] }, // caffeine free, p. 53
  { v: 'black', t: 'The medicine can turn your stool or tongue black', ok: true, for: ['C-2'] }, // p. 213; side effects are part of giving a medicine, p. 14 note 5
  { v: 'stay', t: 'Stay here: a provider will see you now', ok: true, for: ['C-1', 'C-3'] },
  { v: 'npo', t: 'Ask the provider before you eat or drink anything', optional: true, for: ['C-1', 'C-3'] }, // NEED SOURCE for eating and drinking before surgery: offered, never required
  { v: 'tomorrow', t: 'Take ibuprofen and come back tomorrow if it still hurts', for: ['C-3'] },
  { v: 'chug', t: 'Drink a full canteen of water right now', for: ['C-1'] }, // small sips, slowly, p. 51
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
export const RETURN_IF = [ // pp. 53-54
  { v: 'week', t: 'Come back if it lasts more than a week', ok: true },
  { v: 'worse', t: 'Come back if it gets worse, or you see blood or have bad belly pain', ok: true },
  { v: 'faint', t: 'Come back if you get dizzy or faint when you stand', ok: true },
  { v: 'never', t: 'No need to come back', ok: false },
];
export const ACTIVITY = [
  { v: 'none', t: 'No activity changes' },
  { v: 'gloves', t: 'He can cook if he wears gloves; a restroom within 2 minutes' },
  { v: 'c2', t: 'No food handling until 48 hours after it stops; a restroom within 2 minutes' }, // p. 54
  { v: 'quarters', t: 'Quarters for 24 hours' },
];
// How often to recheck (TE&O 2d: every 5 or 15 minutes based on patient presentation). CASES.intervals = what is right for him.
export const EVERY = [{ v: '5', t: 'Every 5 minutes' }, { v: '15', t: 'Every 15 minutes' }, { v: '60', t: 'Every hour' }, { v: 'none', t: 'No need to recheck' }];
// What the medic can ask while rechecking; only 'now' is the symptom check (its reply is the case's `now`).
export const RECHECK_ASKS = [
  { id: 'hand', label: 'Are you left-handed?', wrong: true, answer: 'No, right-handed.' },
  { id: 'now', label: 'How do you feel now? Any new symptoms?' },
  { id: 'glasses', label: 'Do you wear glasses?', wrong: true, answer: 'Just for reading.' },
];

export const COMPLAINTS = [
  { v: 'pain', t: 'Belly pain' },
  { v: 'constipated', t: 'Constipation' },
  { v: 'diarrhea', t: 'Diarrhea' },
  { v: 'vomiting', t: 'Vomiting' },
];
const DIZZY = [{ v: 'yes', t: 'Yes' }, { v: 'no', t: 'No' }, { v: 'none', t: 'Not asked' }];
// This task's own note field, shown after the vital signs. answer = what an honest note says for what this learner did.
export const NOTE_EXTRA = [
  { id: 'dizzy', label: 'Dizzy when he stands', options: () => DIZZY, answer: (c, a) => (a.asked.includes('dizzy') ? c.dizzy : 'none') },
];
// How each finding is uncovered: by = a question; area = one belly area; belly = all four areas; exam = that part of the exam; tool = a vital-sign item.
export const FINDINGS = [
  { v: 'noblood', t: 'No blood in vomit or stool', by: 'blood' },
  { v: 'bloody', t: 'Blood in the stool' },
  { v: 'loose4', t: '4 loose stools in 24 hours', by: 'count', for: ['C-2'] },
  { v: 'severe', t: 'Severe pain, 7 of 10', by: 'pain', for: ['C-3'] },
  { v: 'moved', t: 'Pain moved from the belly button to the lower right', by: 'start', for: ['C-3'] },
  { v: 'rlq', t: 'Tight and sore in the lower right belly', area: 'rl', for: ['C-3'] },
  { v: 'rebound', t: 'Pain when the table is bumped', exam: 'bump', for: ['C-3'] },
  { v: 'nofluids', t: 'Cannot keep water down', by: 'keep', for: ['C-1'] },
  { v: 'appetite', t: 'Not hungry; nausea after the pain began', by: 'appetite', for: ['C-3'] },
  { v: 'dry', t: 'Dry lips and tongue', exam: 'look', for: ['C-1'] },
  { v: 'soft', t: 'Belly soft in all four areas', belly: true, for: ['C-1', 'C-2'] },
  { v: 'sounds', t: 'Bowel sounds heard', exam: 'steth' },
  { v: 'fever', t: 'Fever', tool: 'thermo' },
  { v: 'fast', t: 'Heart rate over 90', tool: 'spo2' },
  { v: 'lowbp', t: 'Blood pressure 100/60 or lower', tool: 'cuff' },
];

// The words that belong to one protocol. whyBy replaces the step's general why; means = what the finished step tells you about this
// patient; dispoWhy = why a wrong disposition is wrong for him; coach replaces the general ERRORS wording.
const HIGHER = 'On the job you may always send a patient higher if something worries you (ADTMC p. 12).';
const examHow = (p, more) => `Ask about each ${p} red flag. Then have him lie back: look, listen with the stethoscope, press all four areas and bump the table, in any order. ${more}`;
export const CARE = {
  'C-2': {
    askHow: 'Start with what brings him in. Then ask how long, how bad the pain is, about blood, dizziness, fever, medication, allergies, his job, and anything that makes bismuth unsafe for him.',
    lookHow: examHow('C-2', 'Feel for a belly that is hard instead of soft.'),
    askNotes: { salicylate: 'Bismuth subsalicylate is related to aspirin. A yes to any of these, or black or bloody stool, means no bismuth until a provider decides (ADTMC p. 213).', job: 'He handles food. That changes what he can do when he leaves (ADTMC p. 54).' },
    flagAsks: 'Ask how many loose stools, about recent antibiotics or a hospital stay, and about bowel disease or weight loss.',
    flagWhy: 'He has a C-2 red flag.',
    relief: 'Clear liquids for 24 hours, then plain food. Wash hands. The medicine can turn stool or tongue black.',
    dispoWhy: { aem: `AEM Now is for more than 6 loose stools in 24 hours, 3 days or more, or signs of fluid loss. He has none of these. ${HIGHER}`, provider: `There is no red flag here, and his vital signs are normal. ${HIGHER}`, evac: 'There is no red flag here, and a provider is always told before anyone is evacuated.' },
    order: 'Ask what brings him in and the required questions, pick the protocol, put gloves on, check the red flags and his belly, and take vital signs. Then treat, recheck, decide the disposition, and write the note last.',
    whyBy: {
      look: 'Diarrhea usually stops on its own. Bleeding, severe pain, recent antibiotics or bowel disease mean Provider Now. More than 6 loose stools in 24 hours, 3 days or more, or fluid loss means AEM Now (ADTMC p. 54).',
      treat: 'C-2 lists bismuth subsalicylate first. Loperamide is second, and only after you talk to the provider (ADTMC pp. 53-54). Page 211 lists belly pain as a reason not to give it, and he has cramps.',
      disposition: 'He cooks for the whole unit. C-2 keeps him away from food until 48 hours after it stops (ADTMC p. 54). A self-care patient is reviewed with your NCO before he leaves (ADTMC pp. 11-12).',
    },
    means: {
      ask: 'One day of diarrhea, pain 2 of 10. Pain of 5 or 6 goes to an AEM, 7 or more to a provider (ADTMC p. 13). No blood, not dizzy, no fever, and nothing that rules out bismuth. He is a cook: remember that for later.',
      protocol: 'C-2 covers diarrhea. Its page tells you what to rule out and what you may give.',
      gloves: 'You are ready to examine him. Gloves come off and hands get washed before the next patient.',
      look: 'Four loose stools is under the limit of 6. No recent antibiotics or bowel disease. His belly is soft, with loud bowel sounds, and the bump does not hurt. No red flag so far.',
      vitals: 'All four are normal, and he is not dizzy when he stands. No sign of fluid loss. On the job, also check him sitting, then standing: heart rate up 20 or more, or blood pressure down 20 (top) or 10 (bottom), is abnormal (ADTMC p. 13).',
      treat: 'He knows how much to take, the daily limit, what to eat and drink, and that black stool can come from the medicine.',
      recheck: 'Nothing got worse and his vital signs are still normal, so you can decide the disposition.',
      disposition: 'Self-care, reviewed with your NCO. No food handling until 48 hours after it stops, a restroom close by, and clear reasons to come back. Tell your NCO if others are sick or DFAC food is suspected: it could be an outbreak (ADTMC p. 51).',
      note: 'The note matches the visit, including what you ruled out.',
    },
    coach: {
      GI_RED_FLAG_MISSED: 'C-2 red flags: vomiting blood or coffee grounds, black stool, severe belly pain, significant weight loss. A recent hospital stay, recent antibiotics, bloody diarrhea or bowel disease also mean Provider Now. More than 6 loose stools in 24 hours, signs of fluid loss, or 3 days or more means AEM Now.',
      GI_TREATMENT: 'C-2: bismuth subsalicylate, 30 mL every hour as needed, no more than 8 doses in 24 hours, for up to 2 days. Loperamide only after you talk to the provider. He can drink, so no IV.',
      GI_RELIEF: 'Clear liquids for 24 hours, then bananas, rice, applesauce and toast. Wash hands after the bathroom and before eating. The medicine can turn stool or tongue black. No aspirin with it, and no caffeine.',
      GI_DISPOSITION: 'No red flag, nothing on the AEM list and normal vital signs: self-care and return to duty. A provider is always told before anyone is evacuated.',
      GI_SENT_HIGHER: `No red flag, nothing on the AEM list and normal vital signs: C-2 calls for self-care and return to duty. ${HIGHER}`,
      GI_RTD: 'C-2: no food handling until symptoms have been gone for 48 hours, and a restroom within 2 minutes. Come back if it lasts more than a week, gets worse, or he gets dizzy or faint when he stands.',
      GI_ORDER_PROTOCOL: 'Ask what brings him in first. “Diarrhea” tells you to open C-2.',
    },
  },
  'C-3': {
    askHow: 'Start with what brings him in. Then ask how long, how bad the pain is, about blood, dizziness, fever, medication and allergies.',
    lookHow: examHow('C-3', 'Feel for a belly that is hard instead of soft, and for pain in one spot.'),
    recheckHow: 'The provider is told right away. While you wait, take the vital signs again, ask how he feels, and set how often you will check.',
    askNotes: { start: 'Pain that starts around the belly button and moves to the lower right is a sign of appendicitis (ADTMC p. 55).', appetite: 'Appendicitis often comes with a loss of appetite (ADTMC p. 55).' },
    flagAsks: 'Ask where the pain started and where it is now, and about appetite, injury, chest pain, age and health, and testicle pain.',
    flagWhy: 'He has C-3 red flags.',
    relief: 'Have him stay. A provider will see him now.',
    dispoWhy: { aem: 'AEM Now is for patients without a red flag. He has several: severe pain, and pain in the lower right belly.', rtd: 'He has C-3 red flags. Belly pain like this can need surgery.', evac: 'The provider has to know. He has C-3 red flags.' },
    order: 'Ask what brings him in, pick the protocol and find a red flag, such as severe pain, lower right pain or a fever. Then hold treatment and send for the provider right away. Put gloves on before you touch him. Finish the questions, belly exam and vital signs, recheck while you wait, and write the note last.',
    whyBy: {
      look: 'It is easy to call this a stomach bug. A hard belly, pain when the table is bumped, or pain in the lower right means a provider now: he may need surgery (ADTMC pp. 55-56).',
      treat: 'C-3 self-care is water, fiber and a food diary, and only after a serious problem is ruled out. With a red flag the provider decides the treatment, not you.',
    },
    means: {
      ask: 'Pain 7 of 10. Seven or more is severe: that alone means a provider (ADTMC p. 13). Tell the provider now, not at the end. The next steps are what you do while the provider is on the way.',
      protocol: 'C-3 covers belly pain. Its page tells you what to rule out next.',
      gloves: 'You are ready to examine him.',
      look: 'The pain moved from the belly button to the lower right. He is not hungry, that area is tight and sore, and bumping the table hurts. It could be appendicitis. Update the provider.',
      vitals: 'Temp 100.9 °F is a fever: 100.4 or higher. Heart rate 98 is abnormal too, because ADTMC uses over 90 (p. 13). Either one alone means Provider Now.',
      treat: 'Treatment is held because of the red flags. No medicine from the tray fits this patient.',
      recheck: 'His fever and heart rate are a little higher. Give the provider both sets.',
      disposition: 'Provider Now. The severe pain, the lower right belly and the fever each decide this.',
      note: 'The note shows the provider how the pain moved, what the exam found, and the fever.',
    },
    coach: {
      GI_RED_FLAG_MISSED: 'C-3 red flags: abnormal vital signs, a rigid belly or rebound pain, severe pain, fever with yellow skin and right upper pain, pregnancy, alcoholism, a weak immune system, lower right pain. Black stool, coffee-ground vomit, pain around the belly button, a belly injury in the last 72 hours, age 40 or more, or chest pain with nausea also mean Provider Now. Loss of appetite, nausea after the pain, a week or more, or testicle symptoms mean AEM Now.',
      GI_TREATMENT: 'C-3: hold treatment when there is a red flag, and get a provider now. A pill from the tray does not treat this.',
      GI_RELIEF: 'Have him stay for the provider. Never send this patient away to wait and see.',
      GI_DISPOSITION: 'Severe pain and pain in the lower right belly are C-3 red flags, and a fever is an abnormal vital sign: Provider Now.',
      GI_ORDER_TREAT: 'Pick the protocol and find a red flag first. Then you can hold treatment right away.',
      GI_ORDER_DISPO: 'Find a red flag first: the severe pain, the lower right belly or the fever. Then send him to the provider right away.',
      GI_ORDER_PROTOCOL: 'Ask what brings him in first. “My stomach hurts” tells you to open C-3.',
    },
  },
  'C-1': {
    askHow: 'Start with what brings him in. Then ask how long, how bad the pain is, about blood, dizziness, fever, medication and allergies.',
    lookHow: examHow('C-1', 'Look for a swollen belly, and feel for one that is hard instead of soft.'),
    recheckHow: 'The provider is told right away. While you wait, take the vital signs again, ask how he feels, and set how often you will check.',
    askNotes: { keep: 'A Soldier who cannot keep liquids down will need IV fluids (ADTMC p. 51).' },
    flagAsks: 'Ask whether he can keep water down, whether pain came first, and about a head injury, headache, diabetes, cancer treatment, height and weight, and chest pain.',
    flagWhy: 'He is dehydrated, and his vital signs are abnormal.',
    relief: 'Have him stay. A provider will see him now. No big drinks: C-1 starts with ice chips and small sips.',
    dispoWhy: { aem: 'The C-1 chart sends fluid loss to an AEM. But his heart rate and blood pressure are abnormal, and an abnormal vital sign is always Provider Now (ADTMC p. 14, note 10).', rtd: 'He cannot keep water down, and his heart rate and blood pressure are abnormal.', evac: 'The provider has to know. He is dehydrated and his vital signs are abnormal.' },
    order: 'Ask what brings him in, pick the protocol and find a sign of dehydration, such as dizziness, no water staying down or a fast heart rate. Then put gloves on, start IV fluids and send for the provider right away. Finish the questions, belly exam and vital signs, recheck after the fluids are running, and write the note last.',
    whyBy: {
      look: 'Vomiting has many causes. Blood, pain that came first, a swollen belly, chest pain, or a head injury means Provider Now. Not keeping water down means he is running out of fluid (ADTMC p. 52).',
      vitals: 'A fast heart rate and low blood pressure show how much fluid he has lost. ADTMC calls a heart rate over 90, or 100/60 or lower with dizziness, abnormal: Provider Now (pp. 13-14).',
      treat: 'C-1 starts with ice chips and small sips. When a Soldier cannot keep liquids down, it calls for IV fluids (ADTMC p. 51). The task bases IV fluids on how dehydrated he is.',
    },
    means: {
      ask: 'Two days of vomiting, and he nearly fell when he stood up. Dizziness on standing points to fluid loss. Tell the provider now, not at the end. The next steps are what you do while the provider is on the way.',
      protocol: 'C-1 covers vomiting. Its page tells you what to rule out and when he needs an IV.',
      gloves: 'You are ready to examine him and start an IV.',
      look: 'Water will not stay down. No blood, no head injury, no chest pain, and the belly is soft and flat. The danger here is fluid loss.',
      vitals: 'Heart rate 116 is over 90. Blood pressure 98/58 is 100/60 or lower, and he is dizzy, so it counts as abnormal (ADTMC p. 13). Either one means Provider Now.',
      treat: 'The IV is running. The provider or your SOP sets which fluid and how fast, so this practice does not name one.',
      recheck: 'His heart rate is coming down and his blood pressure is coming up, but both are still abnormal. Give the provider both sets.',
      disposition: 'Provider Now. The chart alone says AEM, but abnormal vital signs move him up.',
      note: 'The note shows the provider how dehydrated he was, what you started, and both abnormal vital signs.',
    },
    coach: {
      GI_NO_VITALS: 'Take a full set of vital signs. His heart rate and blood pressure show how dehydrated he is, and they change where he goes.',
      GI_RED_FLAG_MISSED: 'C-1 red flags: vomiting blood or coffee grounds, black stool, neurologic symptoms, chest pain, belly pain followed by nausea, a swollen belly. Chemotherapy, BMI under 18, diabetes, or a head injury in the last 72 hours also mean Provider Now. More than 72 hours, signs of fluid loss, or not keeping liquids down mean AEM Now, or Provider Now if a vital sign is abnormal.',
      GI_BELLY_NOT_CHECKED: 'Look for a swollen belly, listen with the stethoscope, press all four areas and bump the table. A swollen belly is a C-1 red flag, and the task lists the rest.',
      GI_TREATMENT: 'He cannot keep liquids down, so C-1 calls for IV fluids, with the fluid and rate from the provider or your SOP. Holding treatment leaves him dehydrated.',
      GI_RELIEF: 'Have him stay for the provider. A full canteen will come right back up.',
      GI_DISPOSITION: 'The C-1 chart sends fluid loss to an AEM, but a heart rate of 116 and a blood pressure of 98/58 with dizziness are abnormal, and that is always Provider Now.',
      GI_NO_RECHECK: 'Recheck him after the fluids are running, so you can tell whether they are helping.',
      GI_ORDER_TREAT: 'Pick the protocol and find a sign of dehydration first. Then you can start fluids right away.',
      GI_ORDER_DISPO: 'Find the danger first: dizziness, no water staying down, or the abnormal vital signs. Then send him to the provider right away.',
      GI_ORDER_PROTOCOL: 'Ask what brings him in first. “Throwing up” tells you to open C-1.',
    },
  },
};

// redFlag = what has to be found before he can be held, given fluids or referred: any of these findings, or a yes to any of these questions (asked).
// For C a low blood pressure counts before dizziness is asked about: he is dizzy, and nobody fails for acting on it early.
// ivOk = IV fluids are only noted for him (D32). intervals = the recheck intervals that are right for him. dizzy = the honest note entry.
// belly = what he says when each area is pressed; feel = what the hand finds, once all four are checked; found = the rest of the exam.
// readings = [first, recheck, recheck without fluids]; vitalsNote's 'base' must match the first set. scene = how the 3D patient looks.
export const CASES = [
  { id: 'A', label: 'Patient A', protocol: 'C-2', treatment: 'bismuth', sig: 'h1', disposition: 'rtd', activity: 'c2', intervals: ['15'],
    complaint: '“I’ve had diarrhea since yesterday.”', noteComplaint: 'diarrhea', dizzy: 'no',
    findings: ['noblood', 'loose4', 'soft', 'sounds'], expose: [], site: 'belly', siteName: 'his belly', now: 'About the same. I haven’t had to go again since I got here.',
    answers: { sunburn: 'No. Why?', lenses: 'No.', teeth: 'A few months ago, I think.', knee: 'Not that I’ve noticed.',
      howlong: 'It started yesterday morning. I’m keeping water down fine.', pain: 'Just some cramps. Maybe a 2 out of 10.', blood: 'No, nothing like that. It’s just watery.', dizzy: 'No, I’m fine standing.', fever: 'No.', meds: 'No, nothing.', job: 'I’m a cook. I’m on the line at the DFAC.', allergies: 'None.', salicylate: 'No, none of that. I don’t take aspirin.',
      count: 'Four.', recent: 'No, neither one.', bowel: 'No.' },
    belly: { ru: 'That’s fine.', lu: 'That’s fine too.', rl: 'A little crampy. It doesn’t really hurt.', ll: 'Same. Just crampy.' }, feel: 'Soft in all four areas. No one spot is worse.',
    found: { look: 'His eyes and skin look normal. His mouth is moist.', shape: 'Flat. No swelling.', steth: 'Loud, gurgling bowel sounds.', bump: 'It does not bother him.' },
    readings: { cuff: ['BP 118/74', 'BP 116/74'], spo2: ['HR 78, SpO2 99%', 'HR 76, SpO2 98%'], thermo: ['Temp 98.6 °F', 'Temp 98.5 °F'], watch: ['RR 14', 'RR 15'] },
    vitalsNote: [{ v: 'high', t: 'BP 138/88, HR 78, RR 14, SpO2 99%, 98.6 °F' }, { v: 'base', t: 'BP 118/74, HR 78, RR 14, SpO2 99%, 98.6 °F' }, { v: 'hot', t: 'BP 118/74, HR 96, RR 14, SpO2 99%, 100.8 °F' }],
    scene: { site: 'belly', look: 'f', iv: true } },
  { id: 'B', label: 'Patient B', protocol: 'C-3', treatment: 'refer', sig: '', disposition: 'provider', redFlag: { any: ['severe', 'moved', 'rlq', 'rebound', 'fever', 'fast'] }, ivOk: true, intervals: ['5', '15'],
    complaint: '“My stomach has been hurting since last night.”', noteComplaint: 'pain', dizzy: 'no',
    findings: ['noblood', 'severe', 'moved', 'appetite', 'rlq', 'rebound', 'sounds', 'fever', 'fast'], expose: [], site: 'belly', siteName: 'his belly', now: 'It’s worse. It hurts to move.',
    answers: { sunburn: 'No, not really.', lenses: 'No, never.', teeth: 'Last spring.', knee: 'No.',
      howlong: 'Since about 2100 last night.', pain: 'It’s a 7 out of 10 now.', blood: 'No.', dizzy: 'No, not dizzy.', fever: 'I felt hot this morning. I didn’t check.', meds: 'No.', allergies: 'No, no allergies.',
      start: 'It started around my belly button. Now it’s down low on my right side.', appetite: 'No, I don’t want food. I started feeling sick after the pain came.', injury: 'No.', chest: 'No, just my belly.', health: 'I’m 22. No health problems. A beer on the weekend, that’s it.', testes: 'No.' },
    belly: { ru: 'That’s okay.', lu: 'That’s okay.', rl: 'Ow! Right there. That’s the spot.', ll: 'I feel that over on my right side.' }, feel: 'Soft on the left and up high. Low on the right his belly is tight, and he guards it.',
    found: { look: 'His eyes and skin are not yellow. He is sweating and holds very still.', shape: 'Flat. No swelling.', steth: 'Bowel sounds are there, but quiet.', bump: 'He winces and grabs his lower right side. “That hurt.”' },
    readings: { cuff: ['BP 124/76', 'BP 126/78'], spo2: ['HR 98, SpO2 98%', 'HR 102, SpO2 98%'], thermo: ['Temp 100.9 °F', 'Temp 101.2 °F'], watch: ['RR 18', 'RR 19'] },
    vitalsNote: [{ v: 'normal', t: 'BP 124/76, HR 78, RR 18, SpO2 98%, 98.6 °F' }, { v: 'low', t: 'BP 96/58, HR 98, RR 18, SpO2 98%, 98.6 °F' }, { v: 'base', t: 'BP 124/76, HR 98, RR 18, SpO2 98%, 100.9 °F' }],
    scene: { site: 'belly', look: 'a', iv: true } },
  { id: 'C', label: 'Patient C', protocol: 'C-1', treatment: 'fluids', sig: 'order', disposition: 'provider', redFlag: { any: ['nofluids', 'fast', 'lowbp'], asked: ['dizzy'] }, intervals: ['5', '15'],
    complaint: '“I can’t stop throwing up.”', noteComplaint: 'vomiting', dizzy: 'yes',
    findings: ['noblood', 'nofluids', 'dry', 'soft', 'sounds', 'fast', 'lowbp'], expose: [], site: 'belly', siteName: 'his belly', now: 'A little better. Still dizzy.', nowUntreated: 'Worse. I feel like I’m going to pass out.',
    answers: { sunburn: 'No, not at all.', lenses: 'No.', teeth: 'Before I came here.', knee: 'Uh, no.',
      howlong: 'Two days now.', pain: 'It’s just sore from throwing up. Maybe a 2 out of 10.', blood: 'No blood. No black stool either.', dizzy: 'Yeah. I almost fell over getting out of bed.', fever: 'I don’t think so.', meds: 'No.', allergies: 'Nope.',
      keep: 'No. Even water comes right back up, since yesterday.', first: 'No, the throwing up came first.', neuro: 'No, I didn’t hit my head. No headache. I’m thinking and seeing fine.', history: 'No, neither one. I’m 5-10, 170 pounds.', chest: 'No.' },
    belly: { ru: 'A little sore.', lu: 'Sore, but okay.', rl: 'That’s fine.', ll: 'That’s fine.' }, feel: 'Soft in all four areas. A little sore up high, from the vomiting.',
    found: { look: 'His lips and tongue are dry. His eyes and skin are not yellow.', shape: 'Flat. No swelling.', steth: 'Normal bowel sounds.', bump: 'It does not bother him.' },
    readings: { cuff: ['BP 98/58', 'BP 100/60', 'BP 94/56'], spo2: ['HR 116, SpO2 97%', 'HR 106, SpO2 98%', 'HR 122, SpO2 97%'], thermo: ['Temp 99.0 °F', 'Temp 98.9 °F', 'Temp 99.0 °F'], watch: ['RR 20', 'RR 18', 'RR 20'] },
    vitalsNote: [{ v: 'base', t: 'BP 98/58, HR 116, RR 20, SpO2 97%, 99.0 °F' }, { v: 'normal', t: 'BP 118/76, HR 76, RR 16, SpO2 97%, 99.0 °F' }, { v: 'hot', t: 'BP 118/76, HR 116, RR 20, SpO2 97%, 102.0 °F' }],
    scene: { site: 'belly', look: 'b', iv: true } },
];
export const VITALS_NONE = { v: 'none', t: 'Not taken, or not a full set' };

// The instrument tray. Same fields as the other sick-call tasks'. at = { screen: kind of pick } where an item is not a treatment. many = its name is a plural.
export const TOOLS = [
  { id: 'loperamide', label: 'Loperamide', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'gloves', label: 'Exam gloves', parts: [], self: true },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: true, sign: 'Blood pressure' },
  { id: 'steth', label: 'Stethoscope', treat: true, parts: ['belly'], where: 'the belly', at: { look: 'exam', examine: 'exam' } },
  { id: 'ibuprofen', label: 'Ibuprofen', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], margin: 16, where: 'a finger', vital: true, sign: 'Pulse and oxygen' },
  { id: 'bismuth', label: 'Bismuth liquid', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'tourniquet', label: 'Tourniquet' },
  { id: 'thermo', label: 'Thermometer', parts: ['head'], where: 'the mouth', vital: true, sign: 'Temperature' },
  { id: 'fluids', label: 'IV fluids', treat: true, parts: ['arm', 'hand'], where: 'the arm', many: true },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: true, sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
  { id: 'bisacodyl', label: 'Bisacodyl', treat: true, parts: ['head'], where: 'the mouth' },
];
export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
export const REMOVALS = []; // nothing comes off in this task

// Evaluation (D24): one list of actions, shown in alphabetical order so the list does not teach the sequence.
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

// Instruction walks these in this order. stage = which of the four TE&O measures (0-3) the step belongs to. why = shown until the step is
// right, then CARE.means says what was learned.
export const FLOW = [
  { id: 'ask', stage: 0, title: 'Ask about the complaint', how: 'Start with what brings him in.', // CARE.askHow is shown instead
    why: 'The complaint tells you which protocol to open. Blood, bad pain and dizziness are the first signs of the three dangers this task warns about: bleeding, a belly that needs surgery, and dehydration.' },
  { id: 'protocol', stage: 0, title: 'Pick the protocol', how: 'Choose the ADTMC protocol that matches his chief complaint. View ADTMC Algorithm, top right, shows every page.',
    why: 'Each protocol has its own red flags and its own treatment. The wrong page means you check for the wrong things.' },
  { id: 'gloves', stage: 0, title: 'Glove up', how: 'Click Exam gloves in the tray.',
    why: 'Stomach infections spread by touch. The task calls for infection control.' },
  { id: 'look', stage: 0, title: 'Check red flags and his belly', how: 'Ask about each red flag, then examine his belly.', // CARE.lookHow is shown instead
    why: 'One red flag means he sees a provider now, not self-care (ADTMC p. 14).' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.',
    why: 'One abnormal sign means Provider Now: temperature 100.4 °F or higher, or 97 or lower; heart rate under 60 or over 90; breathing 8 or less, or over 20; SpO2 under 93%; BP 130/80 or higher, or 100/60 or lower with dizziness (ADTMC pp. 13-14).' },
  { id: 'treat', stage: 1, title: 'Treat', how: 'Give what the protocol calls for: the treatment, the directions, and the advice. If a red flag means he should get nothing from you, tap Hold treatment.',
    why: 'The protocol sets what a medic may give and how often. Anything else needs a provider.' },
  { id: 'recheck', stage: 1, title: 'Recheck', how: 'Take the vital signs again, ask how he feels now, and set how often you will check.',
    why: 'A patient can change while you are with him. A second set next to the first shows it.' },
  { id: 'disposition', stage: 2, title: 'Decide where he goes', how: 'Choose the disposition. If he returns to duty, review him with your supervising NCO first, then give return instructions and activity changes.',
    why: 'A red flag, anything in the chart’s first diamond, or an abnormal vital sign is Provider Now. Anything in the second diamond is AEM Now, a medic with more training. With neither, it is self-care, and your NCO reviews him before he leaves (ADTMC pp. 11-14).' },
  { id: 'note', stage: 3, title: 'Write the note', how: 'Record what you found and what you did, including what you ruled out. Fill in every field, then submit the entry.',
    why: 'The next medic or provider knows only what you wrote. Record what happened, not what you meant to do.' },
];
