# VITAL — Security Audit (Phase 1)

**Date:** 2026-12-12 · **Scope:** repo `master` @ `c175dbb`, live Supabase project `sebunpcvjeccozxsxgbq` (read-only catalog queries + advisors), GitHub Pages host, CI workflows.
**Method:** source review of `ict-sim-engine/engine/src`, `template.html`, `build.mjs`, all 19 migrations, the Edge Function, `.github/`; regex secret scan of all 70 commits (`git log --all -p`); live `pg_policies` / `pg_class` / grants / SECURITY DEFINER dump; Supabase security advisors; public `/auth/v1/settings`; `npm audit`; `openssl s_client` chain checks; scan of the built `dist/ict_sim_engine.html`.
**Status:** Phase 1 audit (no changes) followed by Phase 2 fixes on branch `security-hardening` (not pushed). Each finding's outcome is in the **Status** column of §3; the Phase 2 summary is §7. Migrations are written and dry-run tested but **not applied** to the live project.

---

## 1. Executive summary

VITAL is in better shape than a typical early-stage app. **No secrets were found** in the working tree or in git history: no `service_role` key, no `sb_secret_` key, no JWT. The only key in history is the `sb_publishable_` key, which is expected in a client. **RLS is enabled on all 13 `public` tables**, and every SECURITY DEFINER function pins `search_path` and is not executable by `anon`. Role checks run server-side through `private.*` helpers. `user_metadata` is never used for authorization. The UI renders almost all dynamic data through `esc()`. The app ships as one offline file with no CDN, `eval` or `new Function`.

The real risks are about **identity and record integrity**, not data leakage:

1. **Email confirmation is OFF in production** (`mailer_autoconfirm: true`, live). Anyone can register as any address and type any name or rank. That unverified identity can self-join any section, show up on a trainer's roster, and request a trainer role. The admin approves on a self-typed name alone.
2. **Instructor debug overrides leak into later graded runs.** A tolerance change made in the "D" debug panel mutates the shared task package for the rest of the session. A later evaluation run then records **GO with `overrides: 0`**. That result syncs to trainer dashboards, the leaderboard and unit metrics.
3. **Server-side training records are fully user-controlled.** Owners can UPDATE and DELETE their events, choose `ts`, and post unlimited, unbounded payloads. Any user can also inject `plan.built` events into *any* section's leadership metrics.
4. **No defense in depth in the browser:** no CSP, no referrer policy, no clickjacking guard. The Supabase session lives in `localStorage`, so a single future XSS means account takeover.
5. **CI supply chain:** actions are pinned to mutable tags. There's no CodeQL, dependency review or secret scanning, and npm/Python dependencies aren't fully pinned.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 2 |
| Medium | 12 |
| Low | 15 |
| Info | 3 |

**Nothing needs rotating.** No leaked secret was found (see §4 B).

---

## 2. Stack verification (vs. the brief)

| Brief says | Actual | Note |
|---|---|---|
| Vanilla ES modules + Three.js r170, esbuild → one HTML (~2.3 MB) | ✔ three `0.170.0`, esbuild `0.28.2`, output 2.41 MB | |
| Supabase email/password + `profiles` | **Much more:** `profiles`, `training_events`, `org_units`, `user_roles`, `role_requests`, `training_plans`, `plan_tasks`, `plan_attendees`, `section_settings`, `issue_reports`, `content_flags`, `validation_entries`, `training_lanes`; RPCs `section_leaderboard`, `unit_metrics`, `save_training_plan`, `review_role_request`, `set_my_section`; Edge Function `validation-reminders`; pg_cron + pg_net | Roles (soldier/trainer/leadership/admin), unit/section scoping, cloud sync and email reminders are **already built**, not just planned. Audit covers them as live. |
| Training records only in localStorage | localStorage **and** `public.training_events` (sync, `src/sync.js`) | Server copy feeds trainer, leadership and leaderboard views. |
| Password reset missing | **Implemented** (`src/auth.js:89-102`, `src/recovery.js`, `main.js:1170-1190`) | Reviewed in B. |
| xAPI import | **Export only** (`store.js:59-69`); there is no xAPI import | Backup restore is the only import. |
| Planned: PWA | Not present | Design guidance in H. |

---

## 3. Findings

Columns: ID · Sev · OWASP Top 10:2025 category · Location · Issue · Fix · Status. Location line numbers refer to the Phase 1 snapshot (`c175dbb`).
OWASP 2025: A01 Broken Access Control · A02 Security Misconfiguration · A03 Software Supply Chain Failures · A04 Cryptographic Failures · A05 Injection · A06 Insecure Design · A07 Authentication Failures · A08 Software or Data Integrity Failures · A09 Security Logging & Alerting Failures · A10 Mishandling of Exceptional Conditions.

| ID | Sev | OWASP | Location | Issue | Fix | Status (Phase 2) |
|---|---|---|---|---|---|---|
| VITAL-01 | **High** | A07 | Live Auth config (`/auth/v1/settings` → `mailer_autoconfirm: true`); `supabase/migrations/20261207000002_confirm_existing_users.sql:1-4` | Email confirmation is disabled. Any address can be registered without owning it. Combined with self-typed name, rank and unit (`auth.js:12-26`), self-join to any section (VITAL-03) and role requests reviewed on that self-typed name (VITAL-04), a fake identity can sit on a real trainer's roster or obtain a trainer role and read real Soldiers' records. Sign-up also reveals which emails already exist (VITAL-09). | Configure custom SMTP first: the built-in mailer is rate-limited and is not meant for production. Then turn **Confirm email** ON. Handle "check your email" in the sign-up UI (session is null until confirmed). See MANUAL_STEPS §1. | **Fixed, differently (owner decision)** — every new account is *pending* until an admin approves it in-app (Admin → Account requests); RLS refuses pending accounts all data. `20261213071121_account_approval.sql`, commit 27fccc9. Email confirmation + SMTP **Deferred** (owner: no email work now). Live after the migrations are applied (MANUAL_STEPS §3). |
| VITAL-02 | **High** | A08 / A06 | `src/engine/runner.js:350` (writes `m.tol[k] = v` into the shared `pkg.MODES` object; increments `S.overrides` only `if (S)`); `runner.js:76` (new run resets `overrides: 0`); `runner.js:138`, `:413` (GO = `overrides === 0`) | The client-side-only "D" debug panel (`runner.js:291`) changes tolerances on the **module-level task package**. The change persists for the page session, and a fresh run starts with `overrides: 0`. If edited between runs (`S` null), nothing is counted at all. A later evaluation run can record GO under loosened tolerances, and that GO syncs to trainer dashboards, the leaderboard and unit metrics. This breaks the project's "no silent fallbacks that change outcomes" rule. | Keep overrides per run: clone `MODES[mode].tol` into `S.tol` at run start and edit only that copy. Record `overrides` and `tolOverride` on the run. Block tolerance edits when no run is active. Add a regression test. | **Fixed** — 576876d; test `eng_tol_override.py`. |
| VITAL-03 | Med | A01 | Policy `user_roles."soldier joins own section"` (`20261212075930_roles_org.sql:78-79`, tightened `20261212085546_phase2_review_fixes.sql:15-18`); `set_my_section` (`…085546:3-12`) | Any signed-in (and, per VITAL-01, unverified) user can join **any** section with no approval. Effects: (a) they appear as a Soldier on that section's trainer roster with any name; (b) they can read that section's lanes and settings; (c) once they opt in, they can read the "First L." leaderboard of a section they don't belong to. | Add a membership-approval step: `status pending → active` approved by a section trainer or admin. Alternatively, use trainer-issued join codes. Count only `active` rows in `private.unit_member_ids()`, `section_leaderboard`, `unit_metrics` and the lane/settings policies. Migration in Phase 2. **Needs your decision (see §6).** | **Removed 2026-12-13** — the feature this finding covers no longer exists (§8); Soldiers no longer join sections. Superseded: previously Deferred (D-a). |
| VITAL-04 | Med | A07 / A01 | `src/auth.js:119-126` (`listPendingRequests` joins only `profiles`); `main.js:794-795` | The admin approves trainer and leadership requests from a **self-typed** name, rank and unit. There's no verified email or account age to check. | Add a SECURITY DEFINER RPC `admin_pending_requests()` (admin-only, `search_path=''`). It returns the request plus `auth.users.email`, `email_confirmed_at` and `created_at`. Show these in the admin queue and refuse approval when `email_confirmed_at` is null. | **Removed 2026-12-13** — the feature this finding covers no longer exists (§8); role requests are gone; the account queue (`admin_list_accounts`, sign-in email shown) remains. Previously Fixed. |
| VITAL-05 | Med | A08 / A06 | Policy `training_events."users own events"` FOR ALL TO public (`20261212052043_training_events.sql:59-60`, `20261212091825…:11`); columns `ts`, `payload` client-supplied (`auth.js:69-73`, `sync.js:47`) | Owners can UPDATE and DELETE their own server events, backdate or forward-date `ts`, and insert unlimited rows of any size. There's no length or byte cap on `payload`, `client_uuid`, `ict_id` or `event_type`, and no allowed-type list. Trainer views (`auth.js:134-149`), `section_leaderboard` and `unit_metrics` treat these rows as fact. On the free plan, a single user can also exhaust the database storage quota. | Make events append-only: insert-only policy `TO authenticated`, no UPDATE/DELETE grant (the client never updates or deletes, see `auth.js`). Add `created_at` server time and use it, not the client `ts`, for "this month" logic. Add CHECKs: `pg_column_size(payload) <= 8192`, `event_type` in an allow-list, length caps, `ts` within ±1 day of `created_at` (offline queue allowance: see H). Add a per-user daily insert cap through a trigger. Provide a user-initiated "delete my server data" RPC for privacy. | **Fixed (code)** — live after you apply the migrations (MANUAL_STEPS §3). `20261213071601_events_integrity.sql`; client pre-filter `sendable()`. **Deferred:** self-service "delete my server data" RPC (privacy notice says ask the admin). |
| VITAL-06 | Med | A01 / A08 | `public.unit_metrics` CTE `pl` (`20261213021758_unit_metrics.sql:68-72`) | `plan.built` events are counted for any section whose id appears in `payload.unit`, **from any user**. Unit ids are readable by every signed-in user (`org_units` `USING (true)`). Any account can therefore inflate or deflate another unit's "plans · median build" leadership metric. | Count only events whose `user_id` held the `trainer` role for that `unit` (join `user_roles`), or move plan timing into `training_plans` (a server column set by `save_training_plan`). | **Removed 2026-12-13** — the feature this finding covers no longer exists (§8); `unit_metrics` and the `plan.built` producer are dropped. Previously Fixed. |
| VITAL-07 | Med | A02 | `ict-sim-engine/engine/template.html:4-8` (no CSP or referrer meta); `build.mjs:56-62` | No Content-Security-Policy, no `referrer` policy. The Supabase session (access + refresh token) sits in `localStorage`, so any future XSS is full account takeover. CSP is the main browser-side containment. | Generate a meta CSP at build time with `sha256` hashes of the inline `<script>`: `script-src 'sha256-…'`, `connect-src https://<ref>.supabase.co wss://<ref>.supabase.co`, `img-src 'self' data: blob:`, `font-src data:`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `upgrade-insecure-requests`. `style-src` needs `'unsafe-inline'` (see §5). Add `<meta name="referrer" content="strict-origin-when-cross-origin">`. Add a CSP-violation test. Design in §5. | **Fixed** — 4a3c18f; build-time hash CSP + referrer meta; tests `csp_check.mjs`, `csp_ui.py` (zero violations across all views and a 3D run; injected inline script blocked). |
| VITAL-08 | Med | A02 / A06 | `main.js:1025-1043` (`FRAMED` fallbacks deliberately support being framed); no frame guard | Meta CSP cannot set `frame-ancestors`, and GitHub Pages cannot send `X-Frame-Options`. Any site can frame the hosted app and clickjack signed-in actions: approve roles, delete plans or lanes, erase records, sign out. | On the hosted https origin, refuse to render when `top !== self` unless the parent is same-origin. Keep the `FRAMED` copy/paste fallback only for `file://` or same-origin embeds. **Needs your decision (see §6):** where is VITAL legitimately framed today? | **Fixed** — 4a3c18f; `frameguard.js` + head guard; cross-origin frame shows only an "open in its own tab" link; same-origin and `file://` unaffected (D-b). Test `csp_ui.py`. |
| VITAL-09 | Med | A07 / A10 | `auth.js:8,14,91,96,101`; `main.js:1127,1148,1178,1188` (`error.message` shown verbatim); `main.js:392,403,491,684,1014` | Raw Supabase and PostgREST error text reaches the UI. Sign-up returns "User already registered" while confirmation is off, which lets anyone enumerate accounts. Other paths can leak constraint names, policy text or rate-limit internals. | Map errors to fixed, generic messages by `error.code` or status: sign-in "Email or password is incorrect"; sign-up always "Check your email to finish"; reset always "If that address has an account, a link is on its way". Keep detail behind a dev-only logger. | **Fixed** — 0ebb721; `authmsg.js`; sign-up no longer reveals existing accounts; reset request always neutral. Test `authmsg_unit.mjs`. |
| VITAL-10 | Med | A07 | Supabase advisor `auth_leaked_password_protection` (live); `main.js:1144,1184` (client min 8); `template.html:823` ("Min. 8 characters") | Leaked-password (HIBP) protection is disabled, and the minimum password length is 8. CAPTCHA and rate-limit settings aren't visible from outside: verify them in the dashboard. | Raise the minimum to 12 on server and client. Leaked-password protection is a Pro feature, so ship an offline common-password blocklist instead (D-d). Tighten auth rate limits. CAPTCHA is deliberately not used (D-e). See MANUAL_STEPS §1.3–1.4. | **Fixed (client)** + **Manual** — 12-char minimum and offline blocklist (`authmsg.js`, NIST 800-63B); set the server minimum to 12 (MANUAL_STEPS §1.3). HIBP unavailable on free plan (D-d). |
| VITAL-11 | Med | A09 | No `audit_log` table anywhere in `supabase/migrations/`; `user_roles.audit_note` is mutable and deleted with the row | Role grants and revocations, unit create/rename/delete, request reviews, flag changes and leaderboard toggles leave no tamper-evident trail. An admin row deletion erases the only note. | Add an append-only `audit.audit_log` table in a non-exposed schema, written only by SECURITY DEFINER functions and triggers, with no UPDATE/DELETE/TRUNCATE for anyone. Route all admin mutations through audited RPCs. Design in Appendix A. | **Fixed (code)** — live after you apply the migrations (MANUAL_STEPS §3). `20261213071143_audit_log.sql`; admins read it via `admin_audit_log()`. |
| VITAL-12 | Med | A08 | `src/engine/store.js:79-84`, `:30-35`; `main.js:1011-1014` | Backup restore accepts any JSON. It has no file-size limit and no per-event schema (only `ts:number`, `type:string`), and it copies arbitrary extra keys. Restored events are then **pushed to the server** (`sync.js:47`, `payload: e`) and shown to trainers. It also adopts `learner.name`/`unit` from the file. `__proto__` keys don't pollute (JSON.parse plus spread create own properties), but nothing rejects them. | Strict validator: file ≤ 5 MB, ≤ 50k events, `type` in allow-list, per-type field types and ranges, uuid format, drop unknown keys, reject `__proto__`/`constructor`/`prototype` keys anywhere. Show "N rejected" in the UI. Mark restored events `source:'restore'` so trainer views can show that. | **Fixed** — 0ebb721; structural validator (type format, ts, id lengths, 12 000-char cap, ≤100k records, ≤25 MB), rejected count shown, learner fields capped. No type allow-list and no ts floor on restore so every old backup still restores (CLAUDE.md). `source:"restore"` marker **Deferred**. Test `restore_unit.mjs`. **2026-12-23:** backup and restore no longer exist in the app, so this path is gone; the per-record check still guards what syncs (`records_unit.mjs`). |
| VITAL-13 | Med | A03 | `.github/workflows/deploy.yml:28,30,78,92`: `actions/checkout@v7`, `setup-node@v7`, `upload-pages-artifact@v5`, `deploy-pages@v5` | Actions are pinned to mutable tags. A hijacked or force-moved tag would run attacker code with `pages: write` + `id-token: write` and could deploy a malicious app to your users. | Pin every action to a full 40-char SHA with a `# vX.Y.Z` comment. Let Dependabot bump SHAs. Enable the org/repo policy requiring SHA pinning (MANUAL_STEPS §2). | **Fixed** + **Manual** — all actions SHA-pinned; enable "require SHA pinning" (MANUAL_STEPS §2). |
| VITAL-14 | Med | A07 / A04 | `main.js:1045` (`signOut` → `session = null; clearRoles()` only); `store.js:7,20`; `sync.js:5`; `main.js:56` prefs | Sign-out clears the Supabase session (`signOut()` defaults to global scope) but leaves on the device: the full training log `ictse.events.v1`, learner name, unit and rank, the sync binding `ictse.sync.v1`, the issue queue and prefs. On shared government machines, the next user sees and can export the previous user's PII and results. | Add a "This is a shared computer" option at sign-in, default ON for the hosted origin. On sign-out it wipes all `ictse.*` keys after a successful push, or warns if events are unsynced. Always clear the learner name, unit and rank and the sync binding on sign-out. Test it. | **Fixed** — 0ebb721; sync, then wipe on explicit sign-out; unsynced records prompt *Stay signed in / Download backup / Sign out and remove*; page reloads. An expired session never wipes. Deviation from D-c: no "sign out, keep on device" option (it would leave PII behind; backup covers the need). Tests `signout_unit.mjs`. 2026-12-28: the wipe now also holds with VITAL open in other tabs, which used to keep the record in memory and save it back (`deviceHandedOver`, `store.refresh`). Tests `tabs_unit.mjs`, `tabs_ui.py`. |
| VITAL-15 | Low | A02 | Live grants: `anon` and `authenticated` hold `SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER` on every `public` table (Supabase default) | RLS is the only barrier. TRUNCATE isn't reachable through PostgREST, but any future table created without RLS, any `rls_auto_enable` failure, or a direct-SQL path would be wide open to the public key. | `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;` then grant per table only what each policy needs. `ALTER DEFAULT PRIVILEGES … REVOKE … FROM anon`. Revoke TRUNCATE, TRIGGER and REFERENCES from `authenticated`. | **Fixed (code)** — live after you apply the migrations (MANUAL_STEPS §3). `20261213071200_grants_hardening.sql`. |
| VITAL-16 | Low | A01 | `profiles` policies `TO public` with `UPDATE` lacking `WITH CHECK` (`20261207000000_profiles.sql:12-22`; live `pg_policies`); column grants allow UPDATE of every column incl. `created_at`, `id` | There are no privileged columns today (roles live in `user_roles`, which is correct), but any future `verified`, `unit_id` or `role` column would be self-editable at once. | Recreate the policies `TO authenticated` with `WITH CHECK ((select auth.uid()) = id)`. `REVOKE UPDATE, INSERT ON profiles FROM authenticated; GRANT UPDATE (full_name, rank, mos, unit, leaderboard_opt_in) …; GRANT INSERT (id, full_name, rank, mos, unit) …`. | **Fixed (code)** — live after you apply the migrations (MANUAL_STEPS §3). |
| VITAL-17 | Low | A02 | `public.handle_new_user` `set search_path = public` (`20261207000001_profile_trigger.sql:6`) | SECURITY DEFINER with a non-empty search path. It isn't executable by API roles (revoked), but it doesn't follow the `''` convention used everywhere else. | `set search_path = ''`, and schema-qualify `public.profiles` (already qualified). | **Fixed (code)** — live after you apply the migrations (MANUAL_STEPS §3). (`handle_new_user` redefined with `search_path = ''`.) |
| VITAL-18 | Low | A01 / A06 | `section_leaderboard` (`20261212094523_leaderboard.sql:38,58`) | The "this month" window uses client `ts` (spoofable, see VITAL-05). Section membership is self-assigned (VITAL-03), so names of opted-in Soldiers can be read by joining their section. | Use `created_at`. Gate on approved membership (VITAL-03). | **Removed 2026-12-13** — the feature this finding covers no longer exists (§8); `section_leaderboard` and the opt-in column are dropped. Previously Fixed. |
| VITAL-19 | Low | A01 | `unit_metrics` (`20261213021758_unit_metrics.sql:73-86`) | Aggregates are returned even when a cell covers 1–2 Soldiers, so a leader viewing a one-Soldier section sees that Soldier's individual GO rate and confidence. | Suppress cells with `active < 3`, showing "<3". Document the threshold in the UI. | **Removed 2026-12-13** — the feature this finding covers no longer exists (§8); `unit_metrics` is dropped. Previously Accepted. |
| VITAL-20 | Low | A05 | `runner.js:501-505` (`href="${esc(url)}"`); validation only at save `main.js:1003-1004`; prefs loaded unchecked `main.js:56` | The credit-URL scheme is checked only when saved. `esc()` does not stop `javascript:` URLs. Exploiting this needs prior write access to `localStorage`, hence Low. | Re-validate `^https://` at render time (and for `pkg.TASK.creditUrl`). | **Fixed** — 0ebb721; `safeHttpsUrl()` at render for package and device links. **2026-12-23:** those links are no longer rendered anywhere, so the unused helper was removed. |
| VITAL-21 | Low | A07 | `supabase/functions/validation-reminders/index.ts:21-22` | `x-cron-secret` is compared with `!==`, which isn't constant-time. | Compare constant-time over SHA-256 digests of both values (`crypto.subtle.digest` + `timingSafeEqual` from `jsr:@std/crypto`). | **Fixed** + **Manual** — 5af601f; redeploy the function (MANUAL_STEPS §1.9). |
| VITAL-22 | Low | A03 / A02 | `deploy.yml:28` (checkout without `persist-credentials: false`); no `timeout-minutes`; `deploy.yml:21-23` `cancel-in-progress: true` also applies to the deploy job | The job token persists in `.git/config`, jobs have no time limits, and a Pages deployment can be cancelled mid-flight. | `persist-credentials: false`; `timeout-minutes: 15/10`; set the deploy job's concurrency group to `pages` with `cancel-in-progress: false`. Lint with zizmor. | **Fixed** — `persist-credentials: false`, timeouts on every job, deploy in a non-cancelling `pages` group. zizmor: no findings. |
| VITAL-23 | Low | A03 / A09 | `.github/workflows/` has only `deploy.yml` and `supabase-keepalive.yml`; no `SECURITY.md`, no `.github/CODEOWNERS` | No CodeQL, dependency review, or secret scanning in CI. No disclosure policy, no required review of workflow changes. | Add SHA-pinned `codeql.yml` (javascript-typescript, python, actions), `dependency-review.yml` on PRs, and a gitleaks job. Add `SECURITY.md` and `CODEOWNERS` (`/.github/ @michjt19`, `/supabase/ @michjt19`). | **Fixed** + **Manual** — 6cc58b2 (CodeQL, gitleaks, dependency review, zizmor, SECURITY.md, CODEOWNERS); enable private vulnerability reporting, secret scanning and code-owner review (MANUAL_STEPS §2). |
| VITAL-24 | Low | A03 | `ict-sim-engine/engine/package.json:11-19`; no `.npmrc` | Caret ranges; `esbuild` (build-only) sits in `dependencies`. No `ignore-scripts`. `npm audit`: **0 vulnerabilities**. One package has an install script (`esbuild`). | Pin exact versions and move `esbuild` and the fonts to `devDependencies`. Add `.npmrc` with `ignore-scripts=true`, `save-exact=true`, `min-release-age=3`. Run `npm rebuild esbuild` explicitly in CI, or verify that esbuild runs without its postinstall (it resolves the platform binary via optionalDependencies). | **Fixed** — 6cc58b2; `npm ci` + build verified with `ignore-scripts=true`. |
| VITAL-25 | Low | A03 | `ict-sim-engine/tests/*.py`; no `requirements*.txt` / lockfile | The Playwright test toolchain is unpinned. | Add `ict-sim-engine/tests/requirements.in` and a hashed `requirements.txt` (`pip-compile --generate-hashes`); install with `--require-hashes`. | **Fixed** — 6cc58b2; `tests/requirements.txt` with hashes (verified with `pip download --require-hashes`). |
| VITAL-26 | Low | A03 | `.github/dependabot.yml:4-17` | Monthly schedule, no cooldown, no `pip` ecosystem. | Weekly grouped updates with `cooldown: { default-days: 3 }`; add pip (`/ict-sim-engine/tests`). Keep the `three` ignore. | **Fixed** — 6cc58b2; weekly, 7-day cooldown, pip added. |
| VITAL-27 | Low | A02 | `.gitignore:2-4` | Covers `.env`, `.env.local` and `.env.*.local` only; `.env.production` or `.env.ci` would be committable. `.env.local` is **untracked** and holds only the URL and the publishable key. | Use `.env*` plus `!.env.example`. | **Fixed** — 6cc58b2. |
| VITAL-28 | Low | A06 | `template.html` (no privacy text; only "training aid" lines at 526, 616, 659, 681); `main.js:1017-1022` print | No in-app privacy notice covering what is stored locally vs. in Supabase, who can see it, and how to erase it. The print shows only a date, has no generated time, and doesn't say "self-reported". | Add a privacy section to Help/About and the sign-up page. Add "Generated <ISO timestamp> · Self-reported training-aid record — not an official record of ICT currency" to the print, xAPI export and backup. | **Fixed** — 0ebb721; About → Privacy, sign-up notice, ISO "generated" time + "self-reported, not an official record" on print; `notice` field added to backup and xAPI (additive). |
| VITAL-29 | Low | A09 / A10 | `auth.js:24`, `main.js:110`, `main.js:1094` (`surfaceError(e.message)`) | A few `console.warn`/`error` calls ship in production. None log tokens or PII, but `window.onerror` surfaces raw exception text to users. | esbuild `drop: ['debugger']` plus `pure: ['console.log','console.debug']`, keeping `console.error` for supportability. Map `surfaceError` to a generic message with a short correlation id. | **Fixed** — 0ebb721; esbuild drops `debugger`, `console.log/debug`; uncaught errors show a generic message with a reference code. |
| VITAL-30 | Info | — | TLS chain of `sebunpcvjeccozxsxgbq.supabase.co`: leaf `CN=supabase.co` **EC prime256v1**, intermediate **Google Trust Services WE1 — EC prime256v1**, root GTS Root R4 (P-384). `michjt19.github.io`: leaf, intermediate (Let's Encrypt YR2) and root (ISRG Root YR) all **RSA** | The Supabase intermediate is P-256. Per the distrust dates in your brief (Chrome 15 Mar 2027, Windows ~23 Feb 2027; I could not independently verify these), Supabase connectivity would break on those clients unless Supabase/Google re-issues. GitHub Pages is unaffected. | Hosting risk only; you can't change it. Track Supabase's status and announcements, and re-run the `openssl` check monthly (MANUAL_STEPS §4). | **Manual** — monitor (MANUAL_STEPS §4); nothing to change in code. |
| VITAL-31 | Info | A04 | `store.js:19` (`Math.random` learner id); `issues.js:7` (fallback only) | Not security-relevant: a display label and an idempotency fallback. Event uuids already use `crypto.randomUUID`/`getRandomValues` (`util.js:12-18`). | Use `newUuid()` for consistency. | **Fixed** — 0ebb721; learner id from `newUuid()` (existing ids kept). |
| VITAL-32 | Info | A06 | 114 `innerHTML` sinks in `main.js` (91) and `runner.js` (23) | All interpolated user, server and package data reviewed goes through `esc()`. The only unescaped items are numbers, internal constants and uuid columns. The pattern is safe today but fragile, and it makes Trusted Types infeasible without a large refactor (§5). | Keep `esc()`. Add a lint/test that flags `${…}` in HTML strings not wrapped in `esc()`, numbers or an allow-list. | **Deferred** — `esc()` lint not built. New sinks in this pass are covered by `account_ui.py` (hostile-name test). |

---

## 4. Audit checklist (PASS / FAIL / N/A with evidence)

### A. Access control + Supabase (A01)

| # | Item | Result | Evidence |
|---|---|---|---|
| A1 | Schema + RLS policies obtained | PASS | `supabase/migrations/` (19 files) plus a live dump of `pg_class`, `pg_policies`, grants and SECURITY DEFINER functions. The live state matches the migrations, plus `public.rls_auto_enable` (event trigger `ensure_rls`), which was created outside the migrations. The SQL to re-run it yourself is in MANUAL_STEPS §3. |
| A2 | RLS on every table in exposed schemas | PASS | All 13 `public` tables `relrowsecurity = true`. No views in `public`, no storage buckets. |
| A3 | `private` schema not exposed | VERIFY | Granted `USAGE` to `authenticated` (`…075930_roles_org.sql:7`). Must **not** be in Data API exposed schemas → MANUAL_STEPS §1.9. |
| A4 | `profiles` own-row only | PASS | Own-row select/insert/update + trainer/admin read (live). |
| A5 | No client-editable privileged columns | PASS (today) / FAIL (future-proofing) | No role or verified column on `profiles`. Roles live in `user_roles` (admin-only writes except soldier self-join). No column-level grants yet → VITAL-16. |
| A6 | Policies use `(select auth.uid())` + `TO authenticated` | PARTIAL | Wrapped everywhere. `profiles` (3 policies) and `training_events."users own events"` are `TO public` → VITAL-05, VITAL-16. |
| A7 | No `USING (true)` on sensitive tables | PASS | Only `org_units` (names) and `content_flags` (non-sensitive), both `TO authenticated`. Unit names may be OPSEC-relevant; acceptable for now. |
| A8 | RBAC: admin-only role writes via SECURITY DEFINER w/ `search_path=''` | PARTIAL | Admin writes go through RLS (`"admin manages roles"`) plus the SECURITY INVOKER RPC `review_role_request` (sound). The soldier self-join is open → VITAL-03. Target design: Appendix A. |
| A9 | Trainers see only their sections | N/A (removed 2026-12-13, §8) | `private.unit_member_ids()` scopes `training_events`, `profiles`, `validation_entries`, `user_roles`. |
| A10 | Leadership sees aggregates only | N/A (removed 2026-12-13, §8) | `unit_metrics` returns aggregates only, but no small-cell suppression → VITAL-19. Poisonable → VITAL-06. |
| A11 | Append-only `audit_log` | FAIL | Not present → VITAL-11. |
| A12 | Role in JWT via access-token hook; never trust `user_metadata` | PASS / design note | `user_metadata` is never read. Roles are checked live from `user_roles` in RLS, which is *better* than JWT claims for revocation (claims stay stale until the token refreshes, up to 1 h). Recommendation: keep table-based RLS as the authority; optionally add a custom access token hook for UI hints only. |
| A13 | No client-side-only security gates | FAIL (1) | Role-gated navigation (`roles.js:218`) is UI-only but backed by RLS (OK). The **"D" instructor/debug panel** (`runner.js:291`, `:345-351`) is a client-only gate that changes grading → VITAL-02. The Instructor view (`#instructor`) shows only public tolerances (OK). |
| A14 | Storage buckets private + RLS | N/A | `storage.buckets` is empty. |
| A15 | SECURITY DEFINER hygiene | PASS | 11 functions, all `search_path` pinned (10 to `''`, `handle_new_user` to `public` → VITAL-17). None executable by `anon`. Trigger functions revoked from `authenticated`. The advisor warnings for `section_leaderboard` and `unit_metrics` are intended (they're designed to be called). |
| A16 | Fail closed on errors | PASS | Readers return `null` on error (`auth.js:107`), and `rolesState(null)` → `loaded:false` shows no role nav (`roles.js:204-218`). `unit_metrics` returns `null` for no scope. |

### B. Keys + auth config (A04, A07)

| # | Item | Result | Evidence |
|---|---|---|---|
| B1 | Where URL and key are set | PASS | Build-time `define` from env (`build.mjs:6-12,47-50`); CI secrets (`deploy.yml:61-66`); local `.env.local` (untracked). |
| B2 | Key type | PASS | `sb_publishable_…` (new-style publishable key) in `.env.local` and in history. Not a legacy anon JWT. |
| B3 | Secrets in repo/history | **PASS — none found** | `gitleaks` and `trufflehog` aren't installed, so I ran a regex scan of `git log --all -p` across all 70 commits for `service_role`, `sb_secret_`, `JWT_SECRET`, JWT shape `eyJ…\.eyJ…`, `ghp_`, `github_pat_`, `AKIA…`, `re_…` and private-key headers. The results: 0 JWTs; the only `SUPABASE_SERVICE_ROLE_KEY` hits read it from `Deno.env` (correct); the other hits are supabase-js library strings in old `dist/` commits. A full gitleaks run is added to CI in Phase 2. |
| B4 | Legacy → publishable key migration | PARTIAL | The client already uses the publishable key. The legacy JWT keys are likely still *enabled* on the project, and the Edge Function uses `SUPABASE_SERVICE_ROLE_KEY` → MANUAL_STEPS §1.7. |
| B5 | Asymmetric JWT signing keys | VERIFY | Not visible from outside → MANUAL_STEPS §1.8. |
| B6 | Email confirmation ON | **FAIL** | `mailer_autoconfirm: true` → VITAL-01. |
| B7 | Min password ≥ 12 + leaked-password protection | FAIL | Client 8; advisor reports leaked-password protection OFF → VITAL-10. |
| B8 | Rate limits + CAPTCHA | VERIFY | No `captchaToken` is passed in `auth.js:6-13,89-91`, so CAPTCHA is off or would break → VITAL-10, MANUAL_STEPS §1.4. |
| B9 | Short OTP/link expiry | VERIFY | MANUAL_STEPS §1.5. |
| B10 | Redirect allowlist | VERIFY | Reset uses `location.origin + location.pathname` (`main.js:1176`) → the allowlist must contain exactly `https://michjt19.github.io/vital/**` and localhost. MANUAL_STEPS §1.6. |
| B11 | Custom SMTP | VERIFY / required | Prerequisite for B6 → MANUAL_STEPS §1.2. |
| B12 | TOTP MFA for trainer/admin | FAIL (not implemented) | Recommend enforcing `aal2` in admin RPCs and policies (`(select auth.jwt()->>'aal') = 'aal2'`) after enrolment UI exists (Phase 2, optional). |
| B13 | Secure password reset | PASS | `resetPasswordForEmail` with redirect (`auth.js:89-92`), recovery token handling without logging (`recovery.js`), `updateUser` gated to a live recovery session (`recovery.js:331-335`). Supabase doesn't disclose existence on reset, but the UI shows raw errors → VITAL-09. |
| B14 | Sign-out clears session and PII | FAIL | VITAL-14. |
| B15 | Generic errors | FAIL | VITAL-09, VITAL-29. |

### C. XSS / injection + CSP (A05, A02)

| # | Item | Result | Evidence |
|---|---|---|---|
| C1 | Sink inventory | DONE | 114 `innerHTML` (`main.js` 91, `runner.js` 23); 0 `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` or string `setTimeout` in `src/` or in the built bundle. |
| C2 | Sinks touching profile, URL, backup, server or task data | PASS | Profile names (`main.js:223-224` use `textContent`; `:661`, `:795`, `trainer.js:9` use `esc`), server rows (`esc` throughout), event payload text (`actRow` escapes `m[2]`/`m[3]`, `main.js:263`), URL hash routes (`main.js:141-176`, used only as selector suffixes against a fixed `VIEWS` list). Residual: `crumbs()` non-last parts are raw but only receive constants (`main.js:185,335,857`). `href` from data → VITAL-20. |
| C3 | Backup import validation | FAIL | VITAL-12. No xAPI import exists (N/A). |
| C4 | CSP meta | FAIL | VITAL-07. Design §5. |
| C5 | `'wasm-unsafe-eval'` needed? | NO | No `WebAssembly` in the bundle; three r170 core and the shaders (`ShaderMaterial` strings compiled by WebGL) don't need `eval`. |
| C6 | Frame-busting + referrer meta | FAIL | VITAL-08, VITAL-07. |
| C7 | Trusted Types | Not feasible now | 114 string-HTML sinks would each need a policy, or a refactor to DOM builders. Revisit after the CSP lands. One `'default'` TT policy that runs `esc` would break the intended markup. |
| C8 | CSP-violation test | Pending | Phase 2 (J). |

### D. Client-side data (A04, A08)

| # | Item | Result | Evidence |
|---|---|---|---|
| D1 | Threat model documented | Below | `localStorage` holds: `ictse.events.v1` (log + learner name, unit, rank), `ictse.sync.v1`, prefs, issue queue, flags, and the supabase-js session (`sb-<ref>-auth-token`: access + refresh token). **Any XSS or malicious extension = read all + steal the refresh token.** No passwords are stored. |
| D2 | Local records not authoritative for trainers | PARTIAL | Trainer views read the **server** copy (good), but that copy is client-written and user-mutable → VITAL-05, VITAL-12, VITAL-02. |
| D3 | Export and print labelling | PARTIAL | Print says "Simulator and knowledge-check record only. ICT credit requires hands-on validation" (`main.js:1021`) and the print date. It lacks a time and the "self-reported, not an official record" wording → VITAL-28. |
| D4 | No `Math.random` for security | PASS | VITAL-31 (info). |
| D5 | No custom crypto | PASS | None. |

### E. Supply chain (A03)

| # | Item | Result | Evidence |
|---|---|---|---|
| E1 | Exact pins, lockfile, `npm ci` | PARTIAL | Lockfile tracked; CI runs `npm ci` (`deploy.yml:36-38`); caret ranges → VITAL-24. |
| E2 | `.npmrc` `ignore-scripts`, `min-release-age` | FAIL | VITAL-24. |
| E3 | `npm audit` | PASS | 0 info / low / moderate / high / critical (2026-12-12). |
| E4 | Unused deps | PASS | All 5 are used (the fonts are embedded by `build.mjs`). `esbuild` is misplaced in `dependencies`. |
| E5 | Runtime CDN loads | PASS | None: the CI offline check (`deploy.yml:71-76`) plus a bundle scan. External hosts in the bundle are the Supabase URL (fetch), `github.com` (links) and namespace strings. |
| E6 | Python pins with hashes | FAIL | VITAL-25. |
| E7 | Dependabot npm, pip, actions with cooldown | PARTIAL | VITAL-26. |

### F. GitHub Actions + repo (A03, A02)

| # | Item | Result | Evidence |
|---|---|---|---|
| F1 | SHA-pinned actions | FAIL | VITAL-13. |
| F2 | Top-level `contents: read`; pages/id-token only on deploy | PASS | `deploy.yml:17-18,88-90`; `supabase-keepalive.yml:12-13`. |
| F3 | Official Pages flow + `github-pages` env | PASS | `deploy.yml:78-96`. |
| F4 | No `pull_request_target` | PASS | |
| F5 | No `${{ github.event.* }}` in `run:` | PASS | The only expression in `env:` is `github.event_name` (`deploy.yml:65-66`); `secrets` go to env, not inline. |
| F6 | `persist-credentials: false` | FAIL | VITAL-22. |
| F7 | Concurrency + timeouts | PARTIAL | Concurrency yes (cancels deploys), timeouts no → VITAL-22. |
| F8 | CodeQL, dependency-review, gitleaks | FAIL | VITAL-23. |
| F9 | zizmor/actionlint | Not run | Not installed locally. Runs in Phase 2 via `pipx run zizmor` / CI. |
| F10 | `SECURITY.md`, `CODEOWNERS`, `.gitignore .env*` | FAIL / FAIL / PARTIAL | VITAL-23, VITAL-27. |
| F11 | Repo settings (protection, secret scanning, …) | VERIFY | MANUAL_STEPS §2. Note: `.github/hooks/impeccable.json` runs a committed script on agent edits (Copilot hook). It's a dev-tool supply-chain surface: review changes to `.github/skills/**` as code. **2026-12-23:** the hook and its skill files were removed. |

### G. TLS / crypto currency

| # | Item | Result | Evidence |
|---|---|---|---|
| G1 | P-256 CA keys in chains | **FLAG (Supabase)** | VITAL-30. GitHub Pages is RSA throughout. |
| G2 | HTTPS/WSS only, no mixed content | PASS | Pages 301 http→https, HSTS `max-age=31556952`. The bundle's only `http://` strings are XML namespaces, `adlnet.gov` verb IRIs (identifiers, never fetched) and one `http://localhost`/`ws://` inside supabase-js. Add `upgrade-insecure-requests` (VITAL-07). |

### H. PWA / offline (planned) — design guidance

- **Scope:** serve `sw.js` from `/vital/` with `scope: '/vital/'`; register only on the https origin (never from `file://`).
- **Cache:** precache only the build-hashed `ict_sim_engine.<hash>.html` plus the manifest and icons, keyed by a cache name with the build hash. **Never** cache any request to `*.supabase.co` (bypass with `if (url.origin !== self.location.origin) return;`).
- **Updates:** network-first for the HTML. `skipWaiting()` only after the user confirms "Update available — reload". `clients.claim()` on activate. Delete old caches on activate. Show the build hash in About.
- **CSP:** add `worker-src 'self'` and `manifest-src 'self'`. The SW file is same-origin and needs no hash.
- **Offline sync:** the queue already uses `client_uuid` plus `unique (user_id, client_uuid)` with `ON CONFLICT DO NOTHING` (`auth.js:69-73`, `training_events` constraint). That gives idempotent replay (PASS). Server side: use `created_at default now()` as the authoritative time, keep client `ts` as "claimed time", reject `ts` > `created_at + 5 min` or older than your max offline window (e.g. 30 days), and enforce event-type and size CHECKs (VITAL-05). RLS decides ownership; never accept a `user_id` the server didn't derive (`user_id default auth.uid()` + `WITH CHECK`).

### I. Logging, errors, privacy (A09, A10)

| # | Item | Result | Evidence |
|---|---|---|---|
| I1 | No PII or tokens in console | PASS | 7 console calls, none with tokens or PII (`recovery.js` explicitly never logs tokens). Strip in prod → VITAL-29. |
| I2 | Every fetch or Supabase call handles errors and fails closed | PASS | `rd`/`wr`/`wr1` wrappers (`auth.js:107-108,164`); `refreshIfNeeded` never rejects; sync retries are bounded (`sync.js:55`). `signOut()` result isn't checked (`main.js:1045`), but supabase-js clears the local session anyway. Fold into VITAL-14. |
| I3 | Server-side logging plan | FAIL | VITAL-11. Log: auth events (Supabase Auth logs, retained per plan), role grants and revocations, request reviews, unit CRUD, content flags, section settings, lane and plan deletes, admin reads of issue reports. |
| I4 | In-app privacy notice | FAIL | VITAL-28. |

### J. Security tests

All of these are missing today and get added in Phase 2:
- `security_csp.py`: CSP meta present, `script-src` has no `unsafe-inline`/`unsafe-eval`, zero `securitypolicyviolation` events through a full task run (reuses `eng_run.py` flow).
- `security_frame.py`: hosted-origin build refuses to render inside a cross-origin iframe.
- `security_signout.py`: after sign-out, no `sb-*-auth-token`; with "shared computer" on, no `ictse.*` keys.
- `security_xss.py`: `<img src=x onerror=…>` / `"><svg onload=…>` in profile name and unit, trainer roster, admin queue, and a crafted backup render as inert text (no dialog, no extra elements).
- `security_restore_unit.mjs`: oversize, `__proto__`, bad types, unknown types rejected.
- `supabase/tests/rls.sql` (pgTAP-style, run in a rolled-back transaction via `set local role authenticated; set local request.jwt.claims …`): user A can't read or update user B's profile or events; a user can't insert `user_roles` with role ≠ soldier, can't update `user_roles`, and can't update or delete own `training_events` (after VITAL-05); `plan.built` from a non-trainer doesn't change `unit_metrics` (after VITAL-06); `audit_log` is not updatable or deletable.

---

## 5. CSP design (VITAL-07)

Generated by `build.mjs` **after** the bundle is inlined: hash the exact text of each inline `<script>` (sha256, base64) and inject

```
default-src 'none';
script-src 'sha256-<bundle>';
style-src 'unsafe-inline';
img-src 'self' data: blob:;
font-src data:;
connect-src https://<ref>.supabase.co wss://<ref>.supabase.co;
worker-src 'self' blob:;
manifest-src 'self';
media-src data: blob:;
object-src 'none';
base-uri 'none';
form-action 'self';
upgrade-insecure-requests
```

- **`style-src 'unsafe-inline'` is unavoidable for now.** The template has 52 `style="…"` attributes, the built bundle emits 109 more from template strings, and two `.style.cssText` writes. Hashes only cover attributes with `'unsafe-hashes'`, and only for static values, while many are computed (`width:${w}%`). Risk is limited because `script-src` stays hash-only: CSS injection can't execute script. Follow-up: move static inline styles to classes, then drop `'unsafe-inline'` in favour of hashed `<style>` blocks plus `'unsafe-hashes'` for the residue.
- **`worker-src blob:`** is needed: the bundle contains one `new Worker` (supabase-js realtime heartbeat worker, created from a blob).
- **No `'wasm-unsafe-eval'` or `'unsafe-eval'`** needed (no WebAssembly or eval in the bundle).
- **`connect-src`** is derived from `SUPABASE_URL` at build time; the placeholder CI build gets the placeholder host.
- **`file://` use:** hashes and `data:` work offline. `'self'` matches nothing on `file://`, which is harmless here because nothing loads from `'self'` except the future SW and manifest.
- `frame-ancestors` is ignored in meta → JS guard (VITAL-08). `report-uri` isn't supported in meta either: count violations client-side in tests instead.
- `dist/index.html` (meta-refresh redirect) gets `default-src 'none'`.

---

## 6. Prioritized fix plan

**P0: you, now (dashboard; no code):** MANUAL_STEPS §1.1–1.6 and §2.
1. ~~Gmail SMTP (D-f), then Confirm email ON~~ — superseded by D-g (in-app account approval). Still do: min password 12, tighter auth rate limits, redirect allowlist. No Pro features, no CAPTCHA (D-d, D-e). *(VITAL-10)*
2. GitHub ruleset on `master`, secret scanning + push protection, require SHA-pinned actions. *(VITAL-13, VITAL-23)*

**P1: Phase 2, first commits (integrity and access control):**
3. Fix the debug-override leak plus a regression test. *(VITAL-02)*
4. Migration `…_harden_events.sql`: append-only `training_events` (insert-only `TO authenticated`), payload, type and `ts` CHECKs (`NOT VALID` then validate), daily insert cap, `created_at`-based leaderboard and metrics windows, and a `delete_my_training_data()` RPC. *(VITAL-05, VITAL-18)*
5. Migration `…_audit_log.sql`: `audit` schema, append-only log, triggers on `user_roles`, `org_units`, `role_requests`, `content_flags`, `section_settings`, plus admin RPCs. *(VITAL-11)*
6. Migration `…_grants_hardening.sql`: revoke `anon` table privileges and default privileges, profiles column grants, policies `TO authenticated` with `WITH CHECK`, `handle_new_user` `search_path=''`. *(VITAL-15, VITAL-16, VITAL-17)*
7. Migration: `unit_metrics` `plan.built` scoped to section trainers plus a `<3` suppression. *(VITAL-06, VITAL-19)*
8. `admin_pending_requests()` showing the verified email; UI blocks approval of unconfirmed accounts. *(VITAL-04)*
9. Trainer-confirmed section membership (D-a): `status pending|active`, existing rows migrated `active`. *(VITAL-03)*
9b. Offline common-password blocklist plus a 12-character minimum on client and server (D-d). *(VITAL-10)*

**P2: client hardening:**
10. Build-time CSP, referrer meta, frame guard on the hosted origin (D-b), and CSP-violation test. *(VITAL-07, VITAL-08)*
11. Generic auth and error messages; sign-up flow for confirm-email. *(VITAL-09, VITAL-29)*
12. Sync-then-wipe sign-out with an unsynced-events prompt (D-c). *(VITAL-14)*
13. Strict backup validator. *(VITAL-12)*
14. Privacy notice; "self-reported" plus timestamp on print, export and backup (additive fields only; the backup format stays append-only). *(VITAL-28)*
15. Credit-URL render check; `newUuid` for the learner id. *(VITAL-20, VITAL-31)*

**P3: supply chain and CI:**
16. SHA-pin actions, `persist-credentials: false`, timeouts, a non-cancelling deploy group; CodeQL, dependency-review and gitleaks workflows; zizmor clean. *(VITAL-13, VITAL-22, VITAL-23)*
17. `SECURITY.md`, `CODEOWNERS`, `.gitignore .env*`, `.npmrc`, exact pins, `esbuild` → devDeps, hashed Python requirements, Dependabot weekly with cooldown and pip. *(VITAL-23–27)*
18. Edge Function constant-time secret compare. *(VITAL-21)*

**P4: tests (J)** added alongside each change above; full Playwright regression after each meaningful commit.

### 6.1 Decisions (resolved 2026-12-12)

Constraint from the owner: **no paid services** (Supabase stays on the free plan; no domain purchase).

| # | Decision | Rationale and evidence |
|---|---|---|
| **D-a · Section membership (VITAL-03)** | **Deferred 2026-12-12** (see D-g: admin approval of every account now gates identity). Original decision, kept for when it is built: **keep self-select, add trainer confirmation.** A Soldier still picks their section (roadmap decision, `docs/superpowers/specs/2026-12-11-vital-platform-roadmap.md:520`), but the membership is `pending` until a trainer of that section or an admin confirms it. While pending, the Soldier gets no section reads (lanes, section settings, leaderboard) and the trainer sees only name, rank, **verified email** and account age on a "Confirm members" list, with no training records. Existing rows are migrated as `active`, so nobody is locked out. Leaving a section remains self-service. | This keeps the roadmap's low-friction UX while closing the fake-identity and roster-exposure path. It matches the standard LMS enrollment-approval pattern. Join codes were rejected because they need an out-of-band channel to hand codes to Soldiers, which trainers don't have yet. |
| **D-b · Framing (VITAL-08)** | **No legitimate cross-origin framing.** On the hosted https origin, the app refuses to render when framed by a different origin and shows only a link to open VITAL in its own tab. Same-origin framing and `file://` keep the existing `FRAMED` copy/paste fallbacks. | The specs, plans and docs have no LMS, SCORM or embed requirement. `FRAMED` dates from the initial commit (`474549b`), written for sandboxed preview viewers before the site was hosted. |
| **D-c · Sign-out / shared computers (VITAL-14)** | **Clearing on sign-out is the default, made lossless by syncing first.** No separate "shared computer" checkbox. On sign-out: push queued events. If everything is synced, wipe the account's data from the device (event log, learner name/unit/rank, MOS, sync binding, unsent issue queue). It restores from the account on next sign-in. If events are still unsynced (offline), ask: **Stay signed in** (default focus) / **Sign out, keep on this device** / **Sign out and erase**. Display prefs (theme, text size, sound) are kept. Use without an account is unaffected. | OWASP ASVS 4.0.3 §8.2.3 (Level 1): authenticated data is cleared from client storage after session termination. DISA ASD STIG V-222388 says the same. Most users are on government machines, which are often shared in training rooms. Because the record is synced, wiping loses nothing, so the safe behavior can be the default. |
| **D-d · Supabase Pro (VITAL-10, backups)** | **Stay on the free plan.** Leaked-password protection (HIBP) is unavailable. Compensating controls: minimum length **12** enforced server-side (free setting) and client-side, plus an **offline blocklist** of common and breached passwords (≥12 chars, filtered from a public MIT-licensed list) checked at sign-up and reset. This meets the NIST SP 800-63B blocklist requirement without a network call. The client check can be bypassed by calling the API directly, but that only weakens the attacker's own account. No Pro backups: the `ictse-backup` files and device logs remain the fallback (already in `docs/OPERATIONS.md:78`). | Owner constraint. The bundled list adds a few KB and no runtime library. |
| **D-e · CAPTCHA (VITAL-10)** | **Do not enable CAPTCHA.** Rely on: email confirmation (a bot must control a real mailbox), Supabase's built-in per-IP auth rate limits (tightened), the SMTP provider's daily cap, admin-only role grants, trainer-confirmed section membership (D-a), and per-user insert caps (VITAL-05). Revisit if Auth logs show sign-up abuse. | Turnstile and hCaptcha must load a script and an iframe from `challenges.cloudflare.com` at runtime. That breaks the CLAUDE.md "no external resources" rule and the strict `script-src` hash CSP, and it sends browser telemetry from government machines to a third party, where proxies also commonly block challenge iframes. VITAL is a low-value bot target. |
| **D-f · Auth email delivery (VITAL-01 prerequisite)** | **Superseded by D-g; deferred** (owner: no email work now). Kept for reference: **Gmail SMTP from a dedicated Google account with an App Password** (`smtp.gmail.com:465`), e.g. a new `vital.noreply…@gmail.com` with 2-Step Verification. About 500 recipients a day; free; SPF/DKIM/DMARC-aligned because the sender address is the Gmail address itself. Fallback: Brevo free tier (300/day; Brevo rewrites a Gmail sender to `@brevosend.com`). | Supabase's built-in mailer delivers **only to project team members**, so confirmation can't be enabled without custom SMTP. Resend's free tier can only send to your own address unless you verify a domain you own, which costs money. The `validation-reminders` function keeps returning "skipped" (no Resend domain). Moving it to the same Gmail SMTP is a feature change, deferred and outside this security pass. |
| **D-g · Account approval replaces email confirmation (VITAL-01, owner 2026-12-12)** | **Every sign-up is an access request.** The account is created *pending*; it can sign in but sees only an "awaiting approval" screen, and RLS (restrictive policies on all 12 data tables + profiles) refuses it all data. The admin approves, denies or later suspends accounts in-app under Admin → Account requests, which shows the sign-in email, name, rank, MOS and unit, with a pending count on the Admin nav item. An admin cannot change their own status. Existing accounts are migrated as approved. Email confirmation, SMTP and email notifications of new requests are **deferred** ("no email work right now"). | Stronger than email confirmation for this user base: a confirmed mailbox proves only control of an address; admin approval proves the admin recognises the person. No cost, no external service. Residual: approval quality depends on the admin checking the details; the audit log records every decision (`audit.audit_log`). Notifications: the pending count badge is the in-app signal; an email or push notifier can be added later on top of `account_status`. |

---

## 7. Phase 2 summary (branch `security-hardening`, not pushed)

| Commit | What |
|---|---|
| cbcb428 | Phase 1 audit and manual steps |
| 30b5983 | Migrations: account approval gate, append-only audit log, least-privilege grants, append-only bounded events, metric/leaderboard fixes; `supabase/tests/security_rls.sql` (38 checks) — **written and dry-run on live in a rolled-back transaction; not applied** |
| 576876d | VITAL-02 tolerance override leak |
| 27fccc9 | In-app account approval (pending screen, Admin → Account requests, nav count) |
| 6cc58b2 | CI and supply chain (CodeQL, gitleaks, dependency review, zizmor, SHA pins, `.npmrc`, hashed Python pins, Dependabot cooldown, SECURITY.md, CODEOWNERS) |
| 5af601f | Edge Function constant-time secret check |
| 4a3c18f | CSP + referrer + frame guard (VITAL-07/08); UI-test predicates made CSP-compatible |
| 0ebb721 | Generic auth errors + password policy; sync-then-wipe sign-out; strict restore; credit-URL check; privacy notice; error/log hygiene |

**Tests added:** `eng_tol_override.py`, `account_unit.mjs`, `account_ui.py`, `authmsg_unit.mjs`, `signout_unit.mjs`, `signout_ui.py`, `restore_unit.mjs`, `csp_check.mjs` (also in CI), `csp_ui.py`, `supabase/tests/security_rls.sql`.
**Regression (final build):** all 15 Node unit suites pass; 3D suite `run_eng.py` 9/9; UI suites 11/12 + the new `account_ui`, `csp_ui`, `signout_ui` all pass; CI checks `csp_check`, `deploy_smoke`, `auth_dom`, `auth_contract` pass. `bug_misc.py` fails identically on unmodified `master` (pre-existing: `getBoundingClientRect` of null), not caused by this work.
**Performance:** the CSP and guards add no per-frame work; the shipped file grew about 9 KB (2.31 MB); the 3D suite (`run_eng.py`) passes unchanged.
**Done later (21 Dec 2026):** VITAL-05 self-service server-data deletion: Settings → Account → Delete account, `public.delete_my_account()` (`20261221101208_delete_account.sql`); the cascade is audit-logged without row images. Tests: `account_delete_unit.mjs`, `account_delete_ui.py`, `security_rls.sql`.
**Not done (Deferred, with reason in §3):** VITAL-03 trainer-confirmed membership, VITAL-12 restore source marker, VITAL-32 `esc()` lint, email confirmation/SMTP/notifications (owner), Edge Function move to `sb_secret_` key.

---


## 8. Addendum 2026-12-13 — trainer, leadership and section features removed

Owner decision: VITAL is a self-paced platform where Soldiers train on their own, without leadership oversight views. Removed from the app and the live database (migration `20261213083307_remove_trainer_features.sql`, applied and verified with `supabase/tests/security_rls.sql`, 41/41 PASS on live, rolled back):

- **Roles:** trainer and leadership roles and role requests. `user_roles` holds `admin` only (CHECK constraint); `unit_id` dropped.
- **Sections:** `org_units` and section membership (`set_my_section`, Soldier join/leave policies). The 3 unit rows were exported locally before the drop.
- **Trainer reads:** policies letting trainers read Soldiers' events, profiles and validation entries; `private.unit_member_ids`, `trainer_unit_ids` and the other plan/metric helpers.
- **Plans, section lanes, leaderboard, metrics:** `training_plans`, `plan_tasks`, `plan_attendees`, `training_lanes`, `section_settings`, `save_training_plan`, `section_leaderboard`, `unit_metrics`, `profiles.leaderboard_opt_in`. All tables were empty.

Effect on this audit: VITAL-03, 04, 06, 18 and 19 are moot (status updated in §3). Checklist rows A9 (trainers see only their sections) and A10 (leadership aggregates) are N/A. Privacy improves: only the Soldier can read their own training record and validation dates; an admin sees only registration details, through `admin_list_accounts`, and cannot read profiles, events or validation entries directly (asserted in `security_rls.sql`). Old device records written by the removed features (`plan.built` events, lanes with `source: 'unit'`) still restore, sync and display; the app no longer writes them.

## Appendix A — Target RBAC + audit design (to be written as migrations in Phase 2; not applied)

```sql
-- audit schema: not exposed through the Data API.
create schema if not exists audit;
revoke all on schema audit from public, anon, authenticated;

create table audit.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,                        -- auth.uid() at time of action (null = system)
  action      text not null check (length(action) <= 64),   -- e.g. role.grant, role.revoke, unit.create
  target_user uuid,
  target_id   uuid,
  detail      jsonb not null default '{}'::jsonb check (pg_column_size(detail) <= 4096)
);
alter table audit.audit_log enable row level security;           -- no policies => no API access at all
revoke all on audit.audit_log from public, anon, authenticated;
-- Append-only even for table owners that bypass RLS:
create or replace function audit.deny_change() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'audit_log is append-only' using errcode = '42501'; end $$;
create trigger audit_log_no_update before update or delete on audit.audit_log
  for each row execute function audit.deny_change();
create trigger audit_log_no_truncate before truncate on audit.audit_log
  for each statement execute function audit.deny_change();

create or replace function audit.write(p_action text, p_target_user uuid, p_target_id uuid, p_detail jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into audit.audit_log (actor, action, target_user, target_id, detail)
  values ((select auth.uid()), p_action, p_target_user, p_target_id, coalesce(p_detail, '{}'::jsonb));
$$;
revoke all on function audit.write(text, uuid, uuid, jsonb) from public, anon, authenticated;

-- Row triggers capture every change to role and org tables, however it is made (RLS path, RPC or SQL editor).
create or replace function audit.on_user_roles() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform audit.write('role.grant', new.user_id, new.id, jsonb_build_object('role', new.role, 'unit', new.unit_id));
  elsif tg_op = 'DELETE' then perform audit.write('role.revoke', old.user_id, old.id, jsonb_build_object('role', old.role, 'unit', old.unit_id));
  else perform audit.write('role.update', new.user_id, new.id, jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new))); end if;
  return coalesce(new, old);
end $$;
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function audit.on_user_roles();
-- … same pattern for org_units, role_requests (status changes), content_flags, section_settings, training_plans/lanes deletes.

-- Admin read access to the log (admin-only RPC, paginated):
create or replace function public.admin_audit_log(p_before bigint default null, p_limit int default 100)
returns setof audit.audit_log language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin role required' using errcode = '42501'; end if;
  return query select * from audit.audit_log where p_before is null or id < p_before order by id desc limit least(greatest(p_limit,1),500);
end $$;
revoke all on function public.admin_audit_log(bigint,int) from public, anon;
grant execute on function public.admin_audit_log(bigint,int) to authenticated;

-- Role writes: admins only, through a SECURITY DEFINER RPC; remove the broad "admin manages roles" FOR ALL policy.
create or replace function public.admin_set_role(p_user uuid, p_role text, p_unit uuid, p_grant boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin role required' using errcode = '42501'; end if;
  if p_role not in ('soldier','trainer','leadership','admin') then raise exception 'bad role' using errcode = '22023'; end if;
  if p_user = (select auth.uid()) and p_role = 'admin' and not p_grant
     and (select count(*) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'cannot remove the last admin' using errcode = '42501'; end if;
  if p_grant then
    insert into public.user_roles (user_id, role, unit_id, granted_by, audit_note)
    values (p_user, p_role, p_unit, (select auth.uid()), left(p_note, 500))
    on conflict (user_id, role, unit_id) do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role and unit_id is not distinct from p_unit;
  end if;
end $$;
revoke all on function public.admin_set_role(uuid,text,uuid,boolean,text) from public, anon;
grant execute on function public.admin_set_role(uuid,text,uuid,boolean,text) to authenticated;
```

Notes:
- **Trainers see only their sections:** already true via `private.unit_member_ids()`. After VITAL-03 it filters `status = 'active'`.
- **Leadership sees aggregates only:** leadership has no row-level policy on `training_events` or `profiles`; it only gets `unit_metrics()`. Keep it that way.
- **Access token hook:** optional. If added (`custom_access_token_hook` in a non-exposed schema, `grant execute … to supabase_auth_admin`, revoke from everyone else), use the `app_roles` claim **only** for UI hints. RLS keeps reading `user_roles`, so revocation takes effect immediately rather than at token refresh.
- **MFA for admin/trainer:** once enrolment exists, add `and (select auth.jwt()->>'aal') = 'aal2'` inside `private.is_admin()` (and the trainer helper, if desired).
