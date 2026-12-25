# Trauma lane 1: Instruction and Evaluation, start to finish (design)

2026-12-25. **Direction approved by Sam:** "Use your recommendations for everything moving forward. Stop asking questions. Go execute this and make it
look like a highly professional Hollywood level simulation design." The clinical wording stays a DRAFT until Sam approves the finished lane. Nothing goes
live from this work: it stays behind `VITAL_LANES` (D37). Training aid; supplements hands-on training.

## Why

Today the lane is only a test: about 50 actions in six tabs, no coaching, a panel over the bottom quarter of the picture. The ICT tasks teach first, then
test. The lane should too, in the same trench, and it should look and feel like a film.

## What Sam chose

| Part | Choice |
|---|---|
| Opening | A start page like the ICTs: the scenario, what you practice, Instruction and Evaluation side by side |
| First moments | Dark screen, the radio call, distant gunfire, then the trench fades in at the corner. Step 1 teaches the controls |
| Coach | One small card, lower left. The view shifts so he is never behind it |
| Card text | What to do and how. Why it mattered comes after the step is right |
| Coaching style | Tells hands-on steps, asks at real decision points, corrects a wrong answer on the spot |
| Progress | Slim bar on top with the stage name and nine marks. Pressing it opens the list |
| Marked spot | Soft ring, with an arrow when the step needs a drag. It fades when the hand is on it |
| Help | **Show me** plays the movement once. It never completes the step and never changes him |

## What I chose for the rest (Sam's go-ahead, any of it can change)

| Part | Choice |
|---|---|
| Equipment | Pick from a short tray of three or four items, pictured from the real 3D kit. A wrong pick says what that item is for |
| Mistakes | The card says what was wrong; the medic does that step again. Nothing is counted against them |
| How he changes | Never while the medic reads. At set points the film cuts ahead: "A few minutes later" |
| Between stages | A short title card with film bars: stage number and name |
| Ending | A closing screen: what you did in each stage, then Start Evaluation. No GO or NO-GO |
| Coming back | Start Instruction again from any stage already reached |
| Records | One new event, `lane.coached` (furthest stage, finished or not). Added to the synced log, which only ever grows; no old record changes |
| Evaluation | Same rules, same score, same records. New controls: touch any part of him to see what can be done there, or open one of six small menus. Nothing covers the picture until it is opened |
| Phone | The coach card sits along the bottom |
| Voice | Text only |

## The film look

It must stay smooth on Sam's laptop (Intel UHD), so every effect here is cheap or steps down by itself.

- **Picture:** colder shadows and warmer light, soft vignette, fine grain. Drifting dust and smoke. Shake and falling dirt after a near explosion.
- **Camera:** eases between views with a little weight, leans in for close work.
- **Hands:** sleeves that never show an open end.
- **Him:** wet, uneven blood on his skin round each wound; the mouth opens as he breathes; brows raised; eyes on the medic; easier once the seals are on.
- **Type and motion:** film bars, one title face, short fades. All of it off with Reduce motion.

## How it is built

- **`coach-steps.js`** holds the words and order: stage, step, action used, how, why, source, tray, choices, what counts as done, and a `play` script.
- **`coach.js`** walks those steps. It asks the lane's own rules (`state.js`) what happened. It adds no second grader.
- **One `play` script per step** drives three things: Show me, resuming at a later stage, and the automatic test of the whole lane.
- **Show me runs in a sandbox:** the rules, notes and flags it sees are copies. Clothes, armor, pose, wounds and new objects are put back after. A test checks this for every step.
- **The held clocks:** a `coach` entry in the run's log stops his three clocks. Cutting ahead lets the lane's own physiology run for a stated number of seconds. No new vital signs are invented. Evaluation never has this entry.
- **Each action says where to work** (`mark()`), so the ring is always where the hand must go.

## The steps

Order follows `content/trauma-lane-01.md`. Every "why" reuses or rewords the lane's own sourced sentences (`content.js` CODES), with the same source.

1. **Under fire:** return fire; what do you shout to him?; what do you tell the two Soldiers?; move up; look over his limbs; does he need a tourniquet?; drag him to cover.
2. **First look:** gloves; ask what is wrong; sweep for blood; feel a wrist (early shock check); airway; blanket under him.
3. **Chest:** open armor and shirt; seal the side wound; check it; what next?; feel for more wounds; roll him; open the back of the shirt; seal the back wound; check it; lay him back; count, listen, oximeter; let him choose his position.
4. **Circulation:** both wrists; allergies; saline lock; does he need IV fluid?; TXA.
5. **Tell the leader:** lines 3, 4 and 5.
6. **He gets worse:** *a few minutes later*; talk to him; count; listen; oximeter; what is happening?; burp a seal; clean the site; needle; *two minutes later*; did it work?; position; update the leader.
7. **Medications:** mental state, written down; take his weapon; the medication pack; ketamine; antibiotic.
8. **Head-to-toe exam:** head and neck; trunk and arms; legs and feet; back; dress the forearm; the rest of his history.
9. **Package him:** litter; heat pad; wrap; straps and loose ends; recheck; casualty card; MIST report; hand him over.

## Done when

| Goal | Check |
|---|---|
| It teaches | All nine stages can be finished by hand, by buttons and by keyboard. Every wrong answer gets an explanation |
| Show me is safe | After Show me on any step, the run log and his state are the same as before |
| No freezes from our code | No long task over 250 ms from the lane's own code between Begin and handoff, on this laptop. Stalls from outside it are reported with their cause |
| He looks right | Pictures at real speed: no open sleeves, wounds visible when named, nothing covering the work |
| Evaluation is unchanged underneath | All existing rule, scoring and record tests pass without edits. Only tests of the controls change |
| Wording | `compliance-reviewer` and `consistency-auditor` pass before Sam sees it as final |

## Order of work

1. Freezes. 2. Steps and words. 3. Start page, coach, clocks, title cards. 4. Marks, Show me, tray. 5. Film look. 6. Evaluation controls. 7. Tests and reviews. 8. Demo.

## Decision to log (D41)

- The trauma lane has Instruction and Evaluation. Replaces, for Instruction only, D37's "the clock starts at Begin" and "every run ends in a practice GO or NO-GO", and D38's "nobody tells the medic what comes next".
- `lane.coached` is a new synced event for Instruction. "Nothing ships early" (D37) stands.
