# Source packs — index

Owned by `doctrine-librarian`. A source pack holds, for one ICT, the task identity (ICTL, verbatim
measures), the governing sources in D0 order with locators, a measure-to-source map with 3D-sim
observables (D11), critical errors, thresholds/timers with locators, conflicts, NEED SOURCE items and
the rulings applied. Packs are inputs to `68w-master-trainer` → `scenario-author` →
`casualty-physiology-modeler` → `assessment-designer` (`.claude/agents/README.md`).

Packs feed VITAL, a **training aid that supplements hands-on training**; nothing in a pack is a clinical
authority or a certification standard.

**SME check** (used in every pack) = review by the `68w-master-trainer` **AI role**, not a human sign-off.
Human SME review and Sam's approval are separate, later steps.

**Licensing.** Packs are committed. ICTL, task outlines, TC 8-800, DA 7742 and ATP 4-02.2 are distribution
unlimited and may be quoted. TCCC Guidelines and TCCC-CMC/CPP material (Deployed Medicine, CC BY-NC-ND) and
Fieldcraft (all rights reserved) are **cited by locator only**: packs keep the scored, sim-relevant facts
(numbers, endpoints, timers, critical steps) each with its card/checklist step locator, and point to the
card ID/date for the full sequence. No card or guideline step sequence is narrated, so a pack can never
stand in for the card. Verbatim extracts stay in git-ignored `sources-local/text/` (layout mode) and
`sources-local/text/table/` (table mode — keeps the checklist "C" column aligned with its step; use this
for critical-step attribution).

**Task numbers.** Always write the full number: `081-000-0125` (Treat Massive Hemorrhage) and
`081-68W-0125` (Treat a Patient With Dermatological Complaint) share the last four digits (D14).

## Phase 1 packs (D12 standalone ICT scenarios)

| Order | Pack | Exact ICTL title | Status (2026-12-15) |
|---|---|---|---|
| 1 | [081-000-0125](081-000-0125.md) | Treat Massive Hemorrhage | AI master-trainer review; pending human SME, compliance/consistency, Sam. D14 + D16 rulings applied |
| 2 | [081-000-0037](081-000-0037.md) | Treat a Patient With Chest Injury | AI master-trainer review; pending human SME, compliance/consistency, Sam. D14 + D16 rulings applied |
| 3 | [081-000-0238](081-000-0238.md) | Place an Intraosseous Device | AI master-trainer review; pending human SME, compliance/consistency, Sam. D14 + D16 rulings applied; includes gap list for the existing `src/ict/io` package |
| 4 | [081-000-0049](081-000-0049.md) | Perform Tactical Combat Casualty Care | AI master-trainer review; pending human SME, compliance/consistency, Sam. D14 + D16 rulings applied; includes DA 7742 → TCCC 2026 map |

All Phase 1 proposals (P-0125-1…6, P-0037-1…5, P-0238-1…7, P-0049-1…6) are ruled in D14/D16 (D16 also adds 0049-7…9). No open
decisions for Sam from these packs.

## Open NEED SOURCE items

| # | Item | Pack(s) | Where it likely lives |
|---|---|---|---|
| N-1 | Current CMC **EZ-IO (Humerus)** card as posted (Deployed Medicine mislink serves FAST1). Mirror copies (tccc.org.ua) are cross-check only, never cited (D14 0238-2) | 081-000-0238 | Deployed Medicine CMC/CPP Module 10 (signed-in browser); report mislink |
| ~~N-2~~ | ~~Device IFU~~ — **closed** (D14 0238-5: IFU-only content removed) | 081-000-0238 | — |
| N-3 | JTS CPG for prehospital hemorrhage ("JTS CPGs" in the 081-000-0125 standard) — candidate Damage Control Resuscitation 12 Jul 2019 | 081-000-0125 | jts.health.mil CPG index |
| N-4 | JTS Thoracic Injury CPG (26 Dec 2018 per index); also the NDC anatomic rationale | 081-000-0037 | jts.health.mil |
| N-5 | JTS CPG for IO access (none identified); IO-site rule for a tourniqueted / proximally injured limb (D16 0238-7 interim rule until found); dry-tap interpretation; tibia/sternal site rationale | 081-000-0238 | jts.health.mil; Deployed Medicine M10 |
| N-6 | iTClamp card (TCCC §3c) | 081-000-0125 (optional) | Deployed Medicine |
| N-7 | Module 11 skills assessment checklist; Module 13 checklist | 081-000-0049 | Deployed Medicine CMC Modules 11, 13 |
| N-8 | TCCC Supplement A — Triage | 081-000-0049 | Deployed Medicine / JTS TCCC page |
| ~~N-9~~ | ~~Fieldcraft locators~~ — **closed** (Part 3 has no chest-treatment content; Fieldcraft is rank 8 and is mapped per embedded ICT pack) | 081-000-0037, 081-000-0049 | — |
| N-10 | PDF check of every "C" (critical) attribution taken from text extracts | all | `sources-local/tccc-cmc-skill-sheets/*Checklist*.pdf` |

TC 8-800 locators: closed 2026-12-14 (text extracted to `sources-local/text/tc8-800-2026-12.txt`; every
locator used in the packs verified).

## Notes for the consistency-auditor (not decisions)
- Existing IO package (`src/ict/io`, working tree 2026-12-15): **resolved** — cites the CMC M10 Skill
  Instructions + checklist, coaches "1 cm above the surgical neck", flush step reference reads "aspirate,
  then flush" (reference text only). **Still open** — no identify-need phase, no spike/prep step, no site
  selection (D14 0238-1), no scored 3-minute timer (D14 0238-4), no discrete aspirate action, IFU-only needle
  selection (15/25/45 mm), unsourced "posteromedially" and infiltration coaching, SF 600 vs DD 1380. See the 081-000-0238 pack §3.
- Card-ID collisions: NDC card `TCCC-CMC-SC-29 30 MAY 2026` vs JETT card `TCCC-CMC-SC-29_15 MAY 2025`;
  M6 Wound Closure Device `TCCC-CMC-SC-26_15 MAY 2025` vs M15 Analgesic Medications `TCCC-CMC-SC-26 30 MAY
  2026`; CMC Module 8 chest seal card is footed `TCCC-CPP-SC-28`; CMC Module 23 checklist is CPP-labelled;
  DD 1380 instruction card `#TCCC-CMC-SC-66 30 MAY 2026` (used by 081-000-0037 / -0125) vs M7 Cric (Open
  Surgical) card, whose first page is footed `#TCCC-CMC-SC-66 09 AUG 2023` (later pages `SC-67 30 MAY 2026`).
  Cite cards by module + name + date (README §6 row 26, which now lists the SC-66 pair).
- `grade-sheets.json` override flags updated 2026-12-15 (9e, 9f, 10e(4)/10f(4), 11d).
- Discrepancies logged in `../README.md` §6 (#19 onward; Phase 1 overrides #35–#39).
