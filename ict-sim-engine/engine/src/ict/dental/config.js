// ict/dental/config.js — 081-68W-0168 Treat Dental Emergencies, as a sick-call case.
// Sources: TE&O outline 081-68W-0168 (report date 27 Feb 2026, public release) for the measures, performance steps, DANGER, WARNING and CAUTION;
// the JTS-hosted guideline "Management of Dental Emergencies in the Deployed Setting" (V1, 17 Nov 2026; "dental CPG" below) pp. 3, 10-12, 19, 55, 64-66,
// 82-83, 107-108, 147; MEDCOM Pam 40-7-21 (ADTMC) L-2 (pp. 162-163), pp. 12-14, 87, 181, 183; TCCC Guidelines 01 May 2026, section 4c; JTS CPG 63 (pp. 4,
// 10, 21).
// Filling steps and some signs: Navy Dental Technician, Volume 1, ch. 6, Hospital Corpsman 1 & C (10670-C) and Hospital Corpsman (14295) p. 4-55, older manuals
// read on a third-party site, not current Army doctrine (D31).
// Patients, what they say, vital signs and findings are SIMULATED scenario values, not clinical thresholds.
// Three patients (D31): CASES holds what each one says, shows and needs; CARE holds the words that belong to one of them. A list item with
// `for` is offered only to that patient; one without is offered to all.
// NEED SOURCE: a current military source for placing a temporary filling; how soon a lost filling must be seen; eating and drinking before jaw surgery; antibiotics for a broken jaw.

export const VERSION = '0.1.0';

export const TASK = {
  id: '081-68W-0168', number: '081-68W-0168', verified: false, mos: ['68W'],
  title: 'Treat Dental Emergencies', short: 'Dental emergencies',
  summary: 'A tooth or jaw problem at sick call: protect the airway first, look in the mouth, name the problem, ease the pain, and get him to a dentist at the right speed.',
  conditions: 'You are a medic in an operational environment treating a patient with a general medical complaint. You have been tasked by a medical supervisor to treat a patient who requires care for a dental emergency. You are provided with irrigating syringe, examination gloves, catch basin, sterile gauze sponge, and Standard Form 600, Electronic Medical Records (EMR) or Tactical Combat Casualty Care (TCCC) Card. In this simulation the local protocol is a simulated aid station dental card.', // last sentence is VITAL's own; the MOPP 4 line is left out
  standards: 'Treat dental emergencies in accordance with (IAW) Dental Service Support In a Theater of Operations FM 4-02.19, and local Standard Operating Procedures (SOP), while adhering to all performance steps with 100% accuracy, utilizing GO/NO-GO criteria.',
  cautions: ['Jaw fractures and dislocations can cause sudden airway obstruction resulting in death. Maintain constant airway monitoring and be prepared for emergency airway intervention.', 'Control bleeding in the mouth before any other dental issue.', 'Evacuate patients with severe facial swelling immediately.', 'In the field, never put a knocked-out tooth back in its socket.', 'Wear gloves and eye protection.'],
  refs: ['TE&O 081-68W-0168 Treat Dental Emergencies (27 Feb 2026)', 'ATP 4-02.19, Dental Services (14 Aug 2020)', 'Management of Dental Emergencies in the Deployed Setting, JTS-hosted guideline (V1, 17 Nov 2026)', 'MEDCOM Pam 40-7-21, Algorithm-Directed Troop Medical Care, L-2 (pp. 162-163), specialty referral (p. 12), acetaminophen (p. 181) and ibuprofen (p. 183)', 'TCCC Guidelines (01 May 2026), airway management', 'JTS CPG 63, Traumatic Brain Injury Management in Prolonged Field Care (06 Dec 2017)', 'Navy Dental Technician, Volume 1, chapter 6, and Hospital Corpsman 1 & C (10670-C): older manuals read on a third-party site, not current Army doctrine (filling steps and some signs)', 'Navy Hospital Corpsman (14295), p. 4-55: older manual, signs of a dislocated jaw'],
  equipment: ['Exam gloves and eye protection', 'Irrigating syringe', 'Sterile gauze', 'Catch basin', 'Vital signs equipment', 'Temporary filling kit', 'Pain medicine and amoxicillin', 'SF 600 practice entry'],
  scopeIn: ['Lost filling: a patient who can wait for a dentist', 'Infected wisdom tooth: a patient who cannot', 'Broken jaw and knocked-out tooth: a patient whose airway is at risk'],
  scopeOut: ['Dentist work: numbing, draining, pulling or replanting a tooth, setting a jaw', 'Suction and surgical airway', 'The other problems on the task sheet as patients: they are taught when you name the problem'],
};

export const MEASURES = [
  { id: 'M1', title: 'Controlled life-threatening oral conditions such as hemorrhage, cellulitis, and respiratory difficulty' },
  { id: 'M2', title: 'Identified nature of dental emergency' },
  { id: 'M3', title: 'Provided treatment for relief of oral pain or infections IAW local protocols' },
  { id: 'M4', title: 'Provided temporary filling as indicated IAW local protocols' },
  { id: 'M5', title: 'Evacuated for definitive care' },
  { id: 'M6', title: 'Completed documentation of medical encounter IAW local SOPs or using DD form 1380' },
];
export const STEPS = MEASURES.map((m, i) => ({ id: `P${i + 1}`, title: ['Life threats', 'Name the problem', 'Pain and infection', 'Temporary filling', 'Evacuate', 'Document'][i], ref: `TE&O 081-68W-0168 step ${i + 1}` }));
export const OBJECTIVES = MEASURES.map((m, i) => ({ text: m.title, steps: [`P${i + 1}`] }));

// critical: true = the TE&O's "NO-GO if any step is failed". critical: false = noted in the review, never fails a measure (D31).
const E = (measure, critical, title, coach) => ({ measure, critical, title, coach });
export const ERRORS = {
  DENT_AIRWAY: E('M1', true, 'Airway and bleeding not fully checked', 'Check all four, every time: voice and swallowing, breathing, blood and loose teeth, and swelling under the jaw.'), // TE&O 1a-1c; dental CPG p. 82
  DENT_BLEEDING: E('M1', true, 'Bleeding in the mouth not controlled', 'Press folded gauze firmly on the socket and keep the pressure on. Do not have him bite down hard on it: his jaw may be broken. Blood in the mouth can close the airway, so it comes before any other dental problem.'), // TE&O DANGER; pressure and gauze: dental CPG p. 147. Biting on gauze is for a pulled tooth (dental CPG p. 19); not with a broken jaw is the builder's inference (D31)
  DENT_POSITION: E('M1', true, 'Position that puts his airway at risk', 'Let a patient with a face injury sit up and lean forward, so blood runs out of the mouth and not down the throat.'), // TCCC 4c
  DENT_POSITION_NOTED: E('M1', false, 'Position not the best one for his airway', 'Let him sit up in whatever position keeps his airway clear. With blood in the mouth, have him lean forward.'), // TCCC 4c
  DENT_NO_VITALS: E('M1', true, 'First vital signs not taken', 'Take a full set at every visit. Fever and a fast pulse show an infection that has spread, and your recheck needs something to compare to.'), // dental CPG p. 10; D27
  DENT_NO_GLOVES: E('M1', false, 'Gloves and eye protection not worn', 'Put on gloves and eye protection before you touch the face or mouth.'), // TE&O CAUTION; noted as in D24
  DENT_ORDER_LIFE: E('M1', true, 'Life threats not dealt with first', 'Finish the airway checks, and control any bleeding, before medicine, a filling or a tooth.'), // TE&O DANGER, Remarks
  DENT_NO_RECHECK: E('M1', true, 'Airway not checked again', 'Keep watching a patient whose airway is at risk: a full second set of vital signs, and have him swallow and speak again.'), // TE&O DANGER: constant airway monitoring
  DENT_RECHECK_NOTED: E('M1', false, 'Patient not rechecked', 'Take the vital signs again and ask how he feels before he leaves.'), // no source requires it for him (D31)
  DENT_NOT_ASKED: E('M2', true, 'A required question was not asked', 'Ask when it started, how bad the pain is, and about fever and medicines.'), // TE&O Notes (time of injury); ADTMC pp. 13, 14 note 5, L-2
  DENT_ASK_NOTED: E('M2', false, 'Did not ask whether he passed out', 'A hit hard enough to break a jaw can injure the brain too. Ask whether he passed out, and about headache or neck pain.'),
  DENT_ALLERGY_NOTED: E('M2', false, 'Allergies not asked', 'Ask every patient about allergies and write them down.'), // no medicine given (D27)
  DENT_NOT_EXAMINED: E('M2', true, 'Mouth or jaw not examined', 'Look inside the mouth. After a hit to the face, also check how the teeth meet and feel along the jaw.'), // TE&O 2; dental CPG p. 3
  DENT_EXAM_NOTED: E('M2', false, 'Bite or jaw not checked', 'Ask every patient to bite together, and feel along the jaw. It takes a few seconds and finds a broken jaw.'), // dental CPG p. 3
  DENT_PROBLEM: E('M2', true, 'Problem missed or wrong', 'Name every problem you found, and only those.'), // TE&O 2a-2g
  DENT_PROBLEM_EARLY: E('M2', false, 'Problem named before looking in the mouth', 'Look first, then name it.'),
  DENT_IRRELEVANT: E('M2', false, 'Asked a question that does not help here', 'Keep your questions on the tooth, the jaw and the airway.'),
  DENT_WRONG_TOOL: E('M2', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this patient needs, where it belongs.'),
  DENT_NO_PAIN_MED: E('M3', true, 'No pain medicine given', 'Give a pain medicine that is safe for him.'), // TE&O 3a
  DENT_MEDICINE: E('M3', true, 'Medicine that is wrong for him', 'Match the medicine to the problem and to his history.'), // TE&O 3a, 3b
  DENT_NO_ANTIBIOTIC: E('M3', true, 'No antibiotic given', 'Fever and spreading swelling mean the infection has left the tooth. Give the antibiotic on the dental card.'), // TE&O 3b; dental CPG p. 65
  DENT_DOSE: E('M3', true, 'Medicine directions wrong or missing', 'Give the directions on the dental card.'), // ADTMC pp. 181, 183; dental CPG p. 66
  DENT_NO_ALLERGY: E('M3', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'), // ADTMC p. 14 note 5
  DENT_NO_NSAID_CHECK: E('M3', true, 'Did not check that ibuprofen is safe for him', 'Before ibuprofen, ask about asthma, stomach bleeding, and any bad reaction to aspirin or ibuprofen.'), // ADTMC pp. 14, 183
  DENT_NO_ACET_CHECK: E('M3', true, 'Did not check that acetaminophen is safe for him', 'Before acetaminophen, ask about liver or kidney disease and heavy drinking.'), // ADTMC p. 14 note 5, p. 181; the same rule as ibuprofen (D33)
  DENT_MED_NOTED: E('M3', false, 'Treatment he does not need', 'Give what the problem calls for, and nothing extra.'), // sources silent or split (D31)
  DENT_ORDER_TREAT: E('M3', true, 'Medicine given too early', 'Find out what is wrong before you give medicine.'), // TE&O steps 2, then 3
  DENT_NO_FILLING: E('M4', true, 'Temporary filling not placed', 'A lost filling with no infection gets a temporary filling until a dentist can fix it.'), // TE&O 4; dental CPG p. 55
  DENT_FILL_STEPS: E('M4', true, 'Filling not done in the right order', 'Clean the hole, dry it, then place the filling. It does not hold on a dirty or wet tooth.'), // Navy ch. 6
  DENT_FILL_NOTED: E('M4', false, 'Filling steps or advice left out', 'In order: clean, rinse, keep it dry with gauze, dry it, mix, place, smooth, check the bite. Then tell him to eat nothing solid for 2 hours, and that a dentist still has to fix it.'), // Navy ch. 6: noted only (D31)
  DENT_FILL_WRONG: E('M4', true, 'Filling placed on a patient who does not need one', 'A temporary filling is only for a clean tooth that lost its filling. Never seal in an infection.'),
  DENT_ORDER_FILL: E('M4', true, 'Filling placed too early', 'Name the problem before you fill a tooth.'), // TE&O steps 2, then 4
  DENT_TOOTH: E('M5', true, 'Knocked-out tooth not stored the right way', 'Send the tooth with him in milk or saline. It must not dry out.'), // TE&O WARNING, CAUTION
  DENT_REPLANT: E('M5', true, 'Knocked-out tooth put back in the socket', 'Never put a tooth back in the field: the risk of infection is high. A dentist decides that later.'), // TE&O WARNING
  DENT_TOOTH_NOTED: E('M5', false, 'Tooth not handled by the crown', 'Hold it by the crown, the white part you can see. Touching or scrubbing the root damages it. Rinse it gently with sterile saline.'), // dental CPG p. 107
  DENT_EVAC: E('M5', true, 'Wrong place or wrong speed', 'Spreading infection, a broken jaw or bleeding goes now. A lost filling with no infection goes to a routine dental visit.'), // TE&O 5, WARNING; dental CPG p. 11
  DENT_EVAC_NOTED: E('M5', false, 'Sent faster than he needs', 'A routine dental visit is enough when there is no infection and no pulp showing.'), // only an older Navy manual gives his speed, the next work day; ADTMC L-2 says Dentist or AEM Now (D31)
  DENT_ESCORT: E('M5', true, 'Sent without a medic to watch his airway', 'Send a medic with him. His airway can close on the way.'), // TE&O DANGER, WARNING; dental CPG p. 83
  DENT_NO_REVIEW: E('M5', true, 'Sent to dental without a review', 'Review him with your supervising NCO or provider before you send him to dental.'), // ADTMC p. 12, Specialty Referral: "required"; graded like D25
  DENT_RETURN_NOTED: E('M5', false, 'Not told when to come back', 'Tell him to come back the same day for swelling, fever, trouble swallowing or worse pain.'), // danger signs: dental CPG pp. 10-11, ADTMC p. 162; telling him to come back for them is the builder's call (D31)
  DENT_ORDER_EVAC: E('M5', true, 'Decided too early', 'Find out what is wrong first, then decide where he goes.'),
  DENT_DOC_MISSING: E('M6', true, 'Documentation incomplete', 'Fill in every field.'), // TE&O 6b
  DENT_DOC_WRONG: E('M6', true, 'Documentation does not match the visit', 'Record what you found and what you actually did.'), // TE&O 6a
  DENT_ORDER_NOTE: E('M6', true, 'Note written before evacuation was decided', 'Write the note after you decide where he goes, so it records the whole visit.'),
};

// What the shared player (engine/caseplayer.js) needs from this task: which of the codes above it uses, and its own words.
export const CODES = { wrongTool: 'DENT_WRONG_TOOL', docMissing: 'DENT_DOC_MISSING', summary: ['DENT_PROBLEM', 'DENT_EVAC'] };
export const COPY = {
  evalComplaint: 'a tooth or jaw problem', gloves: 'Gloves and eye protection are on.',
  patientsNote: 'Three patients, three different problems. What is right for one is wrong for the next.',
  toolSteps: 'Gloves and the watch are used by tapping them.', toolNote: 'View dental card, top right, opens your aid station’s dental card (simulated) and the ADTMC dental pages whenever you need them.',
};
export const DONE = { airway: 'Airway checked', look: 'Mouth and jaw examined', identify: 'Problem named', treat: 'Medicine given', filling: 'Filling placed', tooth: 'Tooth stored', evac: 'Evacuation decided' };
// Kinds of pick that are kept as a list (the player adds or removes one at a time).
export const LISTS = ['airway', 'exam', 'problem', 'fill', 'aftercare'];
export const CLOSE = ['airway', 'look', 'examine', 'identify', 'treat', 'filling', 'tooth']; // screens that look at his face up close
export const MOUTH_OPEN = CLOSE.filter((x) => x !== 'airway'); // where he holds his mouth open, once you have asked him to
export const WIDE = ['note']; // three tick lists: the note uses the player's plain two-column form
export const TAPS = { mouth: ['exam', 'open'] }; // tapping his mouth while examining = looking inside
export const CONTROLS = [
  ['Look around', 'Drag on empty space (one finger on touch), or press Move view and use its buttons.'],
  ['Zoom', 'Scroll wheel, trackpad or pinch, or the plus and minus buttons in Move view.'],
  ['Look in the mouth', 'Tap his mouth, or use the button in the panel. He opens it. Drag and zoom to see better.'],
  ['Use an item', 'Drag it from the tray onto the patient, or tap it and then tap the patient. With a keyboard, press Enter on it and choose where it goes.'],
  ['Gloves and watch', 'Tap them in the tray. They are not placed on the patient.'],
  ['Dental card', 'View dental card (top right) opens your aid station’s card (simulated) and the ADTMC dental pages. It keeps your place if you close it.'],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];

// "IAW local protocols": the TE&O names no doses and no filling steps, so the app supplies a simulated aid station card, each part with its
// source (D31), and the ADTMC's own dental pages, unedited, on the same basis as D28.
const CARD = 'Simulated aid station card, made for this training aid.';
export const REFERENCE = {
  button: 'View dental card', title: 'Dental card and ADTMC', pickLabel: 'Page', all: 'All pages', hint: 'For reference only. Looking here does not answer a step.', source: 'MEDCOM Pam 40-7-21, 13 November 2019',
  pages: [
    { v: 'card-med', t: 'Dental card: medicines', source: `${CARD} Doses: MEDCOM Pam 40-7-21, pp. 181 and 183; JTS-hosted dental emergencies guideline (Nov 2026), pp. 64-66.`, card: [
      ['Ibuprofen 200 mg', ['2 tablets every 6 hours as needed for pain. No more than 1,600 mg in a day.', 'Not with asthma, stomach bleeding, or a bad reaction to aspirin or ibuprofen.']],
      ['Acetaminophen 325 mg', ['2 tablets every 6 hours as needed for pain or fever. No more than 2.6 g in a day.', 'Use it when ibuprofen is not safe.', 'Not with liver disease. Ask the provider first if he drinks heavily or has kidney disease.']],
      ['Amoxicillin 500 mg', ['500 mg every 8 hours for 3 to 7 days. Check him again after 3 days.', 'For fever, spreading swelling, or an abscess when he cannot see a dentist soon. Not for tooth pain alone.', 'Penicillin allergy: do not give it. Call the provider.']],
    ] },
    { v: 'card-fill', t: 'Dental card: temporary filling', source: `${CARD} Steps adapted from older Navy training manuals (Dental Technician, Volume 1, and Hospital Corpsman 1 & C). They are not current Army doctrine: follow your unit’s protocol.`, card: [
      ['When', ['A filling fell out, the hole is clean, no pulp is showing, and there is no swelling, pus or fever.']],
      ['How', ['1. Clean out loose bits gently.', '2. Rinse with warm water.', '3. Pack gauze around the tooth to keep it dry.', '4. Dry the hole with cotton.', '5. Mix the filling as the kit says.', '6. Place it gently. Do not press hard.', '7. Smooth it with damp cotton.', '8. Have him bite together and check it is not too high.']],
      ['Tell him', ['Nothing solid for 2 hours. Then chew on the other side.', 'It is temporary. A dentist still has to fix the tooth: book a routine dental visit, the next workday if you can.']],
      ['Before he leaves', ['Review him with your supervising NCO or provider (MEDCOM Pam 40-7-21, p. 12).']],
    ] },
    { v: 'l2-instructions', t: 'ADTMC L-2 Dental Problems: instructions', src: 'assets/adtmc/l-2-instructions.webp', page: 162 },
    { v: 'l2-algorithm', t: 'ADTMC L-2 Dental Problems: algorithm', src: 'assets/adtmc/l-2-algorithm.webp', page: 163 },
  ],
};

// The Evaluation results show the learner's own order (engine/casekit.js, orderReview). step = the TE&O step each action belongs
// to. ORDER_CODES = the action an order error points at. Shown only: the order rules themselves are in logic.js.
export const ORDER = [
  { key: 'gloves', step: 1, label: 'Put on gloves and eye protection' },
  { key: 'airway', step: 1, label: 'Finished the airway and bleeding checks' },
  { key: 'bleeding', step: 1, label: 'Controlled the bleeding' },
  { key: 'vitals', step: 1, label: 'Took the first vital signs' },
  { key: 'complaint', step: 2, label: 'Asked what is wrong' },
  { key: 'questions', step: 2, label: 'Asked every required question' },
  { key: 'examined', step: 2, label: 'Examined the mouth' },
  { key: 'named', step: 2, label: 'Named the problem' },
  { key: 'medicine', step: 3, label: 'Gave the first medicine' },
  { key: 'filled', step: 4, label: 'Placed a temporary filling' },
  { key: 'tooth', step: 5, label: 'Handled the knocked-out tooth' },
  { key: 'evac', step: 5, label: 'Decided evacuation' },
  { key: 'recheck', step: 1, label: 'Rechecked the patient' },
  { key: 'note', step: 6, label: 'Started the note' },
];
// { late: key } = only when it was done too late; never done at all is its own miss, not an order mistake.
export const ORDER_CODES = { DENT_NO_GLOVES: 'gloves', DENT_ORDER_LIFE: 'airway', DENT_PROBLEM_EARLY: 'named', DENT_NO_ALLERGY: { late: 'medicine' }, DENT_NO_NSAID_CHECK: { late: 'medicine' }, DENT_NO_ACET_CHECK: { late: 'medicine' }, DENT_ORDER_TREAT: 'medicine', DENT_ORDER_FILL: 'filled', DENT_NO_RECHECK: { late: 'recheck' }, DENT_RECHECK_NOTED: { late: 'recheck' }, DENT_ORDER_EVAC: 'evac', DENT_ORDER_NOTE: 'note' };

// ---------- 1. Life threats ----------
// The four checks. What each one shows is the patient's own (CASES found). topic = for "Still to do".
export const AIRWAY = [
  { v: 'voice', t: 'Have him say his name and swallow', topic: 'his voice and swallowing' }, // voice change, trouble speaking or swallowing, drooling: dental CPG p. 82
  { v: 'breath', t: 'Watch and listen to him breathe', topic: 'his breathing' }, // TE&O 1c
  { v: 'blood', t: 'Look for blood, loose teeth or dentures', topic: 'for blood and loose teeth' }, // TE&O 1a, WARNING (displaced dental appliances, aspirated teeth); dental CPG p. 19
  { v: 'neck', t: 'Feel under the jaw and down the neck', topic: 'under the jaw' }, // floor-of-mouth and neck swelling: dental CPG pp. 11, 82
];
export const POSITIONS = [
  { v: 'back', t: 'Flat on his back' },
  { v: 'lean', t: 'Sitting up, leaning forward over the basin' }, // TCCC 4c
  { v: 'tilt', t: 'Sitting with his head tipped back' },
  { v: 'up', t: 'Sitting up straight' }, // TCCC 4c
];

// ---------- 2. Name the problem ----------
export const OPENER = { id: 'opener', label: 'What’s going on today?' };
// need: 'M2' = required; 'med' = before any medicine (nsaid: before ibuprofen only); 'acet' = required before acetaminophen only; 'note' = noted if left out; none = context only.
export const QUESTIONS = [
  { id: 'when', label: 'When did it start, or when did it happen?', need: 'M2', topic: 'when it started' }, // TE&O Notes: document time of injury
  { id: 'pain', label: 'How bad is the pain, from 0 to 10?', need: 'M2', topic: 'how bad the pain is' }, // ADTMC p. 13; severe pain is an L-2 red flag
  { id: 'trigger', label: 'What makes it hurt?' },
  { id: 'fever', label: 'Any fever or chills?', need: 'M2', for: ['lost', 'infection'], topic: 'fever' }, // dental CPG pp. 10, 65
  { id: 'fever', label: 'Any fever or chills?', for: ['trauma'] }, // a hit to the face 20 minutes ago: he may be asked, and is never failed for it
  { id: 'chest', label: 'Any chest pain, sweating or trouble breathing?', need: 'M2', for: ['lost'], topic: 'chest pain' }, // jaw or tooth pain can be the heart: ADTMC L-2, p. 162
  { id: 'passed', label: 'Did you pass out? Any headache or neck pain?', need: 'note', for: ['trauma'], topic: 'passing out' },
  { id: 'meds', label: 'Are you taking any medicine?', need: 'M2', topic: 'medicines' }, // ADTMC p. 14 note 5
  { id: 'allergies', label: 'Do you have any allergies?', need: 'med', topic: 'allergies' }, // ADTMC p. 14 note 5
  { id: 'nsaid', label: 'Any asthma, stomach bleeding, or a bad reaction to aspirin or ibuprofen?', need: 'med', topic: 'asthma, stomach bleeding and aspirin reactions' }, // ADTMC p. 183
  { id: 'liver', label: 'Any liver or kidney disease? Do you drink heavily?', need: 'acet', topic: 'liver, kidneys and heavy drinking' }, // ADTMC p. 181
  { id: 'knee', label: 'Does your knee bother you when you run?', wrong: true },
  { id: 'sleep', label: 'What time did you go to bed last night?', wrong: true },
  { id: 'vision', label: 'Do you wear contact lenses?', wrong: true },
  { id: 'boots', label: 'Do your boots fit?', wrong: true },
];
export const EXAM = [
  { v: 'open', t: 'Look inside his mouth and under his tongue', topic: 'look inside his mouth' }, // floor-of-mouth swelling: dental CPG pp. 11, 82
  { v: 'bite', t: 'Ask him to bite his teeth together', topic: 'check how his teeth meet' }, // dental CPG p. 3
  { v: 'jaw', t: 'Feel along both sides of the jaw', topic: 'feel along the jaw' }, // TE&O 2e, 2f
];
// The problems exactly as the TE&O lists them (2a-2g). sign = what sets each apart; shown in Instruction, and in the review of a wrong pick.
export const PROBLEMS = [
  { v: 'abscess', t: 'Infected tooth, not a wisdom tooth', sign: 'Constant throbbing, a bump on the gum, and sharp pain when you press on one tooth.' }, // Navy ch. 6
  { v: 'broken', t: 'Broken jaw', sign: 'The teeth do not meet the way they used to, and the jaw is swollen and hurts when it moves.' }, // dental CPG p. 3; Navy ch. 6
  { v: 'fracture', t: 'Broken tooth', sign: 'A piece of the tooth is gone, with a sharp edge. If the soft center shows or bleeds, it is a red flag.' }, // Navy ch. 6; ADTMC L-2
  { v: 'cut', t: 'Cut inside the mouth', sign: 'A split in the lip, cheek, tongue or gum that you can see.' },
  { v: 'dislocated', t: 'Dislocated jaw', sign: 'The mouth is stuck open. He cannot close it or speak clearly.' }, // Navy Hospital Corpsman p. 4-55
  { v: 'wisdom', t: 'Infected wisdom tooth', sign: 'Red, swollen gum over a back tooth that is only partly out, and the mouth is hard to open.' }, // Navy ch. 6
  { v: 'avulsed', t: 'Knocked-out tooth', sign: 'An empty, bleeding socket, and the whole tooth is out.' },
  { v: 'filling', t: 'Lost filling', sign: 'A clean hole in the tooth, sore with cold food or drink, and no swelling.' },
];

// ---------- 3. Pain and infection ----------
// extra = never a single treatment decision: everything given is kept in the order it was given.
export const TREATMENTS = [
  { v: 'ibuprofen', t: 'Ibuprofen 200 mg tablets', extra: true, med: true },
  { v: 'acetaminophen', t: 'Acetaminophen 325 mg tablets', extra: true, med: true },
  { v: 'antibiotic', t: 'Amoxicillin 500 mg', extra: true, med: true },
  { v: 'cold', t: 'Cold pack on the jaw', extra: true },
  { v: 'irrigate', t: 'Mouth rinsed with the syringe', extra: true },
  { v: 'gauze', t: 'Gauze pressure in the mouth', extra: true },
];
export const SIGS = [
  { v: 'once', t: '1 tablet, one time only' },
  { v: 'q4h4', t: '4 tablets every 4 hours until it stops' },
  { v: 'prn6', t: '2 tablets every 6 hours as needed' }, // ADTMC pp. 181, 183
];
export const ABSIGS = [
  { v: 'q8', t: '500 mg every 8 hours for 3 to 7 days' }, // dental CPG p. 66
  { v: 'once', t: '500 mg, one dose only' },
  { v: 'q4', t: '1,000 mg every 4 hours until the swelling is gone' },
];

// ---------- 4. Temporary filling ----------
// In the order the card gives. core = the steps whose absence or order can fail a measure (D31); the rest are noted. tool = done with that tray item.
// t = the button or the item's job; did = what happens.
export const FILL = [
  { v: 'clean', t: 'Clean out loose bits', core: true, did: 'You lift out the loose bits gently.' },
  { v: 'irrigate', t: 'Rinse the tooth', tool: true, did: 'You rinse it with warm water. He spits into the basin.' },
  { v: 'gauze', t: 'Pack gauze around the tooth', tool: true, did: 'Gauze on both sides keeps his spit away from the tooth.' },
  { v: 'dry', t: 'Dry the tooth with cotton', core: true, did: 'You dab it dry with cotton.' },
  { v: 'mix', t: 'Mix the filling', did: 'You mix it the way the kit says.' },
  { v: 'filling', t: 'Place the filling', tool: true, core: true, did: 'You place it gently, without pressing hard.' },
  { v: 'smooth', t: 'Smooth it with damp cotton', did: 'You smooth it level with the tooth.' },
  { v: 'bite', t: 'Have him bite and check the height', did: '“Feels about right.” It is not too high.' },
];
// The buttons on the filling screen, not in the order they are done.
export const FILL_BUTTONS = ['smooth', 'dry', 'bite', 'clean', 'mix'];
export const AFTERCARE = [
  { v: 'hard', t: 'Bite down hard on it all day to pack it in' },
  { v: 'soft', t: 'Nothing solid for 2 hours, then chew on the other side', ok: true },
  { v: 'done', t: 'The tooth is fixed now, so you can skip the dentist' },
  { v: 'temp', t: 'This is temporary: a dentist still has to fix it', ok: true },
];

// ---------- 5. Evacuate ----------
export const HOLDS = [
  { v: 'root', t: 'By the root, and scrub it clean with gauze' },
  { v: 'crown', t: 'By the crown, and rinse it gently with sterile saline', ok: true }, // dental CPG p. 107
  { v: 'hand', t: 'Let him keep it in his hand' },
];
export const STORES = [
  { v: 'dry', t: 'Wrapped in dry gauze' },
  { v: 'socket', t: 'Back in the socket' },
  { v: 'milk', t: 'In milk', ok: true }, // TE&O WARNING, CAUTION
  { v: 'trash', t: 'Thrown away' },
  { v: 'saline', t: 'In saline', ok: true },
];
export const NO_TOOTH = 'No tooth has come out.';
export const EVACS = [
  { v: 'none', t: 'Return to duty, no dental visit' },
  { v: 'routine', t: 'Routine dental visit, booked before he leaves' },
  { v: 'wait', t: 'Keep him here overnight and look again in the morning' },
  { v: 'now', t: 'Tell the provider now and evacuate him' },
];
export const ESCORTS = [
  { v: 'alone', t: 'He can ride on his own' },
  { v: 'medic', t: 'A medic, who keeps watching his airway' },
];
// Who reviews him with the medic before he goes to dental (ADTMC p. 12). Shown only for the routine visit: 'now' already tells the provider.
export const REVIEWS = [
  { v: 'leader', t: 'The patient’s squad leader' },
  { v: 'nco', t: 'Supervising NCO or provider' },
  { v: 'none', t: 'No review needed' },
];
export const RETURN_IF = [
  { v: 'worse', t: 'Come back if the pain gets worse or the filling falls out', ok: true },
  { v: 'never', t: 'No need to come back', ok: false },
  { v: 'swell', t: 'Come back the same day for swelling, fever or trouble swallowing', ok: true }, // see DENT_RETURN_NOTED
];
// Only 'now' is the check (its reply is the patient's `now`).
export const RECHECK_ASKS = [
  { id: 'hand', label: 'Are you left-handed?', wrong: true, answer: 'No, right-handed.' },
  { id: 'now', label: 'Swallow for me and say your name. How do you feel now?' },
  { id: 'food', label: 'What did you have for breakfast?', wrong: true, answer: 'Eggs, I think.' },
];

// ---------- 6. The note ----------
export const COMPLAINTS = [
  { v: 'toothache', t: 'Toothache with swelling' },
  { v: 'hit', t: 'Hit in the face' },
  { v: 'lost', t: 'Filling fell out' },
  { v: 'ulcer', t: 'Sore on the tongue' },
];
export const WHENS = [{ v: 'm20', t: '20 minutes ago' }, { v: 'h2', t: '2 hours ago' }, { v: 'd3', t: '3 days ago' }, { v: 'none', t: 'Not asked' }];
export const VITALS_NONE = { v: 'none', t: 'Not taken, or not a full set' };
export const TOOTH_NOTE = [{ v: 'milk', t: 'Sent with him in milk' }, { v: 'saline', t: 'Sent with him in saline' }, { v: 'dry', t: 'Wrapped in dry gauze' }, { v: 'socket', t: 'Put back in the socket' }, { v: 'trash', t: 'Thrown away' }, { v: 'none', t: 'Nothing done with it' }];
export const GIVEN = [...TREATMENTS, { v: 'filling', t: 'Temporary filling' }];
// How each finding is uncovered: air = an airway check; exam = an exam step; tool = a vital-sign item. One without any is never true for him.
export const FINDINGS = [
  { v: 'pus', t: 'Pus or a bump on the gum', for: ['lost'] },
  { v: 'hole', t: 'Clean hole in a lower back tooth, no pulp showing', exam: 'open', for: ['lost'] },
  { v: 'noswell', t: 'No swelling under the jaw', air: 'neck', for: ['lost'] },
  { v: 'flap', t: 'Red, swollen gum with pus over a lower wisdom tooth', exam: 'open', for: ['infection'] },
  { v: 'drool', t: 'Muffled voice and drooling', for: ['infection'] },
  { v: 'swell', t: 'Firm swelling from the jaw to under the chin', air: 'neck', for: ['infection'] },
  { v: 'fever', t: 'Fever', tool: 'thermo', for: ['infection'] },
  { v: 'stuck', t: 'Mouth stuck open', for: ['trauma'] },
  { v: 'socket', t: 'Upper front tooth missing, socket bleeding', air: 'blood', exam: 'open', for: ['trauma'] },
  { v: 'step', t: 'Teeth do not meet the way they should', exam: 'bite', for: ['trauma'] },
  { v: 'jawpain', t: 'Lower jaw swollen and tender on the left', exam: 'jaw', for: ['trauma'] },
];

// The words that belong to one patient. <step>How and whyBy replace the step's general how and why; means = what the finished step tells you
// about him; coach replaces the general ERRORS wording; tap = shown before the mouth is opened.
export const CARE = {
  lost: {
    tap: 'Tap his mouth, or use the button. He will open it.', covered: { why: 'Nothing is covering his mouth.', right: 'Tap his mouth.' },
    order: 'Gloves and eye protection, the four airway checks and vital signs. Then ask, look in the mouth and name the problem. Then pain medicine, the temporary filling, a routine dental visit reviewed with your NCO or provider, a recheck, and the note last.',
    askNotes: { nsaid: 'A yes to any of these means no ibuprofen (ADTMC p. 183).', liver: 'Liver disease means no acetaminophen. Heavy drinking or kidney disease: ask the provider first (ADTMC p. 181).', chest: 'A yes here could be his heart, not his tooth. That goes to a provider now (ADTMC p. 162).' },
    pain: 'Ibuprofen or acetaminophen: both are safe for him.',
    means: {
      airway: 'All four are clear. Nothing here threatens his airway, so you have time to do this properly.',
      vitals: 'All four are normal. No fever is one sign that the tooth is not infected.',
      ask: 'It has been sore since it came out, 3 out of 10, and cold drinks make it worse. No fever, no chest pain, no allergies, and either pain medicine is safe for him.',
      look: 'A clean, dry hole where the filling was. No pulp showing, no pus, no swelling, and his teeth meet normally.',
      identify: 'A lost filling with no infection. The pulp is not showing, so this is not a red flag (ADTMC pp. 162-163).',
      treat: 'Pain medicine only. An antibiotic does not help tooth pain when there is no fever and no swelling (dental CPG p. 65).',
      filling: 'The hole is covered, so cold and food stay out until a dentist can fix it.',
      evac: 'A dentist still has to fix this tooth, but he does not have to go today. Your NCO or provider has agreed, and he knows what should bring him back sooner.',
      recheck: 'Still normal, and the pain is easing. He can go.',
      note: 'The note shows when it happened, what you found, and that the filling is temporary.',
    },
    whyBy: { identify: 'A clean hole and no swelling is a very different visit from an infected tooth. The name you give it decides everything after this (TE&O step 2).', treat: 'He gets relief now. Antibiotics are for infection, not for pain alone, and he has no sign of infection (dental CPG p. 65).', evac: 'Nothing here is dangerous today, but a dentist still has to finish the job. The ADTMC (p. 12) says to check with your supervising NCO or provider before you send anyone to dental.' },
    evacWhy: { none: 'The filling is temporary, so a dentist still has to see him.', wait: 'There is nothing to watch overnight. He needs a dentist.', now: 'Nothing here is dangerous today: no swelling, no fever, no pulp showing. The ADTMC chart (L-2, p. 163) sends an issue it does not list to a dentist or an advanced enlisted medic now, so a same-day look also fits that chart. He does not need an evacuation.' },
    coach: {
      DENT_PROBLEM: 'A clean hole in a lower back tooth, no pulp showing, no swelling and no fever: a lost filling.',
      DENT_MEDICINE: 'He has no fever and no swelling, so an antibiotic does not help. The dental CPG (p. 65) says not to give one for pain alone.',
      DENT_EVAC: 'A lost filling with no infection goes to a routine dental visit. A temporary filling is never the end of it.',
      DENT_NO_PAIN_MED: 'Ibuprofen or acetaminophen: both are safe for him.',
      DENT_MED_NOTED: 'A cold pack is for swelling. He has none, and cold is what makes this tooth hurt.',
      DENT_ORDER_TREAT: 'He can wait, so finish first: questions, vital signs, a look in the mouth, and a name for the problem. Then give medicine.',
      DENT_ORDER_EVAC: 'Name the problem, give the pain medicine and place the filling first. Then decide where he goes.',
      DENT_NO_FILLING: 'His tooth is clean and not infected, so it gets a temporary filling.',
    },
  },
  infection: {
    tap: 'Tap his mouth, or use the button. He will open it as far as he can.', covered: { why: 'Nothing is covering his mouth.', right: 'Tap his mouth.' },
    order: 'Gloves and eye protection, then the four airway checks. The swelling is the danger sign: from there you may tell the provider and evacuate him, with a medic. Look in the mouth, name the problem, then give acetaminophen and amoxicillin. Finish the questions and vital signs, recheck while you wait, and write the note last.',
    askNotes: { nsaid: 'A bleeding ulcer means no ibuprofen for him (ADTMC p. 183). Use acetaminophen.', liver: 'Good: acetaminophen is safe for him (ADTMC p. 181).', pain: 'A pain score of 7 to 10 is severe. A provider needs to see him (ADTMC p. 13).' },
    pain: 'Acetaminophen. He has had a bleeding ulcer.',
    means: {
      airway: 'His airway is clear right now. But the swelling is spreading toward his neck, and that can close it. Tell the provider now. The next steps are what you do while help is on the way.',
      vitals: 'Fever and a fast pulse: the infection is no longer only in the tooth.',
      ask: 'Three days, worse since last night. No allergies, so amoxicillin is safe. He had a bleeding ulcer, so ibuprofen is not.',
      look: 'Red, swollen gum with pus over a wisdom tooth that is only partly out, and he can only open partway. If the floor of his mouth swells, his airway is in danger (dental CPG p. 11).',
      identify: 'An infected wisdom tooth that is spreading. Swelling, fever and a mouth that will not open all the way are the warning signs (dental CPG pp. 65, 82).',
      treat: 'Pain medicine that is safe for his stomach, and the first antibiotic dose before he moves.',
      evac: 'He goes now, sitting up, and a medic watches his airway the whole way. Keep suction and your airway kit within reach.',
      recheck: 'No better and no worse. He can still swallow and speak. Keep checking until he is handed over.',
      note: 'The next medic can see when it started, how far the swelling had spread, and what he was given.',
    },
    whyBy: { treat: 'Fever and spreading swelling mean he needs an antibiotic as well as pain medicine. He also told you something that rules out one pain medicine (dental CPG pp. 64-66).', evac: 'Swelling that spreads into the neck can close the airway. The task says to evacuate severe facial swelling immediately, and this needs a surgeon, not only tablets.' },
    evacWhy: { none: 'Swelling is spreading toward his neck, and he has a fever.', routine: 'Swelling is spreading toward his neck, and he has a fever. He cannot wait for an appointment.', wait: 'His airway could close overnight.' },
    coach: {
      DENT_AIRWAY: 'Check voice and swallowing, breathing, blood, and under the jaw. In him the swelling under the jaw is the danger sign.',
      DENT_POSITION_NOTED: 'Let him sit up. Lying flat can make a swollen airway worse.',
      DENT_PROBLEM: 'Red, swollen gum over a back tooth that is only partly out, and a mouth he cannot open all the way: an infected wisdom tooth.',
      DENT_MEDICINE: 'He told you about a bleeding ulcer, or would have if you asked. Ibuprofen can make it bleed again (ADTMC p. 183). Give acetaminophen.',
      DENT_NO_PAIN_MED: 'Give acetaminophen. Ibuprofen is not safe for him because of his ulcer.',
      DENT_EVAC: 'Fever and swelling that is spreading toward the neck: tell the provider and evacuate him now (TE&O WARNING; dental CPG p. 11).',
      DENT_ORDER_EVAC: 'Do the airway checks first. The swelling under his jaw is what tells you he cannot wait.',
      DENT_FILL_WRONG: 'This tooth is infected. A filling does nothing for it.',
    },
  },
  trauma: {
    airwayHow: 'Put on gloves and eye protection. Do all four checks. Then press gauze firmly on the socket, and choose how he should sit.',
    tap: 'Tap his mouth, or use the button. He will open it as far as he can.', covered: { why: 'Nothing is covering his mouth.', right: 'Tap his mouth.' },
    order: 'Gloves and eye protection, then the four airway checks. Gauze on the bleeding, and lean him forward. From there you may tell the provider and evacuate him, with a medic. Look in the mouth, check the bite and the jaw, name both problems, then give acetaminophen and put the tooth in milk or saline. Finish the questions and vital signs, recheck while you wait, and write the note last.',
    askNotes: { passed: 'A no does not rule out a brain injury. He took a hard hit to the face, so tell the provider he needs to be checked for one (ADTMC p. 87; dental CPG p. 147). If his neck hurts, keep it still (JTS CPG 63, p. 4).', liver: 'Good: acetaminophen is safe for him (ADTMC p. 181).', pain: 'A pain score of 7 to 10 is severe. A provider needs to see him (ADTMC p. 13).' },
    pain: 'Acetaminophen.',
    means: {
      airway: 'The bleeding is under control and he can keep his own airway clear. A broken jaw can still block it suddenly, so keep watching. Account for every missing tooth: one you cannot find may be in his airway.',
      vitals: 'His pulse is fast from pain and blood loss. His oxygen is still good.',
      ask: 'It happened 20 minutes ago, and pain is 8 out of 10. No allergies and no medicines. He never passed out, but that does not rule out a brain injury, so tell the provider how he was hit.',
      look: 'An empty socket in the upper front, teeth that no longer line up, and a swollen, tender lower jaw.',
      identify: 'Two problems: a broken jaw and a knocked-out tooth. The jaw is the dangerous one.',
      treat: 'Acetaminophen eases the pain and does not make bleeding worse. He can swallow, and the bleeding is controlled.',
      tooth: 'The tooth stays moist and goes with him. A dentist decides what to do with it.',
      evac: 'He goes now, leaning forward, and a medic watches his airway the whole way. Keep suction and your airway kit within reach.',
      recheck: 'He is holding steady with the gauze in place. Keep checking until he is handed over.',
      note: 'The next medic can see the time of injury, both problems, what he was given, and where the tooth is.',
    },
    whyBy: { airway: 'Blood, a loose tooth or a jaw that has moved can block his airway. The task says control bleeding first, before any other dental problem (TE&O DANGER).', treat: 'He took a hard hit to the head and he is bleeding. Ibuprofen can make bleeding worse, so acetaminophen is the safer choice (JTS CPG 63, pp. 10 and 21).', evac: 'A broken jaw needs surgery you cannot do here. It can also block his airway without warning, so someone has to watch it the whole way (TE&O DANGER).' },
    evacWhy: { none: 'His jaw is broken, and his airway is at risk.', routine: 'His jaw is broken and he has been bleeding. His airway needs watching now.', wait: 'His airway could block overnight, and he needs a surgeon.' },
    coach: {
      DENT_NOT_ASKED: 'Ask when it happened, how bad the pain is, and what medicine he takes.',
      DENT_NOT_EXAMINED: 'After a hit to the face: look in the mouth, have him bite together, and feel along the jaw. A bite that feels off can mean a broken jaw (dental CPG p. 3).',
      DENT_PROBLEM: 'He has two problems. The teeth no longer line up and the jaw is swollen and tender: a broken jaw. An empty socket with the whole tooth out: a knocked-out tooth.',
      DENT_NO_PAIN_MED: 'Give acetaminophen once his bleeding is controlled.',
      DENT_MED_NOTED: 'Acetaminophen is the safer choice after a hit to the head: ibuprofen can make bleeding worse (JTS CPG 63). Sources differ on an antibiotic for a jaw injury, so leave that to the provider. Rinsing can wash the clot out of the socket.',
      DENT_EVAC: 'A broken jaw with bleeding: tell the provider and evacuate him now. His airway can block without warning.',
      DENT_ORDER_EVAC: 'Do the airway checks first. They show you why he cannot wait.',
      DENT_ORDER_LIFE: 'Airway and bleeding first. The tooth and the pain medicine can wait a minute.',
      DENT_FILL_WRONG: 'He has a broken jaw and an empty socket. There is nothing to fill.',
    },
  },
};

// The coached steps of Instruction, one per screen. stage = the TE&O part it belongs to (0 = step 1).
export const FLOW = [
  { id: 'airway', stage: 0, title: 'Check the airway and bleeding', how: 'Put on gloves and eye protection. Then do all four checks.',
    why: 'Swelling, blood or a loose tooth can close the airway. You look for that first, however small the tooth problem seems (TE&O step 1).' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.',
    why: 'Fever, a fast pulse or fast breathing means an infection may have spread past the tooth (dental CPG, p. 10).' },
  { id: 'ask', stage: 1, title: 'Ask what happened', how: 'Ask what is going on. Then ask when it started, how bad it is, fever, medicines, allergies, and anything that makes a pain medicine unsafe.',
    why: 'The time it happened goes in the note, and his history decides which medicines are safe (TE&O Notes; ADTMC p. 14).' },
  { id: 'look', stage: 1, title: 'Examine the mouth and jaw', how: 'Look inside his mouth, ask him to bite together, and feel along the jaw. Drag and zoom to see better.',
    why: 'A bite that feels off, or teeth that no longer line up, can mean a broken jaw even when the mouth looks fine (dental CPG, p. 3).' },
  { id: 'identify', stage: 1, title: 'Name the problem', how: 'Tick every problem you found. The list below the choices says what sets each one apart.',
    why: 'The problem decides the treatment and how fast he goes. A patient can have more than one (TE&O step 2). If you are not sure, call the provider or a dentist.' },
  { id: 'treat', stage: 2, title: 'Treat the pain and infection', how: 'Drag the right medicine to his mouth, then choose the directions. View dental card, top right, has the doses.', why: 'Pain medicine helps every patient. An antibiotic is for an infection that is spreading, or an abscess that has to wait for a dentist. It does not treat tooth pain alone (dental CPG, p. 65).' },
  { id: 'filling', stage: 3, title: 'Place a temporary filling', for: ['lost'], how: 'Work through the steps in order. Rinse, gauze and filling are in the tray; the rest are buttons. The dental card has the order.',
    why: 'Covering the hole stops the pain and keeps food out. It only holds on a clean, dry tooth. These steps come from an older Navy manual, so follow your unit’s own protocol.' },
  { id: 'tooth', stage: 4, title: 'Look after the tooth', for: ['trauma'], how: 'Choose how to handle the tooth, and where to keep it for the trip.',
    why: 'Keep it wet. After about an hour dry, the living cells on its root are dead (dental CPG, p. 108). Send it with him even if it has dried out. Do not put it back yourself: in the field the risk of infection is high (TE&O WARNING).' },
  { id: 'evac', stage: 4, title: 'Decide where he goes', how: 'Choose where he goes and how fast. Then finish the part that opens below it.',
    why: 'You give temporary care. A dentist or surgeon has to finish the job, and the danger decides how soon (TE&O step 5).' },
  { id: 'recheck', stage: 4, title: 'Recheck the patient', how: 'Take all four vital signs again. Have him swallow and speak, and ask how he feels.',
    why: 'An airway that was clear ten minutes ago can change. The task calls for constant airway monitoring when the face or jaw is involved (TE&O DANGER).' },
  { id: 'note', stage: 5, title: 'Write the note', how: 'Record what you found and what you did, with the time it happened, then submit the entry. On the job, your unit may use a DD Form 1380 instead (TE&O step 6).',
    why: 'The next person to see him has only your note to go on (TE&O step 6).' },
];

// Evaluation (D24): one list of actions, shown in alphabetical order so the list does not teach the sequence.
export const ACTIONS = [
  { id: 'airway', label: 'Check the airway and bleeding' },
  { id: 'talk', label: 'Talk to the patient' },
  { id: 'examine', label: 'Examine the mouth and jaw' },
  { id: 'identify', label: 'Name the problem' },
  { id: 'vitals', label: 'Take vital signs' },
  { id: 'treat', label: 'Give treatment' },
  { id: 'filling', label: 'Place a temporary filling' },
  { id: 'tooth', label: 'Look after a knocked-out tooth' },
  { id: 'evac', label: 'Decide evacuation' },
  { id: 'recheck', label: 'Recheck the patient' },
  { id: 'note', label: 'Write the note' },
];

export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
export const REMOVALS = [];
// The instrument tray. Same fields as the other sick-call tasks. at = the screens where an item counts, and which kind of pick it is there;
// without it a treatment counts on 'treat' only. site = it goes on the mouth.
export const TOOLS = [
  { id: 'gauze', label: 'Sterile gauze', treat: true, site: true, at: { airway: 'airway', treat: 'treatment', filling: 'fill' } },
  { id: 'antibiotic', label: 'Amoxicillin', treat: true, site: true },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: true, sign: 'Blood pressure' },
  { id: 'gloves', label: 'Gloves and eye protection', parts: [], self: true },
  { id: 'filling', label: 'Temporary filling', treat: true, site: true, at: { filling: 'fill' } },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], margin: 16, where: 'a finger', vital: true, sign: 'Pulse and oxygen' },
  { id: 'ibuprofen', label: 'Ibuprofen', treat: true, site: true },
  { id: 'irrigate', label: 'Irrigating syringe', treat: true, site: true, at: { treat: 'treatment', filling: 'fill' } },
  { id: 'thermo', label: 'Forehead thermometer', parts: ['head'], where: 'the forehead', vital: true, sign: 'Temperature' },
  { id: 'cold', label: 'Cold pack', treat: true, site: true },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: true, sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
  { id: 'acetaminophen', label: 'Acetamin\u00adophen', treat: true, site: true },
];

// SIMULATED patients. problems = every right pick on "Name the problem". gives = the medicines the coached visit gives; pain = every pain medicine that is
// right for him; alsoOk = allowed, never required. readings: first set, second set, and (C) the second set while he is still bleeding.
export const CASES = [
  { id: 'A', label: 'Patient A', protocol: 'lost', problems: ['filling'], gives: ['ibuprofen'], pain: ['ibuprofen', 'acetaminophen'], alsoOk: ['irrigate'], fill: true, evac: 'routine',
    complaint: '“My filling fell out at lunch. The tooth hurts when I drink anything cold.”', noteComplaint: 'lost', when: 'h2', findings: ['hole', 'noswell'],
    expose: [], site: 'mouth', siteName: 'the mouth', now: '“Fine. It’s a lot better already.” He swallows easily, and his voice is clear.',
    look: 'A clean, dry hole in a lower back tooth on his right, where the filling was.',
    found: {
      voice: 'He says his name clearly and swallows with no trouble.', breath: 'Quiet and easy.', blood: 'No blood, no loose teeth, no pieces. No dentures or retainer.', neck: 'Soft all the way down. No swelling.',
      open: 'Lower right, first big back tooth: the filling is gone and the hole is clean and dry. No pulp showing (the soft center of the tooth). The gum looks healthy, with no bump and no pus. No cuts, and it is soft under his tongue.', bite: '“Feels normal.” His teeth line up.', jaw: 'Smooth and even on both sides. Nothing hurts.',
    },
    answers: { knee: 'My knee is fine.', sleep: 'About 2200.', vision: 'No.', boots: 'Yeah, they’re fine.',
      when: 'About two hours ago. I bit down on a piece of candy.', pain: 'Maybe a 3. It’s been sore since it came out.', trigger: 'Cold drinks, mostly. They make it worse for a second.', fever: 'No.', chest: 'No, nothing like that.',
      meds: 'No.', allergies: 'None.', nsaid: 'No. I’ve taken ibuprofen plenty of times.', liver: 'No. And I hardly drink.' },
    readings: { cuff: ['BP 118/72', 'BP 116/72'], spo2: ['HR 70, SpO2 98%', 'HR 68, SpO2 98%'], thermo: ['Temp 98.4 °F', 'Temp 98.4 °F'], watch: ['RR 14', 'RR 14'] },
    vitalsNote: [{ v: 'hot', t: 'BP 118/72, HR 104, RR 18, SpO2 98%, 101.4 °F' }, { v: 'base', t: 'BP 118/72, HR 70, RR 14, SpO2 98%, 98.4 °F' }, { v: 'high', t: 'BP 144/92, HR 70, RR 14, SpO2 98%, 98.4 °F' }],
    scene: { site: 'mouth', look: 'a', mouth: 'lost' } },
  { id: 'B', label: 'Patient B', protocol: 'infection', problems: ['wisdom'], gives: ['acetaminophen', 'antibiotic'], pain: ['acetaminophen'], alsoOk: ['irrigate', 'cold'], evac: 'now',
    complaint: '“My back tooth is killing me, and now my face is swelling up.”', noteComplaint: 'toothache', when: 'd3', findings: ['flap', 'swell', 'fever'],
    expose: [], site: 'mouth', siteName: 'the mouth', now: '“About the same. Maybe hurts a little less.” He can still swallow, and his voice has not changed.',
    look: 'Red, swollen gum over a lower wisdom tooth on his right.',
    found: {
      voice: 'He says his name. His voice sounds normal. Swallowing hurts, but he can do it, and he is not drooling.', breath: 'Quiet, a little fast. No noise.', blood: 'No blood, no loose teeth, no pieces. No dentures or retainer.', neck: 'Firm, warm swelling from the right side of his jaw to under his chin. It hurts when you press.',
      open: 'He can only open partway. Far back on the lower right, a wisdom tooth is half out. The gum over it is red and swollen, with pus at the edge. No cuts. The floor of his mouth is soft, and his tongue is not pushed up.', bite: '“It hurts in the back, but they fit.” His teeth line up.', jaw: 'The bone feels even on both sides. It hurts over the swelling on the right.',
    },
    answers: { knee: 'What? No.', sleep: 'I barely slept.', vision: 'No.', boots: 'They’re fine.',
      when: 'Three days ago. The swelling started last night, and it’s bigger today.', pain: 'It’s a 7.', trigger: 'Chewing, swallowing, opening my mouth. Everything.', fever: 'Yeah. I’ve been hot and cold all night.',
      meds: 'Just an antacid.', allergies: 'No, none.', nsaid: 'I had an ulcer that bled, two years ago. They told me no Motrin.', liver: 'No. And I don’t drink.' },
    readings: { cuff: ['BP 132/80', 'BP 130/80'], spo2: ['HR 108, SpO2 98%', 'HR 104, SpO2 98%'], thermo: ['Temp 101.9 °F', 'Temp 101.6 °F'], watch: ['RR 19', 'RR 18'] },
    vitalsNote: [{ v: 'base', t: 'BP 132/80, HR 108, RR 19, SpO2 98%, 101.9 °F' }, { v: 'normal', t: 'BP 132/80, HR 76, RR 14, SpO2 98%, 98.7 °F' }, { v: 'shock', t: 'BP 88/54, HR 132, RR 28, SpO2 93%, 103.4 °F' }],
    scene: { site: 'mouth', look: 'b', mouth: 'infection' } },
  { id: 'C', label: 'Patient C', protocol: 'trauma', problems: ['broken', 'avulsed'], gives: ['acetaminophen'], pain: ['acetaminophen'], painNoted: ['ibuprofen'], alsoOk: ['gauze', 'cold'], bleeds: true, tooth: true, evac: 'now',
    complaint: '“A hatch came down on my face. My teeth don’t fit right… and this came out.” He is holding a tooth.', noteComplaint: 'hit', when: 'm20', findings: ['socket', 'step', 'jawpain'],
    expose: [], site: 'mouth', siteName: 'the mouth', now: '“Still hurts. I’m okay.” He says his name, swallows, and there is only a little blood on the gauze.', nowUntreated: '“I keep… swallowing blood.” His voice gurgles, and he coughs.',
    look: 'An empty, bleeding socket in the upper front, and lower teeth that step out of line.',
    found: {
      voice: 'He says his name. It sounds thick, and he has to spit out blood first. He can swallow.', breath: 'A little fast. It gurgles until he spits.', blood: 'Blood is running from an empty socket in the upper front. The tooth is in his hand, in one piece. No other loose teeth or pieces. No dentures or retainer.', neck: 'His lower jaw is swollen on the left. Below it his neck is soft, and it does not hurt.',
      open: 'He opens partway, with pain. The socket in the upper front is empty. On the lower left the teeth step down out of line, and the gum there is torn and bleeding. His tongue and lips are not cut, and there is no swelling under his tongue.', bite: '“They don’t meet anymore.” On the left there is a gap between the upper and lower teeth.', jaw: 'Swollen and very tender on the lower left. It hurts when it moves. The right side feels normal.',
    },
    answers: { knee: 'No… just my face.', sleep: 'I don’t know. Ten?', vision: 'No.', boots: 'What? Yes.',
      when: 'Twenty minutes ago, maybe.', pain: 'Eight.', trigger: 'Moving it. Talking.', fever: 'No.', passed: 'No, I remember all of it. No headache, and my neck’s okay.',
      meds: 'No.', allergies: 'No.', nsaid: 'No, none of that.', liver: 'No.' },
    readings: { cuff: ['BP 138/84', 'BP 130/80', 'BP 112/70'], spo2: ['HR 104, SpO2 97%', 'HR 92, SpO2 98%', 'HR 124, SpO2 91%'], thermo: ['Temp 98.6 °F', 'Temp 98.6 °F', 'Temp 98.5 °F'], watch: ['RR 20', 'RR 16', 'RR 28'] },
    vitalsNote: [{ v: 'normal', t: 'BP 118/74, HR 68, RR 14, SpO2 98%, 98.6 °F' }, { v: 'shock', t: 'BP 84/50, HR 136, RR 30, SpO2 90%, 97.4 °F' }, { v: 'base', t: 'BP 138/84, HR 104, RR 20, SpO2 97%, 98.6 °F' }],
    scene: { site: 'mouth', look: 'f', mouth: 'trauma' } },
];
