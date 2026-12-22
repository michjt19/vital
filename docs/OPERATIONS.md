# VITAL — operations runbook

How the platform runs, how changes ship, and what to do when something breaks.
Product rules live in `CLAUDE.md`; the plan lives in `docs/superpowers/specs/2026-12-11-vital-platform-roadmap.md`.

## 1. What runs where

| Piece | Where | Notes |
|---|---|---|
| App | GitHub Pages, https://michjt19.github.io/vital/ | One offline HTML file built from `ict-sim-engine/engine/`. `index.html` redirects to `ict_sim_engine.html`. |
| Source | GitHub `michjt19/vital`, branch `master` | One long-lived branch. Feature branches are short and auto-delete on merge. |
| Backend | Supabase project `sebunpcvjeccozxsxgbq` ("VITAL Platform", us-east-2, **free plan**) | Auth, Postgres with RLS, one Edge Function, pg_cron. |
| Training record | Each device (`localStorage` `ictse.events.v1`) + Supabase `training_events` | Event log; the device works offline and syncs when signed in. Users can also export `ictse-backup` JSON. |

## 2. Shipping a change

1. Work on `master` for small changes, or a short branch + pull request for larger ones.
2. Before pushing, run locally (from the repo root):
   - Unit and contract tests: `for f in ict-sim-engine/tests/*_unit.mjs; do node $f || break; done; node ict-sim-engine/tests/auth_contract.mjs; node ict-sim-engine/tests/auth_dom.mjs`
   - Build: `cd ict-sim-engine/engine; set -a; . ../../.env.local; set +a; node build.mjs`
   - Browser suites for the area you touched (Python + Playwright, need the build): `python ict-sim-engine/tests/<suite>.py`, e.g. `roles_ui`, `lanes_ui`, `account_ui`, `confidence_ui`, `gamify_ui`, `leaderboard_ui`, `issues_ui`, `validation_ui`, `lanes_metrics_ui`, `auth_route`, `auth_reset`. The full 3D suite is `run_eng.py` (slow).
3. Push. GitHub Actions (`.github/workflows/deploy.yml`) runs unit tests, contract checks, a duplicate-migration check, the build, a smoke check and an offline check (no external `<script>`/`<link>`). On `master` it then deploys to Pages. **Any failure stops the deploy**; the live site keeps the last good build.
4. Pull requests get the same checks without deploying.

`dist/` is not committed; CI builds it. Locally, the browser tests use your own build.

## 3. Database changes (migrations)

- Every schema change is a file in `supabase/migrations/` named `<version>_<name>.sql`.
- **The file's version must equal the version Supabase records** (`list_migrations` / `supabase migration list`). When a migration is applied through the Supabase MCP tool or dashboard, Supabase stamps it with the apply time: rename the file to that version right after applying.
- Never edit an applied migration; add a new one.
- RLS on every table. Cross-table checks go through `SECURITY DEFINER` helpers in the `private` schema (not exposed by the API).
- After a change, run the advisors (security + performance) and record any finding you accept in §6.

## 4. Secrets and keys

| Secret | Where it lives | Used by |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | GitHub Actions secrets; local `.env.local` (git-ignored) | Build (baked into the app — public by design, RLS protects data); keepalive ping |
| `validation_reminders_cron_secret` | Supabase Vault | pg_cron → Edge Function header |
| `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_FROM` | Supabase Edge Function secrets | `validation-reminders` (email is inert until the Resend key and sender are set) |

Never commit a service-role key, database password or Resend key. Never print `.env.local`.

## 5. Scheduled jobs

| Job | Schedule (UTC) | What it does |
|---|---|---|
| pg_cron `validation-reminders-daily` | 13:00 daily | Calls the `validation-reminders` Edge Function (no email sent until Resend is configured). |
| GitHub Action `Supabase keepalive` | 11:17 daily | One anon health request so the free-plan project is never paused for inactivity. |
| Dependabot | Monthly | Grouped update PRs for GitHub Actions and build tools; CI tests each. Review and merge by hand. |

GitHub disables scheduled workflows in a repo with no commits for 60 days. If the repo goes quiet that long, re-enable "Supabase keepalive" under Actions.

## 6. Accepted advisor findings

| Finding | Why it stays |
|---|---|
| `admin_list_accounts`, `admin_review_account`, `admin_audit_log` are SECURITY DEFINER and callable by signed-in users | Intentional: each checks `private.is_admin()` first and refuses everyone else (42501). |
| Leaked password protection disabled | Requires the Supabase Pro plan. Turn it on (Auth → Passwords) if the project is upgraded. |
| Multiple permissive policies (admin `FOR ALL` + member `SELECT`) | Performance-only note; negligible at this data size. Revisit if tables reach ~100k rows. |
| "Unused" indexes on foreign-key columns | They cover foreign keys (removing them raises a different advisor) and the tables are new. |

## 7. Protections in place

- `master`: deletion and force-push blocked (ruleset "Protect master"). Normal pushes allowed.
- Merged branches auto-delete.
- Deploy only after all CI checks pass.

## 8. When something breaks

| Symptom | Do this |
|---|---|
| Bad deploy | `git revert <commit>` and push; CI redeploys the previous behavior. Or re-run an earlier successful "Test and deploy" run. |
| Sign-in / sync fails for everyone | Check the Supabase project status in the dashboard. If paused, Restore. Check the keepalive workflow's last run. |
| A user lost local data | Their record re-pulls from `training_events` on sign-in; otherwise restore their `ictse-backup` file in Settings. |
| Bad migration | Write a new migration that reverses it; apply; rename the file to the recorded version. |
| Data loss in Supabase | The free plan has no downloadable backups. Upgrading to Pro adds daily backups; until then device logs and `ictse-backup` files are the fallback. |

## 9. Owner-only decisions (not automated)

- Resend account, sending domain and key → enables reminder emails. Before turning it on, add the reminder emails and Resend to About → Privacy.
- Supabase Pro upgrade → daily backups, leaked-password protection, no pausing.
- Medic Table lane sheets and current ICT source documents → official content.
