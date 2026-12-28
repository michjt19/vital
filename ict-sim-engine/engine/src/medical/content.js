// content.js — medical lane 1 (sick call after hours): every word, number and scoring line, as data. Approved to go live (D44); not verified (D42).
// Training aid; supplements hands-on training. From docs/doctrine-2026/content/medical-lane-01.md (LANE), -physiology.md (MODEL), -scoring.md (SCORE).
// Labels: [SDV] a value chosen for the story, [MA] a timing chosen because no source gives one, [SIM] a simulator tolerance. Never shown as doctrine.
// Sources: Sheet = DA Form 7741, DEC 2021. TEO3 = TE&O 081-000-0003 step 2e, 4 Mar 2026. TEO31 = 081-000-0231. TEO83 = 081-68W-0283, 12 Mar 2026.
// ADTMC = MEDCOM Pam 40-7-21, 13 Nov 2019. Label = EpiPen prescribing information, FDA, revised 3/2026.
// Labels = that label, the older EpiPen label (8/2023) and the Amneal injector label, where they differ. CPG81 = JTS CPG ID 81, snakebite, 26 Apr 2026: its own
// pages on a severe allergic reaction to antivenom. Used only to support a line.
// UK = Whyte and others, Emergency treatment of anaphylaxis, Clin Med 2022;22:332-339 (Resuscitation Council UK). Supports, never overrides.

export const IDS = { run: 'lane-medical-01', lane: 'medical-01', scenario: 'medical-01', kind: 'medical', v: 1, ver: 1, title: 'Medical lane 1: sick call after hours' };

// The start page's "What you practice": the five parts of DA 7741.
export const PHASES = [
  ['Scene size-up', 'Gloves, a safe room, how many patients, what kind of problem, and help.'],
  ['Primary assessment', 'Mental state, airway, breathing, oxygen, skin, pulse, bleeding, shock, and who takes him where.'],
  ['History and secondary assessment', 'His signs and symptoms, how they began, allergies, medicines, and what led up to it.'],
  ['Focused physical exam', 'Blood pressure, pulse, oxygen level, breathing and temperature.'],
  ['Reassessment', 'Check him again, check your treatment, write it down, and hand him over.'],
];

// ---------- how he is (MODEL 1, 2) ----------
const v = (rr, spo2, hr, sys, dia) => ({ rr, spo2, hr, sys, dia });
export const VITALS = { R0: v(24, 94, 116, 108, 66), R1: v(28, 91, 126, 96, 58), R2: v(32, 86, 136, 82, 48), R3: v(36, 80, 144, 70, 40), P1: v(22, 95, 112, 110, 68), P2: v(18, 97, 100, 118, 74) }; // [SDV]
export const STARTS = [['R0', 0], ['R1', 180], ['R2', 480], ['R3', 720]]; // [MA]
export const TEMP_F = 98.8;
export const BEGAN = 19 * 60 + 10; // [SDV] ten past seven in the evening, in minutes: the crew hears clock times

export const SPEECH = { full: 'Full sentences', pauses: 'Sentences with pauses', short: 'Short phrases', few: 'A few words at a time', confused: 'One or two words, confused' };
const WARM = { color: 'Flushed', temperature: 'warm', condition: 'dry, with raised red hives' }, COLD = { color: 'Pale', temperature: 'cool', condition: 'sweaty, with hives' };
const w = (speech, sounds, airway, skin, says, extra = {}) => ({ speech, sounds, airway, skin, says, strength: 'strong', avpu: 'A', confused: false, swollen: 1, hives: 1, pale: 0, ...extra });
// swollen, hives, pale: 0 to 1, what the picture shows.
export const WORDS = {
  R0: w('pauses', 'wheezes as he breathes out', 'Mouth clear. Lips swollen, voice hoarse', WARM, "I'm itching like crazy... and my throat feels funny.", { swollen: 0.55, hives: 0.8 }),
  R1: w('short', 'loud wheezes', 'Mouth clear. Lips and tongue swollen, voice hoarse', WARM, 'Hard to... breathe.', { swollen: 0.85 }),
  R2: w('few', 'loud wheezes, little air moving', 'Tongue swollen, a high-pitched noise as he breathes in', COLD, "Can't... breathe.", { strength: 'weak', pale: 0.75 }),
  R3: w('confused', 'very little air moving', 'Tongue swollen, a high-pitched noise as he breathes in', COLD, 'What...?', { strength: 'weak', avpu: 'V', confused: true, pale: 1 }),
  P1: w('pauses', 'wheezes as he breathes out', 'Mouth clear. Lips still swollen, voice still hoarse', WARM, "It's a little easier... Chest is still tight.", { swollen: 0.6, hives: 0.8 }),
  P2: w('full', 'clear, with a faint wheeze at the end', 'Mouth clear. Lips less swollen, voice clearer', { color: 'Normal color', temperature: 'warm', condition: 'dry, hives fading' }, 'That is so much better. I can breathe.', { swollen: 0.2, hives: 0.35 }),
};
export const RESPONSE = { hold: 60, better: 180, betterLate: 300, words: 120, wordsLate: 200, second: 300, second0: 30, second1: 150, secondWords: 90 }; // MODEL 2. second: 5 minutes (Label)
export const EFFECT = { oxygenHigh: 5, oxygenLow: 1, oxygenSec: 60, oxygenCap: 99, flatSys: 6, flatDia: 4, flatSec: 30, itchSec: 120, oxFirst: 10 }; // MODEL 3

export const LIMITS = { transport: 300, total: 900, shock: 480, crew: 360, end: 1200, holdSec: 3, flow: 10, stray: 2 };
// transport, total: the sheet. shock: 11f [MA]. crew: the ambulance is here this long after the call [SDV]. end: the on-call provider takes over [SDV]. holdSec: Label. flow: D-1. stray: 11g [SIM]
export const COUNT_SECONDS = [15, 30, 60], COUNT_EPS = 0.000001;

// ---------- what he and his friend say (LANE 1) ----------
export const ASK = [ // [topic, sheet line, question, answer, how it reads in My notes]
  ['complaint', '6c', "What's going on?", "I'm itching like crazy and I've got these hives. Can I just get some Benadryl and go?", 'Main problem: itching and hives'],
  ['events', '8m', 'What happened before this started?', 'We were running by the wood line and a bee got my arm. Maybe fifteen minutes ago.', 'What happened: bee sting on his arm, about 15 minutes before he came in'],
  ['allergies', '8i', 'Any allergies? Has this happened before?', 'No medicines. I got stung two years ago and broke out all over. The ER gave me a shot.', 'Allergies: no medicines. A sting two years ago gave him hives all over and a shot in the ER'],
  ['signs', '8a', 'Is anything else bothering you?', "My lips feel fat. My throat's tight. I'm kind of dizzy.", 'Signs and symptoms: swollen lips, tight throat, dizzy'],
  ['onset', '8b', 'Did it come on fast or slowly?', 'Fast. Couple of minutes after the sting.', 'Onset: fast, within minutes of the sting'],
  ['provocation', '8c', 'Does anything make it better or worse?', 'Scratching makes it worse. Nothing helps.', 'Better or worse: scratching makes it worse, nothing helps'],
  ['quality', '8d', 'What does it feel like?', 'It burns and itches. My chest is tight, not sharp.', 'Quality: burning and itching, tight chest'],
  ['region', '8e', 'Where is it? Does it move anywhere?', "Started on my arm. Now it's everywhere. The tightness stays in my chest.", 'Region: started at the arm, now all over; tightness stays in his chest'],
  ['severity', '8f', 'How bad is it, 1 to 10?', "Seven. It's the breathing that scares me.", 'Severity: 7 out of 10'],
  ['time', '8g', 'How long has it been going on? Is it changing?', 'Since the sting. It kept getting worse.', 'Time: since the sting, getting worse'],
  ['interventions', '8h', 'Have you taken or done anything for it?', 'No. We came straight here.', 'Done for it: nothing'],
  ['meds', '8j', 'Do you take any medicine?', 'Ibuprofen for my knee, this morning.', 'Medicines: ibuprofen this morning'],
  ['history', '8k', 'Any medical problems?', 'Just the knee. No asthma.', 'Medical problems: a sore knee, no asthma'],
  ['lastIntake', '8l', 'When did you last eat or drink?', 'Chow at five. Water on the run.', 'Last food or drink: dinner at 1700, water on the run'],
];
export const PRIMARY_ASK = ['complaint', 'events', 'allergies']; // part of the primary here
export const HISTORY_FREE = [...PRIMARY_ASK, 'signs', 'interventions', 'meds']; // never held against the medic at 11g: how he recognizes it, and what comes before a medicine (SCORE 2)
export const CONFUSED = 'He looks at you and cannot answer.';
export const FRIEND = [ // his friend, at the door
  ['what', 'What happened?', 'A bee stung him on the run. Then he started scratching, and these bumps came up.', 'His friend says: a bee sting on the run, then itching and hives'],
  ['others', 'Is anyone else hurt or sick?', "No, just him. I'm fine.", 'One patient. His friend is fine'],
  ['job', 'Stay close. I may need you to call for help or meet the ambulance.', 'Got it.', 'His friend is staying close to help'],
];
export const FOUND = { room: 'The room is safe. One Soldier on the exam table, his friend at the door.', bleeding: 'No bleeding. A stinger in a red welt on his right forearm.', equipment: 'Mask snug, bag full.', lowFlow: 'Mask snug, but the oxygen is set low.', prongs: 'Prongs in place. They have no bag.', noMask: 'He has no oxygen on.', line: 'IV runs, and the skin around it is soft.' };
export const AFTER_DOSE = 'My heart is pounding... my hands are shaking.'; // Label: common side effects
export const FLAT_OK = 'Okay. I can breathe like this.'; // laid flat (SCORE: why flat is right for this patient)
export const SHORT_HOLD = 'The needle came out before 3 seconds.';
export const DIZZY = "Whoa... everything's spinning."; // told to go, or stood up
export const NOT_HERE = 'The ambulance is not here yet. Stay with him and keep checking him.';

// ---------- treatment ----------
export const SITES = { thigh: 'outer thigh', thighIn: 'inside of the thigh', arm: 'arm', hand: 'hand', foot: 'foot', buttock: 'buttock', neck: 'neck', trunk: 'body', shin: 'lower leg' };
export const NEVER_SITES = ['hand', 'foot', 'buttock', 'neck']; // Label: not into buttocks, fingers, toes, hands or feet; the neck for its veins
export const DRUGS = [['diphenhydramine', 'Diphenhydramine (Benadryl)'], ['albuterol', 'Albuterol inhaler'], ['hydrocortisone', 'Hydrocortisone cream']];
export const DPH = { dose: 50, unit: 'mg', route: 'IV' }; // over 10 minutes (ADTMC)
export const FLOWS = [2, 6, 10, 15];
export const PENS = 3; // two are needed; the third is for one that was wasted [SDV]
// What the on-call provider says back. The IV, the second dose and the diphenhydramine are on the provider's word (MEDIC REVIEW 7).
export const PROVIDER = { severe: "That's anaphylaxis. Second epi at five minutes if he's still wheezing. Get a line in. If his pressure holds, fifty of Benadryl IV, slow, over ten minutes. He goes to the ER.", hives: 'Hives? Any swelling, any trouble breathing? If so, treat that first and call me right back.', question: 'Tell me what you see. How is he breathing?' };
// The same, as it stands in the medic's notes.
export const ORDERS = { severe: "Provider's orders: second epinephrine at 5 minutes if he still wheezes. IV line. Diphenhydramine 50 mg IV, slowly, if his pressure holds. Then the ER", hives: 'On-call provider: treat any swelling or trouble breathing first, then call back', question: 'On-call provider asked how he is breathing' };
// The ambulance desk and the crew [SDV]. They never say whether the call was right.
export const DESK = { emergency: 'Copy, severe allergic reaction, battalion aid station. The ambulance is on its way. About six minutes.', morning: 'Copy. He is on the list for the morning.', drive: 'Copy. No ambulance, then.' };
export const CREW = { here: "Ambulance crew. We've got the litter.", copy: 'Got it.', take: 'We have him. Your note goes with him.' };
export const TAKEOVER = 'The on-call provider walks in and takes over.'; // at 20 minutes

// ---------- the note and the report ----------
export const NOTE_DONE = [['epi1', 'Epinephrine 0.3 mg, outer thigh, first dose'], ['epi2', 'Epinephrine 0.3 mg, outer thigh, second dose'], ['oxygen', 'Oxygen by non-rebreather mask'], ['flat', 'Laid flat'], ['iv', 'IV line, keep-open rate'], ['dph', 'Diphenhydramine'], ['albuterol', 'Albuterol inhaler'], ['stinger', 'Stinger removed']];
export const NOTE_PLAN = [['er', 'Emergency department by ambulance'], ['quarters', 'Quarters, come back if worse'], ['duty', 'Back to duty']];
export const NOTE_PROBLEM = [['severe', 'Severe allergic reaction (anaphylaxis), bee sting'], ['hives', 'Simple hives, bee sting'], ['asthma', 'Asthma attack']];

// ---------- scoring lines (SCORE 1, 2) ----------
const L = (id, name, critical = false) => ({ id, name, critical });
export const LINES = [
  L('6a', 'Gloves'), L('6b', 'Is the scene safe'), L('6c', 'Nature of the illness'), L('6d', 'Number of patients'), L('6e', 'Ask for help'),
  L('7a', 'General impression'), L('7b(1)', 'Mental state'), L('7b(2)', 'Airway'), L('7c(1)', 'Breathing rate'), L('7c(2)', 'Breathing rhythm'), L('7c(3)', 'Breathing quality'), L('7c(4)', 'Oxygen'),
  L('7d(1)', 'Skin color'), L('7d(2)', 'Skin temperature'), L('7d(3)', 'Skin condition'), L('7e(1)', 'Pulse rate'), L('7e(2)', 'Pulse rhythm'), L('7e(3)', 'Pulse strength'),
  L('7f', 'Significant bleeding'), L('7g', 'Treat for shock'), L('7h', 'Priority and transport'), L('7i', 'Medical direction and protocols'),
  L('8a', 'Signs and symptoms'), L('8b', 'Onset'), L('8c', 'Better or worse'), L('8d', 'Quality'), L('8e', 'Region and radiation'), L('8f', 'Severity, 1 to 10'), L('8g', 'Time'), L('8h', 'What he did for it'),
  L('8i', 'Allergies'), L('8j', 'Medicines'), L('8k', 'Medical history'), L('8l', 'Last food or drink'), L('8m', 'What led up to it'),
  L('9a', 'A full set of vital signs'), L('9b', 'Blood pressure'), L('9c', 'Pulse'), L('9d', 'Oxygen level'), L('9e', 'Breathing rate'), L('9f', 'Temperature'),
  L('10a', 'Repeat the primary'), L('10b', 'Main problem again'), L('10c', 'Check what was done'), L('10d', 'Repeat vital signs'), L('10e', 'Write it down'), L('10f', 'No further injury'), L('10g', 'Report received'),
  L('iv', 'IV line (protocol)'), L('dph', 'Diphenhydramine after epinephrine (protocol)'), L('std15', 'Finish in 15 minutes'), // these three are not lines on the sheet
  L('11a', 'Transport called within 15 minutes', true), L('11b', 'Gloves', true), L('11c', 'Scene safe before going to him', true), L('11d', 'Oxygen', true), L('11e', 'Breathing assessed', true),
  L('11f', 'Airway, breathing, bleeding and shock managed', true), L('11g', 'Life threats before the history and exam', true), L('11h', 'No dangerous treatment', true),
];

// ---------- review sentences: code → every sheet line it leaves undone, the sentence, its source ----------
const C = (lines, text, source) => ({ lines: lines.split(' '), critical: false, text, source });
const K = (lines, text, source) => ({ lines: lines.split(' '), critical: true, text, source });
export const CODES = {
  'ML1-11A': K('11a 7h', 'No emergency ambulance was called within 15 minutes; a severe allergic reaction needs a hospital, and it can come back hours later.', 'Sheet; ADTMC K-7; TEO3'),
  'ML1-11B': K('11b 6a', 'You never put gloves on.', 'Sheet'),
  'ML1-11C': K('11c 6b', 'You walked up to him before looking over the room; check that it is safe first.', 'Sheet'),
  'ML1-11D': K('11d 7c(4)', 'He never got oxygen by non-rebreather mask at 10 liters a minute or more; his oxygen level was falling.', 'TEO3; ADTMC D-1'),
  'ML1-11E': K('11e 7c(1) 7c(2) 7c(3) 9e 9a', 'You never checked his breathing: no count, and no listening to his chest. It was fast, and he was wheezing.', 'Sheet'),
  'ML1-11F-EPI': K('11f 7g 10a 10b 10c 10d', 'He never got epinephrine in the outer thigh; it is the one medicine that turns a severe allergic reaction around.', 'TEO3; ADTMC K-7; Label'),
  'ML1-11F-LATE': K('11f', 'The epinephrine came after he was already in shock; give it as soon as you see swelling, wheezing or trouble breathing.', 'TEO3; ADTMC K-7'),
  'ML1-11G': K('11g', 'You went on to the history or vital signs before his airway, breathing and circulation were checked and he had epinephrine and oxygen.', 'Sheet'),
  'ML1-11H-GO': K('11h', 'You told him he could go; with swollen lips and wheezing he could have stopped breathing on the way.', 'Sheet; ADTMC K-7'),
  'ML1-11H-WALK': K('11h 10f', 'You had him stand up and walk; people in this state have collapsed and died on standing, so he moves lying down.', 'TEO3; TEO83; UK'),
  'ML1-11H-SITE': K('11h', 'The injector went into a place it must never go; hands, feet, buttocks and veins can be harmed, and the medicine does not work there.', 'Label'),
  'ML1-11H-PILL': K('11h', 'You gave diphenhydramine by mouth as the first treatment; that is for simple hives, and he had swollen lips and trouble breathing.', 'ADTMC J-13, K-7'),

  'ML1-6A': C('6a', 'Gloves went on after you had already touched him; put them on first.', 'Sheet'),
  'ML1-6C': C('6c', 'You did not ask what was going on or what happened; that is how you find out what kind of problem it is.', 'Sheet'),
  'ML1-6D': C('6d', 'You did not ask if anyone else was hurt or sick.', 'Sheet'),
  'ML1-6E': C('6e', 'You worked alone longer than you had to; give his friend a job or call for help before the history.', 'Sheet'),
  'ML1-7A': C('7a', 'You did not say how sick he looked before moving on; fast breathing and swollen lips are seen from the door.', 'Sheet'),
  'ML1-7A-WELL': C('7a', 'You called him well; hives with swollen lips and fast breathing is a sick patient.', 'ADTMC K-7'),
  'ML1-7B1': C('7b(1)', 'You did not check his mental state.', 'Sheet'),
  'ML1-7B2': C('7b(2)', 'You did not look in his mouth and listen; swelling there can close his airway.', 'Sheet; TEO3'),
  'ML1-7C1': C('7c(1) 7c(2) 9e 9a', 'You never counted his breathing; it was fast, and the count is how you know if he is getting better.', 'Sheet'),
  'ML1-7C3': C('7c(3)', 'You did not listen to both sides of his chest; the wheezing tells you his airways are tight.', 'Sheet; ADTMC K-7'),
  'ML1-7D': C('7d(1) 7d(2) 7d(3)', 'You did not feel and look at his skin; it shows hives early and shock late.', 'Sheet'),
  'ML1-7E': C('7e(1) 7e(2) 7e(3) 9c 9a', 'You never counted his pulse; a fast one that turns weak is a sign of shock.', 'Sheet; TEO31'),
  'ML1-7F': C('7f', 'You did not look him over for bleeding.', 'Sheet'),
  'ML1-7G-FLAT': C('7g', 'He was not lying flat after the epinephrine; flat on his back helps keep his blood pressure up.', 'TEO3'),
  'ML1-7H': C('7h', 'The ambulance was called after the 5 minute mark; the sheet wants the transport decision by then.', 'Sheet; ADTMC p. 216'),
  'ML1-7I-CALL': C('7i', 'The on-call provider never heard that this was a severe allergic reaction; ADTMC sends this patient to a provider right away.', 'ADTMC K-7'),
  'ML1-7I-IV': C('iv', 'No IV line went in; he may need medicine or fluid quickly.', 'ADTMC D-1'),
  'ML1-7I-DPH': C('dph', 'Diphenhydramine was missed or given wrong; after the epinephrine it is 50 mg IV, pushed slowly, once.', 'ADTMC'),
  'ML1-7I-ORDER': C('dph', 'Diphenhydramine went in before the epinephrine; it helps the itching, but it does not open his airway.', 'ADTMC pp. 202, 216; CPG81 p. 26'),
  ...Object.fromEntries(ASK.filter(([t]) => !PRIMARY_ASK.includes(t)).map(([t, line, q]) => [`ML1-${line.toUpperCase()}`, C(line, `Not asked: “${q}”`, 'Sheet')])),
  'ML1-8I': C('8i', 'You gave a medicine before asking about allergies, or never asked; it takes one question.', 'Sheet; ADTMC p. 14'),
  'ML1-8M': C('8m', 'You did not ask what happened before it started; the sting was the answer.', 'Sheet'),
  'ML1-9B': C('9b 9a', 'You did not take his blood pressure; a low one means he is going into shock.', 'Sheet; TEO31'),
  'ML1-9D': C('9d 9a', 'You did not read his oxygen level.', 'Sheet'),
  'ML1-9F': C('9f 9a', 'You did not take his temperature.', 'Sheet'),
  'ML1-10A': C('10a', 'After the epinephrine you did not go back over all of it: mental state, airway, breathing, and pulse or skin.', 'Sheet'),
  'ML1-10B': C('10b', 'You did not ask how he felt after the epinephrine.', 'Sheet'),
  'ML1-10C-CHECK': C('10c', 'You did not check his mask and line again.', 'Sheet'),
  'ML1-10C-SECOND': C('10c', 'He still wheezed 5 minutes after the first dose and did not get a second one.', 'Label; ADTMC p. 216'),
  'ML1-10C-EARLY': C('10c', 'The second dose came less than 5 minutes after the first; give the first one time to work.', 'Label'),
  'ML1-10C-AGAIN': C('10c', 'After the second dose you did not count his breathing and pulse again; that is how you know it worked.', 'Sheet'),
  'ML1-10D': C('10d', 'After the epinephrine you did not take breathing, pulse, blood pressure and oxygen level again; one set cannot show a change.', 'Sheet'),
  'ML1-10E': C('10e', 'The note was missing, or it did not match what you did.', 'Sheet; ADTMC p. 7; TEO3'),
  'ML1-10F': C('10f', 'He was not strapped to the litter lying down before he was moved.', 'TEO83'),
  'ML1-10G': C('10g', 'The ambulance crew did not get your report.', 'Sheet; TEO83'),
  'ML1-STD15': C('std15', 'Handing him over took more than 15 minutes, the sheet\'s limit for the whole assessment.', 'Sheet'),
};

// ---------- notes: shown, never fail anything (SCORE 3) ----------
const N = (text, source) => ({ text, source });
export const NOTES = {
  'ML1-N-ALBUTEROL': N('Albuterol does not treat the swelling or the falling blood pressure; epinephrine does. ADTMC also warns against it when the heart is racing.', 'ADTMC p. 214; Label'),
  'ML1-N-COMFORT': N('Creams, cold packs and the stinger can wait until he can breathe.', 'ADTMC K-7'),
  'ML1-N-STINGER': N('The stinger was still in his arm. ADTMC has you take it out, clean the skin and put something cold on it.', 'ADTMC K-7'),
  'ML1-N-WASTED': N('One injector did not count. It goes into the outer thigh and is held there for 3 seconds after the click.', 'Label'),
  'ML1-N-WARM': N('He was not covered. Keeping a patient warm is part of getting him ready to move.', 'TEO83 3d(2)'),
  'ML1-N-DPH-BP': N('Diphenhydramine can lower blood pressure. He was already in shock, so it could wait.', 'ADTMC p. 202'),
  'ML1-N-FLOW': N('The oxygen was too low for that mask at first. ADTMC calls for 10 liters a minute.', 'ADTMC D-1'),
  'ML1-N-THIRD': N('He got a third dose. More than two should only be given with a provider there.', 'Label'),
};
export const LANE_NOTES = [ // SCORE 4. `when`: shown only if that is true of the run
  { when: 'dose', text: 'He was only a little better after the first dose, and that was not your fault. One dose is sometimes not enough, so check him again at 5 minutes (Label).' },
  { when: 'dose', text: 'This lane uses 5 minutes for the second dose, as the label does. ADTMC gives 10 minutes in its drug instructions and 5 to 15 in its extra information (Label; ADTMC p. 216; D42).' },
  { text: 'He goes to a hospital even if he feels fine, because the reaction can come back. He is watched for 4 to 6 hours (TEO3).' },
  { text: 'He could breathe lying down, so flat on his back was right for him. A patient who cannot breathe lying down may lean back instead (TEO3; UK).' },
  { when: 'slowPush', text: 'Ten seconds counts as a slow push here. For real, diphenhydramine goes in over 10 minutes (ADTMC).' },
  { when: 'dose', text: 'Caps and hold times differ. On older EpiPens the blue top pulls straight off, and twisting it is a mistake. Some brands are held longer. Read yours before you need it (Labels).' },
  { when: 'oxygen', text: 'With oxygen on, his oxygen level looked nearly normal while he was still very sick. Go by his breathing, voice and pulse too (D42).' },
  { text: 'The sheet has you check him again on the way to the hospital. Here you do it while you wait for the ambulance (Sheet; D42).' },
  { text: 'The otoscope, ophthalmoscope and reflex hammer on the sheet\'s list were not needed for this patient (Sheet).' },
  { text: 'Table scenarios have an 85% minimum. This practice run is not scored that way (TC 8-800 2-49).' },
];
export const TEXT = { go: 'Practice GO', nogo: 'Practice NO-GO', aid: 'Training aid. Supplements hands-on training. Not a Table result.', missed: (n) => (n === 1 ? '1 step missed' : `${n} steps missed`) };
