# VITAL — Manual security steps (Supabase dashboard, GitHub settings)

These steps can't be done from code. Do them in order within each section. Dashboard labels change from time to time: if a label differs slightly, search the settings page for the quoted words.
Project: Supabase `sebunpcvjeccozxsxgbq` (VITAL Platform, us-east-2) · GitHub `michjt19/vital`.
Finding IDs refer to `SECURITY_AUDIT.md`.

> **Immediate rotation needed? No.** No `service_role` key, `sb_secret_` key, JWT secret or token was found in the repo or its history.

---

## Status (2026-12-13)

Done by Claude on the owner's instruction:
- ✅ Trainer, leadership, section, plan, section-lane, leaderboard and metrics features removed (owner decision): migration `20261213083307_remove_trainer_features` applied to live; `security_rls.sql` now **41/41 PASS** on live. The 3 org-unit rows were exported to `.local/db-exports/` (git-ignored) first.
- ✅ Four security migrations applied to live (versions `20261213071121`, `…071143`, `…071200`, `…071601`); `supabase/tests/security_rls.sql` run against live: **38/38 PASS**, rolled back, no test rows left. Your account: approved, admin.
- ✅ Auth: minimum password length **12**, email OTP / reset-link expiry **900 s** (§1.3, §1.5).
- ✅ Edge Function `validation-reminders` redeployed (v2, constant-time secret check; wrong secret → 403).
- ✅ GitHub: secret scanning + push protection, Dependabot alerts + security updates, private vulnerability reporting enabled; ruleset "Protect master" now also requires a pull request and the `test` check (§2.1, §2.2).
- ✅ Branch pushed, PR #3 opened, all CI checks green (test, CodeQL ×3, gitleaks, zizmor, dependency review). gitleaks' two history findings reviewed: both false positives (publishable key, a storage key name), recorded in `.gitleaksignore`.

- ✅ PR #3 merged (`7944593`) and deployed; live site verified (CSP, frame guard, approval screen, Account requests).
- ✅ Actions limited to GitHub-made actions, SHA pinning required (§2.3); ruleset requires `test`, `gitleaks`, `zizmor`, `dependency-review` and the three CodeQL `analyze` checks (§2.1).

Still open:
- Optional, yours only (account security): MFA on your Supabase and GitHub accounts (§1.11, §2.6); JWT signing-key migration (§1.8); rate-limit review (§1.4).

## 0. Deploy the Phase 2 changes (do these together, in this order)

Branch `security-hardening` is committed locally and **not pushed**. When you are ready:

1. **Apply the four migrations** (Supabase → SQL Editor, or `supabase db push`), in file order:
   `20261213071121_account_approval.sql` → `20261213071143_audit_log.sql` → `20261213071200_grants_hardening.sql` → `20261213071601_events_integrity.sql`.
   They were dry-run against the live database inside a rolled-back transaction (all statements succeeded, nothing persisted).
   Existing accounts (today: just you) are marked **approved**, so nobody is locked out.
   *If you apply them through the dashboard or the MCP tool*, Supabase stamps each with the apply time: rename the files to the recorded versions afterwards (`docs/OPERATIONS.md` §3).
2. **Verify:** paste `supabase/tests/security_rls.sql` into the SQL editor and run it. It runs 38 checks as test users and **always ends with an error on purpose** (so nothing persists). The error text, `RLS REPORT (rolled back)`, lists every check: all 38 lines must start with `PASS`. Then **Advisors → Security Advisor**: expect only the known SECURITY DEFINER warnings.
3. **Password minimum 12** (§1.3) — same sitting, so server and app agree.
4. **Push the branch / merge** (when you say so) → the site redeploys with the new app.
5. **Redeploy the Edge Function** `validation-reminders` (constant-time secret check, VITAL-21): `supabase functions deploy validation-reminders --no-verify-jwt`, or Dashboard → Edge Functions → validation-reminders → Deploy a new version from `supabase/functions/validation-reminders/index.ts`.
6. **Approve new people:** sign in → **Admin → Account requests**. New sign-ups wait under *Pending*; the Admin item in the sidebar shows how many. Check the email and name against who you expect, then Approve or Deny. Approved accounts can later be **Suspended** (their access stops at once). You cannot change your own account's status.
   To see the same list in SQL: `select * from public.account_status order by requested_at desc;`

---

## 1. Supabase — Authentication (VITAL-10)

### 1.1 Confirm email — **Deferred** (owner decision 2026-12-12)
Leave **"Confirm email" OFF** for now. In-app admin approval (§0.6) replaces it as the identity check: an unapproved account can sign in but sees and stores nothing on the server. Turning confirmation on later needs working email delivery first (§1.2).

### 1.2 Custom SMTP — **Deferred** (no email work for now)
Not needed while confirmation is off. Kept for later: Supabase's built-in mailer only delivers to members of your Supabase organization, and Resend's free tier needs a domain you own; the no-cost route is a dedicated Gmail account with 2-Step Verification and an **App password**, configured under **Authentication → Emails → SMTP Settings** (`smtp.gmail.com`, port `465`). The same channel could later send you a notice when someone requests access.
**Password reset today:** the "Forgot password" link uses Supabase's built-in mailer, which only delivers to members of your Supabase organization. Other users who forget their password: reset it for them under **Authentication → Users → ⋯ → Send password recovery** (same limitation) or delete and re-approve the account.

### 1.3 Passwords
Dashboard → **Authentication → Sign In / Providers → Email** (password section):
- **Minimum password length: 12**
- Password requirements: **No required characters** (NIST SP 800-63B: length and a blocklist, not composition rules — the app's hint suggests a short phrase).
- **"Prevent use of leaked passwords"**: Pro-plan only, so **skipped** (decision D-d). The app now enforces 12 characters plus an offline blocklist of common and context words (`src/authmsg.js`).
- **Do this in the same sitting as the deploy** (§0.3): the currently deployed app still says "Min. 8".

### 1.4 Rate limits (no CAPTCHA, decision D-e)
CAPTCHA is **not** enabled: Turnstile and hCaptcha require a third-party script at runtime, which breaks the offline, no-external-resources rule and the strict CSP. Leave **Authentication → Attack Protection → CAPTCHA** OFF.
**Authentication → Rate Limits**, set:
- Sign-ups and sign-ins (per 5 min per IP): **10**. Note that a whole training room behind one government NAT shares one IP; raise to 30 if a class gets blocked.
- Token refreshes (per 5 min per IP): leave default.
- Token verifications / OTP (per 5 min per IP): **10**.
- Email sending: leave default (email is deferred).
Watch **Authentication → Logs** and **Admin → Account requests**. Bot sign-ups can't see or store anything while pending; just Deny them. If they flood the queue, revisit CAPTCHA.

### 1.5 OTP / link expiry
**Authentication → Sign In / Providers → Email** → **"Email OTP Expiration"**: `900` seconds (15 min). The default is 3600. (Applies to reset links.)

### 1.6 Redirect URL allowlist
**Authentication → URL Configuration**:
- **Site URL:** `https://michjt19.github.io/vital/`
- **Redirect URLs:** exactly these, nothing else (remove any `*` wildcards on other hosts):
  - `https://michjt19.github.io/vital/**`
  - `http://localhost:*/**` (only while you develop locally; remove if unused)

### 1.7 API keys: finish moving off legacy keys
**Project Settings → API Keys**:
1. **"Publishable and secret API keys"** tab: confirm the publishable key matches the GitHub secret `SUPABASE_ANON_KEY` (the client already uses `sb_publishable_…`). Keep the secret's name; renaming it is cosmetic and not part of this pass.
2. The Edge Function `validation-reminders` uses `SUPABASE_SERVICE_ROLE_KEY` (legacy). Before disabling legacy keys:
   - Create a **secret key** (`sb_secret_…`) named `edge-validation-reminders`.
   - **Edge Functions → Secrets** → add `VITAL_SECRET_KEY` = that value. **Never paste it into code, chat or a commit.**
   - **Not done in Phase 2** (the function still reads `SUPABASE_SERVICE_ROLE_KEY`, and it only sends email, which is deferred). Switching it to `VITAL_SECRET_KEY` is a small follow-up.
3. **"Legacy API keys"** tab → **Disable JWT-based API keys** only after step 2 is done; until then leave legacy keys enabled or the reminders function breaks. Nothing else in the repo uses them.

### 1.8 JWT signing keys (asymmetric)
**Project Settings → JWT Keys** → **"Migrate JWT secret"** / create a standby asymmetric key → rotate to it once the standby has propagated (~20 min to be safe) → then **revoke** the legacy HS256 secret after the longest token lifetime has passed.
- Algorithm choice: Supabase offers ES256 (P-256) and RS256. Given the P-256 deprecation concern in the brief, choose **RS256** (RSA-2048). Both are classical signatures; neither is post-quantum. The choice matters only for avoiding new P-256 dependencies.
- **JWT expiry** (same page or Auth settings): keep 3600 s or lower.

### 1.9 Data API exposed schemas
**Project Settings → Data API** → **Exposed schemas**: should be `public` (and `graphql_public` if you use GraphQL; VITAL doesn't, so remove it). **`private` and `audit` must NOT be listed.**
- Optional: **Integrations → GraphQL** → disable `pg_graphql` if unused (smaller attack surface).

### 1.10 MFA (optional, for admins)
**Authentication → Multi-Factor** → enable **TOTP** (App Authenticator). Enforcement (`aal2` for admin RPCs) comes in a later phase, after an enrolment screen exists.

### 1.11 Your own Supabase account
supabase.com → avatar → **Account preferences → Security** → enable MFA. Under **Organization → Team**, confirm only you (and intended people) are members, at the lowest needed role.

---

## 2. GitHub — repository `michjt19/vital` (VITAL-13, VITAL-22, VITAL-23)

### 2.1 Ruleset on `master`
**Settings → Rules → Rulesets → New ruleset → New branch ruleset**
- Name `master-protection`, Enforcement **Active**, Target branches → **Include default branch**.
- Enable: **Restrict deletions**, **Block force pushes**, **Require a pull request before merging** (required approvals: 0 if you are the only maintainer, 1 otherwise; enable "Require review from Code Owners" once `CODEOWNERS` lands), **Require status checks to pass** → add `test` ("Test and deploy"), and after the branch is merged and each has run once: `analyze (javascript-typescript)`, `analyze (python)`, `analyze (actions)` (CodeQL), `gitleaks`, `zizmor`, `dependency-review`. Also enable **Require branches to be up to date**.
- Bypass list: leave empty (you can still bypass in an emergency by temporarily disabling the rule, which is logged).

### 2.2 Secret scanning + push protection
**Settings → Advanced Security** (older UI: "Code security and analysis"):
- **Secret Protection / Secret scanning**: Enable
- **Push protection**: Enable
- **Dependabot alerts**: Enable · **Dependabot security updates**: Enable
- **Dependency graph**: Enable
- **Private vulnerability reporting**: Enable
- **CodeQL**: leave "Default setup" OFF if you take the Phase 2 workflow (advanced setup). Running both conflicts.

### 2.3 Actions policy
**Settings → Actions → General**:
- **Actions permissions:** "Allow michjt19, and select non-michjt19, actions and reusable workflows" → tick **"Allow actions created by GitHub"** only. Every action the workflows use is `actions/*` or `github/*`; gitleaks and zizmor run as pinned, checksum-verified CLIs.
- **"Require actions to be pinned to a full-length commit SHA"**: enable it if it appears in this section. Enable it **after** the Phase 2 SHA-pinning commit is merged, or the current workflows will fail.
- **Workflow permissions:** "Read repository contents and packages permissions"; leave "Allow GitHub Actions to create and approve pull requests" **unchecked**.
- **Fork pull request workflows:** "Require approval for all external contributors".

### 2.4 Pages + environment
- **Settings → Pages** → **Enforce HTTPS**: checked (currently served with HSTS, so it's likely already on; confirm).
- **Settings → Environments → github-pages** → **Deployment branches and tags** → "Selected branches" → `master` only.

### 2.5 Secrets hygiene
**Settings → Secrets and variables → Actions**: should contain only `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable). Neither is truly secret, but keep them there. **Never** add a service-role or secret key to Actions: nothing in CI needs one.

### 2.6 Your GitHub account
github.com → **Settings → Password and authentication** → 2FA enabled with a **passkey or security key** (preferred over SMS). Review **Settings → Applications** and **Developer settings → Personal access tokens**; revoke anything unused, and prefer fine-grained tokens with expiry.

---

## 3. Re-verify RLS / grants yourself (SQL editor, read-only)

Supabase → **SQL Editor** → New query → run each block. All are read-only.

```sql
-- 3.1 Every table in exposed/related schemas and whether RLS is on
select n.nspname as schema, c.relname as table, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r','p') and n.nspname in ('public','private','audit','storage','graphql_public')
order by 1,2;

-- 3.2 All policies
select schemaname, tablename, policyname, cmd, roles, qual as using_expr, with_check
from pg_policies where schemaname not in ('pg_catalog','information_schema') order by 1,2,3;

-- 3.3 Table grants to API roles
select table_schema, table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privs
from information_schema.role_table_grants
where grantee in ('anon','authenticated') and table_schema in ('public','private','audit')
group by 1,2,3 order by 1,2,3;

-- 3.4 Column-level grants on profiles
select grantee, privilege_type, column_name from information_schema.column_privileges
where table_schema = 'public' and table_name = 'profiles' and grantee in ('anon','authenticated') order by 1,2,3;

-- 3.5 SECURITY DEFINER functions, their search_path, and who can execute them
select n.nspname as schema, p.proname as fn, pg_get_function_identity_arguments(p.oid) as args, p.proconfig as config,
       has_function_privilege('anon', p.oid, 'execute') as anon_exec,
       has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prosecdef and n.nspname not in ('pg_catalog','information_schema','auth','storage','extensions','graphql','realtime','vault','pgbouncer','cron','net')
order by 1,2;

-- 3.6 Views and whether they run as invoker
select n.nspname, c.relname, c.reloptions
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('v','m') and n.nspname in ('public','private','audit') order by 1,2;
-- Any public view must have reloptions containing 'security_invoker=true'.

-- 3.7 Storage buckets (should be none, or all public = false)
select id, public from storage.buckets;

-- 3.8 Event triggers (expect ensure_rls -> rls_auto_enable)
select evtname, evtevent, evtfoid::regproc from pg_event_trigger;

-- 3.9 Who holds which role
select role, count(*) from public.user_roles group by role;
select u.email, r.role, r.granted_at from public.user_roles r join auth.users u on u.id = r.user_id order by r.granted_at;  -- admin is the only role since 2026-12-13
```

Results as of 2026-12-12 are summarised in `SECURITY_AUDIT.md` §4 A.

---

## 4. Ongoing / periodic

- **Monthly:** TLS chain check (VITAL-30). Watch for Supabase moving off the P-256 intermediate before Feb–Mar 2027.
  ```
  openssl s_client -connect sebunpcvjeccozxsxgbq.supabase.co:443 -servername sebunpcvjeccozxsxgbq.supabase.co </dev/null 2>/dev/null | grep -E "^ +[0-9]+ s:|a:PKEY"
  openssl s_client -connect michjt19.github.io:443 -servername michjt19.github.io </dev/null 2>/dev/null | grep -E "^ +[0-9]+ s:|a:PKEY"
  ```
- **Monthly:** Supabase → **Advisors → Security Advisor**; resolve new warnings. The "authenticated can execute SECURITY DEFINER" warnings for `admin_list_accounts`, `admin_review_account` and `admin_audit_log` are intended: each refuses non-admins inside the function.
- **Quarterly:** review who holds the admin role (query 3.9) and the audit log.
- **On any suspected leak:** Project Settings → API Keys → roll the affected key; Edge Functions → Secrets → update; Vault → rotate `validation_reminders_cron_secret` and update the Edge Function `CRON_SECRET` to match.
