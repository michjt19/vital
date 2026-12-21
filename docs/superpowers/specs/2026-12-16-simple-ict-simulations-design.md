# VITAL ICT simulations: the simple version (design)

## Context
Three ICTs are live and they don't feel like what Sam pictured. We spent the effort on what is *correct* and never wrote down what it should be like to *use*, so each checklist line became a screen (Massive Hemorrhage shows "104 steps"). This sets the experience before the other ICTs get built.

## What it is
A soldier logs in whenever they want, picks an ICT, and performs it on a 3D model, like a simple video game, so they can visualize it and build muscle memory for doing it in real life.

1. **Pick an ICT.** See the Task, Conditions and Standards from the TE&O, and a welcome.
2. **Pick a skill** from that ICT, or **Random**.
3. **Pick a mode.**
   - **Instruction:** "First, do X. Here's how." They do it on the model. "Good job, that's correct. Next..." until done. A wrong action is explained and they try again.
   - **Evaluation:** same casualty, same model, no help. They perform it as trained.
4. **Result.** GO / NO-GO on each TE&O measure, and what they missed. One completed GO on any skill checks off the ICT.

## The first run: windlass tourniquet
| TE&O measure | What the soldier does |
|---|---|
| 1. Identify | 1. Gloves on, sweep for blood, expose the wound |
| 2. Control | 2. Direct pressure |
| | 3. Take the tourniquet out of its pouch |
| | 4. Put it around the injured limb |
| | 5. Position it 2-3 in above the wound, on skin |
| | 6. Pull the slack out (within 1 min) |
| | 7. Fasten the band, clear of the clips |
| | 8. Twist the windlass until the bleeding stops |
| | 9. Lock the rod in the clip |
| | 10. Lay the band over the rod |
| | 11. Close the safety strap |
| | 12. Mark the time (within 3 min) |
| 3. Reassess | 13. Check the bleeding and the distal pulse |
| 4. Document | 14. Fill out the DD 1380 |
| | 15. Attach it to the casualty |

Every performance step on the skill sheet is performed by the soldier and scored. Nothing is done for them.

## Screen (laptop/desktop first)
- Left, most of the screen: 3D casualty. Kit tray underneath.
- Right: task name, the four TE&O measures with progress, the current instruction, "Show me".
- Evaluation: same screen without the instructions or "Show me".
- Designed with /impeccable.

## Goals
- A soldier who has never opened it can finish a run without anyone explaining the app.
- Every graded action traces to the TE&O and its skill sheet.
- Sam plays it and says "yes, this" before it goes live.

## Non-goals (for now)
- Random scenario variations, background casualty deterioration, end-of-run quiz, keep-or-convert branch.
- Phone and tablet layouts.
- Trauma lanes, sick-call lanes, any new ICTs.
- Combat clamp and junctional tourniquet (never built; added after the template is approved).

## Anti-goals
- It feels like clicking "Next" with extra words.
- A step count or screen full of checklist lines.
- It fails a soldier for something it never gave them a way to know or do.

## Constraints
- Project non-negotiables unchanged: single offline file, no new runtime libraries, stable IDs, append-only records, training-aid framing, auditable scoring.
- Doctrine order of authority unchanged (D0). No invented steps or wording; TE&O text comes from the task outline, otherwise `NEED SOURCE`.

## Approaches considered
1. **New screen, existing parts (Sam picked this).** Keep the 3D casualty, tourniquet gestures, logins and records; replace the step flow and interface. Addresses the actual complaint without redoing working 3D.
2. Clean up the current interface. Fastest, but the clutter is built into that interface.
3. Blank page. Cleanest, slowest, rebuilds 3D work that isn't the problem.

## Decisions this changes (logged as D22 on approval)
- **Keeps D20:** every performance step on the skill sheet is performed and scored (Sam, 2026-12-16, after first considering key steps only).
- **Suspends the keep-or-convert requirement in D19 (Q4/Q14)** for these runs. Reassess = bleeding and pulse.
- **Replaces the build-workflow plan** of shipping all 32 as v1 and polishing later.

## Order of work
1. Windlass run, both modes, on the new screen. Local only.
2. **Sam plays it.** Fix until it feels right.
3. Convert the other 7 built Massive Hemorrhage skills. Sam plays, then it ships.
4. Write down the template. Move IO and Chest Injury onto it.
5. Build the remaining ICTs on it, one at a time, Sam plays each before it ships.

## Left to the builder
Exact copy, animations, visual design, code structure. Likely touched: `ict-sim-engine/engine/src/engine/runner.js`, `engine/template.html`, `engine/src/ict/mh/{steps,index,config}.js`. Reuse `src/ict/mh/scene.js`, the gestures in `src/ict/mh/index.js`, `src/engine/{scoring,docentry,store}.js`. The implementation plan (writing-plans) comes after this is approved.

## My calls, check these
- Only an **Evaluation** GO checks off the ICT. Instruction runs are saved as practice.
- In Evaluation, a mistake doesn't stop the run; they finish and see it at the end (your existing rule, D17).
- The tourniquet time limits from the skill sheet (1 min slack out, 3 min complete) still count in Evaluation.
- What's live now stays live and untouched until you approve the replacement.

## How we'll know it works
- `npm run build` produces the single offline file; `bash ict-sim-engine/tests/check.sh` passes.
- Automated: one full GO run and one NO-GO run of the windlass skill, both modes load, old records still display.
- The real test: Sam runs windlass in Instruction, then Evaluation, on a laptop, without help from me.
