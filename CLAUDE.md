# VITAL — project rules for Claude Code

## Non-negotiables

- **Online website, own files only**: the app is served as a website (decided by Sam, Dec 2026; it replaces the offline single-file rule). `npm run build` in `ict-sim-engine/engine/` produces `dist/ict_sim_engine.html`, which may load its own assets (3D models, textures) from the same site. No CDN links or third-party hosts.
- **No new runtime libraries**: devDependencies used only at build time are fine; nothing that ships at runtime beyond esbuild, three.js, and the embedded fonts.
- **No hidden behavior**: every validator, tolerance, timer, and step logic must be auditable in source. No silent fallbacks that change outcomes.
- **Stable IDs**: element `id`, `data-nav`, `data-act`, `data-launch`, `data-f`, `data-mos`, `data-k`, `data-v`, `data-text` attributes, event names, and stored-record formats never change without a migration.
- **Training-aid framing**: UI copy always says "training aid" / "supplements hands-on". Never claim clinical authority.
- **Training records live in the account**: every action syncs to the user's VITAL account. Backup download / restore was retired (Dec 2026); do not reintroduce a file-based record path without asking. Synced event formats stay append-only so older records always load.

## Doctrine, roles and approval

- **Ground truth:** `ict-sim-engine/engine/docs/doctrine-2026/decisions.md` (what was decided; never contradict it) and `sources.md` (governing sources, editions, order of authority). Scope is the 32 SL1 ICTs.
- **Every piece of work runs through its specialized role** in `.claude/agents/` following the pipeline in `.claude/agents/README.md`. Content passes `compliance-reviewer` and `consistency-auditor` before it goes to Sam.
- **Sam is the final approver** for all content and workflows. Nothing ships `verified: true`, and no decision changes, without Sam's sign-off.
- **Never invent** task numbers, steps, doses, thresholds, timers or dates; no source in hand means `NEED SOURCE`. Licensed sources (Deployed Medicine, Fieldcraft) are reference only: cite, never reproduce. `docs/doctrine-2026/sources-local/` is never committed.

## Report format

For each change: **Intent · Implementation (files changed) · Risks / edge cases · How to test · What must not break**

## Default theme

Default theme is Clinical (warm off-white, Inter fonts, Pulse V logo); see `ict-sim-engine/engine/docs/v2.6-clinical-theme.md`.

## Git workflow

- **One branch: `master`.** It is the only long-lived branch. Work locally on `master`.
- **Ship when finished:** once work is finalized and verified (build + relevant tests pass), commit it and ship it to the live site. Do not leave finished work uncommitted or unpushed.
- **How to ship:** `master` is protected (PR + 7 required checks, 0 approvals), so direct pushes are rejected. Commit on a temporary branch, push it, open a PR, wait for the checks (`gh pr checks <n> --watch`), then `gh pr merge <n> --merge --delete-branch`. Switch back to `master` and fast-forward to `origin/master`. Never leave the temporary branch around.
