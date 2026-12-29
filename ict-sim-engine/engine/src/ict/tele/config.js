// ict/tele/config.js — 081-68W-0167 Employ Telemedicine, as a sick-call case.
// Sources: TE&O outline 081-68W-0167 (report date 27 Feb 2026, public release) for the measures and performance steps; JTS CPG ID 94,
// Telemedicine Guidance in the Deployed Setting (19 Sep 2023) for priorities (Table 2, p. 6), the call (pp. 7-8, App. B), privacy
// (pp. 8-9), PACE (App. A), photos (p. 10, App. D) and the record (p. 14); JTS CPG ID 91, Prolonged Casualty Care (21 Dec 2021) for wound
// care (p. 44), acetaminophen (p. 33), antibiotics and tetanus (p. 38) and sepsis (p. 40); JTS CPG ID 83,
// Sepsis Management in Prolonged Field Care (28 Oct 2020) for when to treat (pp. 5, 17), the fluid limit (pp. 9-10) and what to report (p. 12); TCCC Guidelines, 01 May 2026, section 12, for how its
// antibiotics differ; MEDCOM Pam 40-7-21 (ADTMC) for hydrocortisone (p. 221), terbinafine (p. 189) and dirty wounds
// (p. 132).
// Patients, vital signs, names, the unit PACE card, reply times and everything the consultants say are SIMULATED scenario values.
// Nothing is sent or dialled. The consultants' report-back times are their instructions in this scenario, not doctrine.
// CASES holds what each patient says, shows and needs, and what their consultant says. CARE holds the coaching that belongs to one
// priority. A case's `protocol` is its right priority: the shared player picks each patient's words and list items by that key.

export const VERSION = '0.1.0';

export const TASK = {
  id: '081-68W-0167', number: '081-68W-0167', verified: false, mos: ['68W'],
  title: 'Employ Telemedicine', short: 'Telemedicine',
  summary: 'A patient you cannot fully treat alone: set the priority, get through on the PACE plan, present the patient, read back the advice, carry it out and document it.',
  conditions: 'You are a medic in an operational or field environment treating a patient with a medical or trauma condition that is outside your scope of practice to diagnose and/or treat. You are required to employ telemedicine based on the patient’s category to determine what modality is needed to communicate with the senior medical professional. You have Joint Trauma System Clinical Practice Guidelines (JTS CPGs) and approved equipment. In this simulation nothing is really sent or dialled, and the consultant is simulated.', // last sentence is VITAL's own; the TE&O's MOPP 4 line is left out
  standards: 'Employ Telemedicine in accordance with (IAW) Joint Trauma System Clinical Practice Guidelines (JTS CPG) Telemedicine (TM) for the Deployed Environment, while adhering to all performance steps with 100% accuracy, utilizing GO/NO-GO criteria.',
  cautions: [],
  refs: ['TE&O 081-68W-0167 Employ Telemedicine (27 Feb 2026)', 'JTS CPG ID 94, Telemedicine Guidance in the Deployed Setting (19 Sep 2023)', 'JTS CPG ID 91, Prolonged Casualty Care Guidelines (21 Dec 2021): wound care (p. 44), acetaminophen (p. 33), antibiotics and tetanus (p. 38), sepsis (p. 40)', 'JTS CPG ID 83, Sepsis Management in Prolonged Field Care (28 Oct 2020): when to treat (pp. 5, 17), fluid limit (pp. 9-10), what to report (p. 12)', 'TCCC Guidelines (01 May 2026), section 12: antibiotics', 'MEDCOM Pam 40-7-21: terbinafine (p. 189), hydrocortisone (p. 221), dirty wounds (p. 132)'],
  equipment: ['Exam gloves', 'Vital signs equipment', 'Unit PACE card (simulated)', 'Computer, phones and radio (simulated)', 'Call script', 'SF 600 practice entry'],
  scopeIn: ['Routine: a rash that will not clear', 'Urgent: a leg wound and a flight that leaves soon', 'Emergent: an infected leg wound with sepsis'],
  scopeOut: ['Real calls, messages or accounts', 'Video-guided procedures', 'Telemedicine straight to the patient'],
};

export const MEASURES = [
  { id: 'M1', title: 'Identified patient’s priority requiring telemedicine consultation' },
  { id: 'M2', title: 'Implemented unit PACE plan' },
  { id: 'M3', title: 'Selected appropriate communication modality' },
  { id: 'M4', title: 'Conducted telemedicine consultation' },
  { id: 'M5', title: 'Implemented consultant recommendations' },
  { id: 'M6', title: 'Completed documentation of the encounter with a SF 600, DD form 1380 or electronic medical record (EMR)' },
];
export const STEPS = MEASURES.map((m, i) => ({ id: `P${i + 1}`, title: ['Priority', 'PACE', 'Modality', 'Consult', 'Carry out', 'Document'][i], ref: `TE&O 081-68W-0167 step ${i + 1}` }));
export const OBJECTIVES = MEASURES.map((m, i) => ({ text: m.title, steps: [`P${i + 1}`] }));

// critical: true = the TE&O's 100% standard, NO-GO if missed. critical: false = noted in the review, never fails a measure (D30).
const E = (measure, critical, title, coach) => ({ measure, critical, title, coach });
export const ERRORS = {
  TELE_NOT_ASKED: E('M1', true, 'A required question was not asked', 'Ask what happened, how long ago, what has been done, whether it is getting worse, fever, where he is and what day it is, and his medical history.'), // TE&O 1, 4a
  TELE_NOT_EXAMINED: E('M1', true, 'The problem was not examined', 'Uncover it and look at it. You cannot set a priority or present a patient you have not examined.'), // TE&O 1, 4a
  TELE_NO_VITALS: E('M1', true, 'First vital signs not taken', 'Take a full set. Normal vital signs are part of what makes a consult routine (JTS CPG 94, Table 2).'), // CPG 94 p. 6
  TELE_ALLERGY_NOTED: E('M1', false, 'Allergies not asked', 'Ask every patient about allergies and record them. The consultant needs to know.'), // no medicine given (D27)
  TELE_ORIENT_NOTED: E('M1', false, 'Did not check that he is thinking clearly', 'Ask where he is and what day it is. New confusion makes a consult emergent (JTS CPG 94, Table 2).'), // not in TE&O 4a
  TELE_CHECKED_LATE: E('M1', false, 'Finished checking him only after the consult', 'Examine him, take vital signs and ask about allergies first. The consultant plans from what you report (JTS CPG 94, p. 7).'), // TE&O notes
  TELE_NO_GLOVES: E('M1', false, 'Gloves not put on', 'Put gloves on before you touch a rash or a wound.'), // noted as in D24
  TELE_PRIORITY: E('M1', true, 'Wrong priority', 'Routine: normal vital signs and no risk of getting worse in 24 hours. Emergent: critical illness, such as shock, sepsis or confusion. Urgent: everything else.'), // CPG 94 p. 6
  TELE_PRIORITY_LATE: E('M1', true, 'Priority set after the consult was started', 'Set the priority first. It decides how you reach out and who you ask for.'), // TE&O 1 before 3
  TELE_PRIORITY_EARLY: E('M1', false, 'Priority set before you had the vital signs', 'Take the vital signs first. They are what separates routine from the rest.'),
  TELE_NO_LINE: E('M2', true, 'No line was opened', 'Work down the PACE card until a line connects: Primary, Alternate, Contingency, Emergency.'), // TE&O 2a
  TELE_PACE_ORDER: E('M2', true, 'PACE plan not followed in order', 'Try the lines in order and stop at the first one that works.'), // TE&O 2a
  TELE_NOT_SECURE: E('M2', true, 'The line was not checked before patient information was sent', 'Check that the line is secure and encrypted before any patient information goes over it.'), // TE&O 2b
  TELE_OPEN_LINE: E('M2', true, 'Patient information went over a line that is not encrypted', 'A secure line was working, so use it. If an open line is ever all you have, do not delay the consult: give only sex and age, and keep the location general (JTS CPG 94, pp. 8-9).'), // TE&O 2b, 4c
  TELE_MODE: E('M3', true, 'Wrong way to reach the consultant', 'Routine goes by secure message. Urgent and emergent need a live conversation, so call.'), // TE&O 3b, 3c
  TELE_VIDEO: E('M3', false, 'Video tried on a line that cannot carry it', 'Video is a live conversation too, but it is rarely needed unless someone is guiding your hands through a procedure. Do not lose time on it (JTS CPG 94, p. 10).'), // TE&O 3d
  TELE_NO_CONSULT: E('M4', true, 'The consult was never made', 'Open the line, choose how to reach them, fill in the script and make the consult.'), // TE&O 4
  TELE_UNFINISHED: E('M4', true, 'The consult was not finished', 'Answer the consultant, say what you cannot do, and read the advice back before you hang up.'), // TE&O 4d, 4e
  TELE_SCRIPT: E('M4', true, 'The script was incomplete or did not match the patient', 'Give age and sex, what happened and how long ago, findings, vital signs, treatment so far, history, your kit and the evacuation time. If you have not checked something, say so.'), // TE&O 4a
  TELE_OPSEC: E('M4', true, 'Gave away who the patient is or where you are', 'In anything you send, or say on an open line, give age and sex only. Never give your grid location (JTS CPG 94, pp. 8-9, 18).'), // TE&O 4c
  TELE_NAME: E('M4', false, 'Gave his name or ID number before anyone asked', 'Start with age and sex. On a secure call, have his name and ID number ready in case the consultant asks, and leave them out of anything you send (JTS CPG 94, p. 18).'), // spoken on a secure line; CPG 94 pp. 12, 18 (D34)
  TELE_CLOCK: E('M4', false, 'Gave a clock time instead of how long ago', 'Say how long ago it happened. The consultant may be in another time zone.'), // VC3 script, CPG 94 p. 18
  TELE_VAGUE: E('M4', false, 'The question to the consultant was not specific', 'Ask for exactly what you need. A clear question gets a usable answer.'), // CPG 94 p. 18
  TELE_AIRCRAFT: E('M4', false, 'Asked the consult line for an aircraft', 'The consult line does not move patients. Request evacuation through your own channels (JTS CPG 94, p. 6).'),
  TELE_PHOTO: E('M4', true, 'A photo the consultant needs was not sent', 'For a rash, send one photo from farther back that shows where it is, and one close-up with a ruler (JTS CPG 94, p. 21).'), // TE&O 4b
  TELE_PHOTO_ID: E('M4', true, 'The photos gave away who the patient is or where you are', 'No full face, no unique tattoo, and location tags off (JTS CPG 94, p. 8).'), // TE&O 4c
  TELE_PHOTO_POOR: E('M4', false, 'Sent a photo that is hard to read', 'Use good light, no flash, and make sure it is in focus (JTS CPG 94, p. 21).'), // TE&O 4b
  TELE_SPECIALTY: E('M4', false, 'Asked for the wrong specialty', 'Ask for the specialty that fits the problem. If you are not sure, ask for the emergency department (JTS CPG 94, p. 7).'),
  TELE_OPENING: E('M4', false, 'The opening left something out', 'Say who you are, give a call-back number, and say whether this is a real patient or training (JTS CPG 94, p. 7).'),
  TELE_LEFT_PATIENT: E('M4', true, 'Left a patient who could get worse', 'Never leave the casualty to get help if he may get worse while you are gone. Have a teammate get the line up (JTS CPG 94, p. 7).'),
  TELE_ANSWER: E('M4', true, 'Wrong answer to the consultant’s question', 'Answer from what you found. If you have not checked, say so, then check.'), // TE&O 4a, 4d
  TELE_LIMITS: E('M4', true, 'Did not tell the consultant what you can and cannot do', 'Say what you do not have, so the consultant can give you something you can use.'), // TE&O 4e, 5b
  TELE_READBACK: E('M4', true, 'Advice not read back correctly', 'Read back every medicine, amount and time, and when you will call again.'), // TE&O 4d; CPG 94 p. 8
  TELE_NO_ALLERGY: E('M5', true, 'Allergies not checked before medicine', 'Ask about allergies before you give any medicine.'), // as D25
  TELE_TREATMENT: E('M5', true, 'The advice was not carried out', 'Give what the consultant advised, and no other medicine.'), // TE&O 5a
  TELE_EXTRA_ACET: E('M5', false, 'Gave acetaminophen that was not advised', 'Tell the consultant about any medicine you want to add, even a simple one.'), // within a medic’s scope, and the advice was still carried out (D34)
  TELE_DOSE: E('M5', true, 'Wrong amount or schedule', 'Give it exactly as you read it back.'), // TE&O 5a
  TELE_EVAC: E('M5', true, 'Evacuation not settled', 'Do what the consultant advised about evacuation, through your own evacuation channel.'), // TE&O 5a; CPG 94 p. 6
  TELE_TREAT_EARLY: E('M5', false, 'Started treating before the advice came', 'You gave what the consultant went on to advise. Unless it is lifesaving, wait for the advice.'), // never C: see `treated` in logic.js
  TELE_SWALLOW: E('M5', false, 'Gave a tablet before checking that he could take it', 'Check that he is awake and can swallow before you give anything by mouth. Shock can make that unsafe (TCCC Guidelines 2026, section 12).'),
  TELE_DRESSED_EARLY: E('M5', false, 'Dressed the wound before cleaning it', 'Irrigate first, then cover it (MEDCOM Pam 40-7-21, p. 132).'),
  TELE_NO_RECHECK: E('M5', true, 'Patient not rechecked', 'Take the vital signs again and ask how he feels, so your report back means something.'), // TE&O 5c
  TELE_FOLLOWUP: E('M5', true, 'Report back at the wrong time, or not at all', 'Report back when the consultant asked you to.'), // TE&O 5c
  TELE_DOC_MISSING: E('M6', true, 'Documentation incomplete', 'Fill in every field.'), // TE&O 6a
  TELE_DOC_WRONG: E('M6', true, 'Documentation does not match the visit', 'Record what you found, who you talked to, what they advised and what you did.'), // TE&O 6a; CPG 94 p. 14
  TELE_ORDER_NOTE: E('M6', true, 'Note written too early', 'Write the note after the advice is carried out, so it records the whole visit.'), // TE&O 6a
  // Wrong picks that are noted for the learner and never fail a measure.
  TELE_IRRELEVANT: E('M1', false, 'Asked a question that does not help here', 'Keep your questions on this problem.'),
  TELE_WRONG_TOOL: E('M1', false, 'Used the wrong item, or put it in the wrong place', 'Use only what this patient needs, where it belongs.'),
};

// What the shared player (engine/caseplayer.js) needs from this task: which of the codes above it uses, and its own words.
export const CODES = { wrongTool: 'TELE_WRONG_TOOL', docMissing: 'TELE_DOC_MISSING', summary: ['TELE_PRIORITY', 'TELE_TREATMENT'] };
export const COPY = {
  welcome: 'Welcome to the aid station',
  evalBrief: 'You are the only medic at a small aid station, and this patient needs more than you can do alone. Choose actions from the list in the order you would do them. Each opens its own screen; go back to the list when you are done. Order counts. Once the consult starts, or you give something, it cannot be taken back. Press End encounter when you are finished. The consult is simulated: nothing is really sent or dialled. No hints or corrections. Scored GO or NO-GO for practice.',
  coachBrief: 'You will see one patient, reach a specialist, and carry out the advice, one coached step at a time. Choose a patient, then start.',
  patientsNote: 'Three patients, three priorities. What is right for one is wrong for the next. The consult is simulated: nothing is really sent or dialled.',
  toolSteps: 'Gloves and the watch are used by tapping them.',
  toolNote: 'View JTS guideline, top right, opens the telemedicine guideline whenever you need it.',
};
export const DONE = { ask: 'Questions asked', look: 'Examined', priority: 'Priority set', pace: 'Secure line open', mode: 'Way to reach them chosen', script: 'Script ready', photos: 'Photos ready', call: 'Consult done', treat: 'Advice carried out', recheck: 'Rechecked, report-back set' };
// Screens that need the wide panel: the script and the consult, like the note.
export const WIDE = ['script', 'call'];
// This task's own controls in the Simulation Guide.
export const CONTROLS = [
  ['Look around', 'Drag on empty space (one finger on touch), or press Move view and use its buttons.'],
  ['Zoom', 'Scroll wheel, trackpad or pinch, or the plus and minus buttons in Move view.'],
  ['Use an item', 'Drag it from the tray onto the patient, or tap it and then tap the patient. With a keyboard, press Enter on it and choose where it goes.'],
  ['Gloves and watch', 'Tap them in the tray. They are not placed on the patient.'],
  ['Examine', 'Tap a dressing to take it off, then tap the skin to look closely. Or choose the area from the list in the panel.'],
  ['PACE plan', 'Try a line with its button. If it connects, check that it is secure before you use it.'],
  ['Script and consult', 'These open wide. What you put in the script is what you say. Once the consult starts, the script is locked.'],
  ['JTS guideline', 'View JTS guideline (top right) opens pages of the telemedicine guideline. It keeps your place if you close it.'],
  ['Exit', 'The Exit button (top left). An unfinished run is logged as abandoned.'],
];

// "View JTS guideline": the guideline's own pages, as printed (D30). Reference only; never graded or recorded.
export const REFERENCE = {
  button: 'View JTS guideline', title: 'JTS Telemedicine Guideline', pickLabel: 'Page', all: 'All pages', hint: 'For reference only. Looking here does not answer a step.',
  source: 'JTS CPG ID 94, Telemedicine Guidance in the Deployed Setting, 19 September 2023',
  // Page 9 is cited, not shown: its example photo has a real person's handwritten name and contact details.
  pages: [[6, 'Routine, urgent and emergent consults'], [7, 'Making the consult'], [8, 'Images, privacy and security'], [17, 'PACE planning examples'], [18, 'Call script, page 1'], [19, 'Call script, page 2'], [21, 'Taking good pictures']]
    .map(([page, t]) => ({ v: `p${page}`, t, page, src: `assets/jts/cpg94-${page}.webp` })),
};

// The Evaluation results show the learner's own order (engine/casekit.js, orderReview). step = the TE&O step each action belongs to.
export const ORDER = [
  { key: 'complaint', step: 1, label: 'Asked what is going on' },
  { key: 'questions', step: 1, label: 'Asked every required question' },
  { key: 'gloves', step: 1, label: 'Put gloves on' },
  { key: 'examined', step: 1, label: 'Examined the problem' },
  { key: 'vitals', step: 1, label: 'Took the first vital signs' },
  { key: 'priority', step: 1, label: 'Set the priority' },
  { key: 'line', step: 2, label: 'Opened a line' },
  { key: 'secure', step: 2, label: 'Checked the line is secure' },
  { key: 'mode', step: 3, label: 'Chose how to reach them' },
  { key: 'script', step: 4, label: 'Filled in the script' },
  { key: 'consult', step: 4, label: 'Started the consult' },
  { key: 'readback', step: 4, label: 'Read the advice back' },
  { key: 'treatment', step: 5, label: 'Gave everything advised' },
  { key: 'recheck', step: 5, label: 'Rechecked the patient' },
  { key: 'followup', step: 5, label: 'Set when to report back' },
  { key: 'note', step: 6, label: 'Started the note' },
];
// { late: key } = only when it was done too late; never done at all is its own miss, not an order mistake.
export const ORDER_CODES = { TELE_NO_GLOVES: 'gloves', TELE_PRIORITY_LATE: 'priority', TELE_PRIORITY_EARLY: 'priority', TELE_PACE_ORDER: 'line', TELE_NOT_SECURE: { late: 'consult' }, TELE_NO_ALLERGY: { late: 'treatment' }, TELE_TREAT_EARLY: 'treatment', TELE_NO_RECHECK: 'recheck', TELE_ORDER_NOTE: 'note' };

export const OPENER = { id: 'opener', label: 'What is going on today?' };
// need: 'M1' = required of every patient; 'M2' = required before any medicine (the shared player's mark; here a miss fails measure 5); none = off topic. topic = the subject, for "Still to do".
export const QUESTIONS = [
  { id: 'howlong', label: 'When did this start, and how?', need: 'M1', topic: 'when and how it started' },
  { id: 'tried', label: 'What has been done for it so far?', need: 'M1', topic: 'what has been done so far' },
  { id: 'worse', label: 'Is it getting better or worse?', need: 'M1', topic: 'whether it is getting worse' },
  { id: 'fever', label: 'Any fever or chills?', need: 'M1', topic: 'fever' },
  { id: 'orient', label: 'Do you know where you are and what day it is?', need: 'M1', topic: 'where he is and what day it is' }, // altered mental status = emergent, CPG 94 p. 6
  { id: 'meds', label: 'Any medical problems, or medicines you take?', need: 'M1', topic: 'medical problems and medicines' },
  { id: 'allergies', label: 'Any allergies?', need: 'M2', topic: 'allergies' },
  { id: 'teeth', label: 'When was your last dental exam?', wrong: true },
  { id: 'sleep', label: 'Do you snore at night?', wrong: true },
  { id: 'vision', label: 'Do you wear glasses?', wrong: true },
  { id: 'mission', label: 'What is your unit doing next week?', wrong: true },
];

export const PRIORITIES = [{ v: 'routine', t: 'Routine' }, { v: 'urgent', t: 'Urgent' }, { v: 'emergent', t: 'Emergent' }];

// The unit's PACE card. Simulated: a real unit writes its own (TE&O 2). Built on the examples in CPG 94, App. A, Table 2 (p. 17).
// ways = what the line can carry; video needs far more speed than a phone or satellite line gives (p. 20: about 15 Mbps down, 5 up).
export const LINES = [
  { v: 'p', k: 'P', name: 'Primary', t: 'Aid station computer', carries: 'Secure messages, voice and video, over the base network', secure: true, ways: ['message', 'phone', 'video'] },
  { v: 'a', k: 'A', name: 'Alternate', t: 'Issued mobile phone', carries: 'Secure voice and short texts. The 4G signal here is weak', secure: true, ways: ['message', 'phone'] },
  { v: 'c', k: 'C', name: 'Contingency', t: 'Satellite phone', carries: 'Secure voice and short texts. The antenna must be outside', secure: true, ways: ['message', 'phone'] },
  { v: 'e', k: 'E', name: 'Emergency', t: 'Radio', carries: 'Voice on an open net', secure: false, ways: ['phone'] },
];
export const MODES_OF = [
  { v: 'message', t: 'Secure message with details and photos; they answer later' },
  { v: 'phone', t: 'Phone call; you talk now' },
  { v: 'video', t: 'Video call; you talk and they watch' },
];
export const MODE_NAME = { message: 'secure message', phone: 'phone call', video: 'video call' };

// The call script: one line each for everything TE&O 4a names, then the question. known = what has to have been done to know it
// (logic.js). Each patient's choices are in CASES.script. UNKNOWN is the honest choice for anything not checked.
export const UNKNOWN = { v: 'unknown', t: 'I have not checked this' };
export const FIELDS = [
  { id: 'who', label: 'Patient' },
  { id: 'what', label: 'What happened and how long ago', known: { asked: ['howlong'] } },
  { id: 'findings', label: 'What you found', known: { looked: true } },
  { id: 'vitals', label: 'Vital signs', known: { vitals: true } },
  { id: 'treated', label: 'Treatment so far', known: { asked: ['tried'] } },
  { id: 'history', label: 'Allergies and history', known: { asked: ['meds', 'allergies'] } },
  { id: 'kit', label: 'What you have on hand' },
  { id: 'evac', label: 'Evacuation' },
  { id: 'need', label: 'I need help with' },
];

// For the patient whose line can carry photos (CASES needsPhotos). The guideline also wants wound photos sent ahead of a call when a line can
// carry them (p. 8); the other two patients' lines cannot, so nothing is asked or graded there.
export const NO_PHOTOS = 'No photos were taken of this patient. The lines that are up carry voice and short texts only.';
// need = both are required (App. D items 8 and 9, p. 21); id = shows who he is (p. 8); poor = hard to read.
export const PHOTOS = [
  { v: 'face', t: 'The rash and his face', id: true },
  { v: 'close', t: 'Close-up with a ruler', need: true },
  { v: 'dark', t: 'Close-up, dark and out of focus', poor: true },
  { v: 'wide', t: 'Whole forearm, tattoo covered', need: true },
  { v: 'tattoo', t: 'The rash next to his tattoo', id: true },
];

export const SPECIALTIES = [
  { v: 'surg', t: 'General surgery' }, { v: 'crit', t: 'Critical care' }, { v: 'dental', t: 'Dental' }, { v: 'derm', t: 'Dermatology' }, { v: 'peds', t: 'Pediatrics' }, { v: 'ed', t: 'Emergency department (not sure who I need)' },
];
export const OPENING = [
  { v: 'who', t: 'Who I am, and a number to call back', ok: true },
  { v: 'grid', t: 'Our grid location', opsec: true },
  { v: 'real', t: 'This is a real patient, not training', ok: true },
  { v: 'aircraft', t: 'We need an aircraft sent', aircraft: true },
];
export const CALLER = [
  { v: 'leave', t: 'I go and get the line up, and leave him here' },
  { v: 'stay', t: 'I stay with him. A teammate gets the line up and brings me the handset' },
];

// Everything that can be given. All are `extra` to the shared player: it keeps them as given and leaves the decision to logic.js.
// med = a medicine or fluid, so giving one that was not advised fails the measure (acetaminophen is noted, D34). fluid = may start before the allergy question.
export const TREATMENTS = [
  { v: 'antifungal', t: 'Terbinafine 1% cream', med: true },
  { v: 'antibiotic', t: 'Moxifloxacin 400 mg', med: true },
  { v: 'ertapenem', t: 'Ertapenem 1 g IV', med: true },
  { v: 'fluids', t: 'Lactated Ringer’s IV', med: true, fluid: true },
  { v: 'acetaminophen', t: 'Acetaminophen 1 g', med: true },
  { v: 'irrigate', t: 'Wound irrigated' },
  { v: 'gauze', t: 'Clean dressing' },
].map((x) => ({ ...x, extra: true }));
export const SIG_LABEL = { routine: 'How to use the cream', urgent: 'How to take moxifloxacin', emergent: 'How much lactated Ringer’s' };
export const SIGS = [
  { v: 'both', t: 'Terbinafine once a day, and keep using hydrocortisone', for: ['routine'] },
  { v: 'week', t: 'Stop hydrocortisone. Terbinafine once a day for 1 week', for: ['routine'], ok: true }, // ADTMC p. 189, body fungal infection
  { v: 'itch', t: 'Terbinafine only when it itches', for: ['routine'] },
  { v: 'daily', t: '1 tablet (400 mg) by mouth once a day', for: ['urgent'], ok: true }, // CPG 91 p. 38
  { v: 'twice', t: '1 tablet by mouth twice a day', for: ['urgent'] },
  { v: 'single', t: '1 tablet, one time only', for: ['urgent'] },
  { v: 'slow', t: '250 mL, slowly', for: ['emergent'] },
  { v: 'w30', t: '2,400 mL (30 mL per kg), as fast as it will run', for: ['emergent'], ok: true }, // CPG 91 p. 40; 80 kg
  { v: 'flood', t: '6,000 mL, as fast as it will run', for: ['emergent'] },
];
export const EVACS = [
  { v: 'line', t: 'Ask the consult line to send an aircraft' },
  { v: 'none', t: 'No evacuation: treat him here' },
  { v: 'unit', t: 'Work the flight through our own evacuation channel' },
];
export const FOLLOWUPS = [
  { v: 'm30', t: 'In 30 minutes, with new vital signs' },
  { v: 'board', t: 'Before he boards the flight, with new vital signs' },
  { v: 'week', t: 'In 1 week, with new photos' },
  { v: 'none', t: 'No need to report back' },
];
// What the medic can ask while rechecking; only 'now' is the symptom check (its reply is the case's `now`).
export const RECHECK_ASKS = [
  { id: 'hand', label: 'Are you left-handed?', wrong: true, answer: 'No, right-handed.' },
  { id: 'now', label: 'How do you feel now? Anything new?' },
  { id: 'food', label: 'What did you have for lunch?', wrong: true, answer: 'I don’t remember.' },
];

// The note's own lists.
export const COMPLAINTS = [{ v: 'ankle', t: 'Ankle pain after a fall' }, { v: 'wound', t: 'Leg wound that is not closing' }, { v: 'sick', t: 'Leg wound, and he is very sick' }, { v: 'rash', t: 'Rash that will not clear' }];
// How each finding is uncovered: look = the exam; by = a question.
export const FINDINGS = [
  { v: 'ring', t: 'Round patch: raised scaly edge, clearer middle', look: true, for: ['routine'] },
  { v: 'failed', t: 'No better after 2 weeks of hydrocortisone', by: 'tried', for: ['routine'] },
  { v: 'hives', t: 'Hives on both arms', for: ['routine'] },
  { v: 'open', t: 'Open, dirty 6 cm cut on the left shin', look: true, for: ['urgent'] },
  { v: 'foot', t: 'Foot warm, moves and feels normally', look: true, for: ['urgent'] },
  { v: 'cold', t: 'Foot cold and numb', for: ['urgent'] },
  { v: 'pus', t: 'Shin cut with pus and spreading redness', look: true, for: ['emergent'] },
  { v: 'confused', t: 'Confused about place and day', by: 'orient', for: ['emergent'] },
  { v: 'clean', t: 'Clean wound, no redness', for: ['emergent'] },
];
export const CONSULTANTS = [{ v: 'hale', t: 'Dr. Hale, dermatology' }, { v: 'lind', t: 'Dr. Lind, critical care' }, { v: 'reyes', t: 'Dr. Reyes, general surgery' }, { v: 'noname', t: 'A doctor, name not taken' }, { v: 'none', t: 'No consult made' }];
export const ADVICE = [
  { v: 'ertapenem', t: 'Ertapenem 1 g IV every 24 hours, LR 2,400 mL fast, acetaminophen 1 g every 6 hours, clean dressing, keep working the flight' },
  { v: 'steroid', t: 'Keep using hydrocortisone and watch it' },
  { v: 'surgery', t: 'Irrigate, clean dressing, moxifloxacin 400 mg once a day, be on the flight' },
  { v: 'terbinafine', t: 'Stop hydrocortisone, terbinafine 1% once a day for 1 week' },
  { v: 'none', t: 'No advice received' },
];
export const VITALS_NONE = { v: 'none', t: 'Not taken, or not a full set' };

// The coaching that belongs to one priority. <step>How and whyBy replace the step's general how and why; means = what the finished step
// tells you about this patient; coach replaces the general ERRORS wording.
const COVERED = { why: 'The old dressing is still on.', right: 'Take the dressing off first.' };
export const CARE = {
  routine: {
    tap: 'Tap his left forearm to look closely.', covered: COVERED,
    lookHow: 'Tap Exam gloves in the tray, then tap his left forearm to look closely.',
    paceHow: 'Try Primary first. If it connects, check that it is secure and stop there.',
    callHow: 'Pick who you need and what you say first, then send. When the reply comes, answer the question, say whether you can do it, and read the advice back.',
    treatHow: 'Do exactly what you read back. Drag the cream onto the rash, then set how he uses it and what happens about evacuation.',
    whyBy: {
      script: 'A dermatologist who cannot see him depends on what you write. Wrong or missing details lead to wrong advice. Age and sex are enough, so keep his name and ID off it (JTS CPG 94, pp. 7 and 18).',
      call: 'Messages work for a rash because nothing changes in the next few hours. Reading the advice back catches mistakes before they reach the patient (JTS CPG 94, p. 8).',
    },
    order: 'Ask, put gloves on, examine the rash, take vital signs, and set the priority: routine. Open the Primary line and check it is secure. Choose a secure message, fill in the script, pick the two photos, send it, answer, and read the advice back. Then give the cream, recheck, set the report-back, and write the note last.',
    means: {
      ask: 'Three weeks, slowly growing, and 2 weeks of hydrocortisone did not help. A rash that failed treatment needs someone who knows more about skin.',
      look: 'A ring with a raised, scaly edge and a clearer middle. Remember the shape: it is the most useful thing you will tell the dermatologist.',
      vitals: 'All normal, and nothing suggests he will get worse in the next 24 hours.',
      priority: 'Routine: normal vital signs, no risk of getting worse in 24 hours, and time to wait. A reply is due within 24 hours (JTS CPG 94, Table 2).',
      pace: 'Primary works and is encrypted, so there is no reason to go further down the card.',
      mode: 'A message lets the dermatologist study the photos and answer when free. The urgent line stays open for someone who needs it now.',
      script: 'Everything the dermatologist needs is on one page, and nothing says who he is or where you are.',
      photos: 'One photo shows where it is, the other shows what it looks like. His face and tattoo stay out, and the location tags are gone. Next time, turn location off before you take the picture.',
      call: 'Ringworm is a fungus, so hydrocortisone could not clear it. You have the cream, and you read the plan back correctly.',
      treat: 'He knows to stop the hydrocortisone and use the new cream once a day for a week.',
      recheck: 'Nothing has changed. New photos in 1 week will show the dermatologist whether it worked.',
      note: 'The next medic can see what was tried, who advised the change, and when to check again.',
    },
    coach: {
      TELE_PRIORITY: 'Routine. His vital signs are normal, the rash is slow, and he is not at risk of getting worse in the next 24 hours (JTS CPG 94, Table 2).',
      TELE_MODE: 'Routine goes by secure message, with photos. A rash is a good fit for it. Calling the urgent line ties up someone who may be needed for an emergency.',
      TELE_PACE_ORDER: 'Primary was working. Start there and stop there.',
      TELE_TREATMENT: 'Ringworm: terbinafine 1% cream. Nothing else was advised.',
      TELE_DOSE: 'Stop the hydrocortisone. Terbinafine 1% cream once a day for 1 week.',
      TELE_EVAC: 'The dermatologist did not advise evacuation. He is treated here.',
      TELE_LIMITS: 'You have terbinafine cream in your kit, so say you can do it.',
      TELE_READBACK: 'Stop the hydrocortisone, terbinafine 1% once a day for 1 week, new photos in 1 week.',
      TELE_FOLLOWUP: 'The dermatologist asked for new photos in 1 week.',
      TELE_ANSWER: 'The middle is clearer than the edge, and there is no pus.',
    },
  },
  urgent: {
    tap: 'Take the dressing off, then tap the wound to look closely.', covered: COVERED,
    lookHow: 'Tap Exam gloves in the tray. Take the old dressing off, then tap the wound to look closely.',
    paceHow: 'Start with Primary. If it is down, go to the next line. When one connects, check that it is secure and stop there.',
    callHow: 'Pick who you need, what you say first and who gets the line up, then call. Answer the question, say what you do not have, and read the advice back.',
    treatHow: 'Do exactly what you read back. Drag each item onto him, then set how he takes the medicine and what happens about the flight.',
    whyBy: {
      script: 'The surgeon cannot see the wound, so the decision about the flight rests on what you say. Wrong or missing details lead to wrong advice (JTS CPG 94, p. 7).',
      call: 'The surgeon’s first choice may not be in your kit. If you do not speak up, you hang up with a plan you cannot do. Reading back catches mistakes (JTS CPG 94, p. 8).',
    },
    order: 'Ask, put gloves on, take the dressing off and examine, take vital signs, and set the priority: urgent. Primary is down, so open Alternate and check it is secure. Choose the phone, fill in the script, call, answer, say you have no sterile saline, and read the advice back. Then irrigate, dress, give moxifloxacin, settle the flight, recheck, set the report-back, and write the note last.',
    means: {
      ask: 'The cut is 4 days old and was only cleaned once. He is allergic to penicillin, which the surgeon must hear.',
      look: 'Open, dirty and wide apart after 4 days. The foot still works. This is more than a dressing change.',
      vitals: 'Normal vital signs, he thinks clearly, and the foot works. Nothing here points to emergent, but the flight still forces a decision.',
      priority: 'Urgent: not life-threatening, but you need a specialist before the flight leaves. Complex wound care is the guideline’s own example (JTS CPG 94, Table 2).',
      pace: 'Primary was down, Alternate connected, and it is encrypted. That is what a PACE plan is for.',
      mode: 'The flight leaves in 3 hours, and a message can take that long or longer to be answered. A call gets the decision now.',
      script: 'The flight time and a clear question are in the script, so the surgeon can answer what you need answered.',
      call: 'He goes on the flight, with a plan you can do. TCCC now uses cefadroxil for open combat wounds; the surgeon chose moxifloxacin because of his penicillin allergy (TCCC Guidelines 2026, section 12).',
      treat: 'The wound is clean and covered, the first dose is in, and the flight is being worked through your own channel.',
      recheck: 'Still stable. Call the surgeon with this second set before he boards.',
      note: 'The team that meets the flight can see the wound, the penicillin allergy, the first dose, and who advised it.',
    },
    coach: {
      TELE_PRIORITY: 'Urgent. His vital signs are normal, he thinks clearly and the foot works, so nothing points to emergent. But the wound is complex, and you must decide before the flight leaves (JTS CPG 94, Table 2 and p. 23).',
      TELE_MODE: 'Call. The flight leaves in 3 hours, and a message can take that long or longer to be answered.',
      TELE_PACE_ORDER: 'Primary was down, so Alternate was next, and it worked.',
      TELE_TREATMENT: 'Irrigate the wound, put on a clean dressing, and give moxifloxacin 400 mg. Nothing else was advised.',
      TELE_DOSE: 'Moxifloxacin 400 mg by mouth once a day.',
      TELE_EVAC: 'He should be on the flight. Work it through your own evacuation channel: the consult line does not move patients (JTS CPG 94, p. 6).',
      TELE_LIMITS: 'You have no sterile saline. Say so. Drinking water is acceptable (JTS CPG 91, p. 44).',
      TELE_READBACK: 'Irrigate with drinking water, clean dressing, moxifloxacin 400 mg once a day, on the flight, and call before he boards.',
      TELE_FOLLOWUP: 'The surgeon asked you to call before he boards.',
      TELE_ANSWER: 'The foot is warm, and he moves and feels it normally.',
    },
  },
  emergent: {
    tap: 'Take the dressing off, then tap the wound to look closely.', covered: COVERED,
    askHow: 'Ask what is going on, then ask about the rest. He is confused, so a teammate helps answer.',
    lookHow: 'Tap Exam gloves in the tray. Take the old dressing off, then tap the wound to look closely.',
    paceHow: 'Start with Primary and keep moving down the card until a line connects. Check that it is secure and stop there.',
    callHow: 'Pick who you need, what you say first and who gets the line up, then call. Answer the question, say what you do not have, and read the advice back.',
    treatHow: 'Do exactly what you read back. The IV items go on his left arm, where the saline lock is. Then set how much fluid, and what happens about the flight.',
    whyBy: {
      vitals: 'Looks are not enough. A heart rate higher than the systolic pressure makes this emergent (JTS CPG 94, Table 2). Do not wait for his pressure to drop: that comes late in sepsis (JTS CPG 83, p. 5).',
      script: 'In an emergency people forget things. A script keeps you from leaving out the weight, the allergies or the kit, and the consultant plans from exactly those (JTS CPG 94, p. 7).',
      call: 'He may get worse at any moment, so you stay with him. The consultant’s first choice may not be in your kit: if you do not speak up, you hang up with a plan you cannot do (JTS CPG 94, p. 7).',
    },
    order: 'Ask, put gloves on, take the dressing off and examine, take vital signs, and set the priority: emergent. Primary and Alternate are down, so open Contingency and check it is secure. Choose the phone, fill in the script, stay with him and call, answer, say you do not carry those antibiotics, and read the advice back. Then give ertapenem, fluid and acetaminophen, dress the wound, keep working the flight, recheck, set the report-back, and write the note last.',
    means: {
      ask: 'Five days old, worse since this morning, shaking, and he does not know where he is. New confusion alone makes this emergent (JTS CPG 94, Table 2).',
      look: 'Pus, and redness spreading up the leg. This infection is on the move.',
      vitals: 'Heart rate 124 is higher than his systolic pressure of 92: a shock index over 1. With a fever and an infected wound, think sepsis (JTS CPG 94, Table 2).',
      priority: 'Emergent: signs of sepsis and shock. He needs critical care advice now (JTS CPG 94, Table 2).',
      pace: 'Two lines were down. You kept going, and Contingency connected and is encrypted.',
      mode: 'He cannot wait for a message to be read. A call gets you a critical care doctor now.',
      script: 'You have his weight, his allergies and your exact kit in front of you before you dial.',
      call: 'You spoke up, so this plan is one you can start now. Ceftriaxone was first choice. Ertapenem is the backup, and current TCCC guidelines no longer list it (JTS CPG 91, p. 40; TCCC Guidelines 2026, section 12).',
      treat: 'Antibiotic in, fluid running, fever treated without ibuprofen, wound covered, and the flight still being worked. 2,400 mL is the most to give without more advice, so watch for harder breathing (JTS CPG 83, pp. 9-10).',
      recheck: 'Better, but still sick. Call back in 30 minutes with these numbers, or sooner if he gets worse.',
      note: 'Whoever takes over can see when the antibiotic and fluid started, and who advised them.',
    },
    coach: {
      TELE_PRIORITY: 'Emergent. He is confused, his heart rate is higher than his systolic pressure, and he has an infected wound with a fever: signs of sepsis and shock (JTS CPG 94, Table 2).',
      TELE_MODE: 'Call. He is getting worse now, and a message may not be read for hours.',
      TELE_PACE_ORDER: 'Primary and Alternate were down, so Contingency was next, and it worked.',
      TELE_TREATMENT: 'Ertapenem 1 g IV, lactated Ringer’s, acetaminophen 1 g, and a clean dressing. No other medicine was advised.',
      TELE_DOSE: '30 mL per kg of lactated Ringer’s, as fast as it will run. At 80 kg that is 2,400 mL (JTS CPG 91, p. 40). It is the most to give without more advice, so watch for harder breathing (JTS CPG 83, pp. 9-10).',
      TELE_EVAC: 'He still needs that flight. Keep working it through your own evacuation channel: the consult line does not move patients (JTS CPG 94, p. 6).',
      TELE_LIMITS: 'You do not carry ceftriaxone, vancomycin or metronidazole. Say so, and say what you do have.',
      TELE_READBACK: 'Ertapenem 1 g IV today and every 24 hours, lactated Ringer’s 2,400 mL fast, acetaminophen 1 g every 6 hours and no ibuprofen, clean dressing, call back in 30 minutes.',
      TELE_FOLLOWUP: 'The consultant asked you to call back in 30 minutes.',
      TELE_ANSWER: 'He does not know where he is or what day it is. He is awake and can swallow.',
    },
  },
};

// Script choices: ok = the right one; opsec = gives away who or where (his name on a secure call is only noted, D34); clock, vague, aircraft = noted only. Anything else is wrong.
const ID = (t) => ({ v: 'id', t, opsec: true }), VAGUE = { v: 'vague', t: 'Any thoughts?', vague: true };
// known = what has to have been done before the learner can truthfully give the ok answer; without it, 'unknown' is the right one.
const NOT_CHECKED = { v: 'unknown', t: 'I have not checked that yet.' };
const THANKS = { v: 'thanks', t: 'Got it, thanks.' };
// readings = [first, recheck, recheck if the fluid was never given]; vitalsNote's 'base' must match the first set. lines = which lines
// are up; line = the one the PACE plan leads to. scene = how the 3D patient looks.
export const CASES = [
  { id: 'A', label: 'Patient A', protocol: 'routine', lines: { p: 'up', a: 'up', c: 'up', e: 'up' }, line: 'p', mode: 'message', specialty: 'derm', needsPhotos: true,
    treatment: 'antifungal', disposition: 'none', advised: ['antifungal'], sig: 'week', sigFor: 'antifungal', evac: 'none', followup: 'week',
    complaint: '“This rash on my arm just won’t go away.”', noteComplaint: 'rash', findings: ['ring', 'failed'], consultant: 'hale', advice: 'terbinafine',
    expose: [], site: 'forearm', siteName: 'the rash on his forearm', now: 'Same as before. It itches a little.',
    situation: [['You', 'the only medic at a small aid station'], ['Provider', 'visits again in 9 days'], ['Evacuation', 'none planned']],
    kit: 'Terbinafine 1% cream, moxifloxacin 400 mg tablets, ertapenem 1 g with diluent, lactated Ringer’s, acetaminophen, drinking water, syringe and catheter, dressings.',
    look: 'Left forearm: one round red patch about 4 cm across. The edge is raised and scaly, and the middle is clearer. No pus, no streaks. He has a tattoo close to it.',
    answers: { teeth: 'In the spring, I think.', sleep: 'My roommate hasn’t complained.', vision: 'No.', mission: 'I can’t really talk about that.',
      howlong: 'About three weeks ago. It started as one small red spot.', tried: 'I got hydrocortisone cream at sick call. I used it twice a day for two weeks, and it didn’t help.', worse: 'Slowly getting bigger.', fever: 'No, nothing like that.',
      orient: 'Sure. The aid station, and it’s Tuesday.', meds: 'No problems. Just that cream.', allergies: 'None.' },
    readings: { cuff: ['BP 118/74', 'BP 116/72'], spo2: ['HR 68, SpO2 98%', 'HR 70, SpO2 98%'], thermo: ['Temp 98.4 °F', 'Temp 98.5 °F'], watch: ['RR 14', 'RR 14'] },
    vitalsNote: [{ v: 'high', t: 'BP 138/88, HR 68, RR 14, SpO2 98%, 98.4 °F' }, { v: 'base', t: 'BP 118/74, HR 68, RR 14, SpO2 98%, 98.4 °F' }, { v: 'hot', t: 'BP 118/74, HR 102, RR 14, SpO2 98%, 101.6 °F' }],
    script: {
      who: [ID('SSG Cole, DoD ID, 26-year-old male'), { v: 'ok', t: '26-year-old male', ok: true }, { v: 'thin', t: 'A Soldier with a rash' }],
      what: [{ v: 'ok', t: 'Arm rash for 3 weeks, slowly growing', ok: true }, { v: 'new', t: 'Arm rash since this morning' }, { v: 'all', t: 'Rash all over for 3 weeks' }],
      findings: [{ v: 'line', t: 'Blisters in a line on the forearm' }, { v: 'hot', t: 'Hot, swollen forearm with pus' }, { v: 'ok', t: '4 cm ring, raised scaly edge, clearer middle', ok: true }],
      treated: [{ v: 'none', t: 'Nothing yet' }, { v: 'ok', t: 'Hydrocortisone twice a day for 2 weeks', ok: true }, { v: 'fungal', t: 'Terbinafine for 2 weeks' }],
      history: [{ v: 'ok', t: 'No allergies, healthy, no other medicines', ok: true }, { v: 'pcn', t: 'Penicillin allergy (hives), healthy' }],
      kit: [{ v: 'all', t: 'Everything a hospital has' }, { v: 'ok', t: 'Terbinafine cream, basic medicines, dressings', ok: true }, { v: 'none', t: 'Nothing at all' }],
      evac: [{ v: 'today', t: 'Flight out today' }, { v: 'grid', t: 'None planned, and here is our grid', opsec: true }, { v: 'ok', t: 'None planned. Provider visits in 9 days', ok: true }],
      need: [VAGUE, { v: 'ok', t: 'What is this, and what do I treat it with?', ok: true }, { v: 'fly', t: 'Send someone to pick him up', aircraft: true }],
    },
    consult: {
      wait: 'Sent. The reply comes 4 hours later.', name: 'Dr. Hale, dermatology', hello: 'Thank you for the photos.', noPhotos: 'I did not get the photos I need, so I will go by your words.',
      question: 'Is the middle clearer than the edge, and is there any pus?', known: { looked: true },
      answers: [{ v: 'red', t: 'It is red all the way across, with some pus.' }, { v: 'ok', t: 'The middle is clearer. The edge is raised and scaly. No pus.', ok: true }, NOT_CHECKED],
      advice: 'This looks like ringworm, a fungal infection, not dermatitis. Hydrocortisone will not clear it, so stop it. Use terbinafine 1% cream once a day for 1 week. He can stay with you. Send me new photos in 1 week. Can you do all of that there?',
      limits: [{ v: 'nocream', t: 'No. I do not have an antifungal cream.', reply: 'Check your kit again, and use it if you find any.' }, { v: 'can', t: 'Yes. I have terbinafine cream here.', ok: true, reply: 'Good.' }],
      readbacks: [THANKS, { v: 'ok', t: 'Stop the hydrocortisone. Terbinafine 1% once a day for 1 week. New photos in 1 week.', ok: true }, { v: 'both', t: 'Keep the hydrocortisone and add terbinafine twice a day. New photos in 1 month.' }],
      bye: 'Thank you. Write sooner if it gets worse.',
    },
    scene: { site: 'forearm', look: 'a', comms: true } },
  { id: 'B', label: 'Patient B', protocol: 'urgent', lines: { p: 'down', a: 'up', c: 'up', e: 'up' }, line: 'a', mode: 'phone', specialty: 'surg',
    treatment: 'antibiotic', disposition: 'unit', advised: ['irrigate', 'gauze', 'antibiotic'], sig: 'daily', sigFor: 'antibiotic', evac: 'unit', followup: 'board',
    complaint: '“I cut my leg a few days ago, and it isn’t closing up.”', noteComplaint: 'wound', findings: ['open', 'foot'], consultant: 'reyes', advice: 'surgery',
    expose: ['dressing'], site: 'shin', siteName: 'the wound on his shin', now: 'About the same. A little sore from the cleaning.',
    situation: [['You', 'the only medic at a small aid station'], ['Evacuation', 'a flight leaves in 3 hours. The next one is in 4 days'], ['Your problem', 'should he be on it?']],
    kit: 'Moxifloxacin 400 mg tablets, ertapenem 1 g with diluent, lactated Ringer’s, acetaminophen, terbinafine 1% cream, drinking water, syringe and catheter, dressings. No sterile saline.',
    look: 'Front of the left shin: an open cut 6 cm long, edges wide apart, with dirt in it. No pus and no spreading redness. The foot is warm, and he moves it and feels your touch.',
    answers: { teeth: 'Before we deployed.', sleep: 'Probably.', vision: 'Just for reading.', mission: 'Same as this week, I hope.',
      howlong: 'Four days ago. I tripped at night and caught it on a metal stake.', tried: 'A medic rinsed it and put this dressing on the same night. Nothing since.', worse: 'About the same. It opens up when I walk.', fever: 'No.',
      orient: 'Yeah. Aid station. It’s Monday.', meds: 'No, I’m healthy. I don’t take anything.', allergies: 'Penicillin. It gave me hives.' },
    readings: { cuff: ['BP 126/78', 'BP 124/76'], spo2: ['HR 84, SpO2 98%', 'HR 82, SpO2 98%'], thermo: ['Temp 98.8 °F', 'Temp 98.7 °F'], watch: ['RR 16', 'RR 15'] },
    vitalsNote: [{ v: 'base', t: 'BP 126/78, HR 84, RR 16, SpO2 98%, 98.8 °F' }, { v: 'shock', t: 'BP 94/60, HR 122, RR 26, SpO2 95%, 102.4 °F' }, { v: 'high', t: 'BP 150/94, HR 84, RR 16, SpO2 98%, 98.8 °F' }],
    script: {
      who: [{ v: 'ok', t: '31-year-old male', ok: true }, ID('SGT Ames, DoD ID, 31-year-old male'), { v: 'thin', t: 'A guy with a cut leg' }],
      what: [{ v: 'hour', t: 'Cut his shin on metal an hour ago' }, { v: 'clock', t: 'Cut his shin on metal Thursday at 2100', clock: true }, { v: 'ok', t: 'Cut his shin on metal 4 days ago', ok: true }],
      findings: [{ v: 'scrape', t: 'Small scrape, already healing' }, { v: 'ok', t: '6 cm open dirty cut, no pus, foot normal', ok: true }, { v: 'pus', t: '6 cm cut with pus and spreading redness' }],
      treated: [{ v: 'ok', t: 'Rinsed and covered once, 4 days ago', ok: true }, { v: 'abx', t: 'On antibiotics for 4 days' }, { v: 'none', t: 'Nothing at all' }],
      history: [{ v: 'none', t: 'No allergies, healthy, no medicines' }, { v: 'ok', t: 'Penicillin allergy (hives), healthy', ok: true }],
      kit: [{ v: 'ok', t: 'Moxifloxacin, syringe, drinking water, dressings', ok: true }, { v: 'all', t: 'Everything a hospital has' }, { v: 'none', t: 'Nothing at all' }],
      evac: [{ v: 'grid', t: 'Flight in 3 hours from our grid', opsec: true }, { v: 'ok', t: 'Flight in 3 hours, the next in 4 days', ok: true }, { v: 'none', t: 'No flight available' }],
      need: [{ v: 'fly', t: 'Send an aircraft for him', aircraft: true }, VAGUE, { v: 'ok', t: 'Should he be on this flight? What do I do first?', ok: true }],
    },
    consult: {
      name: 'Dr. Reyes, general surgery', hello: 'I heard all of that.',
      question: 'Can he move his foot and toes, and feel you touch them?', known: { looked: true },
      answers: [NOT_CHECKED, { v: 'numb', t: 'No. The foot is cold and numb.' }, { v: 'ok', t: 'Yes. The foot is warm, and he moves and feels it normally.', ok: true }],
      advice: 'A dirty cut that has been open 4 days needs a surgeon to clean it out, so yes, he should be on that flight. Before he goes: irrigate it, best with sterile saline, put on a clean dressing, and start moxifloxacin 400 mg by mouth once a day. Arrange the flight through your own channels; this line does not move patients. Call me before he boards. Can you do all of that there?',
      limits: [{ v: 'can', t: 'Yes. I can do all of that.', reply: 'Good. If you run out of saline, drinking water through a syringe and catheter is fine.' }, { v: 'nomoxi', t: 'Not all of it. I have no moxifloxacin.', reply: 'Check your kit again, and give it if you find any. If you run out of saline, drinking water is fine.' }, { v: 'nosaline', t: 'Not all of it. I have no sterile saline, only drinking water, a syringe and a catheter.', ok: true, reply: 'Drinking water is fine. Push it through the syringe and catheter. Do the rest as I said.' }],
      readbacks: [{ v: 'twice', t: 'Irrigate, clean dressing, moxifloxacin 400 mg twice a day. He waits for the next flight.' }, { v: 'ok', t: 'Irrigate with drinking water, clean dressing, moxifloxacin 400 mg once a day. He goes on the flight, through our channels. I call you before he boards.', ok: true }, THANKS],
      bye: 'Thank you. Ask the next stop to check whether he is due a tetanus shot. Call sooner if anything changes.',
    },
    scene: { site: 'shin', look: 'b', comms: true } },
  { id: 'C', label: 'Patient C', protocol: 'emergent', lines: { p: 'down', a: 'down', c: 'up', e: 'up' }, line: 'c', mode: 'phone', specialty: 'crit', mayWorsen: true,
    treatment: 'ertapenem', disposition: 'unit', advised: ['ertapenem', 'fluids', 'acetaminophen', 'gauze'], sig: 'w30', sigFor: 'fluids', evac: 'unit', followup: 'm30',
    complaint: '“My leg… it hurts. I’m so cold.” His teammate adds: “He cut it five days ago. Now he’s not making sense.”', noteComplaint: 'sick', findings: ['pus', 'confused'], consultant: 'lind', advice: 'ertapenem',
    expose: ['dressing'], site: 'shin', siteName: 'the wound on his shin', now: '“Thirsty. Still cold.” He is easier to understand than before.', nowUntreated: '“Cold… so cold.” He is harder to wake than before.',
    situation: [['You', 'the only medic at a small aid station, with one teammate'], ['Evacuation', 'called, but weather has delayed the flight at least 12 hours'], ['Patient', 'about 80 kg, with a saline lock in his left arm']],
    kit: 'Ertapenem 1 g with diluent, moxifloxacin 400 mg tablets, lactated Ringer’s (3 liters), acetaminophen, terbinafine 1% cream, drinking water, syringe and catheter, dressings. No ceftriaxone, vancomycin or metronidazole.',
    look: 'Front of the left shin: a cut 6 cm long with pus in it. The skin around it is hot and dark red, and the redness runs a hand’s width up the leg.',
    answers: { teeth: 'What?', sleep: '…', vision: 'I… no.', mission: 'I don’t know.',
      howlong: 'Teammate: “Five days ago. He caught it on a fence post.”', tried: 'Teammate: “We rinsed it and covered it that day. No antibiotics. I put the saline lock in just now.”', worse: 'Teammate: “A lot worse since this morning. The redness was down by his ankle.”', fever: '“Can’t stop shaking.”',
      orient: '“Uh… the motor pool? Is it Sunday?” It is Thursday, and he is in the aid station. Teammate: “He’s awake, and he’s been drinking water fine.”', meds: 'Teammate: “None. He’s healthy. I checked his record.”', allergies: 'Teammate: “No allergies in his record.”' },
    readings: { cuff: ['BP 92/58', 'BP 104/64', 'BP 86/52'], spo2: ['HR 124, SpO2 94%', 'HR 108, SpO2 96%', 'HR 130, SpO2 93%'], thermo: ['Temp 102.9 °F', 'Temp 101.8 °F', 'Temp 103.1 °F'], watch: ['RR 28', 'RR 24', 'RR 30'] },
    vitalsNote: [{ v: 'normal', t: 'BP 122/78, HR 80, RR 16, SpO2 98%, 98.6 °F' }, { v: 'warm', t: 'BP 122/78, HR 96, RR 18, SpO2 97%, 100.2 °F' }, { v: 'base', t: 'BP 92/58, HR 124, RR 28, SpO2 94%, 102.9 °F' }],
    script: {
      who: [{ v: 'thin', t: 'Young male, very sick' }, { v: 'ok', t: '28-year-old male, 80 kg', ok: true }, ID('SPC Dunn, DoD ID, 28-year-old male, 80 kg')],
      what: [{ v: 'clock', t: 'Cut his shin Saturday at 0600', clock: true }, { v: 'today', t: 'Cut his shin today' }, { v: 'ok', t: 'Cut his shin 5 days ago, worse since morning', ok: true }],
      findings: [{ v: 'ok', t: '6 cm cut, pus, redness spreading up the leg', ok: true }, { v: 'clean', t: '6 cm clean cut, no redness' }, { v: 'scrape', t: 'Small scrape, already healing' }],
      treated: [{ v: 'abx', t: 'On moxifloxacin for 5 days' }, { v: 'none', t: 'Nothing at all' }, { v: 'ok', t: 'Rinsed, saline lock, no earlier antibiotics', ok: true }],
      history: [{ v: 'ok', t: 'No allergies, healthy, no medicines', ok: true }, { v: 'pcn', t: 'Penicillin allergy (hives), healthy' }],
      kit: [{ v: 'all', t: 'Everything a hospital has' }, { v: 'none', t: 'Nothing at all' }, { v: 'ok', t: 'Ertapenem, moxifloxacin, LR, acetaminophen', ok: true }],
      evac: [{ v: 'ok', t: 'Flight delayed at least 12 hours', ok: true }, { v: 'soon', t: 'Flight lands in 30 minutes' }, { v: 'grid', t: 'Flight to our grid is delayed', opsec: true }],
      need: [{ v: 'ok', t: 'I think he is septic. How do I treat him here?', ok: true }, { v: 'fly', t: 'Send an aircraft for him', aircraft: true }, VAGUE],
    },
    consult: {
      name: 'Dr. Lind, critical care', hello: 'I heard all of that.',
      question: 'Is he thinking clearly, and can he swallow?', known: { asked: ['orient'] },
      answers: [{ v: 'clear', t: 'He is thinking clearly and talking normally.' }, NOT_CHECKED, { v: 'ok', t: 'No, he does not know where he is or the day. He is awake and can swallow.', ok: true }],
      advice: 'This is sepsis. Best is ceftriaxone, vancomycin and metronidazole by IV now. Run lactated Ringer’s, 30 mL per kg, as fast as it will go. That is 2,400 mL at 80 kg. Give acetaminophen for the fever, 1 g by mouth every 6 hours, as long as he is awake and can swallow. No ibuprofen, it can hurt his kidneys. Put a clean dressing on the wound, and keep working the flight through your own channels. Call me back in 30 minutes. Can you do all of that there?',
      limits: [{ v: 'nofluid', t: 'Not all of it. I have no IV fluid.', reply: 'Check your kit again, and give it if you find any. If you are missing an antibiotic, give ertapenem 1 g IV every 24 hours instead.' }, { v: 'noabx', t: 'Not all of it. I do not carry those three antibiotics. I have ertapenem and moxifloxacin.', ok: true, reply: 'Then give ertapenem 1 g IV now, if he has not had it, and again every 24 hours. Do the rest as I said, and count any fluid or acetaminophen he has already had.' }, { v: 'can', t: 'Yes. I can do all of that.', reply: 'Good. If you are missing one of those antibiotics, give ertapenem 1 g IV every 24 hours instead.' }],
      readbacks: [{ v: 'ok', t: 'Ertapenem 1 g IV today, then every 24 hours. Lactated Ringer’s 2,400 mL fast. Acetaminophen 1 g every 6 hours, no ibuprofen. Clean dressing. Keep working the flight. I call you back in 30 minutes.', ok: true }, THANKS, { v: 'low', t: 'Ertapenem 1 g IV today. Lactated Ringer’s 240 mL. Ibuprofen for the fever. I call you back tomorrow.' }],
      bye: 'Thank you. Ask the next stop to check whether he is due a tetanus shot. Call sooner if he gets worse.',
    },
    scene: { site: 'shin', look: 'f', lying: true, septic: true, comms: true } },
];

// The instrument tray. Same fields as the other sick-call tasks. IV items go to the saline lock in the left arm.
const IV = { parts: ['arm', 'hand'], where: 'the saline lock in the left arm' };
export const TOOLS = [
  { id: 'antifungal', label: 'Terbinafine cream', treat: true, site: true },
  { id: 'gloves', label: 'Exam gloves', parts: [], self: true },
  { id: 'spo2', label: 'Pulse oximeter', parts: ['hand'], margin: 16, where: 'a finger', vital: true, sign: 'Pulse and oxygen' },
  { id: 'fluids', label: 'Lactated Ringer’s', treat: true, ...IV },
  { id: 'cuff', label: 'BP cuff', parts: ['arm'], where: 'the upper arm', vital: true, sign: 'Blood pressure' },
  { id: 'antibiotic', label: 'Moxifloxacin', treat: true, parts: ['head'], where: 'the mouth' },
  { id: 'gauze', label: 'Clean dressing', treat: true, site: true },
  { id: 'thermo', label: 'Thermometer', parts: ['head'], where: 'the mouth', vital: true, sign: 'Temperature' },
  { id: 'ertapenem', label: 'Ertapenem IV', treat: true, ...IV },
  { id: 'irrigate', label: 'Syringe and water', treat: true, site: true },
  { id: 'watch', label: 'Watch', parts: [], self: true, vital: true, sign: 'Breathing rate', coach: 'tap the watch to count breaths' },
  { id: 'acetaminophen', label: 'Acetamin\u00adophen', treat: true, parts: ['head'], where: 'the mouth' },
];
export const VITAL_TOOLS = ['cuff', 'spo2', 'thermo', 'watch'];
export const REMOVALS = [{ id: 'dressing', label: 'Old dressing', for: ['urgent', 'emergent'] }];

// Evaluation (D24): one list of actions, shown in alphabetical order so the list does not teach the sequence.
export const ACTIONS = [
  { id: 'talk', label: 'Talk to the patient' },
  { id: 'examine', label: 'Examine the patient' },
  { id: 'vitals', label: 'Take vital signs' },
  { id: 'priority', label: 'Set the consult priority' },
  { id: 'pace', label: 'Work the PACE plan' },
  { id: 'mode', label: 'Choose how to reach them' },
  { id: 'script', label: 'Fill in the call script' },
  { id: 'photos', label: 'Pick photos to send' },
  { id: 'call', label: 'Make the consult' },
  { id: 'treat', label: 'Give treatment' },
  { id: 'recheck', label: 'Recheck the patient' },
  { id: 'note', label: 'Write the note' },
];

// Instruction walks these in this order, the TE&O's own (steps 1 to 6). stage = which measure (0-5) the step belongs to. why = shown until
// the step is right, then CARE.means says what was learned. `for` = only that priority's patient.
export const FLOW = [
  { id: 'ask', stage: 0, title: 'Ask what happened', how: 'Ask what is going on. Then ask when it started, what has been done, whether it is worse, fever, where he is and what day it is, medical history and allergies.',
    why: 'You will present this patient to someone who cannot see him. Every answer here goes into the call script later (TE&O step 4a).' },
  { id: 'look', stage: 0, title: 'Glove up and examine', how: 'Tap Exam gloves in the tray, then examine the problem.', // CARE.lookHow is shown instead
    why: 'The consultant cannot examine him, so your eyes and hands do it for them. A poor exam leads to poor advice (JTS CPG 94, p. 7).' },
  { id: 'vitals', stage: 0, title: 'Take vital signs', how: 'Take blood pressure, pulse and oxygen, temperature and breathing rate. Drag each item onto the right place on the patient.',
    why: 'Vital signs decide the priority. Routine means they are normal and he is not likely to get worse in the next 24 hours (JTS CPG 94, Table 2).' },
  { id: 'priority', stage: 0, title: 'Set the priority', how: 'Choose routine, urgent or emergent from what you found. View JTS guideline, page 6, has the table.',
    why: 'Routine: normal vital signs, can wait 24 hours. Emergent: critical illness, such as shock, sepsis or confusion. Urgent: everything in between. The priority decides how fast you reach out, and how (JTS CPG 94, Table 2).' },
  { id: 'pace', stage: 1, title: 'Work the PACE plan', how: 'Try the lines in order. When one connects, check that it is secure and stop there.', // CARE.paceHow is shown instead
    why: 'PACE is Primary, Alternate, Contingency, Emergency. Your unit put the best line first. Check that a line is encrypted before any patient information goes over it (TE&O steps 2a and 2b).' },
  { id: 'mode', stage: 2, title: 'Choose how to reach them', how: 'Match it to the priority: a message can wait for an answer, a call cannot. Then think about what your line can carry.',
    why: 'Routine goes by message. Urgent, emergent or complicated problems need a live conversation. Sending the details ahead by message helps, but it never replaces the call and must not hold it up. Video is rarely needed (TE&O step 3; JTS CPG 94, pp. 7, 8 and 10).' },
  { id: 'script', stage: 3, title: 'Fill in the call script', how: 'Fill in every line from what you found. Start with age and sex. Leave out his name and your grid. Say how long ago, not a clock time.',
    why: 'Wrong or missing details lead to wrong advice (JTS CPG 94, p. 7).' }, // CARE.whyBy.script is shown instead
  { id: 'photos', stage: 3, title: 'Pick the photos', for: ['routine'], how: 'Your teammate took five photos. Pick the two that help, and remove the location tags.',
    why: 'For a rash, send one photo from farther back and one close-up with a ruler. Keep faces and unique tattoos out, because they show who he is. Photos can also carry the exact location (JTS CPG 94, pp. 8 and 21).' },
  { id: 'call', stage: 3, title: 'Make the consult', how: 'Open the consult, answer the question, say what you can and cannot do, and read the advice back.', // CARE.callHow is shown instead
    why: 'Reading back catches mistakes before they reach the patient (JTS CPG 94, p. 8).' }, // CARE.whyBy.call is shown instead
  { id: 'treat', stage: 4, title: 'Carry out the advice', how: 'Do exactly what you read back.', // CARE.treatHow is shown instead
    why: 'The advice only helps if it happens, in the amount you were told. Stay within your scope and your kit. If something cannot be done, tell the consultant (TE&O steps 5a and 5b).' },
  { id: 'recheck', stage: 4, title: 'Recheck and report back', how: 'Take the vital signs again, ask how he feels now, and choose when you report back.',
    why: 'A consult is rarely one call. The consultant planned from your first numbers and needs the next ones to know whether the plan is working (TE&O step 5c; JTS CPG 94, p. 7).' },
  { id: 'note', stage: 5, title: 'Write the note', how: 'Record what you found, who you talked to, what they advised and what you did. Fill in every field, then submit the entry.',
    why: 'The record needs the consultant’s name, specialty and advice, so the next medic or provider knows where the plan came from (JTS CPG 94, p. 14).' },
];
