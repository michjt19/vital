# VITAL — project rules for Claude Code

## Non-negotiables

- **Offline single file**: `npm run build` in `ict-sim-engine/engine/` produces `dist/ict_sim_engine.html` — one file, no network calls, no CDN links, no external resources.
- **No new runtime libraries**: devDependencies used only at build time are fine; nothing that ships at runtime beyond esbuild, three.js, and the embedded fonts.
- **No hidden behavior**: every validator, tolerance, timer, and step logic must be auditable in source. No silent fallbacks that change outcomes.
- **Stable IDs**: element `id`, `data-nav`, `data-act`, `data-launch`, `data-f`, `data-mos`, `data-k`, `data-v`, `data-text` attributes, event names, and stored-record formats never change without a migration.
- **Training-aid framing**: UI copy always says "training aid" / "supplements hands-on". Never claim clinical authority.
- **Backup format**: the `ictse-backup` JSON format is append-only. Old backups must always restore without data loss.

## Report format

For each change: **Intent · Implementation (files changed) · Risks / edge cases · How to test · What must not break**

## Default theme

Default theme is Clinical (warm off-white, Inter fonts, Pulse V logo); see `ict-sim-engine/engine/docs/v2.6-clinical-theme.md`.
