// coach-steps.js — medical lane 1, Instruction: every step the coach teaches, in order, as data only. Approved to go live (D44); not verified (D42).
// Training aid; supplements hands-on training.
// Order: docs/doctrine-2026/content/medical-lane-01.md, sections 1 and 2. Reasons reuse the lane's own sourced sentences (content.js CODES).
// How a step and a part are written: see the top of trauma/coach-steps.js; both lanes use the same coach (lane/coach.js). Two more fields:
//   crew    the ambulance crew comes in at this step (player.js)
// Sources as shown to the medic are written out in review.js (cite). Sheet = DA 7741. TEO3 = TE&O 081-000-0003, step 2e.
import { NOTE_DONE } from './content.js';
import { treated } from './score.js';
import { doseWorks } from './physiology.js';

export const STAGES = ['At the door', 'First look', 'Treat it now', 'Circulation and the call', 'His story', 'Vital signs and the line', 'Five minutes later', 'Hand him over'];

// What can lie on the tray: [name, what it is for].
export const KIT = {
  steth: ['Stethoscope', 'The stethoscope is for listening to his lungs.'],
  cuff: ['Blood pressure cuff', 'The cuff measures his blood pressure.'],
  oximeter: ['Oximeter', 'The oximeter reads the oxygen in his blood.'],
  thermometer: ['Thermometer', 'The thermometer takes his temperature.'],
  pen: ['Epinephrine auto-injector', 'The auto-injector gives epinephrine into the thigh.'],
  capsules: ['Diphenhydramine capsules', 'Capsules by mouth are for simple hives. They do not open his airways.'],
  inhaler: ['Albuterol inhaler', 'Albuterol may ease a wheeze. It does nothing for the swelling or a falling blood pressure.'],
  cream: ['Hydrocortisone cream', 'The cream eases itching on one patch of skin.'],
  iv: ['IV start kit', 'The IV kit puts a line into his vein.'],
  tweezers: ['Tweezers', 'Tweezers pull the stinger out.'],
  cold: ['Cold pack', 'A cold pack eases the sting.'],
  nrb: ['Non-rebreather mask', 'That mask gives a high level of oxygen.'],
  cannula: ['Nasal cannula', 'The cannula gives only a little oxygen.'],
};

const both = (type) => (S) => ['L', 'R'].every((s) => S.has(type, (e) => e.side === s));
const rate = (S) => S.last('countBreaths')?.result.value, beat = (S) => S.last('countPulse')?.result.value, spo2 = (S) => S.last('oxRead')?.result.value, bp = (S) => S.last('bp')?.result;
const firstOf = (S, type) => S.L.state.log.find((e) => e.type === type && e.result.value !== null)?.result;
const asked = (...ids) => (S) => ids.every((id) => S.has('ask', (e) => e.topic === id && e.result.answered)), told = (...ids) => (S) => ids.every((id) => S.has('friend', (e) => e.topic === id));
const breaths = { use: 'breaths', go: ['30', 'Start the 30 seconds'], demo: 0, before: 'Press start, then watch his chest and count each breath until the time is up.', done: (S) => S.has('countBreaths') && !S.L.act };
const pulse = { use: 'pulse', go: ['15', 'Start the 15 seconds'], demo: 0, before: 'Two fingers on his wrist. Press start, then count each beat until the time is up.', done: (S) => S.has('countPulse') && !S.L.act };
const listen = (more = {}) => ({ use: 'listen', done: both('listen'), ...more });
const shot = (more = {}) => ({ use: 'epi', pick: ['Twist', 'Outer thigh, click and hold', 'Rub'], done: (S) => S.has('epi', doseWorks) && !S.L.act, ...more });
const oxRead = { use: 'oxRead', demo: 0, done: (S) => S.has('oxRead') && !S.L.act }, just = (id, type = id) => ({ use: id, demo: 0, done: (S) => S.has(type) && !S.L.act });

export const STEPS = [
  // ---------- 1 At the door ----------
  { id: 'gloves', stage: 1, title: 'Put on your gloves', parts: [{ use: 'gloves', demo: 0, done: (S) => S.has('gloves') }],
    right: 'Gloves on.', why: 'Gloves come before you touch any patient, even one who only has a rash.', src: 'Sheet 6a, 11b' },
  { id: 'look', stage: 1, title: 'Look over the room', parts: [{ use: 'look', demo: 0, done: (S) => S.has('look') && !S.L.act }],
    right: 'The room is safe. One Soldier on the table, his friend at the door.', why: 'Check that it is safe before you walk up to anyone. Here it takes a few seconds, and skipping it fails the lane.', src: 'Sheet 6b, 11c' },
  { id: 'friend', stage: 1, title: 'Ask his friend what happened', parts: [{ use: 'friend', only: ['what', 'others'], say: 'Ask what happened, and if anyone else is hurt.', demo: 0, done: told('what', 'others') }],
    right: 'A bee sting on their run, then the itching and the bumps. Nobody else is hurt.', why: 'That is the kind of problem and the number of patients. A sting followed by hives all over is a warning.', src: 'Sheet 6c, 6d; ADTMC K-7' },
  { id: 'job', stage: 1, title: 'Get help early', parts: [{ use: 'friend', only: ['job'], say: 'You are alone with him. Give his friend a job.', demo: 0, done: told('job') }],
    right: 'His friend is staying close to help.', why: 'You will need your hands and eyes for the patient. A helper can make a call or meet the ambulance.', src: 'Sheet 6e' },
  { id: 'approach', stage: 1, title: 'Walk over to him', flow: true, parts: [{ use: 'approach', demo: 0, done: (S) => S.has('approach') && !S.L.act }] },

  // ---------- 2 First look ----------
  { id: 'impression', stage: 2, look: 'sitFace', title: 'How sick does he look?', ask: { q: 'He wants something for the itching. Look at him. How sick is he?', a: [
    ['well', 'He looks fine. No hurry', 'Look again. His lips are swollen, and he is breathing fast while sitting still. That is not just an itch.'],
    ['sick', 'He looks sick. This cannot wait', true]] }, parts: [{ use: 'impression', set: ['sick'], demo: 0, done: (S) => S.has('impression') }],
    right: 'Hives, swollen lips and fast breathing. He looks sick.', why: 'You can see this before you touch him. What a patient asks for is not always what he needs.', src: 'Sheet 7a; ADTMC K-7' },
  { id: 'complaint', stage: 2, title: 'Ask him what is going on', parts: [{ use: 'ask', only: ['complaint'], say: 'Ask him, and listen to how he answers.', demo: 0, done: asked('complaint') }],
    right: 'He is itching and wants Benadryl. His voice is hoarse.', why: 'Listen to the voice as well as the words. A hoarse voice can mean swelling in his throat.', src: 'Sheet 6c; Label' },
  { id: 'avpu', stage: 2, title: 'Check his mental state', parts: [just('avpu')],
    right: 'Awake, and he knows where he is.', why: 'Confusion is a late and dangerous sign, so you want to know how he was at the start.', src: 'Sheet 7b(1); TEO31' },
  { id: 'airway', stage: 2, title: 'Check his airway', parts: [{ use: 'airway', done: (S) => S.has('airway') && !S.L.act }],
    right: 'His mouth is clear, but his lips are swollen and his voice is hoarse.', why: 'Swelling in his mouth and throat can close his airway. A high-pitched noise as he breathes in would mean it is closing now.', src: 'Sheet 7b(2); TEO3 2e(2)' },
  { id: 'breaths', stage: 2, title: 'Count his breathing', parts: [breaths],
    right: (S) => `${rate(S)} breaths a minute. That is fast.`, why: 'Never guess this number. It is how you will know if he is getting better or worse.', src: 'Sheet 7c, 11e' },
  { id: 'listen', stage: 2, title: 'Listen to his chest', parts: [listen({ kit: { q: 'What do you take from the tray?', need: 'steth', by: ['oximeter', 'thermometer', 'cuff'] } })],
    right: 'He wheezes on both sides as he breathes out.', why: 'A wheeze means his airways are tight. Hives do not do that by themselves.', src: 'Sheet 7c(3); ADTMC K-7' },

  // ---------- 3 Treat it now ----------
  { id: 'what', stage: 3, title: 'What is this?', ask: { q: 'A bee sting, hives all over, swollen lips, and now wheezing. What is this?', a: [
    ['hives', 'Simple hives', 'Simple hives stay in the skin. Swollen lips and wheezing mean his airway and lungs are in it too.'],
    ['asthma', 'An asthma attack', 'Asthma can wheeze, but it does not bring hives or swollen lips, and this began minutes after a sting.'],
    ['severe', 'A severe allergic reaction', true]] }, parts: [],
    right: 'A severe allergic reaction. The other name is anaphylaxis.', why: 'Hives with swollen lips, wheezing or trouble breathing need epinephrine and a provider right now.', src: 'ADTMC K-7; TEO3' },
  { id: 'allergies', stage: 3, title: 'Ask about allergies', parts: [{ use: 'ask', only: ['allergies'], say: 'One question before any medicine.', demo: 0, done: asked('allergies') }],
    right: 'No medicine allergies. A sting two years ago put him in the ER.', why: 'You ask before you give any medicine, and it takes five seconds. No answer would keep you from giving epinephrine here.', src: 'ADTMC p. 14; Label' },
  { id: 'epi', stage: 3, title: 'Give epinephrine', ask: { q: 'What does he need first?', a: [
    ['pill', 'The Benadryl he asked for', 'Benadryl helps the itching. It does not open his airways or hold his blood pressure up.'],
    ['puff', 'Two puffs of albuterol', 'That may ease the wheeze for a while. It does nothing for the swelling or his blood pressure.'],
    ['epi', 'Epinephrine in the outer thigh', true]] }, parts: [shot({ kit: { q: 'Take it from the tray.', need: 'pen', by: ['capsules', 'inhaler', 'cream'] } })],
    right: 'Epinephrine 0.3 mg is in. His heart is pounding, and that is normal.', why: 'It is the one medicine that turns this around, and nothing rules it out when a life is at risk. Give it first, then make your calls. Injectors differ: on older EpiPens the blue top pulls straight off, and some brands are held longer. Read yours before you need it.', src: 'TEO3 2e(1); ADTMC p. 11; Labels' },
  { id: 'flat', stage: 3, title: 'Lay him flat', ask: { q: 'Where do you want him now?', a: [
    ['stand', 'Standing, so he can walk it off', 'People in this state have collapsed and died on standing up. He stays down.'],
    ['sit', 'Sitting on the edge of the table', 'His blood pressure may be about to fall. Sitting up makes that worse. If he could not breathe lying down, you would let him lean back instead.'],
    ['flat', 'Flat on his back', true]] }, parts: [{ use: 'flat', demo: 0, done: (S) => S.has('position') && !S.L.act }],
    right: 'He is flat, and he says he can breathe like this.', why: 'Lying flat helps keep his blood pressure up. Ask if he can breathe that way, as you just did. A patient who cannot breathe lying down may lean back instead.', src: 'TEO3 2e(4); UK' },
  { id: 'oxygen', stage: 3, title: 'Give him oxygen', ask: { q: 'How do you give him oxygen?', a: [
    ['low', 'Nasal cannula, 2 liters a minute', 'That gives only a little oxygen. This reaction calls for high flow.'],
    ['starve', 'Non-rebreather mask, 6 liters a minute', 'Right mask, not enough oxygen. ADTMC calls for 10 liters a minute.'],
    ['high', 'Non-rebreather mask, 10 liters a minute', true]] }, parts: [{ use: 'oxygen', form: { device: 'nrb', flow: '10' }, done: (S) => S.has('oxygen') && !S.L.act }],
    right: 'The mask is on and the bag is full.', why: 'He needs a high level of oxygen while the epinephrine works. Fill the bag before the mask goes on, or he pulls against an empty one.', src: 'TEO3 2e(3); ADTMC D-1; D42' },
  { id: 'ready', stage: 3, title: 'Get ready for the worst', parts: [{ use: 'ready', demo: 0, done: (S) => !!S.L.flags.ready }],
    right: 'The breathing bag and the airway kit are beside his pillow.', why: 'If his throat closes or he stops breathing, you will not have time to go and look for them.', src: 'TEO3 2e(2)' },

  // ---------- 4 Circulation and the call ----------
  { id: 'skin', stage: 4, title: 'Feel his skin', parts: [{ use: 'skin', done: (S) => S.has('skin') && !S.L.act }],
    right: 'Flushed, warm and dry, with raised red hives.', why: 'Flushed, warm skin fits an allergic reaction. It does not rule out shock, so go by his pulse, blood pressure and answers too. Pale, cool, sweaty skin is a bad sign.', src: 'Sheet 7d; Label; CPG81 p. 11' },
  { id: 'pulse', stage: 4, title: 'Count his pulse', parts: [pulse],
    right: (S) => `${beat(S)} beats a minute, regular and strong.`, why: 'It is fast from the reaction, and the epinephrine adds to that. A fast pulse that turns weak is a sign of shock.', src: 'Sheet 7e; TEO31' },
  { id: 'bleeding', stage: 4, title: 'Look for bleeding', parts: [{ use: 'bleeding', demo: 1, done: (S) => S.has('bleeding') }],
    right: 'No bleeding. There is a stinger in a red welt on his right forearm.', why: 'Every patient gets this look, and here it shows you the sting. Your IV line will go into the other arm.', src: 'Sheet 7f' },
  { id: 'cover', stage: 4, title: 'Cover him', parts: [{ use: 'cover', done: (S) => S.has('cover') }],
    right: 'He is warm.', why: 'Keeping a patient warm is part of getting him ready to move. It is taught here and never counted against you.', src: 'TEO83 3d(2)' },
  { id: 'ambulance', stage: 4, title: 'Decide who takes him, and how fast', ask: { q: 'He needs a hospital. What do you tell the ambulance desk?', a: [
    ['morning', 'Put him on the list for sick call in the morning', 'He may not have until morning. This can come back hours later, even if he looks fine.'],
    ['drive', 'No ambulance. His friend can drive him', 'If he stops breathing on the way, his friend cannot treat him. He needs oxygen and care the whole way.'],
    ['emergency', 'Emergency ambulance, severe allergic reaction', true]] }, parts: [{ use: 'ambulance', set: ['emergency'], demo: 0, done: (S) => S.has('ambulance') && !S.L.act }],
    right: 'The ambulance is about six minutes out.', why: 'After epinephrine he goes to emergency care, better or not. The sheet wants this decision within 5 minutes, and never calling fails the lane.', src: 'Sheet 7h, 11a; ADTMC p. 216' },
  { id: 'provider', stage: 4, title: 'Call the on-call provider', ask: { q: 'The on-call provider picks up. What do you say first?', a: [
    ['hives', "I've got a Soldier with hives from a bee sting", 'Every word is true, and it still leaves out the part that matters: his lips and his breathing.'],
    ['question', 'What should I do with him?', 'The provider cannot see him. Say what you found first, then ask.'],
    ['severe', 'Severe allergic reaction to a bee sting. Hives, swollen lips, wheezing', true]] }, parts: [{ use: 'provider', set: ['severe'], demo: 0, done: (S) => S.has('provider') && !S.L.act }],
    right: 'Second epinephrine at five minutes if he still wheezes. IV line. Then 50 mg of Benadryl IV, slowly.', why: 'Give the diagnosis and the danger in one sentence and you get useful orders back.', src: 'Sheet 7i; ADTMC K-7' },

  // ---------- 5 His story ----------
  { id: 'events', stage: 5, title: 'What happened, and what else he feels', parts: [{ use: 'ask', only: ['events', 'signs'], say: 'His life threats are treated, so now there is time to ask.', demo: 0, done: asked('events', 'signs') }],
    right: 'A sting about fifteen minutes before he came in. Tight throat, and he is dizzy.', why: 'The full history comes after airway, breathing, circulation and the first treatment. Now there is time for it.', src: 'Sheet 8a, 8m' },
  { id: 'opqrst', stage: 5, title: 'Ask about the problem itself', parts: [{ use: 'ask', only: ['onset', 'provocation', 'quality', 'region', 'severity', 'time'], say: 'Onset, better or worse, quality, region, severity, time.', demo: 0, done: asked('onset', 'provocation', 'quality', 'region', 'severity', 'time') }],
    right: 'It came on within minutes, spread all over, and kept getting worse.', why: 'Fast and spreading fits an allergic reaction. These six questions work for almost any complaint. Asking them before his life threats were treated would have failed the lane.', src: 'Sheet 8b to 8g, 11g' },
  { id: 'sample', stage: 5, title: 'Ask about him', parts: [{ use: 'ask', only: ['interventions', 'meds', 'history', 'lastIntake'], say: 'What he has done for it, medicines, medical problems, last food or drink.', demo: 0, done: asked('interventions', 'meds', 'history', 'lastIntake') }],
    right: 'Nothing taken for it. Ibuprofen this morning. No asthma. Dinner at 1700.', why: 'The hospital will ask for all of this, and he may not be able to answer later.', src: 'Sheet 8h to 8l' },

  // ---------- 6 Vital signs and the line ----------
  { id: 'bp', stage: 6, title: 'Take his blood pressure', parts: [{ use: 'bp', pick: ['Wrap', 'Pump'], done: (S) => S.has('bp') && !S.L.act }],
    right: (S) => `${bp(S)?.sys} over ${bp(S)?.dia}. It is holding.`, why: 'A falling blood pressure means he is going into shock. This is the number you will compare with later.', src: 'Sheet 9b; TEO31' },
  { id: 'ox', stage: 6, title: 'Check his oxygen level', parts: [{ use: 'oxOn', done: (S) => S.has('oxOn') }, oxRead],
    right: (S) => `${spo2(S)} percent, with the mask on.`, why: 'Do not let a good number fool you. The oxygen lifts it while he is still very sick, so go by his breathing and voice too.', src: 'Sheet 9d; D42' },
  { id: 'temp', stage: 6, title: 'Take his temperature', parts: [{ use: 'temp', done: (S) => S.has('temp') && !S.L.act }],
    right: '98.8 °F. No fever.', why: 'It completes the set of vital signs the sheet asks for.', src: 'Sheet 9f' },
  { id: 'iv', stage: 6, title: 'Start an IV line', ask: { q: 'The provider wants a line in. How fast should the fluid run?', a: [
    ['wide', 'Wide open', 'Not yet. His blood pressure is holding, and ADTMC asks for a keep-open rate. If it falls, tell the provider and ask about fluid.'],
    ['tko', 'Just fast enough to keep the line open', true]] },
    parts: [{ use: 'iv', kit: { q: 'What do you take from the tray?', need: 'iv', by: ['pen', 'cuff', 'cold'] }, done: (S) => !!S.L.act?.chips?.().length || S.has('iv') }, { set: ['tko'], demo: 0, done: (S) => S.has('iv') }],
    right: 'The line is in his left arm, at a keep-open rate.', why: 'If his blood pressure falls, his veins get hard to find. Now is the easy time.', src: 'ADTMC D-1' },
  { id: 'dph', stage: 6, title: 'Give diphenhydramine', ask: { q: 'He has had his epinephrine. How do you give the Benadryl now?', a: [
    ['po', 'Two capsules by mouth', 'By mouth is for simple hives. His lips and throat are swollen, and he has a line now.'],
    ['fast', '50 mg into the IV, all at once', 'The dose is right, but it goes in over 10 minutes. Fast can drop his blood pressure.'],
    ['slow', '50 mg into the IV, slowly', true]] }, parts: [{ use: 'med-diphenhydramine', form: { dose: '50', unit: 'mg', route: 'IV' }, pick: ['Push it slowly'], say: 'Push slowly: drag down and take at least 10 seconds. For real, this push takes 10 minutes.', done: (S) => S.has('med') && !S.L.act }],
    right: '50 mg IV is in. For real, that takes 10 minutes.', why: 'It eases the itching. It can lower his blood pressure, so it goes in slowly. If the 5 minute check comes up during the push, stop and check him: a second epinephrine never waits for Benadryl.', src: 'ADTMC pp. 202, 216; CPG81 p. 26' },
  { id: 'stinger', stage: 6, title: 'Take the stinger out', parts: [{ use: 'stinger', kit: { q: 'What do you take from the tray?', need: 'tweezers', by: ['cream', 'thermometer', 'inhaler'] }, done: (S) => S.has('stinger') }, { use: 'cold', done: (S) => S.has('cold') }],
    right: 'Stinger out, skin clean, cold pack on.', why: 'It matters, and it can wait until his breathing is looked after. That is why it comes this late.', src: 'ADTMC K-7' },

  // ---------- 7 Five minutes later ----------
  { id: 'how7', stage: 7, cut: { sec: 300, text: 'Five minutes after the shot' }, title: 'Ask how he feels', parts: [just('how')],
    right: 'A little easier, but his chest is still tight.', why: 'Start with his main problem. Better is not the same as well.', src: 'Sheet 10b' },
  { id: 'breath7', stage: 7, title: 'Check his breathing again', parts: [breaths, listen({ demo: 0 })],
    right: (S) => `${rate(S)} a minute, and he still wheezes.`, why: 'Compare it with your first count. He is moving the right way, and he is not there yet.', src: 'Sheet 10a, 10d' },
  { id: 'second', stage: 7, title: 'Second dose', ask: { q: 'Five minutes after the first dose he is better, but he still wheezes and his lips are swollen. What now?', a: [
    ['wait', 'Wait. He is getting better', 'One dose is sometimes not enough, and he still has the signs you treated. Waiting gives it time to come back.'],
    ['dph', 'More Benadryl', 'It cannot open his airways, and one dose is what the provider ordered.'],
    ['epi', 'A second epinephrine injector', true]] }, parts: [shot({ demo: 0 })],
    right: 'Second dose in, with a new injector.', why: 'From 5 minutes after the first, he can have another one if he is not better. A third would need a provider with him.', src: 'Label; ADTMC p. 216; D42' },
  { id: 'gear', stage: 7, title: 'Check what you put on him', parts: [{ use: 'checkGear', done: (S) => S.has('checkGear') && !S.L.act }],
    right: 'Mask snug, bag full, IV running.', why: 'Masks slip and lines stop. Check them every time you check him.', src: 'Sheet 10c' },
  { id: 'primary7', stage: 7, cut: { sec: 180, text: 'Three minutes later' }, title: 'Go over him again from the start', parts: [just('how'), just('avpu'), { use: 'airway', demo: 0, done: (S) => S.has('airway') && !S.L.act }, breaths, listen({ demo: 0 })],
    right: (S) => `Full sentences, ${rate(S)} breaths a minute, and only a faint wheeze.`, why: (S) => `The second dose worked. You know that because you counted: ${firstOf(S, 'countBreaths')?.value} at the start, ${rate(S)} now.`, src: 'Sheet 10a, 10b' },
  { id: 'circ7', stage: 7, title: 'Check his circulation again', parts: [pulse, { use: 'skin', demo: 0, done: (S) => S.has('skin') && !S.L.act }],
    right: (S) => `Pulse ${beat(S)} and strong. His skin is warm and the hives are fading.`, why: 'Still a little fast, which epinephrine does. No sign of shock.', src: 'Sheet 10a; Label' },
  { id: 'vitals7', stage: 7, title: 'Repeat his vital signs', parts: [{ use: 'bp', demo: 0, pick: ['Wrap', 'Pump'], done: (S) => S.has('bp') && !S.L.act }, oxRead],
    right: (S) => `${bp(S)?.sys} over ${bp(S)?.dia}, oxygen ${spo2(S)} percent.`, why: 'One set of numbers cannot show a change. Two sets tell the crew which way he is going.', src: 'Sheet 10d' },

  // ---------- 8 Hand him over ----------
  { id: 'note', stage: 8, title: 'Write the note', parts: [{ use: 'note', demo: 0, sheet: true, say: 'Say what is wrong, tick everything you did for him, and say where he goes.', done: (S) => S.has('note') }],
    right: 'The note matches what you did.', why: 'The hospital works from this note. If a dose is missing, they may give it again.', src: 'Sheet 10e; TEO3; ADTMC p. 7' },
  { id: 'litter', stage: 8, crew: true, title: 'Get him onto the litter', ask: { q: 'The crew is here, and he says he feels fine to walk. What do you say?', a: [
    ['walk', 'Go ahead. It is only a few steps', 'People in this state have collapsed and died on standing up, even after they felt better. He goes lying down.'],
    ['litter', 'No. We will slide you across lying down', true]] }, parts: [{ use: 'litter', done: (S) => S.has('litter') && !S.L.act }],
    right: 'He is on the litter, and he never had to stand.', why: 'His blood pressure can still fall when he stands up.', src: 'TEO3 2e(4); TEO83; UK' },
  { id: 'straps', stage: 8, title: 'Strap him in', parts: [{ use: 'straps', demo: 1, done: (S) => S.has('straps') }],
    right: 'Three straps on, all snug.', why: 'He does not get hurt a second time on the way out.', src: 'Sheet 10f; TEO83' },
  { id: 'report', stage: 8, title: 'Report to the crew', parts: [{ use: 'report', only: ['M', 'I', 'S', 'T'], say: 'What happened, what is wrong, his signs, and your treatment. Pick each one to say it.', demo: 0, done: (S) => S.has('report') }],
    right: 'The crew has your whole report.', why: 'They need the times of both doses and the trend in his numbers before the doors close.', src: 'Sheet 10g; TEO83' },
  { id: 'handoff', stage: 8, title: 'Hand him over', flow: true, parts: [{ use: 'handoff', demo: 0, done: (S) => S.L.state.ended === 'handoff' }] },
];

// ---------- mistakes the coach stops ----------
// By action: [test(action, P, goal, lane), what to say, source]. The first that fits is used.
const NEVER = { hand: 'his hand', foot: 'his foot', buttock: 'his buttock', neck: 'his neck' };
export const FIXES = {
  epi: [
    [(a) => !!NEVER[a.site], 'Never there. Hands, feet, buttocks and veins can be harmed. Go to the middle of his outer thigh.', 'Label'],
    [(a) => a.site === 'thighIn', 'That is the inside of his thigh. Turn to the outer side, about halfway between hip and knee.', 'Label'],
    [(a) => a.site !== 'thigh', 'It has to go into the big muscle of his outer thigh. Shorts are fine, it goes through clothing.', 'TEO3 2e(1); Label'],
    [(a) => a.heldSec != null && !doseWorks({ type: 'epi', ...a }), 'It came out too soon. After the click, hold it in place for 3 full seconds.', 'Label']],
  oxygen: [[(a) => a.device === 'nrb' && !a.bagFull, 'The bag is still flat. Hold your finger over the valve inside the mask until the bag fills, then put it on him.', 'D42']],
  med: [[(a) => a.drug === 'diphenhydramine' && a.route === 'IV' && !a.slow, 'That went in too fast. Try again, and take at least 10 seconds.', 'ADTMC pp. 202, 216']],
};
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]), nameOf = Object.fromEntries(NOTE_DONE.map(([k, t]) => [k, /^[A-Z]{2}/.test(t) ? t : t[0].toLowerCase() + t.slice(1)]));
// The treatment note, for the coach: how it is filled in right, and what is wrong with one.
export const SHEET = {
  type: 'note',
  right: (log) => ({ problem: 'severe', plan: 'er', done: treated(log) }),
  wrong(a, log) {
    if (a.problem !== 'severe') return ['Look at the problem again. Hives with swollen lips and wheezing is a severe allergic reaction.', 'ADTMC K-7'];
    if (a.plan !== 'er') return ['He goes to the emergency department, even if he feels fine. The reaction can come back.', 'TEO3'];
    const did = treated(log), missing = did.filter((k) => !a.done.includes(k)), extra = a.done.filter((k) => !did.includes(k));
    if (missing.length) return [`Not on the note yet: ${and(missing.map((k) => nameOf[k]))}.`, 'Sheet 10e'];
    return extra.length ? ['The note lists something you did not do. Untick it.', 'Sheet 10e'] : null;
  },
};
// What was done, for the closing screen: only what the run log holds. One line for each stage.
export function summary(log) {
  const all = (type, ok = () => true) => log.filter((e) => e.type === type && ok(e)), rr = all('countBreaths').map((e) => e.result.value), hr = all('countPulse').map((e) => e.result.value), bps = all('bp').map((e) => `${e.result.sys} over ${e.result.dia}`);
  return ['Put gloves on, checked the room, and gave his friend a job.', `Saw that he was sick. Counted ${rr[0]} breaths a minute and heard him wheeze.`, 'Named it: a severe allergic reaction. Epinephrine, flat on his back, high-flow oxygen.',
    'Checked his skin, pulse and bleeding. Called the ambulance and the provider.', 'Got the whole story once his life threats were treated.', `Took a full set of vital signs. Started an IV, gave diphenhydramine slowly, and took the stinger out.`,
    `Checked again and gave a second dose. Breathing went from ${rr[0]} to ${rr.at(-1)}, pulse from ${hr[0]} to ${hr.at(-1)}, blood pressure from ${bps[0]} to ${bps.at(-1)}.`, 'Wrote it down, moved him lying down, strapped him in and reported to the crew.'];
}
export const END = {
  title: 'He is on his way to the hospital.', all: 'You worked through all eight stages, from the door to handoff.',
  test: 'Evaluation runs on the clock: 5 minutes to call the ambulance, 15 minutes to handoff.', foot: 'Evaluation runs the same patient with the clock on and no coach.',
};
