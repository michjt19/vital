// coach-steps.js — trauma lane 1, Instruction: every step the coach teaches, in order, as data only. Approved to go live (D44); not verified.
// Training aid; supplements hands-on training.
// Order: docs/doctrine-2026/content/trauma-lane-01.md, sections 1 and 3. Reasons reuse the lane's own sourced sentences (content.js CODES).
// Sources as shown to the medic: TCCC = TCCC Guidelines, 1 May 2026 (CUF = care under fire). M8 = TCCC-CMC Module 8, and so on.
// TTA = TCCC-CMC Tactical Trauma Assessment. DA 7742 = the trauma lane grade sheet. VITAL = a choice made for this lane (decisions.md).
//
// A step:  id, title, why, src, right (what was found, text or a function), parts, and any of
//   ask     a question first: { q, a: [[id, label, true | why it is wrong]] }. More than one answer can be right.
//   cut     the film jumps ahead first: { sec, text }. The lane's own physiology runs for that many seconds.
//   flow    a joining step: no reason card, the coach goes straight on
// A part:  use (the action), done(S), and any of
//   set     choices the coach makes for the medic inside the action        only  choices the medic makes, shown on the card
//   form    what the coach fills in (the medic answered it in `ask`)       kit   what to take from the aid bag, and what lies beside it
//   hold    seconds to hold still before the movement
//   look    the view to go to before the step starts (scene/stage.js VIEWS)
//   say     how to do it, when the action's own words do not fit           pick  which button movements do this part, in order (default: all)
//   go      one button that starts it: [choice, label]                     sheet a form the medic fills in
//   repeat  the same movement again until done                             demo  how many movements Show me plays (0: no Show me)
// S: has(type, test), n(type, test), last(type, test) look only at what happened since this step began. S.L is the lane.

import { GEOMETRY, RELIEF } from './content.js';

export const STAGES = ['Under fire', 'First look', 'Chest', 'Circulation', 'Tell the leader', 'He gets worse', 'Medications', 'Head-to-toe exam', 'Package him'];

// What can lie on the tray: [name, what it is for].
export const KIT = {
  gauze: ['Gauze', 'Gauze wipes the skin clean.'],
  seal: ['Vented chest seal', 'A vented chest seal covers an open chest wound.'],
  dressing: ['Pressure dressing', 'A pressure dressing wraps a wound on an arm or leg.'],
  needle: ['14 gauge, 3.25 inch needle', 'That needle lets trapped air out of the chest.'],
  cath: ['18 gauge IV catheter', 'That catheter goes into a vein.'],
  io: ['IO driver', 'The IO driver puts a needle into bone, for when a vein takes too long.'],
  wipe: ['Antiseptic wipe', 'An antiseptic wipe cleans the skin before a needle.'],
  syringe: ['Syringe', 'A syringe pushes medicine through a line.'],
  pills: ['Wound medication pack', 'The wound medication pack is pain medicine by mouth.'],
  steth: ['Stethoscope', 'The stethoscope is for listening to his lungs.'],
  ox: ['Oximeter', 'The oximeter reads the oxygen in his blood.'],
  shears: ['Trauma shears', 'The shears cut clothing away from a wound.'],
  penlight: ['Penlight', 'The penlight is for checking his pupils.'],
};

const exam = (...ids) => (S) => ids.every((id) => S.has('exam', (e) => e.check === id));
const both = (type) => (S) => ['L', 'R'].every((s) => S.has(type, (e) => e.side === s));
const rate = (S) => S.last('countBreaths')?.result.value, spo2 = (S) => S.last('oxRead')?.result.value;
const firstRate = (S) => S.L.state.log.find((e) => e.type === 'countBreaths')?.result.value;
const med = (drug, dose, unit, route, more = {}) => ({ use: 'med-' + drug, form: { dose, unit, route }, done: (S) => S.has('med', (e) => e.drug === drug), ...more });
const count = (sec) => ({ use: 'count', go: [String(sec), `Start the ${sec} seconds`], demo: 0, before: 'Press start, then watch his chest and count each breath until the time is up.', done: (S) => S.has('countBreaths') && !S.L.act });

export const STEPS = [
  // ---------- 1 Under fire ----------
  { id: 'fire', stage: 1, title: 'Return fire', parts: [{ use: 'fire', repeat: true, demo: 1, done: (S) => S.L.flags.enemy === false }],
    right: 'They have pulled back round the bend.', why: 'Under fire, shooting back and taking cover come first. You cannot treat him if you are hit too.', src: 'TCCC CUF §1' },
  { id: 'call', stage: 1, title: 'Call to him', ask: { q: 'He is hit and out in the open. What do you shout?', a: [
    ['still', 'Lie still and wait for me!', 'Lying still leaves him in the open. He may be able to fight, move and start his own care before you reach him.'],
    ['fight', 'Shoot back if you can! Get to cover! Treat yourself!', true],
    ['armor', 'Take your armor off!', 'His armor still protects him, and nobody can treat his chest out there.']] },
    parts: [{ use: 'call', set: ['fight'], demo: 0, done: (S) => S.has('order') }],
    right: 'He tries to crawl. He says he cannot get his breath.', why: 'He may be able to help himself before you reach him. Tell him to fight, move to cover and treat himself.', src: 'TCCC CUF §2, §3' },
  { id: 'team', stage: 1, title: 'Set security', ask: { q: 'Two Soldiers are with you. What do you tell them?', a: [
    ['carry', 'Leave the corner and help me carry him!', 'Then nobody is watching the corner, and the enemy is still in the trench.'],
    ['cease', 'Stop shooting!', 'The enemy is still out there. You need someone covering you while you move.'],
    ['cover', 'You two, hold that corner. Cover me while I move up!', true]] },
    parts: [{ use: 'team', set: ['cover'], demo: 0, done: (S) => S.has('security') }],
    right: 'They have the corner.', why: 'Security is set before you move up to him, and it stays set while you work.', src: 'TCCC §1; DA 7742 8c' },
  { id: 'moveUp', stage: 1, title: 'Move up to him', flow: true, parts: [{ use: 'moveUp', demo: 0, done: (S) => !!S.L.flags.approached }] },
  { id: 'limbs', stage: 1, title: 'Look for heavy bleeding on his arms and legs', parts: [{ use: 'limbs', demo: 2, done: (S) => S.n('limbCheck') >= 4 }],
    right: 'No heavy bleeding from his arms or legs.', why: 'Under fire, heavy limb bleeding is the one wound to stop before you move him.', src: 'TCCC CUF §6' },
  { id: 'askTq', stage: 1, title: 'Does he need a tourniquet?', ask: { q: 'You found no heavy bleeding on his arms or legs. Does he need a tourniquet?', a: [
    ['yes', 'Yes, high on his left arm to be safe', 'A tourniquet is for life-threatening limb bleeding. He has none, so it would cost time and do nothing for him.'],
    ['no', 'No. Get him to cover', true],
    ['pack', 'No. Stay here and open his armor', 'You are both still in the open. Chest care waits until he is in cover.']] }, parts: [],
    why: 'A limb tourniquet is for life-threatening limb bleeding. He has none, so the next job is to move him to cover.', src: 'TCCC CUF §3, §6' },
  { id: 'drag', stage: 1, title: 'Drag him to cover', parts: [{ use: 'drag', repeat: true, demo: 1, done: (S) => !!S.L.flags.cover }],
    right: 'He is under the roof.', why: 'Getting him to cover helps keep him from being hit again.', src: 'TCCC CUF §3, §4' },

  // ---------- 2 First look ----------
  { id: 'gloves', stage: 2, title: 'Put on your gloves', parts: [{ use: 'gloves', done: (S) => S.has('gloves') }],
    right: 'Gloves on.', why: 'Gloves go on when the situation allows. They keep his blood off your skin.', src: 'TTA; DA 7742 9a' },
  { id: 'complaint', stage: 2, title: 'Ask him what is wrong', parts: [{ use: 'ask', only: ['complaint'], say: 'Ask him, and listen to how he answers.', demo: 0, done: (S) => S.has('ask', (e) => e.topic === 'complaint') }],
    right: 'He is awake and answers you. He cannot get his breath.', why: 'His answer gives you his mental state and his main problem at once.', src: 'DA 7742 9b; TCCC §3d' },
  { id: 'sweep', stage: 2, title: 'Sweep him for blood', parts: [{ use: 'sweep', demo: 3, done: (S) => new Set(S.all('sweep').map((e) => e.area)).size >= 10 }],
    right: 'Blood on his left side and his back. A cut on his left forearm that only oozes.', why: 'Bleeding you do not feel for can go unseen. Reach under him every time: his back is where the second bullet went in.', src: 'TTA; TCCC §3a' },
  { id: 'shock', stage: 2, title: 'Early check for shock: his mind and his wrist', parts: [{ use: 'avpu', demo: 0, say: 'Ask him his name and where he is, and watch how he answers.', done: (S) => S.has('avpu') }, { use: 'wrists', demo: 1, pick: ['Feel his left'], say: 'Press two fingers on his wrist and hold until you can feel the beat.', done: (S) => S.has('wrist') }],
    right: 'His mind is clear and his pulse is strong. No sign of shock right now.', why: 'A weak or missing wrist pulse, or confusion without a head injury, tells you early that he may be losing too much blood.', src: 'TCCC §3d' },
  { id: 'airway', stage: 2, title: 'Check his airway', parts: [{ use: 'airway', done: (S) => S.has('airway') }],
    right: 'Mouth clear, and he is talking.', why: 'Talking is a good sign, but look and listen too. Awake, he may take whatever position protects his airway best.', src: 'TCCC §4a, §4c' },
  { id: 'insulate', stage: 2, title: 'Get a blanket under him', parts: [{ use: 'insulate', done: (S) => S.has('warm', (e) => e.step === 'insulate') }],
    right: 'He is off the bare ground.', why: 'Cold ground, wind and wet all take heat from him, so start early. For real, add heat and cover him as soon as his chest and circulation are done.', src: 'TCCC §7a, §7b' },

  // ---------- 3 Chest ----------
  { id: 'openFront', stage: 3, title: 'Open his armor and shirt', parts: [{ use: 'open', done: (S) => S.has('expose', (e) => e.side === 'front') }],
    right: 'An entry wound on his left ribs, below the armpit.', why: 'Armor and clothing hide wounds. You have to see the front and the back of his chest.', src: 'TTA' },
  { id: 'seal1', stage: 3, title: 'Seal the wound on his ribs', wound: 1, parts: [
    { use: 'seal', set: ['wipe'], kit: { need: 'gauze', by: ['seal', 'dressing', 'steth'], q: 'The skin is wet with blood. What do you use first?' }, pick: ['Wipe'], done: (S) => S.L.act?.phase?.() === 'wiped' },
    { set: ['seal'], kit: { need: 'seal', by: ['dressing', 'gauze', 'needle'], q: 'Now cover the wound. What goes on it?' }, pick: ['Peel', 'Press on: left ribs, as he breathes out'], done: (S) => S.has('seal', (e) => e.wound === 1) }],
    right: 'The seal is stuck, and it vents.', why: 'Every open chest wound gets a vented seal right away. Wipe so it sticks, reach 2 inches past the wound, and place it as he breathes out.', src: 'TCCC §5b; M8 chest seal 5 to 7' },
  { id: 'check1', stage: 3, title: 'Check that the seal works', wound: 1, parts: [{ use: 'check', pick: ['Touch: seal, left ribs', 'Feel round the edge: left ribs'], done: (S) => S.has('checkSeal', (e) => e.how === 'feel') && S.has('checkSeal', (e) => e.how === 'watch') }],
    right: 'It holds all the way round, and it moves with his breath.', why: 'A loose seal does nothing. Watch it work: each breath in draws it flat over the hole, and each breath out lets air leave by the vent.', src: 'M8 chest seal 8, 9' },
  { id: 'askMore', stage: 3, title: 'What next?', ask: { q: 'One wound is sealed. What do you do now?', a: [
    ['needle', 'Put a needle in his chest', 'He shows no sign of tension. A needle is for suspected tension, after your checks point to it.'],
    ['lock', 'Start a saline lock', 'Breathing comes before circulation, and he may have another open wound you have not seen.'],
    ['more', 'Look and feel for more wounds', true]] }, parts: [],
    why: 'Finding one hole does not mean there is only one. Check the front, both armpits and the back.', src: 'M8 chest seal 10; TTA' },
  { id: 'rake', stage: 3, title: 'Feel for more wounds', parts: [{ use: 'rake', demo: 3, done: (S) => new Set(S.all('rake').map((e) => e.area)).size >= 4 }],
    right: 'Your hand comes back wet from the left side of his back.', why: 'More wounds can hide at the armpits and on the back.', src: 'M8 chest seal 10' },
  { id: 'openBack', stage: 3, title: 'Roll him and look at his back', parts: [{ use: 'roll', done: (S) => !!S.L.flags.rolled }, { use: 'open', done: (S) => S.has('expose', (e) => e.side === 'back') }],
    right: 'A second entry wound, left side of his back at shoulder-blade level.', why: 'Every open chest wound needs its own seal, so every side of him has to be seen.', src: 'TCCC §5b; TTA' },
  { id: 'seal2', stage: 3, title: 'Seal the wound on his back', wound: 2, parts: [
    { use: 'seal', set: ['wipe'], kit: { need: 'gauze', by: ['needle', 'seal', 'ox'], q: 'A second wound, same order. What comes first?' }, pick: ['Wipe'], done: (S) => S.L.act?.phase?.() === 'wiped' },
    { set: ['seal'], kit: { need: 'seal', by: ['gauze', 'dressing', 'steth'], q: 'The skin is clean. What goes on it?' }, pick: ['Peel', 'Press on: left side of the back, as he breathes out'], done: (S) => S.has('seal', (e) => e.wound === 2) }],
    right: 'Both wounds are covered.', why: 'From now on, watch for tension. It can build even after a good seal.', src: 'TCCC §5b' },
  { id: 'check2', stage: 3, title: 'Check the seal on his back', wound: 2, parts: [{ use: 'check', pick: ['Touch: seal, left side of the back', 'Feel round the edge: left side of the back'], done: (S) => S.has('checkSeal', (e) => e.how === 'feel' && e.wound === 2) && S.has('checkSeal', (e) => e.how === 'watch' && e.wound === 2) }],
    right: 'It holds, and it moves with his breath.', why: 'Check each seal on its own. One good seal does not make up for a loose one.', src: 'M8 chest seal 8, 9' },
  { id: 'layBack', stage: 3, title: 'Lay him on his back', flow: true, parts: [{ use: 'back', done: (S) => S.has('position') }] },
  { id: 'count1', stage: 3, title: 'Count his breathing', parts: [count(30)],
    right: (S) => `${rate(S)} breaths a minute.`, why: 'This is your starting number. Later counts only mean something next to it.', src: 'TTA; DA 7742 9e(3)' },
  { id: 'listen1', stage: 3, title: 'Listen to both sides of his chest', parts: [{ use: 'listen', done: both('listen') }],
    right: 'Air moves on both sides.', why: 'Know what both sides sound like now. If one side goes quiet later, that is a sign of tension.', src: 'TCCC §5a(1)' },
  { id: 'ox1', stage: 3, title: 'Put the oximeter on him', parts: [{ use: 'oxOn', done: (S) => S.has('oxOn') }, { use: 'oxRead', demo: 0, done: (S) => S.has('oxRead') }],
    right: (S) => `SpO2 is ${spo2(S)}%.`, why: 'Leave it on him. A reading under 90% is one of the signs of tension.', src: 'TCCC §5a(1), §5c' },
  { id: 'position1', stage: 3, title: 'Help him breathe', ask: { q: 'Both wounds are sealed and he is awake. How should he lie?', a: [
    ['flat', 'Flat on his back, and keep him there', 'He is awake, so he does not have to stay flat. After the seals, a conscious casualty goes into a sitting position.'],
    ['choose', 'Let him choose. He wants to sit up', true],
    ['prone', 'Face down', 'Face down hides his chest, and you could not watch him breathe.']] },
    parts: [{ use: 'comfort', demo: 0, done: (S) => S.has('position', (e) => e.pos === 'comfort') }],
    right: 'He sits up against the wall.', why: 'Awake, he takes the position that best protects his airway. Sitting up helps him breathe.', src: 'M8 chest seal 11; TCCC §4c' },

  // ---------- 4 Circulation ----------
  { id: 'wrists', stage: 4, title: 'Feel both wrists', parts: [{ use: 'wrists', done: both('wrist') }],
    right: 'Strong on both sides.', why: 'The grade sheet wants both wrists felt after his chest is treated. Weak or missing would be a sign of shock. In Evaluation, both seals and this check have to be done within 7 minutes.', src: 'DA 7742 9f(2), 12a, 12b; TCCC §6b' },
  { id: 'pulse4', stage: 4, title: 'Count his pulse', parts: [{ use: 'pulse', go: ['15', 'Start the 15 seconds'], demo: 0, before: 'Press start, then count each beat until the time is up.', done: (S) => S.has('countPulse') && !S.L.act }],
    right: (S) => `${S.last('countPulse')?.result.value} beats a minute.`, why: 'The next medic needs a full set of numbers to see a change: breathing, pulse, oxygen, how he responds, and pain.', src: 'DA 7742 11c; TCCC §19' },
  { id: 'lock', stage: 4, title: 'Put in a saline lock', parts: [{ use: 'lock', kit: { need: 'cath', by: ['needle', 'io', 'pills'], q: 'He needs a way in for medicine. What do you use?' }, done: (S) => S.has('access', (e) => e.kind === 'lock') }],
    right: 'The lock is in, and it flushes.', why: 'With a chest wound he may need blood or IV medicine soon. Try a vein first. If you cannot get one quickly, go to the bone.', src: 'TCCC §6c' },
  { id: 'askFluid', stage: 4, title: 'Does he need IV fluid?', ask: { q: 'Both pulses are strong and his mind is clear. Does he need IV fluid?', a: [
    ['ns', 'Yes, 500 mL to be safe', 'He is not in shock, so he needs no IV fluid right now. Awake and able to swallow, he may drink.'],
    ['hex', 'Yes, Hextend wide open', 'The 2021 grade sheet still lists that for shock. Current TCCC treats shock from bleeding with blood products, and he is not in shock.'],
    ['none', 'No', true]] }, parts: [],
    why: 'He is not in shock, so no IV fluid is needed right now. Shock from bleeding is treated with blood products.', src: 'TCCC §6e; VITAL D2' },
  { id: 'allergies', stage: 4, title: 'Ask about allergies', parts: [{ use: 'ask', only: ['allergies'], say: 'Ask him before any medicine goes in.', demo: 0, done: (S) => S.has('ask', (e) => e.topic === 'allergies') }],
    right: 'No allergies.', why: 'Ask before the first medicine, not after it.', src: 'TTA' },
  { id: 'txa', stage: 4, title: 'Give TXA', ask: { q: 'How do you give TXA?', a: [
    ['one', '1 g, slow push', 'The TCCC dose is 2 g.'], ['two', '2 g, slow push through the lock', true], ['fast', '2 g, pushed in as fast as you can', 'The dose is right. TCCC calls for a slow push.']] },
    parts: [med('txa', 2, 'g', 'IV', { pick: ['Push it slowly'], say: 'Drag down slowly to push the plunger. Take at least ten seconds.' })],
    right: '2 g of TXA is in, slowly.', why: 'A chest wound like this may need blood, so give TXA as soon as you can, and never later than 3 hours after the injury. For real, push it over about 1 minute.', src: 'TCCC §6d; M10' },

  // ---------- 5 Tell the leader ----------
  { id: 'line3', stage: 5, look: 'leader', title: 'Line 3: how urgent?', ask: { q: 'Line 3. How urgent is he?', a: [
    ['priority', 'Priority', 'He has two chest wounds and needs a surgeon. That is more urgent than Priority.'], ['urgentSurgical', 'Urgent Surgical', true], ['routine', 'Routine', 'Routine is for a casualty who can wait. His breathing can change at any time.']] }, parts: [],
    why: 'Two bullet wounds to the chest need a surgeon. Give the true category, even when the way out is hours away.', src: 'TTA; DA 7742 9h; Lane §1' },
  { id: 'line4', stage: 5, title: 'Line 4: special equipment?', ask: { q: 'Line 4. What special equipment does he need?', a: [
    ['none', 'None', true], ['hoist', 'Hoist', 'No aircraft is coming. He leaves on the ground.'], ['wholeBlood', 'Whole blood', true]] }, parts: [],
    why: 'None and whole blood are both right here. A chest wound like this can lead to a need for blood, so asking early is sound. If he were in shock, only whole blood would be right.', src: 'TCCC §6d(1); VITAL D38' },
  { id: 'line5', stage: 5, title: 'Line 5: how many, and how?', ask: { q: 'Line 5. How many casualties, and how do they travel?', a: [
    ['oneAmbulatory', '1 walking', 'He cannot walk out with these wounds.'], ['twoLitter', '2 litter', 'There is one casualty.'], ['oneLitter', '1 litter', true]] },
    parts: [{ use: 'leader', form: { line3: 'urgentSurgical', line4: ':line4', line5: 'oneLitter' }, demo: 0, done: (S) => S.has('notify') }],
    right: 'The leader is sending it up.', why: 'Tell the leader early, and keep telling them. They need it to arrange the way out.', src: 'TCCC §18b; TTA' },

  // ---------- 6 He gets worse ----------
  { id: 'talk6', stage: 6, cut: { sec: 400, text: 'Almost seven minutes later' }, title: 'Talk to him', parts: [{ use: 'reassure', demo: 0, done: (S) => S.has('talk') && !S.L.act }],
    right: 'He runs out of air sooner than before.', why: 'Listen to how he talks every time you check on him. Breathing trouble that gets worse is a sign of tension.', src: 'TCCC §5a(1), §18a' },
  { id: 'count6', stage: 6, title: 'Count his breathing again', parts: [count(15)],
    right: (S) => `${rate(S)} breaths a minute. It was ${firstRate(S)}.`, why: 'Over 20 breaths a minute, or breathing that keeps getting faster, is a sign of tension. You see it because you have a number to compare with.', src: 'TCCC §5a(1); M8; TTA' },
  { id: 'listen6', stage: 6, title: 'Listen to both sides again', parts: [{ use: 'listen', done: both('listen') }],
    right: 'Much quieter on the left, the side he was hit.', why: 'Sounds that are gone or much quieter on one side point to tension on that side.', src: 'TCCC §5a(1)' },
  { id: 'ox6', stage: 6, title: 'Read the oximeter', parts: [{ use: 'oxRead', demo: 0, done: (S) => S.has('oxRead') }],
    right: (S) => `SpO2 is ${spo2(S)}%.`, why: 'Under 90% is one more sign.', src: 'TCCC §5a(1)' },
  { id: 'askTension', stage: 6, look: 'sat', title: 'What is happening to him?', ask: { q: 'Fast breathing, a quiet left chest, and SpO2 under 90%. What is this?', a: [
    ['shock', 'Shock from blood loss', 'His mind is clear and his wrist pulses were strong. What changed is in his chest.'], ['pain', 'Pain', 'Pain can make him breathe fast. It does not take the sound out of one lung.'], ['tension', 'Tension pneumothorax', true]] }, parts: [],
    why: 'Air is trapped in his chest and pressing on the lung. Untreated, it can lead to shock and a stopped heart.', src: 'TCCC §5a(1)' },
  { id: 'burp', stage: 6, title: 'Burp a seal', parts: [{ use: 'burp', pick: ['Lift an edge: left ribs'], done: (S) => S.has('burp') }],
    right: 'No rush of air, and he is no better.', why: 'With a seal on, lift an edge to let air out before you use the needle. This casualty is built not to respond, so the needle is next. He stays on his back for it, unless he must sit up to keep his airway clear.', src: 'TCCC §5a(2)(1), §5a(2)(3); M8 chest seal 13; VITAL D38' },
  { id: 'askSite', stage: 6, title: 'Where does the needle go?', ask: { q: 'He needs a needle. Where does it go?', a: [
    ['ps', 'Left side, 2nd space, beside the breastbone', 'Never go closer to the breastbone than the nipple line. In the 2nd space, the spot is at the middle of the collarbone.'],
    ['aal', 'Left side, 5th space, front armpit line', true], ['right', 'Right side, 5th space, front armpit line', 'Both bullets went into his left side. The needle goes on the injured side.']] }, parts: [],
    why: 'Two spots are right, both on the injured side: the 5th space at the front armpit line, and the 2nd space at the middle of the collarbone. You will use the 5th.', src: 'TCCC §5a(2)(4)' },
  { id: 'clean', stage: 6, title: 'Clean the skin', parts: [{ use: 'clean', set: ['side'], kit: { need: 'wipe', by: ['needle', 'syringe', 'gauze'], q: 'Before the needle, what do you need?' }, pick: ['Scrub: left 5th space, front armpit line'], done: (S) => S.has('cleanSite', (e) => e.site === 'AAL5' && e.side === 'L') }],
    right: 'The spot is clean.', why: 'When antiseptic is on hand, clean the skin before the needle.', src: 'M8 needle 5' },
  { id: 'needle', stage: 6, title: 'Let the air out', parts: [
    { use: 'needle', set: ['g14', 'side', 'feel'], kit: { need: 'needle', by: ['cath', 'syringe', 'io'], q: 'Which one reaches the trapped air?' }, pick: ['Set the needle: left 5th space, front armpit line'], demo: 0, say: 'Find the space: slide a finger along his ribs until you feel the gap just above the lower rib.', done: (S) => { const n = S.L.act?.look?.(); return !!n && (n.overSpace || n.state === 'set'); } },
    { set: ['needle'], pick: ['Set the needle: left 5th space, front armpit line'], say: 'Press on the marked spot to set the needle.', done: (S) => S.L.act?.look?.().state === 'set' },
    { set: ['tilt'], pick: ['Tilt'], say: 'Drag to tilt the needle until it stands straight out from his chest.', done: (S) => S.L.act?.look?.().off <= 12 },
    { set: ['push'], pick: ['Push'], say: 'Drag down to push it in, all the way to the hub.', done: (S) => S.has('needleHub') },
    { pick: ['Pull the needle, leave'], hold: 5, demo: 0, say: 'Hold it still for 5 to 10 seconds. Then pull the needle out by its end. The catheter stays in.', done: (S) => S.has('needleOut') && !S.L.act }],
    right: (S) => { const held = S.last('needleOut')?.result.held; return `A hiss of air. The catheter stays in.${held > 10 ? ` You held for ${Math.round(held)} seconds. Aim for 5 to 10.` : ''}`; }, why: 'A 14 or 10 gauge, 3.25 inch needle. Straight in, just over the top of the lower rib, all the way to the hub. Then hold 5 to 10 seconds so the air can escape.', src: 'TCCC §5a(2)(4)' },
  { id: 'recheck6', stage: 6, cut: { sec: 125, text: 'Two minutes later' }, title: 'Did it work?', parts: [{ use: 'listen', demo: 0, done: both('listen') }, count(15), { use: 'oxRead', demo: 0, done: (S) => S.has('oxRead') }],
    right: (S) => `${rate(S)} breaths a minute, air on both sides, SpO2 ${spo2(S)}%.`, why: 'Easier breathing, a hiss, or SpO2 back at 90% or more tells you it worked. SpO2 can take several minutes to come back. If it did not work, use a new needle on the same side, at the other spot.', src: 'TCCC §5a(3), §5a(4)' },
  { id: 'askAfter', stage: 6, look: 'face', title: 'What now?', ask: { q: 'He is breathing easier. What now?', a: [
    ['cath', 'Take the catheter out', 'The needle comes out. The catheter stays in.'], ['check', 'Keep checking him', true], ['done', 'His chest is fixed. Move on for good', 'Relief from a needle may not last. If the signs come back, use a new needle at the same spot.']] }, parts: [],
    why: 'It can build up again. If it does, use a new needle at the same spot, and keep checking.', src: 'TCCC §5a(5)' },
  { id: 'sit6', stage: 6, title: 'Let him sit up again', flow: true, parts: [{ use: 'comfort', demo: 0, done: (S) => S.has('position', (e) => e.pos === 'comfort') }] },
  { id: 'update', stage: 6, title: 'Update the leader', parts: [{ use: 'update', demo: 0, done: (S) => S.has('update') && !S.L.act }],
    right: 'The leader knows he got worse, and what you did.', why: 'Tell the leader when he changes, not only once.', src: 'TCCC §18b' },

  // ---------- 7 Medications ----------
  { id: 'askPain', stage: 7, look: 'sat', title: 'What does he get for pain?', ask: { q: 'He cannot stay in the fight. What does he get for pain?', a: [
    ['ket', 'Only ketamine', 'He gets both. The wound medication pack goes with it.'], ['both', 'The wound medication pack and ketamine', true], ['pack', 'Only the wound medication pack', 'The pack alone is for a casualty who can stay in the fight.']] }, parts: [],
    why: 'A casualty who cannot stay in the fight gets the wound medication pack and ketamine.', src: 'TCCC §11b' },
  { id: 'avpu', stage: 7, title: 'Check his mental state and write it down', parts: [{ use: 'avpu', only: ['write'], say: 'Talk to him and watch how he answers. Then write it down.', demo: 0, done: (S) => S.has('recordAvpu') }],
    right: 'Alert.', why: 'Ketamine can change his mental state. Write down how he is before you give it.', src: 'TCCC §11c(3)' },
  { id: 'disarm', stage: 7, title: 'Take his weapon', parts: [{ use: 'disarm', demo: 0, done: (S) => S.has('disarm') && !S.L.act }],
    right: 'His rifle and radio are out of reach.', why: 'A casualty who is given ketamine is disarmed first.', src: 'TCCC §11c(1)' },
  { id: 'pack', stage: 7, title: 'Give the wound medication pack', parts: [med('acetaminophen', 1000, 'mg', 'PO', { kit: { need: 'pills', by: ['syringe', 'cath', 'gauze'], q: 'Pain medicine by mouth. What do you take out?' }, demo: 1 }), med('meloxicam', 15, 'mg', 'PO', { demo: 0 }), med('suzetrigine', 100, 'mg', 'PO', { demo: 0 })],
    right: 'Acetaminophen 1000 mg, meloxicam 15 mg, suzetrigine 100 mg, all by mouth.', why: 'He gets the whole pack. Each medicine in it has its own dose.', src: 'TCCC §11a, §11b' },
  { id: 'ketamine', stage: 7, title: 'Give ketamine up the nose', ask: { q: 'How much ketamine goes up the nose?', a: [
    ['k25', '25 mg', 'That is the dose for a vein or bone, given over 1 minute.'], ['k50', '50 mg', true], ['k100', '100 mg', 'That is the dose for a shot into the muscle.']] },
    parts: [med('ketamine', 50, 'mg', 'IN')],
    right: 'Ketamine 50 mg is in.', why: 'Watch his airway, breathing and circulation closely after it. The goal is pain he can bear, not no pain at all. A repeat dose is at least 30 minutes later, and only if he needs it.', src: 'TCCC §11b, §11c(2), §11c(4)' },
  { id: 'antibiotic', stage: 7, title: 'Give an antibiotic', ask: { q: 'He can swallow. Which antibiotic?', a: [
    ['none', 'None. He is being evacuated', 'Every open combat wound gets an antibiotic, however soon he leaves.'], ['ceft', 'Ceftriaxone 2 g through the lock', 'That is for a casualty who cannot take pills. He is awake and can swallow.'], ['cef', 'Cefadroxil 1 g by mouth', true]] },
    parts: [med('cefadroxil', 1, 'g', 'PO')],
    right: 'Cefadroxil 1 g is down.', why: 'Every open combat wound gets an antibiotic. Pills if he can swallow, ceftriaxone 2 g if he cannot.', src: 'TCCC §12' },

  // ---------- 8 Head-to-toe exam ----------
  { id: 'examHead', stage: 8, title: 'Examine his head and neck', parts: [
    { use: 'exam', set: ['top', 'look'], pick: ['Look at his face', 'Look at his neck'], demo: 1, say: 'Look first. Press and hold on his face, then on his neck.', done: exam('mouth', 'nose', 'ears', 'neckLook', 'veins') },
    { set: ['feel'], pick: ['Feel: head', 'Feel: neck bones', 'Feel: trachea'], demo: 0, say: 'Now feel. Run your hand over his head, behind his neck, and down his throat.', done: exam('head', 'cspine', 'trachea') },
    { set: ['light'], pick: ['Light in his left', 'Light in his right'], demo: 0, say: 'Shine the light in each eye: press on it and hold.', done: exam('pupilL', 'pupilR') }],
    right: 'Nothing found. Trachea in the middle, neck veins flat.', why: 'The exam is where wounds nobody has found yet turn up. A shifted trachea and swollen neck veins are not on the TCCC list of tension signs, so never wait for them.', src: 'TCCC §14, §5a(1); DA 7742 10a, 10b' },
  { id: 'examTrunk', stage: 8, title: 'Examine his trunk and arms', parts: [
    { use: 'exam', set: ['mid', 'feel'], pick: ['Feel: chest', 'Feel: belly', 'Feel: pelvis', 'Feel: groin', 'Feel: left arm', 'Feel: right arm'], demo: 1, say: 'Run your hand over his chest, belly, pelvis and groin, then along each arm.', done: exam('chest', 'abdomen', 'pelvis', 'genitals', 'armFeelL', 'armFeelR') },
    { set: ['look'], pick: ['Look at his left arm', 'Look at his right arm'], demo: 0, say: 'Look at each arm: press on it and hold.', done: exam('armLookL', 'armLookR') },
    { set: ['move'], pick: ['Test his left hand', 'Test his right hand'], demo: 0, say: 'Press on each hand. Ask him to squeeze, and whether he feels you.', done: exam('armMoveL', 'armMoveR', 'armSenseL', 'armSenseR') }],
    right: 'The cut on his left forearm still oozes. Nothing else new.', why: 'Work the same way every time, so nothing gets skipped. Here you examine over his uniform. For real, uncover each part and look at the skin.', src: 'TCCC §14; M17; VITAL D40' },
  { id: 'examLegs', stage: 8, title: 'Examine his legs and feet', parts: [
    { use: 'exam', set: ['legs', 'look'], pick: ['Look at his left leg', 'Look at his right leg'], demo: 1, say: 'Look at each leg: press on it and hold.', done: exam('legLookL', 'legLookR') },
    { set: ['feel'], pick: ['Feel: left leg', 'Feel: right leg'], demo: 0, say: 'Run your hand along each leg.', done: exam('legFeelL', 'legFeelR') },
    { set: ['feet', 'move'], pick: ['Test his left foot', 'Test his right foot'], demo: 0, say: 'Press on each foot. Ask him to push, and whether he feels you.', done: exam('legMoveL', 'legMoveR', 'legSenseL', 'legSenseR') },
    { set: ['feet', 'pulse'], pick: ['Feel the pulse in his left', 'Feel the pulse in his right'], demo: 0, say: 'Two fingers on top of each foot. Hold until you feel the beat.', done: exam('legPulseL', 'legPulseR') }],
    right: 'A scrape and a bruise on his left knee. He moves and feels both feet, and both pulses are there.', why: 'Movement, feeling and a pulse tell you the limb is working.', src: 'DA 7742 10e; TCCC §14' },
  { id: 'examBack', stage: 8, title: 'Examine his back', parts: [{ use: 'roll', demo: 0, done: (S) => !!S.L.flags.rolled }, { use: 'exam', set: ['look'], pick: ['Look at his back'], demo: 1, say: 'Look at his back and buttocks: press and hold.', done: exam('backLook') }, { set: ['feel'], pick: ['Feel: back'], demo: 0, say: 'Run your hand down his back to his buttocks.', done: exam('backFeel') }, { use: 'back', demo: 0, done: (S) => !S.L.flags.rolled }],
    right: 'The seal on his back is still on. No other wounds.', why: 'The back is the easiest place to forget. Look at your seal while you are there.', src: 'TCCC §14; DA 7742 10g' },
  { id: 'dress', stage: 8, title: 'Dress the cut on his forearm', parts: [{ use: 'dress', set: ['armL'], kit: { need: 'dressing', by: ['seal', 'gauze', 'shears'], q: 'The cut only oozes. What goes on it?' }, repeat: true, demo: 1, done: (S) => S.has('dress') }],
    right: 'The cut is covered.', why: 'Known wounds are dressed once the life threats are handled. It only oozes, so it needs no tourniquet.', src: 'TCCC §13; CUF §6' },
  { id: 'history', stage: 8, title: 'Finish his history', parts: [{ use: 'ask', only: ['meds', 'history', 'lastIntake', 'events', 'painScore'], demo: 0, say: 'Ask him the rest, and how bad the pain is.', done: (S) => ['meds', 'history', 'lastIntake', 'events', 'painScore'].every((k) => S.has('ask', (e) => e.topic === k)) }],
    right: (S) => `No medicine, no medical history, ate six hours ago, shot twice while firing round the corner. Pain ${S.all('ask').find((e) => e.topic === 'painScore')?.result.value} out of 10.`, why: 'With his allergies, this is the full AMPLE history for the next medic.', src: 'DA 7742 11c' },

  // ---------- 9 Package him ----------
  { id: 'litter', stage: 9, title: 'Lift him onto the litter', parts: [{ use: 'litter', demo: 0, done: (S) => S.has('litter') }],
    right: 'He is on the litter, off the ground.', why: 'He is ready to move the moment the way out opens.', src: 'DA 7742 11a' },
  { id: 'heat', stage: 9, title: 'Add heat', ask: { q: 'Where does the heat pad go?', a: [
    ['skin', 'Straight on the skin of his chest', 'A heat source on bare skin can burn him.'], ['legs', 'On his legs', 'It goes on his chest and under his arms.'], ['cloth', 'On his chest and under his arms, over his closed shirt', true]] },
    parts: [{ use: 'heat', set: ['cloth'], say: 'Lay it across his chest and up under both arms. Press and hold.', done: (S) => S.has('warm', (e) => e.step === 'heat') }],
    right: 'Heat on, over his shirt.', why: 'Blankets keep heat in. He also needs heat put back.', src: 'TCCC §7' },
  { id: 'enclose', stage: 9, title: 'Wrap him up', parts: [{ use: 'enclose', demo: 0, done: (S) => S.has('warm', (e) => e.step === 'enclose') }],
    right: 'Wrapped, head to feet.', why: 'Wind and wet take heat from him fast. Open only the part you need, then close it again.', src: 'TCCC §7; Lane §1' },
  { id: 'secure', stage: 9, title: 'Strap him in', parts: [{ use: 'straps', demo: 1, done: (S) => S.has('secure', (e) => e.what === 'straps') }, { use: 'ends', demo: 0, done: (S) => S.has('secure', (e) => e.what === 'looseEnds') }],
    right: 'Three straps on, loose ends tucked in.', why: 'Everything on him has to be secure before he moves.', src: 'TCCC §20' },
  { id: 'recheck9', stage: 9, title: 'Check him again after the move', parts: [
    { use: 'check', pick: ['Touch: seal, left ribs', 'Touch: catheter', 'Touch: seal, left side of the back'], demo: 0, say: 'Touch each seal and the catheter to check it. Slide your hand under him for the one on his back.', done: (S) => [1, 2, 'catheter'].every((w) => S.has('inspect', (e) => e.wound === w)) },
    { use: 'wrists', demo: 0, done: both('wrist') }, count(15)],
    right: (S) => `Seals and catheter are in place, pulses are strong, ${rate(S)} breaths a minute.`, why: 'A move can undo your work. Check breathing, seals, catheter and pulses every time.', src: 'TTA; DA 7742 11b' },
  { id: 'card', stage: 9, title: 'Fill in the casualty card', parts: [{ use: 'card', demo: 0, sheet: true, say: 'Tick at least two breathing rates, and everything you did for him.', done: (S) => S.has('card') }],
    right: 'The card matches what you did.', why: 'The next medic reads the card, not your mind. Two breathing rates with their times show how he changed.', src: 'TCCC §19; DA 7742 11c' },
  { id: 'attach', stage: 9, title: 'Fasten the card to him', flow: true, parts: [{ use: 'attach', done: (S) => S.has('attachCard') }] },
  { id: 'mist', stage: 9, title: 'Give the MIST report', parts: [{ use: 'mist', only: ['M', 'I', 'S', 'T'], demo: 0, say: 'Say all four parts, in order.', done: (S) => S.has('mist') }],
    right: 'Mechanism, injuries, signs, treatment.', why: 'The evacuation crew needs how he was hurt, his injuries, his signs and what you did.', src: 'TCCC §18c; TTA' },
  { id: 'reassure', stage: 9, title: 'Stay with him', parts: [{ use: 'reassure', demo: 0, done: (S) => S.has('talk') && !S.L.act }],
    right: 'He is easier, and he knows you are there.', why: 'Talk to him and keep checking until he is handed over. Relief from a needle may not last.', src: 'TCCC §18a, §5a(5)' },
  { id: 'handoff', stage: 9, title: 'Hand him over', flow: true, parts: [{ use: 'handoff', demo: 0, done: (S) => S.L.state.ended === 'handoff' }] },
];

// What went wrong with a movement, in words. Each returns true when it happened; the coach then puts things back and the step starts again.
export const FIXES = {
  seal: [
    [(e, P, goal) => goal && e.wound !== goal, 'That wound already has its seal. Cover the other one.', 'TCCC §5b'],
    [(e, P) => !e.wiped, 'You did not wipe the skin first, and a seal does not stick to blood and mud. Wipe, then seal.', 'M8 chest seal 5'],
    [(e, P) => P.sealShort(e), 'The seal is off center, so it does not reach 2 inches past the wound all round. Air could get in at that edge.', 'M8 chest seal 7'],
    [(e) => e.onExhale === false, 'It went on as he breathed in. Watch his chest, and press it on as he breathes out.', 'M8 chest seal 7']],
  med: [[(e) => e.drug === 'txa' && !e.slow, 'That went in too fast. TXA is a slow push. Try again, and take your time.', 'TCCC §6d']],
  needleSet: [
    [(e) => e.side !== 'L', 'That is his right side. Both bullets went into his left side, and the needle goes on the injured side.', 'TCCC §5a(2)(4)'],
    [(e) => e.medial, 'That is closer to the breastbone than the nipple line. Never go there.', 'TCCC §5a(2)(4)'],
    [(e) => e.site !== 'AAL5' || e.offCm > GEOMETRY.needleAreaCm, 'That is not the spot you cleaned. Go to the 5th space at the front armpit line, on his left.', 'TCCC §5a(2)(4)'],
    [(e) => e.bone, 'That is on the rib. Slide to the gap just above it.', 'TCCC §5a(2)(4)'],
    [(e) => e.underRib, 'That is close under the rib above. Go in just over the top of the lower rib.', 'TCCC §5a(2)(4)']],
  needleOut: [
    [(e) => e.heldSec < RELIEF.minHold, 'Too soon. Hold it in for 5 to 10 seconds, so the air can get out.', 'TCCC §5a(2)(4)'],
    [(e) => !e.catheterLeft, 'You took hold of the hub, so the catheter would come out too. Pull from the far end of the needle.', 'TCCC §5a(2)(4)']],
  cleanSite: [[(e) => !(e.site === 'AAL5' && e.side === 'L'), 'That is not where the needle will go. Clean the 5th space at the front armpit line, on his left.', 'TCCC §5a(2)(4)']],
};
// The card: what must be ticked. [name, test(card)].
export const CARD = [['at least two breathing rates', (c) => c.rr.length >= 2], ['the seal on his left side', (c) => c.seals.includes(1)], ['the seal on his back', (c) => c.seals.includes(2)], ['the needle', (c) => c.needle], ['the saline lock', (c) => c.other.includes('lock')], ['the dressing', (c) => c.other.includes('dressing')],
  ['TXA', (c) => c.txa], ['ketamine', (c) => c.meds.includes('ketamine')], ['the wound medication pack', (c) => ['acetaminophen', 'meloxicam', 'suzetrigine'].every((m) => c.meds.includes(m))], ['the antibiotic', (c) => c.meds.includes('cefadroxil')]];
export const CARD_EXTRA = ['tourniquet', 'sealF', 'sealR', 'io', 'ns']; // never done in Instruction, so never on the card
// The casualty card, for the coach: how it is filled in right, and what is wrong with one.
export const SHEET = {
  type: 'card',
  right: (log) => ({ rr: log.filter((e) => e.type === 'countBreaths').map((_, i) => String(i)), done: ['seal1', 'seal2', 'needle', 'dressing', 'lock'], meds: ['txa', 'ketamine', 'acetaminophen', 'meloxicam', 'suzetrigine', 'cefadroxil'] }),
  wrong(a) {
    const missing = CARD.filter(([, ok]) => !ok(a)).map(([name]) => name), extra = a.other.filter((x) => CARD_EXTRA.includes(x));
    if (missing.length) return [`Not on the card yet: ${missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0]}.`, 'DA 7742 11c'];
    return extra.length ? ['The card lists something you did not do. Untick it.', 'TCCC §19'] : null;
  },
};
// What was done, for the closing screen: only what the run log holds. One line for each stage.
export function summary(log) {
  const n = (type, test = () => true) => log.filter((e) => e.type === type && test(e)), rr = n('countBreaths').map((e) => e.result.value), ox = n('oxRead').map((e) => e.result.value).filter((v) => v != null), meds = n('med').length;
  return ['Returned fire, set security, looked for heavy bleeding, and got him to cover.', 'Swept him for blood, checked for shock and checked his airway.', `Found and sealed ${n('seal').length} chest wounds, and checked that each seal works.`,
    'Felt both wrists, put in a saline lock and gave TXA.', 'Gave the leader lines 3, 4 and 5.', `Caught the tension: breathing went from ${rr[0]} to ${Math.max(...rr)} a minute and SpO2 fell to ${Math.min(...ox)}%. Let the air out with a needle.`,
    `Gave him pain medicine and an antibiotic, ${meds - 1} medicines in all.`, 'Examined him from head to toe, front and back, and dressed the cut on his forearm.', 'Warmed him, wrapped him, strapped him in, filled in the card and handed him over.'];
}
export const END = {
  title: 'He is on his way to a surgeon.', all: 'You worked through all nine stages, from the first shot to handoff.',
  test: 'Evaluation runs on the clock: 7 minutes to seal both wounds and feel both wrists, 30 minutes to handoff.', foot: 'Evaluation runs the same casualty with the clock on and no coach.',
};
