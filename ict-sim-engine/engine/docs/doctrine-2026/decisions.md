# VITAL decisions log — doctrine and scope

The single record of what was decided, by whom, and why. Every role (`.claude/agents/`) reads this
before working and must not contradict it. A change to a decision needs Sam's approval and a new
dated entry; old entries are struck through, never deleted.

**Final approver for all content and workflows:** Sam (project owner). AI roles draft and review;
nothing ships `verified: true` without Sam's sign-off.

Source editions referenced here are listed in `sources.md`.

---

## D0 — Order of authority (2026-12-14)

When sources disagree, the higher row wins. Every override is logged in `README.md` §6 with both
citations; the losing wording never appears in the app.

| Rank | Source | Governs |
|---|---|---|
| 1 | TCCC Guidelines, 01 May 2026 (CoTCCC/JTS) | All trauma treatment content |
| 2 | TCCC-CMC skill sheets as currently posted on Deployed Medicine (modules republished Sep–Dec 2026) | Step-level technique; checked against row 1 |
| 3 | Current JTS CPGs (editions in `sources.md`) | Clinical detail the guidelines defer to |
| 4 | ICTL 68W, 08 Apr 2026 + task outlines | Task list, task numbers, task scope, measures |
| 5 | TC 8-800, 07 Dec 2026 | Tables framework, testing and scoring rules |
| 6 | MEDCOM Pam 40-7-21 (ADTMC), 13 Nov 2019 | Sick-call protocols, red flags, dispositions |
| 7 | DA 7741 / DA 7742 (DEC 2021) | Lane *structure* only (steps, order, timers, critical criteria) |
| 8 | Fieldcraft II (Part 3, 1st ed.), ATP 4-02.2 (12 Jul 2019), DD 1380 (Jul 2025) | Supporting detail |

Task numbers: the ICTL (row 4) is the only source of truth (D5).

## D1 — Grade sheet vs. current TCCC (2026-12-14)
Current TCCC wins. Lanes keep DA 7742/7741 steps, order, timers and critical criteria; wording is
updated to current doctrine. DA 7742 remains the sheet in use (per Sam).

## D2 — Hemorrhagic shock resuscitation (2026-12-14)
- Blood products only, in TCCC 2026 order: CS-LTOWB → LTOWB FWB → 1:1:1 → 1:1 → plasma or RBCs alone.
  Reassess after each unit; stop at radial pulse / improved mentation / SBP 100. Calcium 1 g after the
  first product. TXA 2 g ≤ 3 h. 18 g IV preferred, IO if IV not quickly obtainable.
- Not in shock: no IV fluids; PO fluids if conscious and able to swallow.
- **Crystalloid or Hextend for hemorrhagic shock is scored as an error.**
- **No-blood variants exist.** Expected: re-check all hemorrhage control, IV/IO, TXA, hypothermia
  prevention, Urgent/Urgent-Surgical on Line 3, **whole blood requested on Line 4**, frequent
  reassessment. No calcium (nothing transfused).
- **9-line Lines 3, 4 and 5 are scored in every trauma lane** (DA 7742 9h). Whole blood goes on Line 4
  (unit practice; ATP 4-02.2 Line 4 codes are A–D only).

## D3 — Needle decompression (2026-12-14)
TCCC 2026 §5a: 5th ICS AAL **or** 2nd ICS MCL (not medial to nipple line), 14 g **or** 10 g × 3.25 in,
perpendicular over the top of the lower rib, to the hub, hold 5–10 s, remove needle / leave catheter.
Failed first NDC → second NDC same side at the other site with a new unit. Recurrence after success →
repeat at the same site. Burp/remove chest seal first. **No preferred site; no coaching toward one.**

## D4 — Scope and catalog (2026-12-14)
- **Only the 32 SL1 ICTs are developed and implemented.** SL2–SL4 tasks are out of scope.
- IO package becomes **081-000-0238 Place an Intraosseous Device**, internal id `io-0237` → `io-0238`
  with a record migration (records keyed by old id still load).
- Tourniquet and needle decompression packages move to an **"Additional skills (Non-ICTs)"** section:
  task numbers removed, general names ("Limb Tourniquet (Two-Handed Windlass)", "Needle Chest
  Decompression"), new non-numeric ids, record migration.
- Planned non-ICT catalog entries (NPA, peripheral IV, pelvic binder) are removed.
- Orientation is **strictly a one-time part of first-run onboarding**: not on Help, not on Records,
  not on an ICT-style route, not tied to any ICT package. It gets its own copy of the scene it uses.
- Every scenario has an always-available **"Simulation Guide"** button: a pop-up of the controls. It
  pauses the scenario; in graded runs the AAR shows the paused time. No replay of the orientation.

### D4 addendum — review follow-ups (2026-12-14; Sam delegated these calls)
- **Help** keeps the guided tour and the controls list only; no description of the orientation.
- **Orientation history:** `orientation.completed` stays in stored records; it is not shown in activity
  feeds. The "Orientation Complete" badge shows only to accounts that already earned it.
- **Badges:** anything named for ICTs ("first ICT", Sharpshooter "same ICT") counts ICTs only. Habit
  badges (streak, first run, first GO) count all practice, so nothing already earned is lost.
- **Lanes** are built from ICT scenarios only (D12). Additional skills are practised on their own; old
  lanes that include them still load and display.
- **Validation tracker** offers all 32 SL1 ICTs from the ICTL data (with or without a 3D scenario) plus
  the Additional skills. Editing an old entry keeps its stored id; retired entries stay readable.
- **Additional skills** produce a *practice record*: no trainer GO/NO-GO or signature block, no "Sustain
  by"/due status, no ICT-credit wording.
- **NCD hold upper bound** (5–10 s) goes to assessment-designer when the NCD skill is next reviewed.

## D5 — Task-number cross-references (2026-12-14)
The ICTL and the newest doctrine win. Wrong numbers inside outlines (e.g. 0037 citing "081-000-3054"
for blood products → **081-000-1025**; Tab C finger thoracostomy "0110" → **0120**; 0044 citing "CPG 20"
→ Burn Care is **CPG ID 12**) are logged in `README.md` §6 and never shown in the app.

## D6 — Blood products time limit (2026-12-14)
081-000-1025 uses **36 minutes** (the graded measure). The standard's "30 minutes" is logged as a conflict.

## D7 — Burns, 081-000-0044 (2026-12-14) — follow TCCC 2026 §15
- ≤20% TBSA: no IV required; PO if conscious and able to swallow. >20%: IV/IO as soon as access is
  established (LR/NS; Hextend ≤ 1000 mL then LR/NS), Rule of Ten (%TBSA × 10 mL/h for 40–80 kg,
  +100 mL/h per 10 kg over 80). PO may be considered up to 30%. Hemorrhagic shock takes precedence.
- TBSA estimated to the nearest 10% (Rule of Nines), scored GO within 5% of the scenario's true TBSA;
  fluid rate scored against the learner's own estimate.
- Antibiotics **not** for burns alone; required when there are penetrating/open wounds
  (cefadroxil 1 g PO, or ceftriaxone 2 g IV/IO/IM if unable to take PO).

## D8 — Neuropsychiatric task 081-68W-1059 (2026-12-14)
The EENT red-flag note copied into step 3a is ignored. Disposition is scored against each ADTMC
F-1…F-6 protocol's own red flags (MEDCOM Pam 40-7-21).

## D9 — Practice-record summary (2026-12-14)
The Records page offers a printable "Table II practice summary" per ICT (hours, reps, best time, last
GO, lane scores), generated from synced account data, labelled "Training aid practice record —
supplements hands-on training; not a certification record." Not a file-based backup/restore path.

## D10 — Scenario workflow and roles (2026-12-14)
- AI roles draft; Sam approves (final approver). Pipeline and roles: `.claude/agents/README.md`.
- Every piece of work has a specialized role; every content change passes the consistency audit.
- Practice scenarios are original. CMSD Table IV scenarios are never copied.
- Licensed sources (Deployed Medicine CC BY-NC-ND; Fieldcraft "all rights reserved") are reference
  only: cited, never reproduced in the app or repo. Source files live in the git-ignored
  `docs/doctrine-2026/sources-local/`.

## D11 — Verbalization (2026-12-14)
TC 8-800 Table IV allows no verbalization. In VITAL:
- **Physical skills are performed as actions, never stated** (apply the tourniquet, palpate the radial
  pulse, insert the needle). No "I would…" shortcuts.
- **Findings are revealed only after the matching assessment action** (e.g. pulse rate only after
  fingers are on the pulse point).
- **Decisions and communication are selected or typed**: ADTMC protocol selection, disposition, 9-line
  lines, MIST, reports to the tactical leader — what a medic would say or write in real life.
- The AAR reminds the learner that on Table IV everything is physically performed.

## D12 — Every SL1 ICT is its own scenario (2026-12-14)
- Each of the 32 SL1 ICTs is a standalone, individually launchable scenario in the sim engine, so
  every 68W can practice each ICT by itself to build confidence.
- Combined formats (DA 7742/7741 lanes, multi-casualty, sick-call variety, prolonged care) are built
  **from** the standalone ICT scenarios and never replace them.
- Each ICT scenario scores against that ICT's own performance measures (ICTL, D5), with steps from the
  governing skill sheet / ADTMC protocol per D0.

## D13 — Training calendar is user-owned (2026-12-14)
- The FY27 MEDDAC-AK calendar is an **example only**. VITAL does not hard-code it or assume any unit's
  schedule.
- VITAL offers a **Training Calendar page** the 68W fills out (which ICTs, when) and revisits; it drives
  reminders and "practice before your session" prompts. The FY27 calendar may be offered only as an
  optional, clearly labelled example template.
- Calendar entries are synced to the account like other records (append-only event formats).
- **Personal only** (Sam, 2026-12-14): each 68W keeps their own calendar. No unit/trainer calendars or
  new roles for now.

## D14 — Phase 1 pack rulings (2026-12-14; Sam delegated these calls)
Applies D0 (TCCC 2026 first; CMC/CPP cards and checklists second) to the proposals in the Phase 1 source packs (committed separately after review).
- **0125-1 TQ timer:** the scored 1-minute window is the checklist's steps 1–7 (the checklist is the
  grading instrument); card step 8 is still performed, outside the window.
- **0125-2 XStat pressure:** TCCC 2026 §3b treats the 3 min of pressure as optional, so it is not a
  critical item; the scenario coaches it in the AAR only.
- **0125-3 neck junctional swathe side:** card and checklist disagree (same rank). Either side is a GO,
  no coaching toward one; logged in README §6 for report to the source owner.
- **0125-4 wound types:** one wound type per run, seeded, rotating through every Module 6 sheet
  (including CRoC); the learner may also pick a type.
- **0037-1/2:** variants approved as drafted; in standalone 0037 the learner recognises shock and selects
  and starts D2 resuscitation; full blood administration stays in 1025.
- **0037-3 / 0238-4 timers:** the 3-minute NDC and 3-minute IO standards are scored timers.
- **0037-4:** bilateral tension pneumothorax is a 0037 variant; bilateral decompression in traumatic
  arrest belongs to 0049.
- **0238-1 IO site:** learner selects the site; the choice is checked against contraindicating findings
  revealed by assessment; any non-contraindicated site is a GO, no coaching toward one (D3 principle).
  Build order: humerus, proximal tibia, sternal, distal tibia.
- **0238-2:** humerus steps cite the CMC Module 10 Skill Instructions and checklist until the current card
  is in hand; third-party mirrors are cross-check only, never cited.
- **0238-3 flush:** 10 mL is scored (card and checklist; within the instructions' 5–10 mL).
- **0238-5 IFU:** no manufacturer IFU is registered; content that rests only on an IFU (e.g. "1–2 cm",
  dwell time) is removed or replaced with CMC wording.
- **0049-1:** two scoring frames — standalone run: the 15 ICTL measures, 30 min; lane: DA 7742 timers
  (7/30 min) and point structure.
- **0049-2:** TXA, calcium, blood product choice and pelvic binder are scored sub-checks under 9f(2);
  tourniquet time-marking under 9f(1).
- **0049-3:** antibiotics item follows TCCC 2026 §12a (all open combat wounds and invasive procedures),
  per D1.
- **0049-4:** a directable CLS assistant (TC 8-800 2-48) is a later 0049 variant, not in the first build.
- **Task numbers** are always written in full (081-000-0125 vs 081-68W-0125 collide on the last four).

## D15 — D4 re-review rulings (2026-12-14; Sam delegated these calls)
- **Additional-skill entries in the validation tracker** may record a date observed, but carry no
  expiry: no expiring/expired chips, no Home expirations card entry, no reminder emails.
- **NCD "tape/secure the hub" step** has no source (not on TCCC 2026 §5a or the CMC Module 8 card). It is
  removed from scoring per "never invent steps".
- **ICTL title typos** ("Neuropsychatric", "Cricothyriodotomy"): the data keeps the ICTL spelling; the UI
  shows corrected spelling through a logged display map (README §6), like row 20.
- **"Sustain by"** follows each ICT's ICTL sustainment frequency code (AN = 12 months, SA = 6 months,
  QT = 3 months — the ICTL `freqLegend` codes), not a fixed year. It is a practice prompt, never a qualification date.
- **Tourniquet second-TQ placement:** the app shows TCCC 2026 wording only ("side-by-side"); the CMC card
  note is logged, not displayed (D0).

## D16 — Phase 1 SME-review rulings (2026-12-14; Sam delegated these calls)
Master-trainer review of the Phase 1 packs raised these; ruled by D0 (TCCC 2026 first) and safety.
- **0125-5 junctional TQ:** follow TCCC §3b — apply without delay once ready; packing first is not
  required.
- **0125-6 second limb TQ placed distal to the first:** NO-GO (contradicts both TCCC "side-by-side" and
  the card note).
- **0037-5 penetrating chest wound, not in shock:** IV/IO access (saline lock) and TXA 2 g are expected
  (TCCC §6c, §6d(1)); IV fluids are not.
- **0238-6 what is hung after an IO:** driven by the scenario indication — blood products for hemorrhagic
  shock (D2; saline only to prime/flush), LR/NS per D7 for burns.
- **0238-7 interim safety rule:** no scenario offers a tourniqueted or proximally injured limb as an IO
  site option until a source for the rule is in hand (scenario design restriction, not a scoring rule).
- **0049-5:** items D14 did not place (TBI, eye, burns, MIST, bilateral NDC, triage) are lane sub-checks
  under the matching DA 7742 line.
- **0049-6 TBI without hemorrhage:** plasma 1–2 units per TCCC §8 is expected, never scored as a D2 error.
- **0049-7 CPR / traumatic arrest:** a lane sub-check under DA 7742 line 9e (respiration), covering the
  TCCC §17 actions incl. bilateral NDC; also playable in standalone 081-000-0049.
- **0049-8 triage (081-000-0055):** DA 7742 has no triage line; triage is scored only in multi-casualty
  lanes, as a separate pre-treatment block, never folded into a single-casualty DA 7742 score.
- **0049-9 DA 7742 9e(5) "secure catheter":** not scored (D15: no source on current NDC card).

- **0049-3 addition:** an antibiotic already given earlier in TFC is not penalised.

## D17 — Cross-ICT rulings L1–L4 (2026-12-15; Sam delegated these calls)
Source sheet: `content/cross-ict-sam-decisions.md`. Ruled by D0, D10 and the TC 8-800 frame.
- **L1 licensing:** the D10 rule stands (paraphrase + cite). An in-app step order that follows a
  CC BY-NC-ND card is acceptable when the labels are VITAL's own words and the card is cited; the
  clinical sequence is functional, and no card wording, layout or graphics are reproduced. Committed
  files hold ids, own-words labels, scored facts and locators only; fuller working sequences stay in
  git-ignored `sources-local/working/`. This rests on VITAL staying non-commercial: any paid,
  sponsored or vendor use needs a fresh licensing review or CoTCCC/Deployed Medicine permission first.
- **L2 scoring frame (all ICTs):**
  (a) A measure is GO when every critical (C) item of its governing checklist passes; non-C misses
  are logged and shown in the AAR but do not fail the measure. The run is GO only if every ICTL
  measure is GO. Where an ICT's own standard is stricter (e.g. "all steps"), the stricter rule
  governs for that ICT and its decision sheet must name the exception.
  (b) Evaluation continues to the end of the run after a critical miss; the result stays NO-GO and
  the AAR lists every miss.
  (c) Instructional mode may widen [SIM] tolerances only (never a sourced limit) and records
  "practice, not scored".
- **L3 9-line:** not scored in a standalone ICT unless that ICT's ICTL measures require it; scored
  in DA 7742 lanes (D2).
- **L4 timers:** the Evaluation HUD shows the run clock only. A scored task timer (e.g. 3-min IO,
  3-min NDC) is not displayed and is reported in the AAR. Instructional hides the run clock
  (runner `showTimer`).

## D18 — 081-000-0238 IO rebuild rulings (2026-12-15; Sam delegated these calls)
Source sheet: `content/081-000-0238-sam-decisions.md`; question numbers match §10 of
`content/081-000-0238.md`. All recommendations on the sheet are adopted, with these notes:
- **Q19:** one shock sign (TCCC §6b "and/or") supports the access decision. A vein check (or a
  failed IV attempt) is needed before an IO only (TCCC §6c(1)(2)), matching 0037.
- **Q3:** a fracture of the target bone is a limb contraindication the learner must find (outline
  WARNING). D16 0238-7 covers tourniqueted or proximally injured limbs, not this.
- **Q5:** V8 is dropped from the first build, so Q15 and Q22 are moot.
- **Q6:** required documentation fields are site, time placed and what was given (design rule;
  no source lists fields).
- **Q12:** a burned arm is not an "injured limb" under D16; burns stay on one arm.
- **Q18:** follows D17 L2(b). **Q21:** flush accepted at 10 mL (EZ-IO) / 5 mL (FAST1).
- **Q10, Q11, Q13, Q14, Q16, Q21 sim values** approved as design values ([SDV]/[SIM]), never shown
  as sourced.
- The draft's §8B Evaluation timer display must follow D17 L4.

## D19 — 081-000-0125 Treat Massive Hemorrhage rulings (2026-12-15; Sam delegated these calls)
Source sheet: `content/081-000-0125-sam-decisions.md`; question numbers match §7 of
`content/081-000-0125.md`. All recommendations on the sheet are adopted, with these notes:
- **Q2:** no 9-line (D17 L3). **Q11:** TQ 1-min / 3-min timers start at gloves-on (D14 as written;
  no change). **Q12:** shock-check placement is coaching only (no source fixes the order).
- **Q4/Q14:** for a casualty not in shock with a limb TQ, conversion is expected and keeping the TQ
  is NO-GO (TCCC §6g(2)). **Q15:** the convert-or-keep answer is frozen at run start.
- **Q22:** the V5 XSTAT wound is in the groin crease below the inguinal ligament with a deep, narrow
  tract (XSTAT card indication; TCCC §3b(1)). Hemostatic-gauze packing is also GO; no junctional TQ
  in the V5 kit.
- **Q21:** follows D17 L2(c); the draft's Instructional rows must be updated to match.
- **Q6, Q7, Q20 sim values** approved as design values, never shown as sourced.

## D20 — 081-000-0125 stricter grading standard (2026-12-16; Sam delegated this call)
Named exception under D17 L2(a). The 0125 ICTL standard requires all performance steps with 100% accuracy and
the outline makes any failed step a NO-GO, so in 0125 a missed non-C checklist step of the variant's section is
a NO-GO for its measure. C flags set AAR priority only. 081-000-0238 is unaffected (graded at measure level,
already ruled).

## D21 — 081-000-0037 v1 scope and rulings (2026-12-16; Sam delegated these calls)
- **v1 casualty:** variant (b) only (left open wound, tension after the seal), not in shock, vented seals, dry skin,
  day, vein available. Other variants and overlays, including blood products and calcium, are refinement-pass work.
- **Open questions Q19–Q36** in `content/081-000-0037.md` take the draft's proposed defaults where they touch v1.
  Those that only touch unbuilt variants stay open until that variant is built.
- [SDV], [MA] and [SIM] values used by v1 are approved as design values, never shown as sourced.
- **v1 simplifications [SIM]:** rib position, angle and depth are choices; the hold counts in 2 s clicks; the NDC site
  tolerance is a 3.2 cm radius; positioning is logged once, after the seal; one NDC per run; TACEVAC arrives at
  seal + 420 s and the final reassessment follows it; CIE-07 needs tension breath sounds to have been revealed;
  CIE-18 is scored at needle withdrawal.

## D22 — Simple ICT simulations (2026-12-16; Sam, approved directly)
Design: `docs/superpowers/specs/2026-12-16-simple-ict-simulations-design.md`.
- Every ICT is: TE&O Task / Conditions / Standards, pick a skill or Random, Instruction or Evaluation, perform it on the 3D
  model, GO / NO-GO per TE&O measure. One Evaluation GO on any skill checks off the ICT. No end-of-run quiz.
- **D20 stands** on this format: every performance step of the governing skill sheet is performed by the learner and scored
  ("all performance steps with 100% accuracy"). No step is auto-performed.
- **Suspends D19 Q4/Q14** on this format: no keep-or-convert branch. Reassess = bleeding and distal pulse. The shock check
  and wound classification are not steps of the windlass run.
- **Replaces the wave plan** in `build-workflow.md`: Massive Hemorrhage becomes the template first (windlass, Sam plays it,
  then the other skills), then IO and Chest Injury move onto it, then new ICTs. Sam plays each ICT before it ships.
- Live v1 packages are unchanged until Sam approves their replacement.

## D23 — Fresh start, one ICT at a time (2026-12-18; Sam, approved directly)
- All live ICT and additional-skill packages are off the live site (`ACTIVE_PACKAGES`, `src/catalog.js`); code is kept.
- Rebuild in the order of the ICTL SL1 list, one at a time; Sam plays each before it ships.
- Follow the TE&O performance steps; add small context between steps where needed.
- Every ICT is standalone for training: never depend on or refer to another ICT.
- 081-68W-0125 (first): MEDCOM Pam 40-7-21 confirmed; recheck interval 15 minutes for its stable patients; documentation is
  an SF 600 style practice entry.

## D24 — 081-68W-0125 Instruction and Evaluation (2026-12-20; Sam, approved directly)
- **Step order (Instruction):** ask about the complaint → pick the protocol → glove up → check the J-6 red flags (ask about
  diabetes and the immune system, expose and look) → vital signs → treat → recheck → disposition → note. Follows TE&O
  1a (name the protocol from the chief complaint) then 1b (apply it).
- **Evaluation is a test:** a brief (with conditions and standards), then a list of actions in alphabetical order, no
  distractors. Each opens its own screen; any order, reopenable; End encounter grades the whole run. No step names,
  progress, hints or corrections.
- **Order rules (Evaluation), following TE&O steps 1 → 2 → 3 → 4** (amended by D27)**:** treatment before the protocol is picked or before the
  red flags are checked fails M2; a recheck done before treatment does not count (M2); disposition before treatment
  fails M3; the note before the disposition fails M4. Order inside the assessment is free. A rule applies only when
  both actions happened; a missing action fails under its own rule.
- **Watch:** tapped in the tray to count breaths; not placed on the patient.
- **Gloves (Evaluation):** tapped in the tray any time before the foot exam; they then show as on. Gloves put on
  after the exam are noted ("Gloves not put on", put on after the exam), never NO-GO, same as no gloves.

## D25 — 081-68W-0125 goes live (2026-12-21; Sam, approved directly)
- **Allergies:** asked before any medicine is given (Pam 40-7-21 p. 14, note 5). Not asked, or asked after the medicine, fails M2.
  A patient given no medicine is not judged on it (amended by D27: noted, never failed). In Instruction it is one of the first-step questions.
- **Supervisor review:** a self-care patient is reviewed with the supervising NCO before disposition (Pam pp. 11-12,
  Minor-Care Protocol). Missing or wrong fails M3. Not asked for Provider Now, where a provider sees the patient.
- **No "pending SME verification" wording anywhere in the app:** only finished tasks ship. `TASK.verified` stays in source as
  the record of clinical SME sign-off (D10) and is never set without it.
- **Help and the tour** describe grading as this format does it: no quiz, no timer, graded when the run ends (D22, D24).
- `derm-0125` is the only task switched on (`LIVE`, `src/catalog.js`), after Sam plays this version.

## D26 — 081-68W-0125 two different patients (2026-12-21; Sam asked for a new Patient B and delegated the other calls)
- **Patient A** is unchanged: athlete's foot, J-6, self-care, return to duty after NCO review.
- **Patient B is a new patient with nothing in common with A** (was: the same feet plus diabetes). A boil over the left
  kneecap under the patient's own dressing, penicillin allergy, normal vital signs. J-9 (Pam 40-7-21 pp. 128-129): over a
  joint is a red flag, so no self-care and Provider Now. The trap is that the J-9 self-care (warm moist compress) looks right.
  Compress, cream, antibiotic pills or return to duty = NO-GO.
- **J-9 questions** (Instruction and Evaluation): worse on antibiotics (red-flag box, p. 129), fast growth and indwelling
  medical device (decision point 1, p. 128). All mean Provider Now. The rest come from the exam (location, eschar,
  cellulitis), the fever question or the vital signs. The app says "medical device inside your body" for indwelling.
- **Reading D24 for J-9:** "the J-6 red flags" means the red flags of the patient's own protocol, and "before the foot exam"
  means before the affected area is examined. For Patient B, gloves put on after the dressing is off are also late (noted).
- **Advice for Patient B** (leave it alone) is optional in both modes; harmful advice is corrected in Instruction and fails M2
  in Evaluation.
- **Both patients are stable, so both are rechecked every 15 minutes** (D23). The TE&O says every 5 or 15 minutes "per
  patient presentation" and no source in hand says which presentation gets 5. `NEED SOURCE` before any 5-minute patient.
- **Recheck questions:** the wrong answers are now plainly unrelated to the visit. The old ones (headaches, appetite) were
  fair symptom questions and were being marked wrong.
- **The note records the first vital signs** (Pam section 11, minimum note). Vital signs not taken are recorded as "Not
  taken, or not a full set". Wrong or blank fails M4. Pain level, current medications and history are also in the minimum
  note and are not fields here. No booked follow-up field: J-6 sets no visit date, and "come back if" is already graded.
- **Simulation Guide (D4)** is in this task too: same pop-up, this format's own controls, pauses the run; Evaluation shows
  the time it was open. Help lists the controls of the tasks that are switched on.
- **Source discrepancy, J-6 (pp. 122-123):** the text gives antifungal cream twice a day for one week; the flowchart gives
  lotion, ointment, powder or spray twice a day for 4-8 weeks. Patient A is given cream, so one week is correct.
- Both patients use the same 3D body; skin, hair and shirt differ.
- Runs saved before 2026-12-21 with patient "B" were the earlier patient (athlete's foot and diabetes).
- Sam plays this version before it goes live (D23).

## D27 — 081-68W-0125 grading rulings (2026-12-21; Sam delegated these calls: "doctrine and … most appropriate and realistic")
Amends D24's order rules and the 2026-12-18 ruling that missing vital signs are only noted. Applies to runs from this version on;
stored results are not regraded.
- **A red flag does not wait.** Pam 40-7-21: a red flag is Provider Now automatically (p. 14) and immediately (p. 128). TE&O
  WARNING: notify the provider immediately of any critical findings. In Evaluation, a red-flag patient (B) may have treatment
  held, and be sent to the provider, in either order, as soon as the red flag is found (by asking where it is, or by
  looking). The other questions and the vital signs can follow, and a recheck while waiting counts. Holding (M2) or referring
  (M3) and only finding the red flag afterwards is NO-GO; never finding it, or never asking a red-flag question, is NO-GO
  (M1). "Hold treatment" also needs the protocol picked first. Any other treatment needs the whole screen first: required
  questions (current medication among them, p. 14 note 5), protocol, red flags and vital signs.
- **Referred with nothing given = treatment held**, whether or not "Hold treatment" was tapped (J-9, p. 129).
- **What is given cannot be taken back.** In Evaluation every item given is kept. A wrong item given before the right pick, or before
  "Hold treatment", fails M2, and the allergy rule covers it. The brief says so, and the Treat screen lists what was given.
- **"Evacuate to higher care"** now reads "Evacuate without telling a provider": Provider Now can include transport (p. 11), so the
  old wording was arguable.
- **No first vital signs = NO-GO (M1), both patients.** Vital signs are recorded at every encounter (p. 225), and any abnormal
  one means Provider Now (p. 14, note 10). Patient A must have them before treatment (M2). Gloves stay a note.
- **Recheck every 5 minutes is noted, never NO-GO, both patients.** TE&O 2c allows 5 or 15. 15 stays the taught answer for a stable
  patient (D23). Every hour, or no recheck, is still NO-GO. A recheck before the first vital signs does not count.
- **Allergies never asked, no medicine given:** noted, never NO-GO (p. 7 section 11: allergies are in the minimum note). With a
  medicine it stays NO-GO (D25).

## D28 — 081-68W-0125 ADTMC pages in the simulation, "Doctrine based" wording (2026-12-21; Sam, approved directly)
- **No reviewer wording in the app.** Nothing in the app says a task was reviewed or verified by anyone. Where a label is needed it reads
  "Doctrine based". The internal `verified` flag and Sam's sign-off are unchanged. **Changed by D45: the "Doctrine based" label is gone.**
- **MEDCOM Pam 40-7-21 is public** (Sam, 2026-12-21), so its pages may be shown in the app. The pamphlet's own text authorizes local
  reproduction (paragraph 16, p. 8) and carries no distribution statement that we found.
- **"View ADTMC Algorithm"** is on every step in Instruction and Evaluation, for both patients. It opens the pamphlet's own page images
  inside the simulation: J-1 to J-18, algorithm and instructions (pp. 112-147), unedited except for trimmed margins. TE&O conditions
  give the medic the pamphlet, so it is there in Evaluation too.
- Picking the protocol is graded, so before a pick it opens at the list of all 18, then keeps the learner's place while they
  browse. After a pick it opens that protocol. In Evaluation that is whatever was picked, right or wrong, and it says nothing about it;
  Instruction corrects a wrong pick at the step itself.
- Reference only: it is never graded or recorded, and the run is not paused.
- J-6: the chart gives 4-8 weeks for lotion, ointment, powder or spray; the instructions give one week for cream (README section 6 row 40).
  A line under the controls points to the cream instructions.
- Sam approved this version (D26, D27 and D28) for the live site, 2026-12-21.

## D29 — 081-68W-0165 Gynecological Complaint: three patients and grading (2026-12-21; Sam, approved the design)
Design: `docs/superpowers/specs/2026-12-21-gyn-0165-design.md`. Sources: TE&O 081-68W-0165 (27 Feb 2026); MEDCOM Pam 40-7-21 I-1 to I-6
(pp. 102-111), screening and disposition rules (pp. 11-14), medicines (p. 183). Same rules as D24-D27 unless listed here.
- **Three patients**: A, period cramps (I-3), self-care. B, late period, positive test, pain low on the left (I-2), Provider Now.
  C, irritation with discharge and fever (I-4), Provider Now. One Evaluation GO on any of them checks off the ICT (D22).
- **Pregnancy test not run = NO-GO (M1), all three.** "Check hCG" is the first action on the I-2, I-3 and I-4 charts.
- **Last period not asked = NO-GO (M1)** (p. 13 note 3; p. 14 note 5).
- **Belly not checked = NO-GO (M1)**: the TE&O calls the abdominal exam critical. How it is done (order, depth) is never graded:
  `NEED SOURCE`, no sick-call technique is in hand.
- **Protocol picked before asking what brings her in = noted**, never NO-GO (TE&O step 1a sets the order, not a fail). Builder's call.
- **Privacy and a chaperone not offered = noted**, never NO-GO: the TE&O says a chaperone "should" be present, per local policy.
- **Running the test without telling the provider = noted**, never NO-GO: ordering is left to local protocols (p. 14 note 7). Builder's call.
- **Medicine given to B or C = NO-GO (M2).** A's warm compress is allowed, never required, and never replaces the ibuprofen. On B or C a
  compress is noted, never NO-GO: it is not a medicine, and sending her to the provider still counts as treatment held.
- **A's activity changes are graded (M3)**: cardio at own pace and distance for 3 days, restroom access every hour (I-3).
- **A recheck is required (M2); how often is not asked**: this TE&O gives no interval.
- **A red flag does not wait (D27).** B: positive test and the left-sided pain. C: the discharge or the fever.
- **"AEM Now"** (Advanced Enlisted Medic, p. 11) is offered as a disposition. It is right for none of the three.
- **Sensitive content.** She stays in PT uniform and there is no pelvic, genital or breast exam. The I-3 assault question is asked in plain,
  private words and her answer is no; the coaching gives the I-3 rule for a yes (p. 106).
- **Both sick-call tasks, same day** (Sam: leave no question open in Instruction, grade the order in Evaluation, improve what can be
  improved). Instruction now says why each step matters, what is still to do and what the finding means. Evaluation results show the
  learner's own order beside the correct one. Skin task grading, IDs and saved records did not change.
- **Pages I-1 to I-6 (pp. 102-111) join the ADTMC pop-up**, on the same basis as the J pages (D28).
- **Questions for Sam (2026-12-22). All settled: 3 and 5 by D33, the rest by D34 (7 only in part):**
  1. A: ibuprofen given without first asking about asthma, stomach bleeding and aspirin reactions = NO-GO (M2), like allergies
     (contraindications come before any medicine, p. 14 note 5; ibuprofen's own, p. 183).
  2. "Belly checked" means all four areas. No source in hand sets that number.
  3. A sent higher than self-care stays NO-GO (M3), although p. 12 lets anyone send a patient higher; the coaching says so. **Settled by D33: noted.**
  4. A recheck done after she is returned to duty still counts (D24). Changing it would change the skin task too.
  5. A self-care patient is reviewed with the supervising NCO (pp. 11-12, D25). P. 14 note 4 says the supervising provider is consulted
     before any Soldier leaves. Both sick-call tasks grade the NCO review. **Settled by D33: the NCO.**
  6. Wording of the assault question: the I-3 red flag is sexual assault; the approved line says "an assault".
  7. `NEED SOURCE`: who tells B she is pregnant and who else is notified; reporting options after a sexual assault.

## D30 — 081-68W-0167 Employ Telemedicine: three patients and grading (2026-12-22; Sam, approved the design)
Design: `docs/superpowers/specs/2026-12-22-tele-0167-design.md`. Sources: TE&O 081-68W-0167 (27 Feb 2026); JTS CPG ID 94 (19 Sep 2023);
for the advice, JTS CPG ID 91 (pp. 33, 38, 40, 44), JTS CPG ID 83 (pp. 5, 9-10, 12, 17), MEDCOM Pam 40-7-21 (pp. 132, 189, 221) and TCCC Guidelines
01 May 2026 section 12. Same rules as D24-D27 unless listed here.
- **Three patients**: A, routine rash, secure message with photos. B, urgent leg wound with a flight in 3 hours, phone, Primary down.
  C, emergent infected leg wound with sepsis, phone now, Primary and Alternate down. One Evaluation GO on any of them checks off the ICT (D22).
- **Six measures, each miss in one of them only** (one exception: no consult at all, question 4 below). The grading table is in the design. Lines tried out of order, or not checked before use =
  NO-GO (M2). Wrong way of reaching them = NO-GO (M3).
- **A question never asked or a finding never checked** is reported in the script as "I have not checked this". That is correct for M4; the
  miss itself fails M1 (two exceptions: allergies, which fail M5 when a medicine is given and are otherwise noted; and the where-and-what-day question,
  only noted for A and B). Reporting something never checked = NO-GO (M4). The script is judged by what had been checked when it was sent, and the
  answer to the consultant by what had been checked when it was given; checking afterwards changes neither.
- **A priority already set is locked once the consult starts**, because the consultant's own words give it away. One first set after the
  consult is still NO-GO (M1).
- **The advice counts as received once the consultant has given it.** A consult broken off after that fails M4 only, if the advice is then
  carried out.
- **Name, ID number or our location** in the script, the opening or the photos = NO-GO (M4). **Changed by D34:** a name or ID spoken on a secure call is noted.
- **Every patient has a working secure line**, so following the PACE plan never leads to the conflict between the TE&O (only secure systems) and CPG 94 p. 8 (do not
  delay a consult over an unsecured line). The coaching gives the CPG rule for a day when only an open line is left.
  Skipping a working secure line and using the open radio = NO-GO (M2).
- **Simulated, not doctrine**: patients, readings, the unit PACE card, the consultants and their report-back times, the 4-hour reply.
  Nothing is sent or dialled, and the real consult line's number appears only on the guideline's own pages.
- **Treatment for the septic patient (C) does not wait for the call** (JTS CPG 91 p. 40; CPG 83 pp. 5, 17). His fluid does not wait for the allergy
  question either; his antibiotic and acetaminophen do.
- **Details sent ahead by message, then a call = correct** in Evaluation (CPG 94 p. 7). Instruction says so too, but asks for the call. A message with no call = NO-GO (M3) for B and C. A name, ID or grid that
  went out in the message counts even if it is taken off the script later.
- **Treating again after a recheck starts that recheck over**, and the screen says so. The later one counts. A dressing does not start it over.
- **Noted, never NO-GO:** A or B not asked where he is and what day it is (required for C); exam, vital signs or the allergy question of A or B
  done only after the consult (for C nothing is noted: with sepsis the call comes first, CPG 83 p. 5); B's wound dressed before it is irrigated; C
  given a tablet before anyone checks how awake he is.
- **Antibiotics follow the consultant's source, not TCCC.** Moxifloxacin (B, penicillin allergy) and ertapenem (C, backup) come from JTS CPG 91.
  TCCC 01 May 2026 section 12 no longer lists either; the coaching says so (`README.md` §6, row 44).
- **B's surgeon never names the penicillin allergy**, because only the medic could have reported it.
- **Anything given before the call is read to the consultant automatically** (CPG 83 p. 12). It is not graded.
- **"View JTS guideline"** opens CPG 94's own pages (pp. 6, 7, 8, 17, 18, 19, 21), unedited, in both modes, on the same basis as D28. Page 9 is cited
  but not shown: its example photo has a person's handwritten name, phone number and e-mail address.
- **Questions for Sam. All settled by D34; 1, 8 and 9 changed something:**
  1. Showing pages of the JTS guideline in the simulation, including its phone numbers and e-mail address. The document carries no
     distribution statement or copyright notice; `sources.md` lists it as public. The build publishes
     the page images even while the task is not live. **Settled by D34: they may be published.**
  2. Noted, never NO-GO: wrong specialty, no call-back number or "this is a real patient", a clock time instead of how long ago, a vague
     question, asking the consult line for an aircraft in the script or opening, a poor photo, trying video, gloves, priority set before the
     vital signs, and a medicine given to A or B before the call when it matches the advice (cleaning or covering a wound early is not noted). Choosing the consult line to send the aircraft on the
     evacuation screen is NO-GO (M5).
  3. Leaving C to make the call = NO-GO (M4). CPG 94 p. 7 says never leave a casualty who may get worse.
  4. No consult made fails M4 and also M5, because there is no advice to carry out.
  5. C gets better only if the fluid was given; without it he is worse on the recheck.
  6. All three patients are male, and photos are offered for A only.
  7. An honest "I have not checked this" passes M4 (above). If the exam or vital signs are then done after the consult, that is noted for A and
     B, not a NO-GO, and nothing is noted for C.
  8. A name or ID number on a secure line is NO-GO (M4). The medic trainer's review recommends noting it instead: CPG 94 p. 9 sets the age-and-sex
     limit for open lines, and on a secure call the consultant may need the name. The grid, and the open radio, would stay NO-GO. **Settled by D34: noted when spoken on a secure call, NO-GO in a message.**
  9. Moxifloxacin tablets given to C, or acetaminophen to B, = NO-GO (M5) because neither was advised. CPG 91 p. 40 lists moxifloxacin as the
     minimum for sepsis when nothing better is on hand (so does CPG 83 p. 8). C's kit has ertapenem, which is better. **Settled by D34: acetaminophen is noted, moxifloxacin stays NO-GO.**
  10. A's full second set of vital signs right after the cream is required (as D24). His real follow-up is photos in 1 week.
  11. Trying another line after one connects = NO-GO (M2). Starting the note before the advice is carried out = NO-GO (M6).
  12. Which antibiotics to teach: the ones here (JTS CPG 91) or the ones TCCC now lists (`README.md` §6, row 44).
  13. Rules added after the design was approved, from the reviews: the priority lock; the script and the answer judged by what had been checked at
      the time; C's treatment not waiting for the call, nor his fluid for the allergy question; message, then call; the recheck that starts over; treatment given before the
      call being read to the consultant; and the noted items above.
  14. Fluid for sepsis: 30 mL/kg as fast as it will run (JTS CPG 91), coached as the most to give without more advice (`README.md` §6, row 45).
- `NEED SOURCE`: TEXTDERM, which the TE&O lists as a reference; whether to teach leaving B's wound open (JTS CPG ID 62 is now on file, not yet used).

## D31 — 081-68W-0168 Treat Dental Emergencies: three patients and grading (2026-12-22; plan put to Sam, who replied "build the next ICT in the same manner as the previous")
Design: `docs/superpowers/specs/2026-12-22-dental-0168-design.md`. Sources: TE&O 081-68W-0168 (27 Feb 2026); JTS dental emergencies CPG (V1, 17 Nov
2026; pp. 3, 10-12, 19, 55, 64-66, 82-83, 107-108, 147); MEDCOM Pam 40-7-21 (pp. 12-14, 87, 162-163, 181, 183); TCCC Guidelines 01 May 2026 section 4; JTS CPG ID 63
(pp. 4, 10, 21); JTS CPG ID 91 (p. 39); FM 4-02.19 1-38 and ATP 4-02.19 3-10; older Navy manuals read on a
third-party site: Dental Technician, Volume 1, ch. 6, Hospital Corpsman 1 & C (10670-C) and Hospital Corpsman (14295) p. 4-55. Same rules as D24-D27 unless listed here.
- **Three patients**, all male, all sitting up: A, lost filling, no infection. B, infected wisdom tooth with swelling and fever. C, hit in the face, bleeding, with a
  broken jaw and a knocked-out tooth. One Evaluation GO on any of them checks off the ICT (D22).
- **Six measures, each miss in one of them only.** The grading table is in the design. The TE&O sheet has an N/A column: B and C pass measure 4 with no
  filling, and placing one = NO-GO (M4).
- **Life threats first.** Medicine, a filling or the tooth handled before the four airway checks (and, for C, before his bleeding is controlled) = NO-GO (M1).
- **B and C may be evacuated as soon as the danger is found** (D27). They leave with a medic, because the TE&O calls for constant airway monitoring.
- **A knocked-out tooth never goes back in the socket** (TE&O WARNING), even though a dentist may do it. Doing it once counts, whatever is chosen after.
- **The local protocol is simulated.** The TE&O says "IAW local protocols" and names no doses, so the app shows a simulated aid-station dental card, each
  line with its source, beside the ADTMC's own dental pages (L-2, pp. 162-163).
- **Simulated, not doctrine**: patients, readings, the dental card, and C getting worse if his bleeding is not controlled.
- **Questions for Sam, all settled by D33 (2026-12-23):**
  1. The filling steps come from older Navy manuals on a third-party site and are labelled so. Only clean, dry and fill, in that order, can be a NO-GO
     (M4). Does your unit have its own steps?
  2. Amoxicillin 500 mg every 8 hours for 3 to 7 days for B (dental CPG p. 66). JTS CPG 91 p. 39 lists Pen-VK or Augmentin instead.
  3. Pain doses are the ADTMC's (2 tablets every 6 hours), not the dental CPG's higher ones.
  4. Ibuprofen or an antibiotic given to C is noted, not a NO-GO. Acetaminophen by mouth is taught for C once the bleeding is controlled. No source in hand
     says whether to keep him from swallowing anything before surgery.
  5. B and C sent without a medic = NO-GO (M5).
  6. A not rechecked, or not told when to come back = noted. The come-back advice is the builder's wording: no source in hand gives it for a filling. B or C not rechecked = NO-GO (M1).
  7. All three patients are male.
  8. Two more ADTMC pages (162-163) are shown, on the same basis as D28. Merging publishes them, live or not. **Settled by D33: they may be published.**
  9. A goes to a routine dental visit. No current source gives his speed (an older Navy manual says the next work day): ADTMC L-2 (p. 163) sends any issue it does not list to a dentist or an AEM now, and
     the dental CPG does not cover it. So sending A now is noted, not a NO-GO. Return to duty with no dental visit, or keeping him overnight = NO-GO (M5). Deciding before he is treated is still a NO-GO, whatever is chosen.
  10. A sent to dental without a review by the supervising NCO or provider = NO-GO (M5), like D25: ADTMC p. 12 says the consult is required.
  11. C not asked whether he passed out = noted. The medic trainer recommends a NO-GO (M2).
  12. Liver, kidneys and heavy drinking not asked before acetaminophen (ADTMC p. 181) = noted. The same miss before ibuprofen is a NO-GO.
  13. B laid flat = noted. The medic trainer recommends a NO-GO (M1); no source in hand names lying flat with a dental infection.
  14. C is told not to bite down hard on the gauze, because of his jaw. That is the builder's inference, not a source's words.
- `NEED SOURCE`: a current military source for placing a temporary filling; how soon a lost filling must be seen; eating and drinking before jaw surgery; antibiotics for a broken jaw.

## D32 — 081-68W-0239 Gastrointestinal Complaint: three patients and grading (2026-12-23; Sam asked to "build the next ICT in the same manner as the previous". Sam then delegated the open questions, D33. Sam has not played it yet)
Design: `docs/superpowers/specs/2026-12-23-gi-0239-design.md`. Sources: TE&O 081-68W-0239 (27 Feb 2026); MEDCOM Pam 40-7-21 (C-1 to C-7, pp. 51-64;
screening, pp. 11-14; loperamide, p. 211; bismuth, p. 213). Same rules as D24-D27 unless listed here.
- **Three patients**, all male, sick call with a provider on call: A, diarrhea in a cook (self-care). B, belly pain that could be appendicitis (hold
  treatment, Provider Now). C, vomiting with dehydration (IV fluids, Provider Now). One Evaluation GO on any of them checks off the ICT (D22).
- **Four measures, each miss in one of them only.** The grading table is in the design.
- **The belly exam is done, not just asked about**: he lies back, and the medic looks, listens, presses four areas and bumps the table. The order is not graded.
- **B and C may be sent for the provider as soon as a danger sign is found, and treated or held once the protocol is picked too** (D27). The exam still has to be finished.
- **No fluid, amount or rate is named.** The right directions are "from the provider or your SOP".
- **Simulated, not doctrine**: patients, readings, findings, and C getting worse without fluids.
- **Questions for Sam, all settled by D33 (2026-12-23):**
  1. The three patients themselves, and that all three are male.
  2. No patient has bleeding. It is asked about every time, and it is a danger sign in the TE&O, but nobody here has it. Should one?
  3. Leaving out the stethoscope, the bump or any of the four areas = NO-GO (M1). For C, so is not looking for swelling (C-1 chart).
  4. C not given IV fluids = NO-GO (M2). IV fluids for B = noted. IV fluids for A = NO-GO (M2).
  5. C goes to the provider, not the AEM. The C-1 chart says AEM for fluid loss, but an abnormal vital sign is always Provider Now (Pam p. 14, note 10).
  6. The TE&O says recheck every 5 or 15 minutes "based on presentation". For B and C either passes. For A, 15 is taught and 5 is noted.
  7. A cannot handle food until 48 hours after the diarrhea stops (C-2 chart). The C-2 text says only until it stops.
  8. Fourteen more ADTMC pages (C-1 to C-7, pp. 51-64) are shown, on the same basis as D28. Merging publishes them, live or not. **Settled by D33: they may be published.**
  9. The C-7 pages list ranitidine. The FDA asked for all of it to be taken off the market on 1 April 2020, and approved a reformulated tablet on 24 November
     2025. A line above the pages says both. The pages are not changed.
  10. In Evaluation, B or C can be held or treated and fully rechecked before the provider is told, with nothing noted. The TE&O WARNING says "immediately", but its
      steps put the recheck before the disposition. The medic trainer recommends a note, not a NO-GO.
  11. A sent to the AEM or the provider = NO-GO (M3). The medic trainer recommends noted: Pam p. 8 lets a medic send higher without approval, and p. 12 says it is
      better to over-refer. Same question as D29 number 3.
  12. The fever question not asked = NO-GO (M1), even with a normal temperature taken. The medic trainer recommends noted. The skin and gynecological tasks do the same, so one answer covers all.
  13. A leaves after a review by the supervising NCO (Pam pp. 11-12). Page 14, note 4 says the supervising provider. Same question as D29 number 5.
  14. A given no bismuth = NO-GO (M2). The C-2 text says it "may be given".
- `NEED SOURCE`: which IV fluid and how much for dehydration at sick call; the order of a sick-call belly exam; eating and drinking before belly surgery;
  which patients are rechecked every 5 minutes.

## D33 — Rulings on the dental and gastrointestinal questions (2026-12-23; Sam delegated these calls: "You decide the answers for those questions")
Covers the questions listed in D31 and D32. The rule used: a miss is a NO-GO only where the task sheet or the medic's own pamphlet requires the step. Where a source
says "should", or sources disagree, it is noted. Sam still plays both tasks before either goes live, and nothing here sets `verified`.
**Changed**
- **A self-care patient sent higher is noted, never NO-GO** (D32 question 11; also settles D29 question 3). Pam 40-7-21 p. 8, para 15b: a screener may send a patient to an
  equal or higher level without approval; p. 12: better to over-refer. Applies to Patient A of 0239 and 0165; 0168 already worked this way. Evacuating without telling
  a provider stays NO-GO. The live skin task (0125) follows in D34.
- **Acetaminophen given without asking about liver, kidneys and heavy drinking = NO-GO (M3)** (D31 question 12). Pam p. 14 note 5 puts contraindications before any medicine,
  and p. 181 lists them. Ibuprofen already worked this way.
- **The note may name anything that was really given.** A wrong treatment fails its own measure only. Fixed in 0239, 0165 and the live skin task 0125 (no other skin grading changes).
**Kept as built, 081-68W-0168 (D31)**
- 1, filling steps from the older Navy manuals, labelled so; only clean, dry and fill can be a NO-GO. 2, amoxicillin (the dental CPG is newer and about this problem).
  3, the ADTMC pain doses. 4, ibuprofen or an antibiotic for the broken jaw is noted. 5, B or C sent without a medic = NO-GO (TE&O DANGER: constant airway monitoring).
  6, A not rechecked = noted. 7, all three are male. 9, sending A now = noted. 10, no review = NO-GO (Pam p. 12). 14, the "do not bite down hard" advice stays, as our own inference.
- 11, C not asked whether he passed out = noted. The TE&O does not ask for it, and Pam p. 87 says "should". 13, B laid flat = noted: no source in hand names it.
**Kept as built, 081-68W-0239 (D32)**
- 1, the three patients, all male. 2, no bleeding patient: every patient is asked about blood, and not asking is a NO-GO. 3, the whole belly exam is required. 4, the IV fluid
  rules. 5, C to the provider. 6, 5 or 15 minutes. 7, 48 hours, the stricter of the two pages. 9, the ranitidine line. 14, no bismuth for A = NO-GO (TE&O 2a).
- 10, provider told after the recheck: nothing is noted, because the TE&O's own steps run in that order (2d, then 3). The coaching and the results text still say to tell the provider right away.
- 12, the fever question stays required, the same rule as the approved skin task. The C-2 text (p. 53) and the C-3 red flags (p. 56) both name fever.
- 13, the supervising NCO reviews A (D25; also settles D29 question 5).
**Publishing pages**
- **ADTMC pages 162-163 (D31 question 8) and 51-64 (D32 question 8) may be published**, on the same basis as D28: public, no distribution statement found, and para 16 (p. 8) allows
  local reproduction. The JTS guideline pages in 0167 are settled by D34.

## D34 — Rulings on the gynecological and telemedicine questions, and the skin task (2026-12-23; Sam delegated these calls: "Yes, decide those too and make the skin task match")
Covers the questions still open in D29 and all of D30. Same rule as D33. Sam still plays both tasks before either goes live, and nothing here sets `verified`.
**Changed**
- **Skin task 0125: a self-care patient sent to the provider is noted, never NO-GO** (`DERM_SENT_HIGHER`), as in 0165, 0168 and 0239 (Pam p. 8 para 15b, p. 12). Evacuating
  without telling a provider stays NO-GO. The live site keeps the old grading until this merges.
- **A name or ID number spoken on a secure call is noted, never NO-GO** (`TELE_NAME`; D30 question 8). JTS CPG 94 p. 18: do not write it on a script you will send, "just be prepared to
  give this information during the call"; p. 12: the consultant charts the visit when the medic can give two identifiers. **Written in a message, or spoken on the open radio, it stays
  NO-GO (M4)** (pp. 9, 18; TE&O 4c), and so does the grid, always. The answer choices with a name now also give age and sex, so a name is the only thing wrong with them.
- **Acetaminophen given to A or B on top of the advice is noted, never NO-GO** (`TELE_EXTRA_ACET`; D30 question 9): the advice was still carried out, and it is within a medic's
  scope. The allergy question is still required first. Any other medicine that was not advised stays NO-GO (M5), including moxifloxacin for C: he has ertapenem, which is
  the better choice (JTS CPG 91 p. 40), and shock is a reason not to give medicine by mouth (TCCC 2026 section 12c).
**Kept as built, 081-68W-0165 (D29)**
- 1, ibuprofen given without its safety question = NO-GO (Pam p. 14 note 5, p. 183). 2, the whole belly is checked, as in 0239; four areas is our way of dividing it, not a sourced number.
  4, a recheck after she is returned to duty still counts (D24, approved by Sam). 6, the approved assault question stays: it is plain, it covers sexual assault, and the
  coaching names the red flag in full.
- 7, partly sourced: the medic reports the positive test to the provider, who follows up on the result and any notification (Pam p. 14 note 7). The coaching now says so. Who tells
  her is not stated in any source in hand, so the task does not say. Reporting options after a sexual assault: still `NEED SOURCE`, and not taught.
**Kept as built, 081-68W-0167 (D30)**
- 2, the noted-only list. 3, leaving C to make the call = NO-GO ("never", CPG 94 p. 7). 4, no consult fails M4 and M5: neither was done. 5, C improves only if fluid was given.
  6, all male, photos for A only. 7, an honest "I have not checked this" passes M4. 10, A's second set of vital signs (TE&O 5c). 13, the rules added after design approval.
- 11, going on to another line after one connects = NO-GO (CPG 94 p. 17: each lower line is for when the one above fails). A note started before the advice is carried out = NO-GO, as in
  the other sick-call tasks.
- 12, the antibiotics stay as the consultant orders them. TCCC 2026 section 12 is for open combat wounds and gives nothing for a penicillin allergy or for sepsis; JTS CPG 91 covers both
  (p. 38, "as directed by medical control"; p. 40). The coaching keeps naming the difference.
- 14, 30 mL/kg as fast as it will run (JTS CPG 91, the newer guideline), coached as the most to give without more advice.
- TEXTDERM and leaving B's wound open: not taught.
**Publishing pages**
- **The seven JTS CPG 94 pages (6, 7, 8, 17, 18, 19, 21) may be published** (D30 question 1), unedited, on the same basis as D28: public on the Joint Trauma System's and CENTCOM's own sites, no
  distribution statement or copyright notice found. The phone numbers and e-mail address on them belong to the consult service, not to a person. Page 9 stays out: it shows a real
  person's handwritten details.
- With this, no question blocks merging. What is left is Sam playing 0165, 0167, 0168 and 0239.

## D35 — 081-68W-0165, 0167, 0168 and 0239 go live (2026-12-23; Sam, approved directly: "Approve everything and send it" to the live site)
- **All four are switched on** (`LIVE`, `src/catalog.js`) beside the skin task (0125). Sam had been told that they were off until he had played and approved them, and that the
  local preview had them ready to play. This closes the "Sam plays it first" condition in D32, D33 and D34.
- **Nothing in the tasks changed**: patients, grading and wording are as settled in D29 to D34. `TASK.verified` stays `false` on all five: it records clinical SME sign-off (D10),
  which this is not.
- Every other task stays off (D23).

## D36 — Practice lanes in two parts; Instructor page removed (2026-12-23; Sam, approved directly)
- **Practice lanes will have two parts:** a **trauma lane**, a combat casualty assessment built from the trauma grade sheet (DA 7742), and **medical lanes** that follow the
  medical grade sheet (DA 7741). D1, D2, D12 and D14 still apply. Sam and the builder work the design out together; nothing is built yet.
- **The Instructor page is deleted.** It listed packages, tolerances and question banks. The in-run instructor/debug panel of the hands-on tasks is separate and stays.
- **Later:** the confidence question before and after a run, for the sick-call tasks.

## D37 — Practice lanes page: layout and content (2026-12-24; Sam, approved the mockup)
- **One job:** choose between two cards, **Trauma lane** (DA 7742, 30 min) and **Medical lanes** (DA 7741, 15 min). Set-up, patient choice and grading details belong to the pages behind them.
- **The Quick lane form is removed.** Lanes already run stay in the account and still open for review.
- **Order on the page:** a two-line intro (a task practices one skill; a lane gives you one patient, from first contact to handoff, with the clock running), the two cards, one quiet
  training-aid line in place of the yellow box, "How a lane works" in three steps, then "New to VITAL?" for a medic with no lanes yet or "Recent lanes" (last three, with a link to all) for one who has.
- **Each card:** photo, the situation in one sentence, time limit, grade sheet, one Open button and the sections worked through. The whole card opens the lane. No scores or progress on the cards.
  Both cards change layout at the same width, so the buttons always line up. On a phone they stack, trauma first.
- **Photos are real training photos from DVIDS** (public domain, copies kept on our own site): trauma 9964480 (Cpl. Jesus Menchaca, 24 Sep 2026), medical 9827604 (Staff Sgt. Emily Held, 21 Jul 2026).
  About carries the photographer credits and the non-endorsement notice. Never a real casualty or a real patient visit (9827604 is captioned a sick call exercise). Name tapes are blurred.
- **Two promises the lanes must keep:** the clock starts only when the medic presses Begin, and every run ends in a practice GO or NO-GO that shows each missed step and why it matters.
- **Nothing ships early:** this page and both kinds of lane go live together. Until then the old page stays up.

## D38 — Trauma lane 1: scenario, look and rulings (2026-12-24; Sam set the scenario and delegated the open calls: "Your decisions all the way through")
Draft: `content/trauma-lane-01.md`. Nothing here sets `verified`. Sam still plays the finished lane and approves it before it goes live. **Approved to go live by D44.**
**Sam decided directly**
- **Scenario:** trench warfare in large-scale combat. One Soldier, two gunshot wounds to the torso, minor wounds found on the head-to-toe exam. Breathing gets faster at each check, the seals are
  burped, then the needle. Current doctrine replaces outdated grade-sheet steps.
- **Realism:** as close to the real thing as we can make it, in movement, actions and surroundings. Physical skills are performed by hand, in the style of the first tourniquet task.
- **View:** through the medic's own eyes, moving from spot to spot (not free roaming).
- **No tourniquet in this scenario.** The medic still checks for limb bleeding. The tourniquet gets a main role in the next one.
- **The Soldier's gear is built by us** on the existing patient model, not bought.
**Delegated rulings**
- **The Soldier in the test pictures is good enough to build on.** Speed comes first: the scene must run smoothly on an ordinary laptop before movement or more scenery is added.
- **Either chest seal may be burped.** The review teaches both. NEED SOURCE: TCCC and Module 8 speak of one seal.
- **Line 4 accepts "None" or whole blood**, because he is not in shock. The review explains why blood may still be needed. In shock, D2 applies and "None" is wrong.
- **The 3 minute needle limit (Module 8) is graded in this lane.** It starts at the medic's first completed check that shows a sign of tension, not at fast breathing from an open wound, and is never shown on screen (D17). Adds to D14 for lanes.
  Missing it is a NO-GO under 12a, and so is reaching the shock stage, or handing off once tension has started, without finding it. Going on to circulation first breaks 12c.
- **The 7 minute limit (12a) stops at the radial pulse check made after the chest is treated** (both wounds sealed; 9f(2)). The early shock check does not stop it. It pauses from the first sign of tension until the needle is out, and
  tension is judged on its own 3 minutes. Narrows D1 for 12a. A back wound still open at 7 minutes fails 12a.
- **Early warming is never marked out of order**, the same rule as early antibiotics (D16).
- **The breathing trend and vital signs in the draft are adopted as design values** ([SDV]/[MA]). State values match the chest task (D21) except "Early change";
  the times are the lane's own. Never shown as doctrine.
- **Allergies are asked before TXA**, not at 9j (CMC trauma assessment: before any medication).
- **A needle with no sign found is an error.** A needle for fast breathing while a second wound is still open is noted, not failed.

## D39 — Trauma lane 1: casualty response and scoring rulings (2026-12-24; delegated by Sam, see D38)
Settles the open points in `content/trauma-lane-01-physiology.md` (A1 to A18) and `content/trauma-lane-01-scoring.md` (G1 to G15). All are VITAL rules or design values, never shown as doctrine.
- **What fails a run (G1).** Only the sheet's critical criteria, 12a to 12h, and three harmful errors: IV fluid, a needle with no sign of tension, and a needle in the right side or medial to the nipple line (G13; a right side needle is only noted if a left one gave no relief and a later check still shows a sign, TCCC §5a(4)(2)). Other missed steps do not
  change the result, but the result line always says how many there were, for example "Practice GO, 9 steps missed". Stricter single tasks (D17 L2(a)) are unchanged.
- **The 85% line and rating bands are not used in this lane.** TC 8-800 2-49 and 2-51 set them for Table scenarios; this is practice. The review says so in one line. Replaces the
  85% pass line in the README section 8 row 1 lane entry for trauma-01.
- **12c needs the whole sequence.** A blood sweep never started or an airway check never done is a 12c NO-GO, so skipping never beats doing it late.
- **Care starts when he is set down in the dugout, or at the first hands-on care if that comes sooner** (A1). Nothing worsens before that.
- **One needle clock and one pause of the 7 minutes per run.** A second needle is not timed (B5, G7). NEED SOURCE for a second-needle time.
- **The needle clock stops when the needle reaches the hub.** The chest task stops it when the needle is out; that task is unchanged and is reviewed before it returns.
- **Speech counts as a reason, not as the clock.** Short phrases or fewer clear the "no sign found" error (TCCC §5a(1)) but do not start the 3 minutes (B2, G14).
- **Handoff is not offered until 3 minutes after tension starts** (G11), which is 8 minutes after sealing if the seals stay on. A check in those 3 minutes always shows it. The lane
  then jumps ahead to dark and the litter team. Both seals must be working at handoff, or 12a is NO-GO.
- **After a needle that hissed, either site works.** Only a needle with no hiss rules out its own site (TCCC §5a(3)(2), §5a(4)(1), §5a(5)(1)).
- **A real sign always excuses a needle.** If the latest result of any check is a TCCC §5a(1) finding, a needle is noted at most, even with a wound still open.
- **A lane saves only `lane.` events.** No `run.completed`, so badges, minutes, attempt lists and exports never count it as a task.
- **If step 8b is skipped, the clocks start at first touch** (G9).
- **No blood pressure number**, because the aid bag has no cuff (A18). The values stay in the model but are never shown.
- **Everything else in A1 to A18 and G1 to G15 is adopted as written.**
- **Known fault in the chest task:** in `src/ict/ci/model.js` a second burp cancels the first pause. Fix before 081-000-0037 returns; not copied here.

## D40 — Trauma lane 1: choices made while building it (2026-12-24; delegated by Sam, see D38)
How the simulator stands in for the real skill. None is doctrine; Sam reviews them by playing the finished lane.
- **Line in the near arm.** The saline lock goes in at the inside of his left elbow, above the forearm cut. The IO needle goes in the right shin.
- **Slow push.** Holding a push for 10 seconds or more counts as slow [SIM]. The real push takes about 1 minute (M10 step 23; TCCC §11b); the lane shortens it so the medic is not left waiting, and the review says so.
- **Needle.** Within 25 degrees of straight counts as straight [SIM], the same as the needle skill. The medic can feel for the ribs first; nobody makes them. The buttons offer two right and two wrong places on each side. The medic trainer's review asked for 15 degrees; no source gives a number, so both the needle skill and the lane stay at 25 until Sam decides (NEED SOURCE). **Settled by D43: 25 degrees.**
- **Movement and feeling are one check** for each hand and foot. The exam is done over the uniform where it covers him, and the review says that is not how it is done for real. Chest and back are reported as they are at that moment: sealed, open, or wet with blood under his clothes [SDV].
- **The blanket, heat pad and shirt open by themselves** for work under them and close again after. The back plate comes out the first time he is rolled or sat up.
- **The handoff report is put together from what the medic did and found.** The medic chooses each part; the words are written for them. A wound that was never uncovered is not in the report, and the report says so.
- **The casualty card lists treatments he may not have had** (tourniquet, IV fluid, seals in other places), so it is not an answer key. It goes on his left upper sleeve (M23 step 16).
- **The medic says where the pressure dressing goes**, and picks the gauze or the seal without being told which comes first.
- **Watching his breathing without counting is not offered**, because it would show a rate nobody counted.
- **Not in the bag, so not offered:** esketamine and cephalexin.
- **Normal findings are said in words** ("Strong", "Normal"), because "nothing found" after a pulse check could be read as no pulse.
- **Other Soldiers are in the scene** [SDV]: one kneels at the corner with a second stacked behind, muzzle down; the leader kneels with the radio; two lift the litter. Faces are covered. They are
  part of the picture only: nothing they do is graded, and nothing in the run waits for them.
- **No step depends on sound.** Anything the medic must hear is also shown in words or in the picture; the rest (distant shells, wind, a drone) is background.
- **The armor stays off** once it is opened. The lane does not ask the medic to put it back on; the review adds what TCCC §7b wants.

## D41 — Trauma lane 1: Instruction and Evaluation (2026-12-25; Sam asked for the two modes and chose the look question by question, then delegated the rest: "Use your recommendations for everything moving forward")
Status: built, **waiting for Sam's sign-off after playing it**. Nothing goes live before then (D37 stands). **Approved to go live by D44.**
- **The lane has two modes, like the ICTs.** Instruction coaches the medic through nine stages. Evaluation is the lane as D37 to D40 describe it: same casualty, rules, scoring and records.
- **For Instruction only, this replaces** "the clock starts at Begin" and "every run ends in a practice GO or NO-GO" (D37), and "nobody tells the medic what comes next" (D38).
- **Instruction is not timed or graded.** Mistakes are stopped before they happen, explained, and done again. Nothing is counted. The 7 and 30 minute limits are named in Instruction because they are on the grade sheet; the 3 minute needle limit still is not (D38).
- **Coaching.** Hands-on steps are told and shown (a ring and an arrow; Show me plays the movement once). Real decisions are asked as questions. The reason and its source come after the step is right.
- **His body waits in Instruction.** His condition holds still while the medic reads, and moves ahead only at the two film cuts in stage 6 [SIM].
- **A medic who does what Instruction teaches misses no step in Evaluation.** `tests/trauma_coach_ui.py` scores the coached run by Evaluation's rules, leaving out the codes that only measure time.
- **Saved record:** one new synced event, `lane.coached`, for each finished stage (`session, lane, kind, v, stage, finished`). A medic can start Instruction again at any stage reached.
- **"What you practice" on the start page lists the four parts of the lane** (2026-12-25; Sam asked for the TCCC phases and approved the wording): Care under fire, Tactical field care, Detailed physical exam, Tactical evacuation care, each with one line on what the medic does.
  Names match DA 7742 steps 8 to 11, the Practice lanes card and the review. The exam is a part of the grade sheet, not a TCCC phase. The nine Instruction stages keep their names and numbers.
- **Evaluation's controls changed, not its rules:** press any part of him to see what can be done there, or use the six menus, which now start closed.
- **For Sam to decide:** (1) heat and wrap come in the last stage here, though TCCC §7a says early; the coach says so in stage 2. (2) Urgent Surgical for line 3 is the lane's own category; no source in hand names one for this casualty (NEED SOURCE). **Both settled by D43.**

## D42 — Medical lane 1: sick call after hours (2026-12-25; Sam asked for it "from start to finish", following the same principles as the trauma lane; choices delegated as in D38 and D41)
Status: built, **waiting for Sam's sign-off after playing it**. Nothing goes live before then; both kinds of lane go live together (D37). **Approved to go live by D44.** Content: `content/medical-lane-01.md`, `-physiology.md`, `-scoring.md`.
- **The patient.** A Soldier walks into the aid station after hours with an itchy rash and asks for Benadryl. It is a severe allergic reaction to a bee sting. The trap is to treat it as simple hives. Picked because it uses every line of DA 7741 and every treatment is inside the medic's scope with a source in hand.
- **Same frame as trauma lane 1** (D37 to D41): one start page, Instruction with a coach, Evaluation with the clock, one review, the same `lane.*` events with `kind: 'medical'`. The two lanes now share one player, screen and coach (`src/lane/`).
- **What fails a run:** only the sheet's critical criteria, 11a to 11h. Every other miss is counted and explained. The 85% line and rating bands are not used (D39).
- **Not one of the 32 stand-alone tasks.** It is an original practice scenario, like trauma lane 1 (D10, D38).
- **How 11e, 11f, 11g and 11h are read here.** 11e: his breathing never checked at all, neither counted nor listened to; listening without a count is a missed step, not critical. 11f: epinephrine never given in the outer thigh, or given after he is already in shock. 11g: two or more history or exam steps before airway, breathing (a count, or listening to his chest) and circulation (a pulse, or his skin) were checked and epinephrine and oxygen were on board. 11h: sending him away, having him stand or walk, an injector into a hand, foot, buttock or neck, or diphenhydramine by mouth before any injector. The label names hands, feet, fingers, toes, buttocks and veins; the neck is our own reading of "not into a vein".
- **Second dose at 5 minutes, by design.** He is better after the first dose, not well. The label (3/2026) allows a second from 5 minutes; ADTMC p. 216 says 10. The label is newer and more specific, but D0 gives a label no rank, so this is Sam's to confirm. Three injectors are on the tray. A third correct dose is noted, never counted: the label wants a provider there for more than two.
- **The injector is the 3/2026 one:** twist the cap off, hold 3 seconds, rub 10 seconds. The coach and the review say that older EpiPens pull straight off and other brands are held longer: read yours first. It is drawn without a name or logo, but its colors resemble an EpiPen.
- **Allergies are asked before any medicine** (D25). Epinephrine given without asking is counted, never critical.
- **IV line and diphenhydramine after epinephrine are counted** as protocol lines (ADTMC D-1, pp. 202 and 216), on the provider's word. Diphenhydramine is not asked for once he is in shock. The 10 minute push is shortened to 10 seconds [SIM], and the lane says so.
- **The sting is on his right forearm; the IV goes in the left.** No source in hand covers a line in a stung arm. The snakebite guideline uses a limb that was not bitten (JTS CPG 81 p. 16), so the lane shows a clean arm.
- **Going flat only because he was put on the litter** does not count as treating for shock (7g). The medic has to lay him down.
- **Blanket, stinger, cold pack and albuterol are noted, never counted.**
- **Clocks:** 5 minutes to call the ambulance and 15 minutes to handoff are counted; only never calling within 15 minutes is critical (11a). The ambulance comes 6 minutes after the call [SDV]. At 20 minutes the on-call provider walks in, takes over, and the run ends there and is scored as it stands.
- **He gets worse without epinephrine:** shock at 8 minutes, confused at 12 [MA]. After the right dose he improves; nothing wrong ever helps him. He does not stop breathing and does not die in this lane.
- **Instruction holds his condition still while the medic reads** and moves ahead at two film cuts: five minutes after the shot, and three minutes after the second one [SIM].
- **Voices** [SDV]: his friend, the ambulance desk, the on-call provider and the crew. The desk and the provider never say whether the call was right.
- **ADTMC pages K-7 and D-1 are cited, not shown.** Showing them would publish two more pages (D28).
- **Filling the mask's bag before it goes on him** is our own teaching choice; no source in hand says it (NEED SOURCE).
- **For Sam to decide:** (1) second dose at 5 or 10 minutes. New evidence: JTS CPG 81 (Snakebite, 26 Apr 2026) p. 11 repeats epinephrine every 5 minutes for a severe reaction to antivenom. (2) How much IV fluid in shock: ADTMC says keep-open rate. The same CPG page gives 10 to 20 mL/kg (1 to 2 liters) after the first dose. Both are written for antivenom reactions, not stings, so the lane does not use the amount unless you say so. (3) Raising his legs is not asked for; no Army source in hand. (4) Flat, or leaning back if he cannot breathe lying down: the TE&O says supine "unless contraindicated" and does not say what counts. (5) The 8 minute mark for shock is our timing. **All five settled by D43.**

## D43 — Rulings on the open practice lane questions (2026-12-27; Sam, answered one by one)
Settles the open points in D40, D41 and D42. It is not sign-off on the lanes: Sam still plays both first, and nothing here sets `verified`. **Going live was approved later the same day (D44).**
- **Medical lane, second dose:** 5 minutes, as built (Label 3/2026; ADTMC p. 216 says 10, and every 5 to 15 in its extra information).
- **Medical lane, IV fluid in shock:** the keep-open rate, as built (ADTMC D-1). A faster line is never an error. The 1 to 2 liters in JTS CPG 81 p. 11 is for antivenom reactions and is not taught.
- **Medical lane, raising his legs:** left out, as built. ADTMC F-1 (p. 77) raises the legs for fainting only.
- **Medical lane, position:** flat on his back stays right for him. **New:** the coach and every review also say that a patient who cannot breathe lying down may lean back
  (TE&O 0003 2e(4), "unless contraindicated"; the leaning back is from the UK guideline). Nothing is graded on it.
- **Medical lane, shock without epinephrine:** 8 minutes, as built [MA].
- **Trauma lane and needle skill:** within 25 degrees of straight counts, as built [SIM]. The needle skill's guided Instructional mode stays at 35. Sources say 90 degrees and give no tolerance.
- **Trauma lane, keeping him warm:** stays in the last stage of Instruction, in grade sheet order (11a). The coach still says in stage 2 that TCCC §7a wants it early.
- **Trauma lane, line 3:** Urgent Surgical, as built. Fieldcraft II p. 91 defines the category: surgery far forward to save life, limb or eyesight, within 1 hour. It does not name this
  casualty, so putting him in it is Sam's ruling.

## D44 — Both practice lanes go live (2026-12-27; Sam, asked directly)
- Sam: "Put that live and ensure the trauma and medical lanes are live too." This is the go-live approval that D37, D41 and D42 were waiting for.
- **What goes live, together (D37):** the Practice lanes page, trauma lane 1 and medical lane 1, each with Instruction and Evaluation. Their steps, scoring, timers, words and saved records are as in D38 to D43. None of that was changed for the launch.
- **One fix made for the launch:** if the graphics chip resets during a lane, the lane closes, says so, and saves an Evaluation as left early. Before, the clock ran on behind a dead picture and could end in a NO-GO.
- **Approval to go live is not a clinical sign-off.** Nothing in either lane is marked `verified: true`.
- **The Quick lane form is off the site** (D37). Lanes run before stay in the account and still open for review.
- **The switch:** `VITAL_LANES` is now on unless it is set to 0. `VITAL_LANES=0` builds the older page for its own tests, into `dist-test/`, and is never deployed.

## D45 — "Doctrine based" comes off the task pages; vital signs are not green (2026-12-31; Sam, asked directly)
- Sam: "Fix anything you can. Remove the doctrine based verbiage from the task pages if that's where it's at."
- **No "Doctrine based" label anywhere in the app** (changes D28). It printed on every live task without checking anything, while all five are still `verified: false`.
  Each task page keeps its own References list. The rest of D28 stands: nothing in the app says a task was reviewed or verified by anyone. No `verified` flag changed.
- **A vital sign that was taken is never green**, whatever its value: it looked like a pass even with a fever. A first reading is plain text with a gray check; a recheck
  is outlined in gray. Green elsewhere (GO, a finished step, a right answer, a phone line that is up) is unchanged. So are the readings, normal ranges and scoring.
- **Overdue has its own tag** (outline and a warning triangle). It no longer shares NO-GO's red tag and X: one is a passed date, the other a failed test. When a task becomes overdue is unchanged.

## Open
- Fieldcraft Part 2 (*Fieldcraft I*, incl. Ch. 20 Shock) is unpublished; 0231 runs on TCCC 2026 +
  CMC Modules 10–11.
