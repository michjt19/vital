# Phase 1B — Three New ICT Packages (NPA, Pelvic Binder, Peripheral IV) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship three new 3D ICT packages, each following the existing `src/ict/{id}/{config,anatomy,scene,index}.js` pattern, passing `validatePackage()`, and each proven by an automated end-to-end walkthrough. Also add `TASK.equipment` to every task package, which Phase 2.5 depends on.

**Architecture:** No engine changes beyond small, generic additions a package genuinely needs (each one called out in its report). Each package is self-contained, and its tool models are procedural three.js geometry (no external assets). The 3D scenario suite (`ict-sim-engine/tests/eng_*.py`, Python Playwright) is made runnable on Windows and behind the auth gate first, so every new package can be walked end-to-end.

**Tech Stack:** esbuild IIFE, three.js 0.170, Python Playwright (`playwright.sync_api`) with SwiftShader args from `eng_common.py`.

**Spec:** `docs/superpowers/specs/2026-12-11-vital-platform-roadmap.md` §1.4 (and Open Question 5 for `TASK.equipment`).

## Global Constraints

- One offline file, no external models/textures/CDN. Tool models are procedurally generated three.js geometry.
- No new runtime libraries. Stable IDs: no change to existing `id`/`data-*` attributes, event names, or stored formats. Existing package ids (`tq-tfc`, `io-…`, `nd-…`, `orient-101`) and their step ids are unchanged.
- Training-aid framing; never claim clinical authority. Every new package has `TASK.number: 'Pending — 68W STP'`, `TASK.verified: false` (the registry then warns "SME sign-off pending" — expected), and `TASK.refs` citing only publicly released (Distribution A) sources: the TCCC Guidelines (current edition), the DHA/NAEMT TCCC-MP skill sheets, and the STP 8-68W13-SM-TG (task numbers pending). Same citation style as `src/ict/nd/config.js`.
- Each package: both modes (`evaluation`, `instructional`) with explicit `showDistractors`; 15–20 `QUESTION_BANK` items, each mapped to a real step with a `why`; `OBJECTIVES` mapped to real steps; `ERRORS` entries complete (`title`, `coach`, boolean `critical`); a `TOOLS` list with SVG icons that includes distractor items shown only in evaluation; a `TASK.equipment` array.
- Validators stay pure, and every tolerance is a named value in `CONFIG.MODES.*.tol` (no hidden behavior).
- `validatePackage(pkg).ok === true` with `issues: []` for every package, old and new.

## Clinical content pinned by this plan (implementers must not contradict these)

**NPA (id `npa-tfc`, region head).** Indicated for an unconscious casualty, or one with altered mental status, who has no airway obstruction (TCCC Airway). Size from the tip of the nose to the earlobe/tragus. Use a water-based lubricant only (petroleum → error). Insert into the right nostril first, bevel toward the septum, straight back along the floor of the nasal cavity, perpendicular to the face (NOT angled upward toward the skull). Use gentle rotation if there is resistance; try the other nostril if it stays blocked. Advance until the flange rests against the nostril. Reassess breathing (look/listen/feel). Place the casualty in the recovery position if unconscious and not otherwise contraindicated. Document on the DD Form 1380.
- Critical (eval NO-GO): insertion angled upward toward the cranium; forcing against resistance.
- Non-critical: wrong size, no or wrong lubricant, bevel orientation, skipped reassessment.

**Pelvic binder (id `pb-tfc`, region pelvis).** Indicated for suspected pelvic fracture: severe blunt-force or blast injury with pelvic pain, or major lower-extremity amputation/near-amputation, or physical-exam findings (TCCC Circulation). Remove objects from the pockets and pelvic area. Slide the binder under the casualty at the knees and work it up (avoid log-rolling where possible). Center it over the greater trochanters (NOT the iliac crests). Tighten until the device's tension indicator/buckle engages (SAM Pelvic Sling: pull until the buckle clicks). Secure it, and leave it in place. Document.
- Critical: binder placed at the iliac crests/abdomen; not tightened to the engage point.
- Non-critical: items left in pockets, unnecessary log-roll.

**Peripheral IV / saline lock (id `piv-tfc`, region forearm).** TCCC: start an 18 G IV or saline lock if indicated. Apply a venous constricting band. This is NOT the CAT: model a flat band and reuse only the TQ scene's geometry style, not the CAT. Place it proximal to the site. Select a distal forearm/hand vein. Prep with antiseptic. Insert bevel up at about 15–30°. Watch for a flash of blood. Lower the angle and advance the catheter off the needle. Release the constricting band. Occlude the vein proximally and remove the needle straight into the sharps container (never recap). Connect the saline lock or line, flush, and check for infiltration. Secure and date. Document.
- Critical: constricting band left on after the catheter is connected; needle recapped or not placed in sharps; IV placed in an extremity distal to an applied CAT tourniquet (if the scenario includes one).
- Non-critical: no prep, wrong gauge, no flash check before advancing.

If a source the implementer reads disagrees with a pinned fact, the implementer reports DONE_WITH_CONCERNS naming the conflict. It does not silently change the pinned content.

## Review Focus

1. **Gate regression:** the new eng harness drives a fake session through the auth gate. Existing packages must still walk to GO exactly as before (Task 1 baseline).
2. **Quarantine:** a package that fails validation is quarantined, not crashed. Each new package must validate clean, because quarantine would hide it (Task per package: `validation.ok` assert).
3. **Region/camera on mobile:** each new package's start camera frames its region at 390×844 (eng run at mobile size, using the `eng_mobile.py` pattern).
4. **Critical-error path:** evaluation-mode critical errors end the run NO-GO and append `run.completed` with `go:false` (one scripted critical path per package).
5. **Catalog/body map:** each new package appears in the catalog and on the body-map region it declares, and launches from the task page.

---

### Task 1: Make the 3D scenario suite runnable here (Windows + auth gate)

**Files:** `ict-sim-engine/tests/eng_common.py`, `ict-sim-engine/tests/eng_*.py` (path fixes only), new `ict-sim-engine/tests/run_eng.py`, `.gitignore` (add `ict-sim-engine/tests/out/`).

- `eng_common.py` gains `login_stub(ctx_or_page)`. It injects a fake Supabase session into localStorage using the exact approach in `auth_reset.py` (same storage key derivation from the built HTML), and it blocks Supabase network with routes the same way. This lets the shell boot past the auth gate offline. `skip_onb` stays.
- Remove the hard-coded `/home/claude` paths: `sys.path` becomes the tests directory, and screenshots go to `ict-sim-engine/tests/out/`.
- `run_eng.py` runs each `eng_*.py` in a subprocess and prints `PASS/FAIL name`. It exits non-zero on any failure.
- **Baseline:** run every existing eng script and record the results in the report. Any script that was already broken before this task is listed with its error, not silently fixed by changing assertions. Fix only harness and path issues. Report engine-behavior failures as concerns.
- Commit: `test(eng): run 3D scenario suite on Windows behind the auth gate`

### Task 2: `TASK.equipment` on existing packages + registry check

**Files:** `src/ict/{tq,io,nd}/config.js`, `src/engine/registry.js`, a node test `ict-sim-engine/tests/registry_unit.mjs`.

- Each non-orientation package's `TASK.equipment` is an array of strings naming the real kit items, sourced from that package's non-distractor `TOOLS` and its config (e.g. the needle sizes for ND).
- `validatePackage` adds an issue `TASK.equipment missing` when a non-orientation package lacks a non-empty array.
- `registry_unit.mjs` imports `validatePackage` and checks it against a minimal valid fake package plus that fake without `equipment` (issue present). If importing the real packages works in Node (three.js has no DOM at import time), also assert that `tq`, `io` and `nd` validate `ok`. Otherwise the eng suite covers that.
- Commit: `feat(registry): require TASK.equipment on task packages`

### Task 3: NPA package (`npa-tfc`)
### Task 4: Pelvic binder package (`pb-tfc`)
### Task 5: Peripheral IV package (`piv-tfc`)

Same shape for each:

**Files:** `src/ict/<dir>/{config,anatomy,scene,index}.js` (dir `npa`, `pb`, `piv`), registration in `src/main.js` (add to the `[tq, io, nd, orient]` list, before `orient`), any body-map/catalog entry the existing packages need (follow how `nd` is wired), and new tests `ict-sim-engine/tests/eng_<dir>.py`.

- Model the code on the closest existing package (NPA → `nd` for head anatomy/camera; PB → `tq` for strap tightening via a handle gesture; PIV → `io` for needle insertion plus `tq` style for the band). Reuse the shared casualty mesh (`src/engine/casualty.js`) and hands. Add only generic engine hooks if they are unavoidable, and list each one in the report.
- Steps follow the pinned clinical content, and their interaction types follow spec §1.4: NPA/PIV/PB use `onDrop`, `onHandleEnd` and `onTap` as the spec describes. Each step has full remediation hints, camera and ref.
- `eng_<dir>.py` uses Task 1's harness and must:
  1. assert `__ICT.registry.get('<id>').validation.ok === true`;
  2. launch evaluation from the task page and drive every step to a debrief verdict of GO, then pass the quiz with all answers correct;
  3. in a fresh page, run instructional mode through step 1;
  4. in a fresh page, trigger one pinned critical error in evaluation and assert NO-GO plus a `run.completed` event with `go:false`;
  5. finish with zero page errors and zero console errors.
- Also run the new package's happy path at 390×844 (it can be a parameter of the same script).
- After the package: `npm run build`; `python ict-sim-engine/tests/run_eng.py` (whole suite green, old packages included); `node ict-sim-engine/tests/sync_unit.mjs`; the `auth_*` checks.
- Commit: `feat(ict): <name> package (<id>)`

### Task 6: Phase gate

- Full suite green: the Node tests, `auth_route.py`, `auth_reset.py` and `run_eng.py`.
- The built HTML has no new external URLs.
- The catalog shows 7 packages, and all 6 task packages validate `ok` with only the "SME sign-off pending" warning on the new ones.
- Report in the CLAUDE.md format.
