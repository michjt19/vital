# ICT build workflow (token-lean)

Set by Sam 2026-12-16. Read this and the top of `status.md` to resume; nothing else is needed to start.

## Per ICT: v1 first, depth later
Set by Sam 2026-12-16. Build each ICT the way the original IO and NCD packages were built: one straight-line
scenario in about 600 lines. Depth is added after all 32 are live.

**v1 contains:** one casualty, one presentation, the ICTL measures and governing checklist steps in order, critical
items, sourced timers, Instructional + Evaluation, AAR, a short quiz.
**v1 leaves out:** seeded variants, alternate sites or devices, physiology beyond what a scored step needs, new
engine features. Note them in `status.md` as v2.

1. **One fresh session per batch** (queue below). End by updating `status.md`.
2. **One Sonnet `sim-engineer` builds the batch**, writing straight from the source pack / checklist into the
   package config. No separate content-draft, physiology-draft or scoring-draft documents. Where a draft already
   exists in `content/`, use its primary case only. Copy the closest shipped package; reuse `src/engine/`.
3. **Opus only** for a clinical call the source doesn't settle, or after Sonnet fails twice.
4. **Test light:** `bash ict-sim-engine/tests/check.sh` plus one short engine test per package: one GO run, one
   NO-GO run. No long Playwright loops while iterating, no QA agent unless something fails.
5. **One review before shipping:** `compliance-reviewer` and `consistency-auditor`, once each, in parallel, on the
   changed files: values match the source, nothing invented, no copied licensed wording.
6. Ship per CLAUDE.md. Nothing `verified: true`.

Not negotiable at any speed: sourced values only (`NEED SOURCE` otherwise), correct critical items, licensing.

## Queue
Batches share one session and one builder agent, so the code is learned once.

| Batch | ICTs | Format |
|---|---|---|
| done | 081-000-0238 IO | 3D, live |
| in progress | 081-000-0125 Massive Hemorrhage | 3D |
| 1 Chest | 081-000-0037, 081-000-0120 (0120 needs its wording fix before any push) | 3D |
| 2 Airway | 081-000-0122 (finish scoring draft, wording check before any push) | 3D |
| 3 Circulation | 081-000-0231, 081-000-1025 | 3D |
| 4 Injuries | 081-000-0040, 0044, 0127, 0003 | 3D, lean: findings and actions first |
| 5 Sick call | 081-68W-0250 first (builds the case template), then 0125, 0165, 0168, 0239, 0240, 0245, 0246, 0248, 0249, 0251, 1059 | Case-based, no 3D |
| 6 Non-clinical | 081-68W-0005, 0167, 0283 | Case-based, no 3D |
| 7 Complex | 081-000-0108, 0118, 1020, 1653 | Case-based where the measures allow |
| 8 TCCC + Triage | 081-000-0049, 081-000-0055 | Blocked: CMC M11/M13 checklists, TCCC Supplement A |
| 9 | DA 7742 trauma lanes, then DA 7741 medical lanes | Built from the ICT packages (D12) |
