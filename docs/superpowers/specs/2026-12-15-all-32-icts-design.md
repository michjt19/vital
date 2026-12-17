# All 32 SL1 ICTs, then DA 7742 / DA 7741 lanes — design (short)

Approved by Sam 2026-12-15 (approach B, case-based sick-call format).

## Intent
Every 68W can launch and practice each of the 32 SL1 ICTs (ICTL 68W, 08 Apr 2026) on its own (D12), then
rehearse full trauma lanes scored on DA 7742 and medical lanes scored on DA 7741, built from those ICT
scenarios. Training aid only; supplements hands-on.

## Goals / non-goals / anti-goals
- Goals: 32 standalone ICT scenarios in the catalog, each scored against its own ICTL performance measures
  (D5, D12) with steps from the governing source (D0); then 7742 trauma lanes, then 7741 medical lanes.
- Non-goals: SL2–SL4 tasks (D4); copying CMSD Table IV scenarios (D10); certification of any kind.
- Anti-goals: invented steps, doses, timers or thresholds (`NEED SOURCE` instead); reproduced licensed text;
  shipping anything without Sam's sign-off; a lane that replaces a standalone ICT.

## Constraints
CLAUDE.md non-negotiables (offline single file, no new runtime libs, stable ids, append-only records),
decisions D0–D16, role pipeline in `.claude/agents/README.md`, ~1 GB free RAM (tests in small batches).

## Approaches
- A. Strictly one ICT end-to-end before the next starts. Simple, but stalls at every Sam review.
- **B. Overlapping pipeline (chosen).** While Sam reviews ICT N, roles draft N+1; approved ICTs are
  engineered in parallel. One ICT per PR, each through the full pipeline.
- C. Draft all 32 first, then build. Rejected: one giant review, late feedback.

## Decided by Sam
- Sick-call (ADTMC) ICTs use a **case-based format**, not full 3D: history as dialogue, exam findings
  revealed only after the matching exam action (D11), protocol / treatment / disposition / documentation
  selected or typed.
- Order: whatever is best (delegated).

## Build order (Claude's call, delegated)
1. 0238 IO rebuild → 0125 → 0037 → 0049 (packs exist; 0049 needs CMC M11/M13 checklists).
2. Other trauma ICTs: 0120, 0122, 0127, 0231, 1025, 0040, 0044, 0003, 0108, 0118, 1653, 1020;
   0055 after TCCC Supplement A (Triage) is in hand.
3. Case-based format built with **0250** (every sick-call outline names 0250 as completed first), then
   0125-68W, 0165, 0167, 0168, 0239, 0240, 0245, 0246, 0248, 0249, 0251, 1059.
4. Non-casualty ICTs: 0005 field sanitation, 0283 patient transfer (0167 telemedicine sits in step 3).
5. Lanes: DA 7742 trauma (7 / 30 min limits, section 10 points 14 of 20), then DA 7741 medical (5 / 15 min).

## Per-ICT unit of work
doctrine-librarian source pack → 68w-master-trainer → scenario-author → casualty-physiology-modeler →
assessment-designer → compliance-reviewer + consistency-auditor (both PASS) → **Sam approves** →
sim-engineer → qa-verifier → PR, checks, merge.

## Left to the builder
Package file layout (follow `src/ict/io`), case-format engine design (engineering-only change, own PR),
catalog grouping (trauma / sick-call / other), test selection per ICT.
