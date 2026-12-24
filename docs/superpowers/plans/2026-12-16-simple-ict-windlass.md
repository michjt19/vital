# Simple ICT Simulations: Windlass First — Implementation Plan

> **Status (2026-12-23):** paused. The rebuild moved to the sick-call tasks first (D23); no `mh-0125-preview` package exists in the app today.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A windlass-tourniquet run of 081-000-0125 in the new simple format, both modes, playable locally by Sam.

**Architecture:** A new unlisted package `mh-0125-preview` sits beside the live `mh-0125` and reuses its scene, anatomy, model, gestures and DD 1380 entry. The existing runner drives it unchanged (groups, skip-forward, measures, timers); only the three screens (start, run, result) branch to a new module when `pkg.ui === 'simple'`. Nothing about the live package changes.

**Tech Stack:** Vanilla JS, three.js, esbuild; Node for unit tests; Python Playwright for the engine test.

**Spec:** `docs/superpowers/specs/2026-12-16-simple-ict-simulations-design.md` (decision D22)

**Out of this plan:** the other 7 skills, swapping the preview in for `mh-0125`, IO and Chest Injury. Those get planned after Sam has played this.

## Global Constraints

- Single offline file from `npm run build` in `ict-sim-engine/engine/`; no network calls, no new runtime libraries.
- Existing ids, `data-*` attributes, event names and record formats do not change. Records stay append-only.
- UI copy says "training aid" / "supplements hands-on". No clinical-authority claims.
- No invented steps, doses, thresholds or timers. Timers are the existing sourced ones: slack out 60 s, time marked 180 s, both from gloves-on.
- Conditions and Standards text comes from `ict-sim-engine/engine/docs/doctrine-2026/sources-local/ictl-outlines/081-000-0125 Treat Massive Hemorrhage.pdf` (public release), line breaks and obvious typos fixed, meaning unchanged.
- Module 6 card wording is never reproduced; instruction copy is VITAL's own words (D10, D17 L1).
- Laptop/desktop first: designed and checked at 1280x800. Clinical theme, existing CSS variables.
- Work on branch `simple-ict`. **Do not push, merge or deploy.** Sam plays it first.

## Review Focus

1. Soldier stops twisting before the bleeding stops, then locks the rod: Instruction keeps them on the step with an explanation; Evaluation finishes as NO-GO on Measure 2. (Task 1)
2. Bleeding has stopped but a distal pulse remains at reassess: they must be able to tighten further on that step, or the run is unwinnable. (Task 1)
3. Soldier skips a step entirely (no direct pressure, straight to the tourniquet) in Evaluation: the run lets them, logs it, and the result names it. (Tasks 1, 4)
4. Soldier in Evaluation does not know what is left: "End run" is always available and scores everything undone, so nobody is stuck. (Tasks 3, 4)
5. A preview run must not touch the real record: no preview GO may check off 081-000-0125 or show in catalog, dashboard counts, lanes or recommendations. (Task 2)

## File Structure

| File | Responsibility |
|---|---|
| `engine/src/ict/mh/simple/steps.js` (new) | The windlass steps, validators, plan. Pure, importable in Node |
| `engine/src/ict/mh/simple/index.js` (new) | Package: TE&O text, skills list, modes, errors, wiring to the existing scene and gestures |
| `engine/src/engine/simpleui.js` (new) | HTML for the start screen, run rail and result screen. No scoring logic |
| `engine/src/engine/runner.js` (modify) | Branch the three screens on `pkg.ui === 'simple'`; check-off on GO for `noQuiz` |
| `engine/src/engine/registry.js` (modify) | `noQuiz` and `unlisted` |
| `engine/src/main.js`, `engine/template.html` (modify) | Register the package; rail/start/result CSS |
| `tests/simple_unit.mjs` (new), `tests/eng_mh_simple.py` (new) | Logic tests; real-input runs |

Paths below are relative to `ict-sim-engine/`.

---

### Task 1: The windlass steps

**Files:**
- Create: `engine/src/ict/mh/simple/steps.js`
- Test: `tests/simple_unit.mjs`

**Interfaces:**
- Consumes: `bleedFrac`, `distalPulse`, `bandProxIn`, `inBand`, `clockString` from `engine/src/ict/mh/model.js`; `ERRORS`, `TIMERS` from `engine/src/ict/mh/config.js`; the runner result contract at the top of `engine/src/engine/runner.js`. Validators in `engine/src/ict/mh/steps.js` are the reference for placement, slack, time mark and attach; adapt them, do not edit that file.
- Produces: `STEPS`, `plan(s): string[]`, `OBJECTIVES`. Every step also carries `measure: 'PM1'|'PM2'|'PM3'|'PM4'`, `how: string` (Instruction text) and `praise: string` (shown after it completes). Every skill-sheet performance step is its own learner action and is scored (D20); none is auto-performed or completed by a "next" button.

The steps, in plan order:

| id | group | Soldier does | Completes when | If wrong or left out |
|---|---|---|---|---|
| `W-gloves` | `identify` | drop `gloves` on hands; starts `tq1`, `tq3` | dropped | `MH_E_NO_BSI` |
| `W-sweep` | `identify` | `sweep` drops + `sweepBack` action | all `REGION_IDS` in `s.swept` | `MH_E_SWEEP_INCOMPLETE` |
| `W-expose` | `identify` | `shears` on the wound | `s.exposed` | `MH_E_NOT_EXPOSED` |
| `W-pressure` | | `press` on the wound | `s.bridged` | `MH_E_NO_BRIDGE` |
| `W-take` | | drag `pouch` onto your hands; the `tq` tool appears in the tray | dropped | `MH_E_STEP_OMITTED` |
| `W-place` | | drop `tq` on the injured limb | dropped on the limb | wrong limb `MH_E_WRONG_REGION` |
| `W-position` | | slide the `band` handle, release | Instruction: released with band `inBand`. Evaluation: completes on first grab of the next step's handle, scored then | `MH_E_TQ_DIST`, `MH_E_TQ_OVER_CLOTHING` |
| `W-slack` | | drag `tail` handle | `tq.tension >= tol.slackMin` on release; stops `tq1` | `MH_E_SLACK` |
| `W-fasten` | | drag the `fasten` handle (band end) onto one of two targets: back on itself, or across the clips | released on a target | across the clips, or left out: `MH_E_BAND_CLIPS` |
| `W-tighten` | | circle the `rod` handle | Instruction: on a release with `bleedFrac === 0`. Evaluation: on any release with `tq.turns >= 0.25` | — |
| `W-lock` | | handles `rod` and `lock`; drag rod end into the clip | release of `lock` within `tol.snapPx` of `handles(S).clip`; sets `tq.locked` | bleeding not stopped `MH_E_ENDPOINT`; left out `MH_E_NOT_LOCKED` |
| `W-over` | | drag the `over` handle (band tail) across the locked rod | released on the rod | `MH_E_STEP_OMITTED` |
| `W-strap` | | drag the `strap` handle over the rod and clip | released on the clip; sets `tq.strap` | `MH_E_STEP_OMITTED` |
| `W-time` | | `marker` on tourniquet or forehead; stops `tq3` | marked | `MH_E_TIME_MARK` |
| `W-reassess` | | `look` at wound, `palpate` foot; `rod` handle stays live | both checked and `!distalPulse(s)` | finishing without a check `MH_E_PULSE_UNCHECKED`; with pulse or bleeding `MH_E_PULSE_PERSISTS` |
| `W-card` | | DD 1380 panel: intervention, location, time | form submitted and matches the run | `MH_E_CARD` |
| `W-attach` | | `dd1380` on the casualty | dropped | `MH_E_CARD_NOT_ATTACHED` |

Every step except `W-place` has a `skipCode`, so Evaluation can move past it and score it. In Instruction a critical miss blocks and coaches (existing runner behavior).

- [ ] **Step 1: Branch.** `git switch -c simple-ict` (carries the uncommitted spec, plan and D22).
- [ ] **Step 2: Write failing tests** in `tests/simple_unit.mjs`, following the style of `tests/scoring_unit.mjs`, with a stub `A` and states built by hand:
  - `plan(s)` equals the 17 ids above in order.
  - every step has `measure`, `how`, `praise`, and every `skipCode` exists in `ERRORS`.
  - every step except `W-place` has a `skipCode`.
  - `W-lock` with a state where `bleedFrac > 0` returns `misses` containing `MH_E_ENDPOINT`; with `bleedFrac === 0` returns no misses. *(Review Focus 1)*
  - `W-tighten.onHandleEnd` with `bleedFrac > 0`: `progress` in instructional, `ok` in evaluation.
  - `W-reassess.handle` includes `rod`; with pulse present it does not return clean `ok`; with both checks and no pulse it returns `ok` with no misses. *(Review Focus 2)*
  - `W-pressure.skipCode === 'MH_E_NO_BRIDGE'`. *(Review Focus 3)*
  - `W-fasten` released on the clips target returns `MH_E_BAND_CLIPS`; on the clear target returns no misses.
  - `W-take`, `W-over`, `W-strap` have `skipCode === 'MH_E_STEP_OMITTED'`, and a run with only that miss is NO-GO on PM2. (D20)
- [ ] **Step 3:** Run `node tests/simple_unit.mjs`. Expected: FAIL, module not found.
- [ ] **Step 4:** Implement `steps.js`. Validators that differ by mode read `s.mode`.
- [ ] **Step 5:** Run `node tests/simple_unit.mjs`. Expected: all pass.
- [ ] **Step 6: Commit** `feat: windlass steps for the simple ICT format`

### Task 2: Register the preview package

**Files:**
- Create: `engine/src/ict/mh/simple/index.js`
- Modify: `engine/src/engine/registry.js`, `engine/src/engine/runner.js`, `engine/src/main.js`, `engine/src/ict/mh/scene.js` (add handles and targets for `fasten`, `lock`, `clip`, `over`, `strap`, and the matching visual states)
- Test: `tests/simple_unit.mjs`, `tests/registry_unit.mjs`

**Interfaces:**
- Consumes: Task 1 exports; `default` export of `engine/src/ict/mh/index.js` for `A`, `createScene`, `gestures`, `panels`, `TOOLS`, `toolModel`, `newState`.
- Produces: default export with `id: 'mh-0125-preview'`, `ui: 'simple'`, `unlisted: true`, `noQuiz: true`, and
  `SKILLS: { id: string, label: string, ready: boolean }[]` — the 10 skills from the TE&O in TE&O order, only `V1` (windlass) `ready: true`.
  `TASK` with `title`, `number: '081-000-0125'`, `conditions`, `standards` (from the PDF), `welcome`.
  New gestures `fasten`, `lock`, `over`, `strap` in the package's `gestures`, and a `pouch` tool in `TOOLS`.
- `registry.all()` excludes `unlisted` packages; `registry.get(id)` still returns them. `validatePackage` skips the question-bank size check when `noQuiz`.
- The preview overrides `tick` so there is no background deterioration and no tourniquet recurrence; only `bleedStopAt` is tracked.

- [ ] **Step 1: Write failing tests:** `validatePackage(simplePkg).ok === true`; a registry with it registered has `all()` without it and `get('mh-0125-preview')` with it; a `noQuiz` package with an empty bank validates and one without `noQuiz` still fails; `progressFrom(events, 'mh-0125', ...)` is `not-started` when the only events are a GO and `ict.completed` for `mh-0125-preview` *(Review Focus 5)*.
- [ ] **Step 2:** Run `node tests/simple_unit.mjs` and `node tests/registry_unit.mjs`. Expected: new assertions FAIL.
- [ ] **Step 3:** Implement. In `runner.js` `finishSim`, after `run.completed` is appended: if `pkg.noQuiz && go && !S.practice`, append `ict.completed` `{ ict: pkg.id, version: pkg.version }`.
- [ ] **Step 4:** Check the other consumers of packages in `main.js`, `lanes.js`, `nudge.js`, `gamify.js` go through `registry.all()` or `catalog.js`; filter `unlisted` anywhere that does not.
- [ ] **Step 5:** Run `bash tests/check.sh` from the repo root path `ict-sim-engine/tests/check.sh`. Expected: build and every unit test PASS.
- [ ] **Step 6: Commit** `feat: unlisted preview package for the simple 0125`

### Task 3: Start screen and run screen

**Files:**
- Create: `engine/src/engine/simpleui.js`
- Modify: `engine/src/engine/runner.js` (`renderIntro`, `renderInstruction`, `updateHUD`, `show`), `engine/template.html`
- Test: `tests/simple_unit.mjs`

**Interfaces:**
- Produces, all pure string builders:
  - `startHtml(pkg): string` — welcome, Task, Conditions, Standards, skill choices (`SKILLS`, unready ones disabled and labelled "Coming next", plus "Random" over the ready ones), mode choice (Instruction / Evaluation), Begin. Writes the pick into the existing `setupOptions` route as `{ variant }` and keeps the existing `input[name=mode]` and `#iStart`.
  - `railHtml({ pkg, S, step, mode, praise, actions, findings }): string` — task name, skill, the four TE&O measures, and:
    - Instruction: ticks on finished measures, previous step's `praise` as "Good job." + text, current `title` + `how`, a "Show me" button (`data-show`).
    - Evaluation: measures with no ticks, no step title, no `how`, no praise, no Show me. Always an "End run" button (`data-sa="__end"`).
- Runner: in simple UI, `__end` closes every remaining plan step (logging each `skipCode`, and `MH_E_STEP_OMITTED` for `W-place` if undone) and calls `finishSim`. "Show me" calls `R.flyTo(step().camera, S)` and pulses the current handle/tool cue for 4 s.
- Layout at 1280x800: rail fixed right, 340px; kit tray bottom of the remaining width; 3D fills the rest and is not hidden behind the rail. The old `#hud` step counter and error count are not shown; Exit, Simulation Guide and recenter remain.

- [ ] **Step 1: Write failing tests:** `startHtml` contains the Conditions string, all 10 skill labels, exactly one enabled skill plus Random, and both modes; `railHtml` in evaluation contains none of `how`, `praise`, `data-show` and does contain `data-sa="__end"` *(Review Focus 4)*; `railHtml` in instructional contains `how`, the praise and `data-show`.
- [ ] **Step 2:** Run `node tests/simple_unit.mjs`. Expected: new assertions FAIL.
- [ ] **Step 3:** Implement `simpleui.js`, the runner branches and the CSS (scoped under `body.ui-simple`, set on open and removed on close).
- [ ] **Step 4:** Run `bash ict-sim-engine/tests/check.sh`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat: simple start and run screens`

### Task 4: Result screen, and real runs end to end

**Files:**
- Modify: `engine/src/engine/simpleui.js`, `engine/src/engine/runner.js` (`renderDebrief`)
- Create: `tests/eng_mh_simple.py`

**Interfaces:**
- Produces: `resultHtml({ pkg, S, verdicts, go, misses }): string` — GO / NO-GO (or "Practice complete" in Instruction), the four TE&O measures each with GO / NO-GO, under a failed measure one plain sentence per miss (`ERRORS[code].title` and its `aar`), the training-aid line, and buttons: Run it again, Switch mode, Back. No quiz, no step table, no error codes, no JSON export.

- [ ] **Step 1: Write the engine test**, reusing helpers from `tests/eng_common.py` and the drag/camera helpers from `tests/eng_mh0125.py`, at viewport 1280x800, real tray drags and canvas gestures. Cases:
  - `go`: windlass, Evaluation, all steps by hand. `run.completed` has `go: true` and all four measures GO; one `ict.completed` for `mh-0125-preview`; none for `mh-0125`.
  - `nogo`: Evaluation, direct pressure skipped. Run completes, PM2 `NO-GO`, result text contains the title of `MH_E_NO_BRIDGE`. *(Review Focus 3)*
  - `end`: Evaluation, gloves only, click End run. Debrief appears, `go: false`. *(Review Focus 4)*
  - `instruction`: lock attempted before bleeding stops stays on `W-lock` with a visible coaching message; then completed properly. *(Review Focus 1)*
  - `listing`: the catalog view has no link to `mh-0125-preview`. *(Review Focus 5)*
  - no page errors.
- [ ] **Step 2:** Run `bash ict-sim-engine/tests/check.sh eng_mh_simple.py`. Expected: FAIL on the result-screen assertions.
- [ ] **Step 3:** Implement `resultHtml` and the `renderDebrief` branch; fix what the real runs expose.
- [ ] **Step 4:** Run `bash ict-sim-engine/tests/check.sh eng_mh_simple.py`. Expected: all PASS.
- [ ] **Step 5:** Run `bash ict-sim-engine/tests/check.sh eng_mh0125.py`. Expected: PASS, proving the live package is unaffected (runner was touched).
- [ ] **Step 6: Commit** `feat: simple result screen + end-to-end windlass runs`

### Task 5: Make it look right, then hand it to Sam

**Files:**
- Modify: `engine/template.html`, `engine/src/engine/simpleui.js`, copy in `engine/src/ict/mh/simple/steps.js`

- [ ] **Step 1:** Run the /impeccable skill on the three screens against the spec's Screen section and anti-goals.
- [ ] **Step 2:** Play both modes yourself in a real browser at 1280x800 and screenshot start, a mid-run Instruction screen, a mid-run Evaluation screen and the result. Fix anything clipped, hidden behind the rail, or hard to grab with a mouse.
- [ ] **Step 3:** Run `bash ict-sim-engine/tests/check.sh eng_mh_simple.py`. Expected: all PASS.
- [ ] **Step 4: Commit** `polish: simple ICT screens`
- [ ] **Step 5: Hand off.** Give Sam one command or link that opens `#ict-mh-0125-preview` locally, the screenshots, and: "Run it once in Instruction, once in Evaluation. Tell me every moment you were confused or annoyed." Stop here.
