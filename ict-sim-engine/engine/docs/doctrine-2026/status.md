# Status and follow-ups

Running list of what is shipped, in progress and waiting on Sam. Newest first.

## 2026-12-15: D4 cleanup + Phase 1 source packs shipped

### Shipped
- **D4 catalog cleanup.**
  - IO is ICT 081-000-0238 "Place an Intraosseous Device" (id `io-0238`).
  - Tourniquet and needle decompression are Additional skills (Non-ICTs) with no task numbers (`skill-tourniquet`, `skill-ncd`).
  - NPA, IV and pelvic binder are retired; old names still resolve.
  - Old ids (`io-0237`, `tq-tfc`, `nd-ncd`) are mapped when read; stored records are never rewritten.
- **Orientation** is first-run onboarding only. It is not on the Dashboard, Help or Records.
- **Simulation Guide** button in every scenario. It pauses the clock and physiology, and graded runs record the paused time in the AAR.
- **D4 addendum and D15 behaviour:**
  - ICT-only lanes and ICT-named badges.
  - The validation tracker lists all 32 SL1 ICTs.
  - Additional skills give a practice record with no expiry.
  - "Sustain by" follows the ICTL frequency (IO = 6 months).
  - ICTL title typos are shown corrected.
  - The unsourced NCD "secure hub" step is removed from scoring.
- **Citations:**
  - Tourniquet: TCCC 2026 wording only (side-by-side).
  - NCD: cites §5a.
  - IO: cites the CMC Module 10 Skill Instructions and checklist. The "1–2 cm", 24 h dwell and "5 mm line" claims (manufacturer instructions only) are removed.
- **Phase 1 source packs** (`packs/`) for 081-000-0125, 0037, 0238 and 0049. They are AI-reviewed (librarian, master-trainer, compliance, consistency) and **pending human SME (Sam)**.
- **Decisions** D12 to D16 (D14 to D16 delegated by Sam on 2026-12-14). New sources: CPP Module 8, K9TCCC 2023, WHEC Exertional Heat Illness CPG (Jun 2024), and a TC 8-800 text extract (local only).

### Verification
- Build is a single offline file (2.30 MB).
- All 15 unit test files and the contract checks pass.
- Every Playwright file passes, plus an independent runtime check (52/52).
- Two test files fail for harness reasons that predate D4. Neither is a product issue:
  - `tests/auth_route.mjs`: the Node `playwright` package is not installed. `auth_route.py` covers the same checks and passes.
  - `tests/bug_misc.py`: the script never signs in through the stub and has a stale `/home/claude/tests` path. It needs `login_stub` and a path fix.

### For Sam
1. **Review the D14, D15 and D16 rulings** in `decisions.md`. I made these calls under your delegation, so change any you disagree with.
2. **Report the Deployed Medicine mislink.** The CMC Module 10 "EZ-IO (Humerus)" link serves the FAST1 sternal card file. Report it from a signed-in browser.
3. **Human SME pass on the packs.** They say "pending human SME" until you review them.
4. **Licensing.** TCCC and Deployed Medicine material is CC BY-NC-ND. If VITAL is ever paid or commercial, get a licensing review first. That covers the app's step logic as well as the docs.

### Next (Phase 1 build, not started)
- **IO rebuild (081-000-0238)**, from the pack gap list. It is still missing:
  - an identify-need phase;
  - a spike/prep step;
  - site selection (D14 0238-1);
  - a scored 3-minute timer;
  - a separate aspirate action.

  It also still has manufacturer-only needle selection (15/25/45 mm), unsourced "posteromedially" and "remove, use another bone" coaching, and SF 600 where CMC says DD 1380.
- **New standalone scenarios:** 081-000-0125, then 081-000-0037, then 081-000-0049 (standalone first, then the DA 7742 lane).
- **Pipeline for each:** scenario-author, then casualty-physiology-modeler, then assessment-designer, then compliance and consistency, then Sam, then sim-engineer, then qa-verifier. One ICT per unit of work, tests in small batches (machine has about 1 GB free RAM).
- **Open NEED SOURCE items** are listed in `sources.md` under "Not yet in hand".
