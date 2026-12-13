# VITAL — Manual security steps (Supabase dashboard, GitHub settings)

These steps can't be done from code. Do them in order within each section. Dashboard labels change from time to time: if a label differs slightly, search the settings page for the quoted words.
Project: Supabase `sebunpcvjeccozxsxgbq` (VITAL Platform, us-east-2) · GitHub `michjt19/vital`.
Finding IDs refer to `SECURITY_AUDIT.md`.

> **Immediate rotation needed? No.** No `service_role` key, `sb_secret_` key, JWT secret or token was found in the repo or its history.

---

## 1. Supabase — Authentication (VITAL-01, VITAL-10)

**Order matters:** configure SMTP (1.2) **before** turning on email confirmation (1.1). The built-in mailer is heavily rate-limited and isn't intended for production. Without custom SMTP, new users may never get a confirmation email.

### 1.1 Confirm email ON
Dashboard → **Authentication → Sign In / Providers → Email** → enable **"Confirm email"** → Save.
- Existing accounts were mass-confirmed by migration `20261207000002` and stay confirmed. Review them with this query, and ask anyone you don't recognise to re-verify:
  ```sql
  select id, email, created_at, email_confirmed_at, last_sign_in_at from auth.users order by created_at;
  ```
- After this change, `signUp` returns no session until the user clicks the link. Phase 2 updates the sign-up UI to say "Check your email".

### 1.2 Custom SMTP: free Gmail route (decision D-f)
Supabase's built-in mailer only delivers to members of your Supabase organization. Resend's free tier needs a domain you own. The no-cost route is a **dedicated Gmail account**:
1. Create a new Google account used only for VITAL mail (e.g. `vital.noreply.<something>@gmail.com`). Don't use your personal account.
2. In that account: **Manage your Google Account → Security → 2-Step Verification** → turn on (use an authenticator app or passkey).
3. Same page → **App passwords** (search "App passwords" if it isn't listed) → create one named `Supabase VITAL` → copy the 16-character password. **Paste it only into the Supabase field below**; never into chat, code or a commit.
4. Supabase → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP**:
   - Sender email: the new Gmail address · Sender name: `VITAL`
   - Host `smtp.gmail.com` · Port `465` · Username: the full Gmail address · Password: the app password
   - Save, then send yourself a test (Authentication → Users → "Send password recovery" to your own account).
5. **Authentication → Rate Limits** → "Rate limit for sending emails": **20 per hour** (Gmail allows roughly 500 recipients a day; this keeps a margin).
- Limits: about 500 recipients/day. If a send is ever blocked, Google pauses sending for up to 24 h. That's fine for VITAL's scale. If you outgrow it, a domain (~$10/yr) plus Resend is the upgrade path.
- Fallback if Google blocks the account: Brevo free plan (300/day) via `smtp-relay.brevo.com:587`. Brevo rewrites a Gmail sender to `@brevosend.com`, which is acceptable.

### 1.3 Passwords
Dashboard → **Authentication → Sign In / Providers → Email** (password section):
- **Minimum password length: 12**
- Password requirements: at least "lowercase, uppercase and digits". Length matters more than composition, so don't go further.
- **"Prevent use of leaked passwords"**: Pro-plan only, so **skipped** (decision D-d). Phase 2 compensates with an offline common-password blocklist plus a 12-character minimum in the app.
- **Do this in the same window as the Phase 2 deploy**, or set it now: the current app still says "Min. 8", so a new user typing 8–11 characters would get the server's error until the update ships.

### 1.4 Rate limits (no CAPTCHA, decision D-e)
CAPTCHA is **not** enabled: Turnstile and hCaptcha require a third-party script at runtime, which breaks the offline, no-external-resources rule and the strict CSP. Leave **Authentication → Attack Protection → CAPTCHA** OFF.
**Authentication → Rate Limits**, set:
- Sign-ups and sign-ins (per 5 min per IP): **10**. Note that a whole training room behind one government NAT shares one IP; raise to 30 if a class gets blocked.
- Token refreshes (per 5 min per IP): leave default.
- Token verifications / OTP (per 5 min per IP): **10**.
- Email sending: 20/hour (set in 1.2).
Watch **Authentication → Logs** after launch. If bot sign-ups appear, revisit CAPTCHA.

### 1.5 OTP / link expiry
**Authentication → Sign In / Providers → Email** → **"Email OTP Expiration"**: `900` seconds (15 min). The default is 3600.

### 1.6 Redirect URL allowlist
**Authentication → URL Configuration**:
- **Site URL:** `https://michjt19.github.io/vital/`
- **Redirect URLs:** exactly these, nothing else (remove any `*` wildcards on other hosts):
  - `https://michjt19.github.io/vital/**`
  - `http://localhost:*/**` (only while you develop locally; remove if unused)

### 1.7 API keys: finish moving off legacy keys
**Project Settings → API Keys**:
1. **"Publishable and secret API keys"** tab: confirm the publishable key matches the GitHub secret `SUPABASE_ANON_KEY` (the client already uses `sb_publishable_…`). Phase 2 renames the secret to `SUPABASE_PUBLISHABLE_KEY`; until then, leave it.
2. The Edge Function `validation-reminders` uses `SUPABASE_SERVICE_ROLE_KEY` (legacy). Before disabling legacy keys:
   - Create a **secret key** (`sb_secret_…`) named `edge-validation-reminders`.
   - **Edge Functions → Secrets** → add `VITAL_SECRET_KEY` = that value. **Never paste it into code, chat or a commit.**
   - Phase 2 switches the function to read `VITAL_SECRET_KEY`. Redeploy, and test with the cron job's manual run.
3. **"Legacy API keys"** tab → **Disable JWT-based API keys** once step 2 is verified. Nothing in the repo uses the legacy anon key.

### 1.8 JWT signing keys (asymmetric)
**Project Settings → JWT Keys** → **"Migrate JWT secret"** / create a standby asymmetric key → rotate to it once the standby has propagated (~20 min to be safe) → then **revoke** the legacy HS256 secret after the longest token lifetime has passed.
- Algorithm choice: Supabase offers ES256 (P-256) and RS256. Given the P-256 deprecation concern in the brief, choose **RS256** (RSA-2048). Both are classical signatures; neither is post-quantum. The choice matters only for avoiding new P-256 dependencies.
- **JWT expiry** (same page or Auth settings): keep 3600 s or lower.

### 1.9 Data API exposed schemas
**Project Settings → Data API** → **Exposed schemas**: should be `public` (and `graphql_public` if you use GraphQL; VITAL doesn't, so remove it). **`private` and `audit` must NOT be listed.**
- Optional: **Integrations → GraphQL** → disable `pg_graphql` if unused (smaller attack surface).

### 1.10 MFA (optional, for trainer/admin)
**Authentication → Multi-Factor** → enable **TOTP** (App Authenticator). Enforcement (`aal2` for admin RPCs) comes in a later phase, after an enrolment screen exists.

### 1.11 Your own Supabase account
supabase.com → avatar → **Account preferences → Security** → enable MFA. Under **Organization → Team**, confirm only you (and intended people) are members, at the lowest needed role.

---

## 2. GitHub — repository `michjt19/vital` (VITAL-13, VITAL-22, VITAL-23)

### 2.1 Ruleset on `master`
**Settings → Rules → Rulesets → New ruleset → New branch ruleset**
- Name `master-protection`, Enforcement **Active**, Target branches → **Include default branch**.
- Enable: **Restrict deletions**, **Block force pushes**, **Require a pull request before merging** (required approvals: 0 if you are the only maintainer, 1 otherwise; enable "Require review from Code Owners" once `CODEOWNERS` lands), **Require status checks to pass** → add `test` (from "Test and deploy"), and after Phase 2 add `CodeQL`, `dependency-review` and `gitleaks`. Also enable **Require branches to be up to date**.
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
- **Actions permissions:** "Allow michjt19, and select non-michjt19, actions and reusable workflows" → allow actions created by GitHub, plus the specific ones Phase 2 adds (`github/codeql-action/*`, `actions/dependency-review-action`, `gitleaks/gitleaks-action` or the CLI step).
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
select u.email, r.role, r.unit_id, r.granted_at from public.user_roles r join auth.users u on u.id = r.user_id where r.role in ('admin','trainer','leadership') order by r.role;
```

Results as of 2026-12-12 are summarised in `SECURITY_AUDIT.md` §4 A.

---

## 4. Ongoing / periodic

- **Monthly:** TLS chain check (VITAL-30). Watch for Supabase moving off the P-256 intermediate before Feb–Mar 2027.
  ```
  openssl s_client -connect sebunpcvjeccozxsxgbq.supabase.co:443 -servername sebunpcvjeccozxsxgbq.supabase.co </dev/null 2>/dev/null | grep -E "^ +[0-9]+ s:|a:PKEY"
  openssl s_client -connect michjt19.github.io:443 -servername michjt19.github.io </dev/null 2>/dev/null | grep -E "^ +[0-9]+ s:|a:PKEY"
  ```
- **Monthly:** Supabase → **Advisors → Security Advisor**; resolve new warnings. The two "authenticated can execute SECURITY DEFINER" warnings for `section_leaderboard` and `unit_metrics` are intended.
- **Quarterly:** review `user_roles` admin and trainer holders (query 3.9) and the audit log (after Phase 2).
- **On any suspected leak:** Project Settings → API Keys → roll the affected key; Edge Functions → Secrets → update; Vault → rotate `validation_reminders_cron_secret` and update the Edge Function `CRON_SECRET` to match.
