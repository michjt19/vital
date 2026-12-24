# Plan: self-service account deletion, and the "offline" wording

Date: 2026-12-21 · Status: **decided by Sam, 21 Dec 2026.** Both items shipped: item 2 in PR #24, item 1 with migration `20261221101208_delete_account`.

## Context
The About page went live on 21 Dec 2026 (PR #23), and the reviews left two items open:
1. **No way to delete an account from inside the app.** The About and Help pages say "contact your
   VITAL administrator", but nothing in the app says how to reach one, and the admin queue has no
   delete action. To delete an account today, Sam has to do it by hand in the Supabase dashboard.
2. **"Offline" claims that no longer hold.** VITAL is now a website you sign in to, but some copy
   still describes the old offline single-file version.

---

## Item 1: Delete my account (self-service)

### What exists today
- Every user table cascades on `auth.users` delete: `profiles`, `training_events`, `account_status`,
  `issue_reports`, `validation_entries`, `user_roles` (`supabase/migrations/*`). Deleting the
  auth user therefore removes the whole online record in one step.
- **One blocker:** `content_flags.updated_by` (`20261212104652_issue_reports.sql:28`) references
  `auth.users` with no `on delete` rule, so deleting an admin who has ever set a flag would fail.
- `audit.audit_log` is append-only by design: even the owner can't change or delete entries. Rows
  about a deleted user stay, holding their UUID and the old `account_status` row, which can include a
  `review_note` of up to 200 characters.
- On the device, sign-out already does "sync, then wipe" (`src/main.js:799–814`, `src/signout.js` `wipeLocal`).
- Admin RPCs follow one pattern: `security definer`, `set search_path = ''`, an
  `is_approved() and is_admin()` gate and explicit grants (`20261213071121_account_approval.sql:87–111`).

### Recommended design
**Settings → Account → "Delete account…"**, a new row under "Sign out".

1. **Dialog** (same pattern as `#issueDlg`) that states plainly what is deleted:
   - your profile, training record, validation entries and content reports, from VITAL's database and from this device;
   - "This cannot be undone. Download a copy of your record first" (links to the existing xAPI export in My training);
   - a warning if records on this device have not synced yet (reuse `signOutText`).
   - To confirm, the user types `DELETE`, and only then does the red "Delete my account" button turn on.
2. **Server: new migration `2026122x_delete_account.sql`**
   - `alter table public.content_flags` → `updated_by … on delete set null`.
   - `public.delete_my_account()`: `security definer`, `search_path = ''`, `auth.uid()` required.
     - It refuses if the caller is the **only** admin (error `42501`, "Add another admin first"), so VITAL is never left without an admin.
     - It writes one audit row, `account.delete_self` with actor = target = uid. The row holds no name or email.
     - Then it runs `delete from auth.users where id = auth.uid()`. The cascade removes every row, and the
       auth sessions and refresh tokens go with it.
     - Grants: `revoke all … from public, anon`; `grant execute … to authenticated`.
3. **Client** (`src/auth.js`, new `deleteMyAccount()`; `src/main.js` handler with `data-act="delete-account"`):
   call the RPC, then on success run the same local clean-up as sign-out (`wipeLocal`, `clearRoles`,
   session null) and route to the landing page with a "Your account has been deleted" message. On
   failure, show the error and change nothing locally.
4. **Admin side (optional, see the decisions below)**: a "Delete account" action in the Admin queue's
   Approved and Not approved lists, as `public.admin_delete_account(p_user)` with the same rules and an audit row.
5. **Copy updates.** About → Privacy, About → Support and Help → "Where is my data stored?" become:
   "Delete your account and online records any time in Settings → Account. A record that an account
   existed and was deleted is kept in VITAL's security log, without your name or email."

### Files
- `supabase/migrations/2026122x_delete_account.sql` (new)
- `supabase/tests/security_rls.sql`: new assertions:
  - a user can delete only themselves;
  - every child row is gone afterwards;
  - anon can't call the function;
  - the only admin is refused;
  - an admin who set a flag can be deleted, and the flag stays with `updated_by` null;
  - the audit row exists.
- `ict-sim-engine/engine/src/auth.js`, `src/main.js` and `template.html` (the Settings row, the dialog, the copy)
- `ict-sim-engine/tests/`: a new `account_delete_unit.mjs` (client flow with a stubbed API: success wipes, failure doesn't) and a Playwright check of the dialog's confirm gate.

### Risks
- The deletion can't be reversed. The typed confirmation and the export link are the safeguards.
- Records on the device that haven't synced are lost. The dialog warns about this.
- The migration must be applied to the live Supabase project **before** the client ships. Until
  then the client would call a function that doesn't exist; it shows an error and nothing breaks.
- The append-only audit log keeps the UUID and status history. The new copy says so honestly.

---

## Item 2: The "offline" wording

### What is actually true (checked in source)
- The built page is fully self-contained: there is no `fetch` or service worker, and fonts and 3D are inline.
- Sync is offline-first (`src/sync.js`): if the connection drops, training continues and records queue until you reconnect.
- **But** you need an internet connection to open the site and sign in. Reloading while offline fails, because there is no service worker.

### Changes
| Where | Now | Proposed |
|---|---|---|
| Landing pitch, `template.html:585` | "Army Individual Critical Task training — offline, in any browser." | "Army Individual Critical Task training in your browser." (keep the rest) |
| Help, "Where is my data stored?", `template.html:491` | "Training still works offline; records sync when you reconnect." | "If you lose connection during training, keep going: records sync when you reconnect." |
| `package.json` description (dev-facing) | "Offline, deterministic … (single-file HTML build)" | "Deterministic Army ICT training simulator, served as a website." |
| `engine/README.md:3` (dev-facing) | "copy it anywhere and open it" | Describe the website build and deploy, per CLAUDE.md |

Code comments that say "offline" refer to sync states and stay as they are.

### Files
`ict-sim-engine/engine/template.html`, `package.json` and `README.md`.

---

## Pipeline and shipping
1. Sam's decisions (below) → `sim-engineer` implements → `compliance-reviewer` checks the new copy → `consistency-auditor`
   checks that Privacy, Support and Help agree with each other and with the migration → `qa-verifier`.
2. Apply the migration to the live Supabase project, with Sam's OK, then run `security_rls.sql` there. Every line must read PASS.
3. Ship as two PRs: **the offline wording first** (copy only, low risk), then account deletion.

## Verification
- `bash ict-sim-engine/tests/check.sh csp_ui.py pulled_ui.py` passes, along with the new unit test.
- `security_rls.sql` passes on the live project after the migration.
- Manual test on the live site with a throwaway account:
  - register it and approve it;
  - add a training event;
  - delete it from Settings;
  - confirm that the account can't sign in, that its rows are gone (SQL editor), that the device storage is empty, and that the audit row exists.
- The only-admin refusal shows a clear message.

## Decisions (Sam, 21 Dec 2026)
1. **Who can delete:** self-service in Settings. No admin-side delete for now.
2. **When:** immediately. No grace period.
3. **Content reports:** deleted with the account (the existing cascade).
4. **Wording:** VITAL is a fully online, browser-based platform. If the connection is lost, the site errors, so no copy may
   claim offline use. This replaces the Item 2 table above. Shipped in PR #24: landing page, Help, Settings, registration,
   About, My training, connection-state messages, package.json and README.
