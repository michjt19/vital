# VITAL — operations runbook

How the platform runs, how changes ship, and what to do when something breaks.
Product rules live in `CLAUDE.md`. What was decided lives in `ict-sim-engine/engine/docs/doctrine-2026/decisions.md`; what is shipped, in progress or waiting lives in `status.md` beside it.

## 1. What runs where

| Piece | Where | Notes |
|---|---|---|
| App | GitHub Pages, https://michjt19.github.io/vital/ | One HTML file plus its own `assets/` (3D models, reference pages), built from `ict-sim-engine/engine/`. Nothing loads from another host except the Supabase API. `index.html` redirects to `ict_sim_engine.html`. |
| Source | GitHub `michjt19/vital`, branch `master` | One long-lived branch. Feature branches are short and auto-delete on merge. |
| Backend | Supabase project `sebunpcvjeccozxsxgbq` ("VITAL Platform", us-east-2, **free plan**) | Auth, Postgres with RLS, one Edge Function, pg_cron. |
| Training record | Each device (`localStorage` `ictse.events.v1`) + Supabase `training_events` | Event log. Every action syncs to the signed-in account; anything recorded while the connection is down waits on the device and syncs later. There is no backup file. |

## 2. Shipping a change

1. Work locally on `master`, then commit on a short temporary branch. `master` takes changes only through a pull request (no approval needed, all 7 checks must pass).
2. Before pushing, run locally (from the repo root):
   - Unit tests and contract checks: `npm --prefix ict-sim-engine/engine test`
   - Build: `cd ict-sim-engine/engine; set -a; . ../../.env.local; set +a; node build.mjs`
   - Browser suites for the area you touched (Python + Playwright, need the build): `python ict-sim-engine/tests/<suite>.py`, e.g. `derm_ui`, `gyn_ui`, `tele_ui`, `dental_ui`, `gi_ui`, `roles_ui`, `lanes_ui`, `account_ui`, `confidence_ui`, `gamify_ui`, `issues_ui`, `validation_ui`, `landing_ui`, `about_ui`, `auth_route`, `auth_reset`. `pulled_ui.py` checks the real build; suites for tasks that are switched off need the all-tasks test build (`VITAL_ALL_TASKS=1`, written to `dist-test/`).
   - All of it in one go: `bash ict-sim-engine/tests/check.sh [suite.py ...]` builds, runs the checks, then runs the suites you name against the right build. The 3D walkthroughs are `run_eng.py` (slow).
3. Push the branch and open a pull request. GitHub Actions (`.github/workflows/deploy.yml`) runs unit tests, contract checks, a duplicate-migration check, the build, a smoke check, an own-files check (no external `<script>`/`<link>`) and a security-headers check. CodeQL, gitleaks, zizmor and dependency review run beside it.
4. Merge when all checks pass (`gh pr merge <n> --merge --delete-branch`). On `master` the same checks run again, then the site deploys to Pages. **Any failure stops the deploy**; the live site keeps the last good build. Only changes under `ict-sim-engine/`, `supabase/migrations/` or the workflow file itself redeploy the site.

`dist/` is not committed; CI builds it. Locally, the browser tests use your own build.

## 3. Database changes (migrations)

- Every schema change is a file in `supabase/migrations/` named `<version>_<name>.sql`.
- **The file's version must equal the version Supabase records** (`list_migrations` / `supabase migration list`). When a migration is applied through the Supabase MCP tool or dashboard, Supabase stamps it with the apply time: rename the file to that version right after applying.
- Never edit an applied migration; add a new one.
- Order when a change needs both: apply the migration first, then merge the app.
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
| Dependabot | Weekly (Python test tools: monthly) | Grouped update PRs for GitHub Actions and build tools; CI tests each. Review and merge by hand. three.js is never proposed: upgrade it deliberately. |

GitHub disables scheduled workflows in a repo with no commits for 60 days. If the repo goes quiet that long, re-enable "Supabase keepalive" under Actions.

## 6. Accepted advisor findings

| Finding | Why it stays |
|---|---|
| `admin_list_accounts`, `admin_review_account`, `admin_audit_log` are SECURITY DEFINER and callable by signed-in users | Intentional: each checks `private.is_admin()` first and refuses everyone else (42501). |
| `admin_reply_issue`, `answer_issue`, `read_issue_replies` are SECURITY DEFINER and callable by signed-in users | Intentional: the first refuses non-admins (42501); the other two act only on the caller's own reports. |
| `delete_my_account` is SECURITY DEFINER and callable by signed-in users | Intentional: it deletes only the caller's own account, and the app asks for a typed confirmation first. |
| Leaked password protection disabled | Requires the Supabase Pro plan. Turn it on (Auth → Passwords) if the project is upgraded. |
| Multiple permissive policies (admin `FOR ALL` + member `SELECT`) | Performance-only note; negligible at this data size. Revisit if tables reach ~100k rows. |
| "Unused" indexes on foreign-key columns | They cover foreign keys (removing them raises a different advisor) and the tables are new. |

## 7. Protections in place

- `master`: deletion, force-push and direct pushes blocked (ruleset "Protect master"): a pull request with all 7 checks passing is required, 0 approvals.
- Merged branches auto-delete.
- Deploy only after all CI checks pass.

## 8. When something breaks

| Symptom | Do this |
|---|---|
| Bad deploy | `git revert <commit>` on a branch, pull request, merge; CI redeploys the previous behavior. Or re-run an earlier successful "Test and deploy" run. |
| Sign-in / sync fails for everyone | Check the Supabase project status in the dashboard. If paused, Restore. Check the keepalive workflow's last run. |
| A user lost local data | Their record re-pulls from `training_events` on sign-in. Anything that never reached the account is gone. |
| Bad migration | Write a new migration that reverses it; apply; rename the file to the recorded version. |
| Data loss in Supabase | The free plan has no downloadable backups. Upgrading to Pro adds daily backups. Until then the only other copy is the log on each user's own device, which syncs up again when they sign in. |

## 9. Owner-only decisions (not automated)

- Resend account, sending domain and key → enables reminder emails. Before turning it on, add the reminder emails and Resend to About → Privacy.
- Supabase Pro upgrade → daily backups, leaked-password protection, no pausing. Before upgrading, change About → Privacy: connection logs are then kept 7 days instead of 1, and deleted accounts stay in the daily backups for up to 7 days.
- Supabase → Authentication → Audit Logs → "Write audit logs to the database" is off, checked 2026-12-29 (`auth.audit_log_entries` is empty). Keep it off: those rows hold emails and are not removed with an account, so About → Privacy would be wrong.
- Medic Table sheets and the source documents listed as missing in `sources.md` → official content.
