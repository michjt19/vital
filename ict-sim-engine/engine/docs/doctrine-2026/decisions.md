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

## Open
- Finger thoracostomy skill sheet (CPP Tier 4 collection) not yet retrieved.
- Fieldcraft Part 2 (*Fieldcraft I*, incl. Ch. 20 Shock) is unpublished; 0231 runs on TCCC 2026 +
  CMC Modules 10–11.
