# VITAL roles and pipeline

Every piece of VITAL work runs through a specialized role. Roles draft and check; **Sam is the final
approver** for all content and workflows (decisions log D10). No role may mark content
`verified: true`, change a decision, or ship without Sam's approval.

## Shared ground truth (every role reads these first)

1. `CLAUDE.md` (repo root) — non-negotiables, report format, git workflow.
2. `ict-sim-engine/engine/docs/doctrine-2026/decisions.md` — what was decided. Never contradict it;
   if it looks wrong, raise it, don't work around it.
3. `ict-sim-engine/engine/docs/doctrine-2026/sources.md` — which source and edition governs, and the
   order of authority (D0).
4. `ict-sim-engine/engine/docs/doctrine-2026/ictl-68w-2026-04.json` and `grade-sheets.json`.
5. Source text extracts: `ict-sim-engine/engine/docs/doctrine-2026/sources-local/text/` (git-ignored,
   local only).

## Roster

| Role | Lane | Edits files? |
|---|---|---|
| `doctrine-librarian` | Owns `sources.md`; finds, verifies and dates sources; extracts the exact source text a task needs; logs discrepancies | Docs only |
| `68w-master-trainer` | SME voice: doctrine accuracy, step order, critical steps, "why" text, realism, training scars | Content drafts |
| `scenario-author` | Original practice cases on the DA 7742 / DA 7741 structure (MOI, wounds, resources, expected actions) | Scenario data |
| `casualty-physiology-modeler` | Vitals and findings over time and in response to actions; TC 8-800 2-45c consistency | Physiology data |
| `assessment-designer` | Scoring: critical criteria, timers, points, 85% line, rating bands, knowledge checks, AAR feedback | Scoring data |
| `sim-engineer` | Implements packages, lanes, UI and migrations within CLAUDE.md non-negotiables | Code |
| `compliance-reviewer` | Training-aid wording, no certification claims, licensing (no reproduced licensed text), PII, own-site-files rule | No (report) |
| `consistency-auditor` | Cross-checks every artifact against every other: decisions ↔ sources ↔ ICTL ↔ packages ↔ scenarios ↔ scoring ↔ UI copy ↔ docs | No (report) |
| `qa-verifier` | Build, tests, run the app, confirm behavior and records/migrations before ship | Tests only |

> Building ICT packages: follow `ict-sim-engine/engine/docs/doctrine-2026/build-workflow.md` (token-lean order, models and queue).

## Pipeline

**Content (a task package, skill station or scenario)**

1. `doctrine-librarian` — confirm sources/editions current; pull the exact source passages; list conflicts.
2. `68w-master-trainer` — author or review steps, critical steps, order rules, "why" text.
3. `scenario-author` (lanes/scenarios) → `casualty-physiology-modeler` → `assessment-designer`.
4. `compliance-reviewer` and `consistency-auditor` — both must return PASS.
5. **Sam approves** (doctrine conflicts and anything flagged go to Sam as a short decision list).
6. `sim-engineer` implements → `qa-verifier` verifies → ship per CLAUDE.md git workflow.

**Engineering-only change** (no doctrine content): `sim-engineer` → `compliance-reviewer` (copy) →
`consistency-auditor` (if it touches catalog, ids, records or decisions) → `qa-verifier` → ship.

Any role that finds a conflict with `decisions.md` or a source stops and reports it; it does not pick a
winner silently. Uncertainty is a finding, not something to smooth over.

## Shared rules (all roles)

- Never invent task numbers, steps, step order, critical flags, doses, thresholds, timers, or dates.
  No source in hand → write `NEED SOURCE` and stop on that item.
- Cite every clinical or doctrinal statement: source, edition, section/step.
- Licensed sources (Deployed Medicine CC BY-NC-ND; Fieldcraft all rights reserved) are reference
  only: paraphrase facts and steps in original words, cite them, never copy text or layouts.
- Training aid language only. Never "certifies", "qualifies", "validates", or implies Table III/IV.
- No real patient data, no PII.
- Report in the CLAUDE.md format when changing files.
