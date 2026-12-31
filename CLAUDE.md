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

# VITAL Simulation Platform — Global Design System

## 1. Core Aesthetic & Guardrails
- **Visual Direction:** Utilitarian, authoritative military medical training & simulation software (68W Combat Medic domain). Match the clean, structured polish of Linear, Stripe, and modern defense/clinical interfaces.
- **Zero Custom Clipart:** NEVER generate or retain custom multi-colored inline `<svg>` illustrations, 3D-style medical icons, or decorative pastel thumbnail boxes anywhere in the app.
- **Zero Pastel Rainbows:** NEVER use saturated candy colors, neon highlights, or multi-hue gradients on cards, badges, or banners.
- **Iconography:** Exclusively use **Lucide** (`lucide-react`) icons with `strokeWidth={1.5}` inheriting `currentColor`.

## 2. Color Tokens & Surfaces
- **App Canvas:** Warm stone off-white (`#F5F4EF` / `stone-100`).
- **Primary Surfaces (Cards, Modals, Tables):** Crisp white (`#FFFFFF`) with `1px solid` borders (`border-stone-200/80`) and subtle elevation (`shadow-xs`).
- **Secondary / Recessed Surfaces:** `#FAF9F6` (`stone-50`) for table headers, filter bars, form inputs, and subtle row hover states.
- **Primary Ink:** Deep charcoal (`#18181B` / `stone-900`) for headings and primary values.
- **Secondary Ink:** Muted slate-stone (`#57534E` / `stone-600`) for descriptions, metadata labels, and subtitles.
- **Brand Accent:** Tactical muted gold/olive (`#9A8C46`) reserved strictly for active navigation indicators, progress rings, and subtle highlights.
- **Buttons:**
  - *Primary CTA:* Solid charcoal pill (`bg-stone-900 text-white hover:bg-stone-800 rounded-full`).
  - *Secondary / Ghost:* Crisp bordered white pill (`bg-white text-stone-800 border border-stone-300 hover:bg-stone-50 rounded-full`).
  - *Destructive:* Muted crimson (`bg-red-800 text-white hover:bg-red-900 rounded-full`).

## 3. Universal Semantic Status System
Every status indicator across the entire site (cards, tables, banners, modals, grade sheets, admin panels, and user lists) MUST use a single shared `<StatusBadge />` component:
- **Positive / Pass (`GO`, `Active`, `Complete`, `Passed`):** `bg-emerald-50 text-emerald-900 border border-emerald-200`
- **Negative / Fail (`NO-GO`, `Failed`, `Overdue`, `Error`):** `bg-red-50 text-red-900 border border-red-200`
- **Warning (`Due soon`, `In progress`, `Needs review`):** `bg-amber-50 text-amber-900 border border-amber-200`
- **Neutral (`Not started`, `Pending`, `Draft`, `Archived`):** `bg-stone-100 text-stone-600 border border-stone-200`

## 4. Typography & Data Precision
- **Headings:** Geometric sans-serif (`Inter` / `Geist`), tight tracking (`tracking-tight`), dark charcoal (`text-stone-900`).
- **Monospace Data:** Always render task numbers (`081-68W-XXXX`), DA forms (`DA 7741`), user/learner IDs, scores, percentages, dates, and timers in `font-mono tabular-nums`.

## 5. How This Applies to VITAL
- **Plain HTML, not React or Tailwind:** VITAL uses neither, and "No new runtime libraries" still holds. Read the component and class names above as descriptions of the look, and build it with ordinary HTML and CSS.
- **Icons:** copy Lucide's own SVG paths into the source and keep its license notice. Do not install `lucide-react`.
- **Status badges:** `<StatusBadge />` means one shared badge function. Build on `homeTag()` in `src/main.js` instead of adding another.
- **Colors:** the hex codes above win over the Tailwind names beside them and over the older light-theme colors in `v2.6-clinical-theme.md`. Where only a Tailwind name is given, use Tailwind's published value.
- **Pictures:** the clipart rule covers the task pictures on the Home and Task catalog cards. The 3D patients and scenes inside tasks and practice lanes stay.
- **Dark theme:** stays as it is until Sam decides otherwise. The colors above are for the light theme.
