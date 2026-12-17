# ICT build workflow

Agreed with Sam 2026-12-16. Read this and the top of `status.md` to resume; nothing else is needed to start.
Where this conflicts with `CLAUDE.md` or `decisions.md`, those win.

## Goal
1. All 32 SL1 ICTs live, as solid v1 scenarios.
2. Then DA 7742 trauma lanes, then DA 7741 medical lanes, built from the ICT packages (D12).
3. Then a refinement pass (variants, extra devices, visuals), ordered by Sam's and medics' feedback.

## Method
The engine does the generic work; an ICT is a small package of data, pure validators and a thin scene.

- **One ICT at a time, end to end, shipped as its own PR** before the next one starts.
- **Copy the closest working package** and rewrite it. Shipped patterns: `src/ict/io/` (0238), `src/ict/mh/` (0125),
  shared modules in `src/engine/`.
- **No engine edits for a single ICT.** Engine work only when a whole archetype needs it, done once.
- **One-paragraph plan plus a trace table** (measure -> step -> validator -> error code, critical?), then build. No new
  content, physiology or scoring draft documents. Where a draft exists in `content/`, use its primary case.
- **Logic before visuals.** `config.js`/steps first. Errors are for wrong region, tool, sequence or safety, not millimetres.
- **v1 contains:** one casualty, the ICTL measures and governing checklist steps, critical items, sourced timers, both
  modes, debrief/AAR, quiz (15-25 bank, 10 per attempt, mapped to steps). No seeded variants or alternate devices.
- **Sources:** task outlines and order of authority per `sources.md` and D0. Never invent steps, doses, thresholds or
  timers; no source = `NEED SOURCE`. Nothing `verified: true`.

## Cost and speed
- Main session and `sim-engineer` on Sonnet. Opus only for a clinical call the source doesn't settle, or after Sonnet
  fails twice. If an agent is cut off, resume it; don't start a new one.
- Per ICT: `bash ict-sim-engine/tests/check.sh` plus one short engine test (GO run, critical NO-GO run).
- Full Playwright regression once per wave, not per ICT (it is slow here: ~20 min per big file, ~1 GB free RAM, one
  browser test at a time). Exception: run the affected tests if shared engine code changed.
- One review before shipping: `compliance-reviewer` and `consistency-auditor`, once each, in parallel, changed files only.
- No QA agent unless a failure needs investigating.

## Waves
Tourniquet and needle decompression stay as Additional skills (D4); they are not folded into 0125 or 0037.

| Wave | ICTs, in order | Notes |
|---|---|---|
| 1 Procedural 3D | ~~081-000-0238~~ live, ~~081-000-0125~~ live, ~~0037~~ live, **0120 (next)**, 0122, 0127, 0044, 1025, 0003 | 0120 and 0122 local drafts must pass the licensing check before any of their text is pushed (public repo) |
| 2 Assessment and decisions | 0231, 0040, 1020, 0108, 0118, then 0049, 0055 | Build the assessment module once first (vitals/monitor, history, exam findings, decision panels). 0049 and 0055 wait on CMC M11/M13 checklists and TCCC Supplement A from Sam |
| 3 Sick call | 081-68W-0250 first, then 0239, 0240, 0245, 0249, 0248, 0251, 0125, 0165, 0168, 1059, 0246 | Scenario data on the wave 2 module. Gynecological, behavioral health, neuropsychiatric: history, decisions, safety, privacy, documentation; no explicit anatomy |
| 4 Workflow, then K9 | 081-68W-0167, 0005, 0283, then 081-000-1653 | K9 needs a canine model: ask Sam before sourcing or building one |
