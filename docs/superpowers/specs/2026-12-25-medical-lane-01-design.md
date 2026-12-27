# Medical lane 1: sick call after hours (design)

2026-12-25. **Asked for by Sam:** "Begin developing the medical lane scenario from start to finish. Take your time. Follow the same professional principles as
previously." The open calls below are made under the go-ahead Sam gave for the lanes ("Your decisions all the way through", D38; "Use your recommendations
for everything moving forward", D41). All of it is a DRAFT until Sam plays the lane and signs off (D42). Nothing goes live from this work: it stays behind
`VITAL_LANES`, and both kinds of lane go live together (D37). Training aid; supplements hands-on training.

## Why

TC 8-800 has every medic run one medical scenario next to the trauma one, graded on DA Form 7741. The Practice lanes page already promises it. The
trauma lane is built; the medical lane is an empty link. A medical lane also trains something the trauma lane cannot: seeing that a patient who asks for
something small is in danger.

## The patient

A Soldier walks in after hours with an itchy rash and asks for some Benadryl. He was stung by a bee on an evening run. It looks like simple hives. It is a
severe allergic reaction: lips swelling, wheezing, blood pressure about to fall.

Why this one: it uses **every** line of DA 7741 (airway, breathing, oxygen, skin, pulse, shock, transport, medical direction, a real history, real
reassessment), it is common in garrison, the treatment is inside the medic's scope with sources in hand, and the trap is a real one.

| Considered | Why not first |
|---|---|
| Chest pain | The key test (EKG) and most treatment belong to a provider; the medic mostly waits |
| Asthma attack | Good second lane. No shock, no transport surprise |
| Heat casualty | Already an ICT area with its own task; happens in the field, not the aid station |
| Belly pain | The GI sick-call task (0239) already does it |

## Approaches

| | What it is | Trade-off |
|---|---|---|
| **A. A first-person lane in the aid station** (picked) | Same frame as the trauma lane: start page, Instruction with a coach, Evaluation with a clock, review, records. New room, new patient, new actions | Most work. The two lanes feel like one product, and what is fixed in one is fixed in both |
| B. Stretch the sick-call player | The 0239 kind of task with a longer list of panels | Quick, but it is a form with a picture. Not a lane, and not what Sam approved for trauma |
| C. A new engine for medical lanes | Everything separate | Two of everything to keep in step. No gain |

**How A stays safe for the trauma lane:** the parts both lanes share (screen, coach, player loop) take the lane's own words and rules as input. The trauma
lane passes in exactly what it uses today. Its existing tests must pass with no change to what they check.

## My calls (any of them can change)

| Part | Call |
|---|---|
| Place | Battalion aid station at night: one exam room, desk lamp and ceiling light, dark window, oxygen, supply shelf, phone |
| People | The patient. His running partner at the door, who can answer questions and stay close to help. The on-call provider and the ambulance desk, by phone |
| Clothes | PT uniform: bare arms and legs, so hives, cuff, IV and the outer thigh can all be reached |
| Modes | Instruction (coach, no clock, no score) and Evaluation (clock, practice GO or NO-GO), as in D41 |
| Clocks | From the sheet: 5 minutes to the first transport decision, 15 minutes for the whole assessment |
| Fails the run | Only the sheet's critical criteria, 11a to 11h. Every other miss is counted and explained (D39) |
| Second dose | He gets better after the first epinephrine, but not enough. A medic who checks him again finds that out. Three injectors are on the tray; a third dose needs a provider with him |
| Waiting | Instruction holds his condition still while the medic reads, and jumps ahead twice with a short film cut: five minutes after the shot, and three minutes after the second one [SIM] |
| Extras | Blanket, stinger, cold pack and inhaler are noted, never counted |
| Ending | The ambulance crew takes him after a spoken report, then the review |
| Records | The same `lane.*` events as the trauma lane, `kind: 'medical'`. No new event names, no change to old records |

## Limits

- Own-site files only, no new runtime library, no sound or picture files from outside. Drawn and heard with what is already in the app.
- No step, dose, limit or time without a source. Where a story needs a number no source gives, it is marked [SDV], [MA] or [SIM] and never shown as doctrine.
- ADTMC pages K-7 and D-1 are cited, not shown. Showing them would publish two more pages, which is Sam's call (D28).
- Must run on Sam's laptop (Intel UHD).

## How it is built

- **`src/lane/`** what both lanes share: the player loop, screen, coach, hands, eyes and common moves.
- **`src/medical/`** this lane. **`content.js`** the words, numbers and scoring lines. **`state.js`** the run as a list of what was done. **`physiology.js`** how he is at any moment, worked
  out from that list. **`score.js`**, **`report.js`** and **`review.js`** the result and its page. All without a screen, so they can be tested alone.
- **`scene/`** the room, the patient (the sick-call patient with new poses, hives, swelling, breathing), the medic's own hands from the trauma lane.
- **`actions/`** one small module per thing the medic does.
- **`coach-steps.js`** the Instruction steps. Each has a `play` script that also drives Show me and the automatic test, as in the trauma lane.

## Instruction, in eight stages

1. **At the door:** gloves; look over the room; ask his friend what happened and if anyone else is hurt; walk over.
2. **First look:** how sick does he look; does he answer; airway; count his breathing; listen.
3. **Treat it now:** what is this?; allergies; epinephrine; lay him down; oxygen; get ready for the worst (bag-valve mask and airway kit within reach).
4. **Circulation and the call:** skin; pulse; bleeding; cover him; who takes him, and how fast?; ambulance; on-call provider.
5. **His story:** the rest of the history.
6. **Vital signs and the line:** blood pressure, oxygen level, temperature; IV line; diphenhydramine; the stinger.
7. **Five minutes later:** check him again; is he better enough?; second dose; check him again.
8. **Hand him over:** the note; onto the litter, not on foot; straps; the report.

## Done when

| Goal | Check |
|---|---|
| It teaches | All eight stages can be finished by hand, by buttons and by keyboard. Every wrong answer gets an explanation |
| The two modes agree | The coached run, scored by Evaluation's rules, misses no step |
| He is consistent | Right care never makes him worse; wrong or missing care never makes him better (TC 8-800 2-45c). Unit tests cover it |
| He looks right | Pictures at each stage: hives, swollen lips, breathing, mask, cuff, line |
| Trauma lane unchanged | Its unit and browser tests pass |
| Wording | Medic, compliance and consistency reviews pass before Sam sees it as final |

## Order of work

1. Content, physiology and scoring documents. 2. Rules and their tests. 3. Room and patient. 4. Actions. 5. Shared screen, coach and player. 6. Instruction steps.
7. Review page and records. 8. Reviews, tests, a full play-through. 9. Commit on this computer; Sam plays it.
