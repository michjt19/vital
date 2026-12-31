# VITAL Platform Roadmap — Design Document

**Status:** History, no longer the plan · **Date:** 2026-12-11 · **Owner:** Sam Casner

> **Read this first (2026-12-23).** Kept because applied migrations and the security audit cite it. Much of it has since changed: trainer and
> leadership features were removed (2026-12-13), the single offline file and the backup file were retired, and the task list is now the 32 SL1 ICTs.
> What holds today: `CLAUDE.md`, and `decisions.md` and `status.md` in `ict-sim-engine/engine/docs/doctrine-2026/`.

**Rule:** This document describes the full build arc from today's foundation to the DHA Fellowship end state and beyond. Each phase is a self-contained work package. Phases do not need to be approved together — each phase gets its own writing-plans invocation before any code is written.

---

## Intent & Why

VITAL's near-term goal is a DHA Innovation Fellowship submission backed by a live, unit-deployed system. The fellowship measures four things: Soldier confidence gain, eval GO rate trend, monthly active users (80%+ of 63 Soldiers), and trainer plan-build time under 15 minutes. Everything built in Phases 1–3 serves those four measures directly.

The long-term goal is official Army adoption — a platform covering all 68W ICTs (~55), Medic Tables I–VIII prep, combat casualty scenarios, and a full trainer dashboard.

---

## Goals

- Soldier signs up once, trains on any device, sees their progress everywhere
- Trainer builds a scheduled training event — date, location, tasks, roster — in under 15 minutes; Soldiers see it on their calendar before it happens
- Platform deploys as a single offline-capable HTML file; auth and sync use the network only when available
- Every view — Soldier and Trainer — stays inside the existing clinical theme and navigation shell
- Build quality is production-grade, not prototype

## Non-Goals

- ICT currency determination (official validation lives on other platforms)
- Undocumented training tracking
- CAC login (possible future, not fellowship scope)
- Tables Prep, Knowledge module, Quizzes, Combat Casualty Scenarios (Phase 4+ — not fellowship scope)
- Approval workflows for training plans — trainer builds solo, publishes, Soldiers see it

## Anti-Goals

- A platform that works great in demos but Soldiers don't open between required events
- A trainer tool that shows data trainers don't understand or can't act on
- Any screen that claims clinical authority

---

## Constraints

- **Offline single file:** `npm run build` must still produce `dist/ict_sim_engine.html` with no CDN links
- **No new runtime libraries** beyond esbuild, Three.js, Supabase JS, embedded fonts
- **Stable IDs:** element `id`, `data-nav`, `data-act`, `data-launch`, `data-f`, `data-mos`, `data-k`, `data-v`, `data-text` attributes never change without a migration
- **Clinical theme:** warm off-white, Inter fonts, Pulse V logo — untouched
- **Training-aid framing:** UI copy always says "training aid / supplements hands-on"; never claims clinical authority
- **Doctrine sourcing:** official Distribution A documents only; every task shows source citation and "last verified" line
- **Backup format:** `ictse-backup` JSON is append-only; old backups must always restore without data loss
- **Event IDs:** existing localStorage events use sequential numeric IDs. The sync layer must add a client-generated UUID (`crypto.randomUUID()`) to each new event before writing to Supabase. Old events (no UUID) get a UUID derived from `${userId}-${ts}-${type}-${ict}` on first sync. Deduplication is by this UUID, not by ts.

---

## Approaches Considered

### A — Big bang: build everything in one phase
Write cloud sync, trainer dashboard, three new ICTs, gamification, and Tables Prep together.

**Rejected:** Nothing ships until all of it works. If any piece stalls, nothing deploys. Too risky for a fellowship deadline.

### B — Layered vertical slices (chosen)
Each phase delivers one complete, shippable capability. Phase 1 makes the Soldier experience whole. Phase 2 makes the Trainer dashboard real. Phase 3 adds content and engagement. Fellowship submits after Phase 2 or 3 depending on timeline.

**Why:** Each phase stands alone. If the fellowship deadline lands between phases, the live system already shows measurable impact.

### C — Trainer dashboard first
Build what trainers want before polishing the Soldier experience.

**Rejected:** Trainer data is only as good as the Soldier data feeding it. Without cloud sync and a critical mass of Soldier records, the trainer dashboard shows nothing useful.

---

## Phase 1 — Soldier Experience Complete

**Delivers:** Profile synced from Supabase into the shell, training records synced to the cloud (write-on-completion, offline queue), password reset, three new ICT packages. After Phase 1, a Soldier can sign up on any device, train, and pick up where they left off on a different device.

---

### 1.1 Profile hydration

**Problem:** Supabase auth is live but the shell's learner name, rank, MOS, and unit still come from localStorage prefs. After login, the user has to re-enter their name in Settings.

**Fix:** On boot, after `getSession()` resolves with a session, fetch the `profiles` row and merge `full_name`, `rank`, `mos`, `unit` into the shell's learner state and prefs. The `profiles` table already exists. Settings still writes back to both localStorage and Supabase on save.

**Boot behavior (offline):** If `getSession()` returns a session but the network is unreachable, the profile fetch fails silently — the shell shows whatever is in localStorage prefs. No spinner, no error. The profile updates on next successful network connection.

**Files:**
- `src/auth.js` — add `getProfile(userId) → Promise<profile|null>` (reads `profiles` table)
- `src/main.js` — after session resolves in boot sequence, call `getProfile`, write result into `store.setLearner({ name: profile.full_name, unit: profile.unit })` and `prefs.mos = profile.mos; prefs.rank = profile.rank`
- `src/engine/store.js` — `setLearner` already exists; add `rank` field to learner record

**Supabase:** No schema changes.

---

### 1.2 Cloud sync of training records

**Design:** Sync the `ictse.events.v1` localStorage log to a Supabase `training_events` table. Write-on-completion (not streaming). On login, pull events the local log doesn't have and merge by client UUID. The localStorage log remains the source of truth for the offline case; Supabase is a mirror.

**Event UUID scheme (my call):** New events (created after this feature ships) are assigned a `uuid` field via `crypto.randomUUID()` before they are appended to the local log. Legacy events (no `uuid`) are assigned a deterministic UUID on first sync: `uuid5-namespace(userId + '|' + ts + '|' + type + '|' + ict)`. In practice, a simple `${userId}:${ts}:${type}:${ict}` hex hash suffices since these are stored in a jsonb `payload` field and collisions are vanishingly rare with real timestamps.

**Conflict resolution (my call):** Last-write-wins by `ts`. If two events share the same client UUID (should not happen with `crypto.randomUUID()`, but clocks can skew), the event with the larger `ts` wins. Deduplication is idempotent — pushing the same event twice is a no-op.

**Offline behavior:** Events queue in localStorage. On network connection (detected via `navigator.onLine` + `online` event), flush new events (those with `uuid` not yet in Supabase) to Supabase. If the flush fails (network unreachable despite `onLine`), retry with exponential backoff: 5s, 30s, 5m. Max 3 retries per session; on failure, leave the queue intact for next session.

**Token expiry offline (my call):** Supabase JWT expires in 1 hour by default. If the token is expired when a sync is attempted, call `sb.auth.refreshSession()` first. If refresh fails (truly offline), skip the sync silently — events stay in the queue.

**Supabase schema (new table):**
```sql
create table public.training_events (
  id          uuid primary key default gen_random_uuid(),
  client_uuid text not null,
  user_id     uuid references auth.users not null,
  ict_id      text not null,
  event_type  text not null,
  payload     jsonb not null,
  ts          bigint not null,
  created_at  timestamptz not null default now(),
  unique (user_id, client_uuid)
);
alter table public.training_events enable row level security;
create policy "users own events" on public.training_events
  for all using (auth.uid() = user_id);
-- Trainer read policy added in Phase 2
```

**Marshaling:** Client event `{ id, ts, type, ict, mode, go, time, errors, ... }` maps to Supabase row as: `client_uuid = event.uuid`, `ict_id = event.ict`, `event_type = event.type`, `payload = event` (full object), `ts = event.ts`. On pull, the full `payload` object is merged back into the local log.

**Files:**
- `src/auth.js` — add `pushEvents(userId, events[]) → Promise<void>`, `pullEvents(userId, sinceTs) → Promise<events[]>`
- `src/engine/store.js` — assign `uuid` on event creation; add `syncPush()` and `syncPull()` methods; persist a `lastSyncTs` in localStorage
- `src/main.js` — call `syncPull()` on boot after session; wire `online` event to `syncPush()`; call `syncPush()` after each run completion

---

### 1.3 Password reset

**Flow:**
1. Login view: "Forgot password?" link below the submit button → shows inline `#v-forgot` section (not a new view, same HTML section) with one email field
2. Submit calls `sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname + '#recovery' })`
3. Success: show "Check your email" message; no redirect
4. User clicks magic link in email → browser opens the app with Supabase appending `?type=recovery&access_token=...&refresh_token=...` as query params (not a hash fragment — Supabase's actual format)
5. On boot, `route()` checks `new URL(location.href).searchParams.get('type') === 'recovery'`. If so, extract `access_token` and `refresh_token`, call `sb.auth.setSession({ access_token, refresh_token })`, then redirect to `#reset-password`
6. `#v-reset-password` section: one password field + confirm field → submit calls `sb.auth.updateUser({ password })`
7. On success: clear query params from URL (`history.replaceState({}, '', location.pathname + '#dashboard')`), set session, route to `#dashboard`
8. Offline: if Soldier clicks "Forgot password?" with no network, disable the submit button and show "Password reset requires a network connection."

**New HTML sections (in `template.html`):** `v-forgot` (inline in `v-login`), `v-reset-password`
**New DOM IDs:** `forgotEmail`, `forgotSubmit`, `forgotMsg`, `forgotBack`, `resetPw`, `resetPwConfirm`, `resetSubmit`, `resetMsg`
**Files:** `template.html`, `src/auth.js` (add `sendPasswordReset`, `updatePassword`), `src/main.js` (boot checks query params before first route)

---

### 1.4 Three new ICT packages

> **Skipped (Sam, 2026-12-12):** new ICT packages (1.4 and 3.1) are deferred until current Distribution A source documents are in hand.

Build using the existing `src/ict/{id}/{scene,config,anatomy,index}.js` pattern. All three share the existing casualty mesh. Each must pass `validatePackage()` before merge. Each gets 15–20 question bank items and full objectives.

**Package: NPA — Nasopharyngeal Airway**
- Region: `head`. Steps: ~8 (size selection, lube, insert, confirm airway, secure). Shared head anatomy with ND (same anatomy.js, different hotspot). Tool models: NPA tube (parametric cylinder with flange), water-based lube packet. Task number: pending Distribution A confirmation.

**Package: PIV — Peripheral IV**
- Region: `forearm`. Steps: ~10 (tourniquet, site selection, prep, catheter insert, flash confirmation, advance catheter, remove needle, connect line, secure, rate set). Tool models: IV catheter (parametric cylinder + retractable needle), IV line + bag, tourniquet (reuse from TQ scene). Task number: pending.

**Package: PB — Pelvic Binder**
- Region: `pelvis`. Steps: ~6 (position, place binder, landmark symphysis pubis, tighten, secure buckle, document). Tool model: SAM Pelvic Sling (parametric belt + orange buckle indicator, closes like TQ strap). Task number: pending.

**Tool models (my call):** All tool models are procedurally generated Three.js geometry — no external model files. This keeps the offline single-file constraint. Complexity matches the existing TQ, IO, and ND tools.

**Step interaction types** (my call, following existing patterns):
- NPA: `onDrop` (place tube at naris), `onHandleEnd` (insert gesture), `onTap` (confirm landmarks)
- PIV: `onDrop` (place tourniquet, catheter), `onHandleEnd` (IV insert gesture), `onTap` (flash confirm, advance)
- PB: `onDrop` (place binder), `onHandleEnd` (tighten gesture like TQ strap), `onTap` (buckle confirm)

**Doctrine note:** All three ship without official task numbers. Registry validation warns "SME verification pending." The `pkg.TASK.number` field holds a placeholder string (`"Pending — 68W STP"`). Once Sam confirms Distribution A source pubs, task numbers are added and `pkg.TASK.verified` is set to `true`.

**Files (per package):** `src/ict/npa/config.js`, `scene.js`, `anatomy.js`, `index.js` — same structure as existing packages. Register in `main.js`.

---

## Phase 2 — Trainer Dashboard

**Delivers:** Trainer role, solo-built training plans (scheduled events on a 30/60/90 day calendar), roster readiness, unit heat map, weak spots analysis, and training plan builder. After Phase 2, a trainer can see who's ready, build a scheduled training event in under 15 minutes, and Soldiers see the upcoming event on their dashboard.

---

### 2.1 Roles and org structure

**Supabase schema (new tables):**
```sql
-- Org tree: MTF > Unit > Section
create table public.org_units (
  id        uuid primary key default gen_random_uuid(),
  parent_id uuid references public.org_units,
  name      text not null,
  kind      text not null check (kind in ('mtf','unit','section')),
  created_at timestamptz not null default now()
);

-- Role assignments (one row per user per role)
create table public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  role        text not null check (role in ('soldier','trainer','leadership','admin')),
  unit_id     uuid references public.org_units,
  granted_by  uuid references auth.users,
  granted_at  timestamptz not null default now(),
  audit_note  text
);
alter table public.user_roles enable row level security;
create policy "users see own role" on public.user_roles
  for select using (auth.uid() = user_id);
create policy "admin manages roles" on public.user_roles
  for all using (
    exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin')
  );
```

**Role request flow:** Soldier taps "Request trainer access" in Settings. This creates a row in a `role_requests` table (status: `pending`). Admin approves or denies in the admin queue view (Phase 2.6), which inserts into `user_roles` (approve) or updates request status to `denied`. Trainers cannot approve other trainers — the approval path in the admin queue is only accessible to `admin` role (enforced by RLS).

```sql
create table public.role_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  role        text not null,
  unit_id     uuid references public.org_units,
  status      text not null default 'pending' check (status in ('pending','approved','denied')),
  reviewed_by uuid references auth.users,
  reviewed_at timestamptz,
  note        text,
  created_at  timestamptz not null default now()
);
alter table public.role_requests enable row level security;
create policy "users see own requests" on public.role_requests
  for select using (auth.uid() = user_id);
create policy "users create own requests" on public.role_requests
  for insert with check (auth.uid() = user_id);
create policy "admin reviews requests" on public.role_requests
  for update using (
    exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin')
  );
```

**Shell change (my call):** On boot, after session and profile resolve, fetch the current user's `user_roles` row. Store as `let userRole = 'soldier'`. If `trainer` or `admin`, reveal the `[data-nav="trainer"]` sidebar link (hidden by CSS by default). If `admin`, also reveal `[data-nav="admin"]`.

**Notification of approval (my call):** No push notification. Next time the Soldier opens the app, their role has been updated and the trainer nav appears. Simple.

---

### 2.2 Trainer — Roster Readiness

A table of every Soldier in the trainer's section(s): name, rank, MOS, skill level, # tasks current, # tasks due (≤30 days), # tasks overdue, last active date. Sortable by any column. Click a row → read-only view of that Soldier's training record (same `renderRecords()` layout, but pulls from Supabase `training_events` for that `user_id`).

**RLS addition to `training_events`** (Phase 2 migration):
```sql
create policy "trainers see unit events" on public.training_events
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.user_roles tr
      join public.user_roles sr on sr.unit_id = tr.unit_id
      where tr.user_id = auth.uid()
        and tr.role = 'trainer'
        and sr.user_id = training_events.user_id
    )
  );
```

**Files:** `src/main.js` — add `renderTrainer()` and sub-view `renderRoster()`. Trainer views live under `#v-trainer` with internal sub-navigation (roster / heat map / weak spots / plans).

---

### 2.3 Trainer — Unit Heat Map

Grid: ICT tasks (rows) × Soldiers in section (columns). Cell color: green (GO, current), amber (due ≤30 days), red (overdue or ≥2 consecutive NO-GO evals), gray (no data). Hover a cell: last eval date, GO/NO-GO count, most-missed step name. Click a cell: drawer showing that Soldier's attempts on that ICT.

**Rendering (my call):** HTML `<table>` with inline `background-color` per cell, not a canvas. Soldier names truncated to 12 chars + tooltip. Responsive: on mobile, the table scrolls horizontally inside a `tablewrap`.

---

### 2.4 Trainer — Weak Spots

Aggregate of most-missed steps and most-common critical errors across the section, filtered by ICT and time window. Table columns: task, step title, miss rate (%), critical (yes/no), # Soldiers affected. Sorted by miss rate descending. Time-filter: rolling 30 / 60 / 90 days from today.

**Partial data (my call):** If fewer than 3 Soldiers have data in the window, show results with a footnote "fewer than 3 Soldiers — results may not be representative." Never suppress results entirely.

---

### 2.5 Trainer — Training Plan Builder & Calendar

**What a training plan is:** A scheduled training event with a title, date, time, location, duration, a list of ICT tasks to be practiced, and a roster of attending Soldiers. Trainer creates it solo, publishes it, and Soldiers see it immediately.

**Supabase schema (new tables):**
```sql
create table public.training_plans (
  id           uuid primary key default gen_random_uuid(),
  created_by   uuid references auth.users not null,
  unit_id      uuid references public.org_units not null,
  title        text not null,
  event_date   date not null,
  event_time   time,
  location     text,
  duration_min int,
  notes        text,
  status       text not null default 'published' check (status in ('draft','published')),
  created_at   timestamptz not null default now()
);

create table public.plan_tasks (
  id       uuid primary key default gen_random_uuid(),
  plan_id  uuid references public.training_plans on delete cascade not null,
  ict_id   text not null
);

create table public.plan_attendees (
  id       uuid primary key default gen_random_uuid(),
  plan_id  uuid references public.training_plans on delete cascade not null,
  user_id  uuid references auth.users not null,
  unique (plan_id, user_id)
);

alter table public.training_plans enable row level security;
alter table public.plan_tasks enable row level security;
alter table public.plan_attendees enable row level security;

-- Trainers manage plans for their unit; Soldiers see plans they're on
create policy "trainers manage plans" on public.training_plans
  for all using (
    auth.uid() = created_by
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role in ('trainer','admin') and r.unit_id = training_plans.unit_id)
  );
create policy "attendees see plan" on public.training_plans
  for select using (
    exists (select 1 from public.plan_attendees a where a.plan_id = training_plans.id and a.user_id = auth.uid())
  );
create policy "plan tasks follow plan" on public.plan_tasks
  for all using (
    exists (select 1 from public.training_plans p where p.id = plan_tasks.plan_id and (p.created_by = auth.uid() or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role in ('trainer','admin'))))
  );
create policy "attendees visible to trainer" on public.plan_attendees
  for all using (
    auth.uid() = user_id
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role in ('trainer','admin'))
  );
```

**Builder flow (Trainer creates a plan):**
1. Tap "New Plan" → form: title, date, time, location, duration
2. Pick tasks from a checklist of available ICTs
3. For each selected task, the system shows which Soldiers in the section need it most (overdue or not-started) — pre-checks those Soldiers on the roster
4. Trainer adjusts roster manually
5. System shows equipment needed (each ICT config already lists required equipment in its `TASK.equipment` field — this needs adding to ICT configs as Phase 1.4 work)
6. Tap "Publish" → rows written to `training_plans`, `plan_tasks`, `plan_attendees`
7. No approval step — published immediately

**Calendar view (Trainer):** 30 / 60 / 90 day toggle. Month-grid layout showing dots for event days. Click a date → event card expands below: title, location, tasks, attendee count, roster list. Edit and delete buttons on each event card.

**Soldier dashboard — "Upcoming Training" card:** Fetched from `plan_attendees` join `training_plans`. Shows next 2 upcoming events: event name, date, location, task list. Each task links to its task detail. "Prep" button queues all tasks on that plan for practice. Card is hidden if no upcoming events.

**Export (my call):** PDF export of a single plan — title, date, location, task list with step counts, roster with names and ranks, equipment list. Uses `window.print()` with a print stylesheet, same pattern as the existing transcript print.

---

### 2.6 Admin Queue View

Gated to `admin` role. Lives at `#v-admin`, linked in sidebar nav (hidden for non-admins).

Sections:
- **Pending role requests:** table of open `role_requests` rows — name, rank, unit, role requested, date. Approve (opens a unit-assign modal then inserts `user_roles`) / Deny (with optional note, updates request status).
- **Org structure:** Add / rename MTF, Unit, Section. Table showing current tree.
- **Issue queue** (Phase 3.4 — the table is defined here but populated later): open issues, status filter, "mark under review" / "mark resolved" actions.

---

## Phase 3 — Content, Engagement & Fellowship Polish

**Delivers:** Remaining high-priority ICTs, confidence pre/post survey (Fellowship Measure #1), gamification (streaks, weekly goal, badges), "Report an issue" button, and Soldier validation tracker with email reminders. After Phase 3 the platform is fellowship-ready.

---

### 3.1 Remaining ICTs (content sprint)

> **Skipped (Sam, 2026-12-12):** deferred with 1.4 until source documents are in hand.

Build remaining ICTs available from confirmed Distribution A source pubs. Prioritization: tasks where Table failure is most common (from baseline numbers Sam will pull — Follow-up #3). 3–5 more packages expected before fellowship submission. Architecture unchanged from Phase 1.4 pattern.

---

### 3.2 Confidence pre/post survey (Fellowship Measure #1)

**UX:** One-question modal before each **eval** run only (not practice): "How confident are you performing this task right now? 1 · 2 · 3 · 4 · 5". Tap a number to dismiss. If the Soldier dismisses without answering (tap outside, Escape), record `null` — never block task progression. After debrief, same modal again: "How confident do you feel now?" Same tap-to-dismiss behavior.

**Storage (my call):** `confidence_pre` and `confidence_post` are top-level fields on the `run.completed` event in the payload: `{ ..., confidence_pre: 3, confidence_post: 5 }`. Null means skipped. The existing event structure is a flat object in a jsonb column — adding fields is non-breaking.

**Dashboard display:** Task detail view shows the running average delta (post − pre) across all eval runs for that task. If fewer than 3 responses, show "—". Dashboard KPI strip adds a "Confidence gain" tile once ≥5 eval runs have both values.

**Files:** `src/engine/runner.js` (inject modal before eval start and after debrief), `src/engine/store.js` (extract confidence delta in `progress()`), `src/main.js` (render delta on task detail and dashboard)

---

### 3.3 Gamification: streaks, weekly goal, badges

**Streak:** Consecutive calendar days with ≥1 completed run. Computed from `training_events` on dashboard render. Shown in dashboard header as a flame icon + count.

**Weekly goal:** Default 3 sims/week (Soldier can change in Settings: 1–7). Progress ring on dashboard. Week = Mon–Sun.

**Badges (my call — Sam can add/remove from this list):**
| Badge | Trigger |
|---|---|
| First Run | First run of any kind completed |
| First GO | First evaluation GO |
| Orientation Complete | `orientation.completed` event |
| 5-Day Streak | 5 consecutive active days |
| 30-Day Active | 30 unique active days total |
| First ICT Checked Off (was Task Complete) | First `ict.completed` event for any task |
| All 68W ICTs Complete (was All 68W GO) | All registered 68W ICTs have status `complete` |
| Sharpshooter | 3 consecutive eval GOs on the same ICT |

**Leaderboard:** Opt-in per Soldier (toggle in Settings). Section-scoped. Metric: tasks completed this month, tie-broken by eval GO rate. Off by default. Trainers can enable for their section (a toggle in Trainer settings). Leaderboard shows rank + first name + last initial only — never MOS, unit, or score detail. Recomputed on dashboard load from `training_events`. If section has fewer than 4 opted-in Soldiers, leaderboard is not shown (privacy — my call).

**Badge storage (my call):** Badges are computed from `training_events` on demand — no separate table. A badge is "earned" if the trigger condition is met in the event log. The first time a badge is earned, a toast fires and an `achievement.earned` event is appended to the log (so the toast only fires once). This is the only new event type added.

**Files:** `src/main.js` (badge computation, streak, weekly ring, leaderboard), `src/engine/store.js` (streak/weekly helpers), `template.html` (streak chip in dashboard header, leaderboard section, badge shelf)

---

### 3.4 "Report an issue" button

Present on every step panel (inside the runner), every knowledge-check question, and every task detail view. Auto-captures: `ict_id`, `step_id` or `question_id`, timestamp. Soldier adds optional free-text note (max 500 chars). Posts to `issue_reports` Supabase table. Requires a network connection — if offline, queues and sends on next connection (same mechanism as event sync).

Flagged content: a boolean `under_review` field in each ICT config (`pkg.TASK.under_review`). When set to `true`, the registry shows an "⚠ Under review" badge on the task card and task detail view. Admin marks content under review from the admin queue.

**Supabase schema (new table):**
```sql
create table public.issue_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users,
  ict_id      text,
  step_id     text,
  question_id text,
  note        text check (length(note) <= 500),
  status      text not null default 'open' check (status in ('open','under_review','resolved')),
  created_at  timestamptz not null default now()
);
alter table public.issue_reports enable row level security;
create policy "users submit reports" on public.issue_reports
  for insert with check (auth.uid() = user_id);
create policy "admin manages reports" on public.issue_reports
  for all using (
    exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin')
  );
```

**Anonymity (my call):** `user_id` is stored for deduplication but the admin queue displays only "Soldier (pseudonymous)" — never name, rank, or unit. Soldiers cannot see the status of their own reports; the submit confirmation just says "Received — the admin will review." *Changed 2026-12-29 (Sam): Soldiers see their own reports, the status and any reply, and can answer a question. The admin still never sees who sent one. See status.md.*

---

### 3.5 Validation tracker & reminders

Soldier self-enters ICT validation dates and expiration dates (reference only — these do not affect official currency). Dashboard shows upcoming expirations in a card. Email reminders sent 30 and 7 days before each expiration.

**Supabase schema (new table):**
```sql
create table public.validation_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users not null,
  ict_id          text not null,
  validated_date  date,
  expiration_date date,
  note            text,
  created_at      timestamptz not null default now()
);
alter table public.validation_entries enable row level security;
create policy "users own entries" on public.validation_entries
  for all using (auth.uid() = user_id);
```

Soldiers can edit and delete their own entries. No validation on dates — if they enter a past expiration, it shows as "Expired" immediately. Reminder emails use a Supabase Edge Function (or Supabase scheduled function) that runs daily, queries entries where `expiration_date = current_date + 30` or `+ 7`, and sends via Resend (Supabase's email provider). If an entry is deleted after a reminder is queued, no second reminder is sent (the daily query won't find it).

Trainer roster view shows upcoming Soldier-entered expirations in a column ("Soldier-reported expiry") with a footnote: "Self-reported reference only. Not official validation status."

---

## Phase 4 — Tables Prep (Post-Fellowship)

Per-Table checklist linking relevant ICTs, mock Table runs (timed, randomized, chained tasks), Table readiness score per Soldier, trainer readiness trend across the section, AAR with per-step breakdown. Not fellowship scope. Design TBD pending availability of Table lane sheets.

**Groundwork built (2026-12-12, no doctrine content):** practice lanes — chained, optionally timed and randomized evaluation runs with a combined AAR, trainer-built per section or self-built — plus an empty `OFFICIAL_LANES` slot in `src/lanes.js` where official Tables load as data (with a required source citation) once the lane sheets arrive. Design: `docs/superpowers/specs/2026-12-12-content-free-build-design.md`. The same build added the unit metrics view (all four fellowship measures), plan-build timing, and the dashboard nudge.

---

## Phase 5 — Combat Casualty Scenarios (Post-Fellowship)

Real-time physiology responding to Soldier actions and timing, MARCH-PAWS flow, aid bag simulation with realistic load limits, AAR with DA 7742 rendering. Not fellowship scope. Requires releasable DA Form 7742 mapping (Sam's Follow-up #6) and significant 3D engine work.

---

## Calls Made (builder decisions — Sam can override any of these)

| Decision | Rationale |
|---|---|
| Cloud sync is write-on-completion, not streaming | Simpler, no websocket dependency, works with the offline model |
| Event deduplication by client UUID (`crypto.randomUUID()`) | Server-generated UUIDs break client-side dedup; client UUID is deterministic and idempotent |
| Legacy event UUID = hash of `userId:ts:type:ict` | Deterministic, collision-safe for real timestamps |
| Conflict resolution is last-write-wins by `ts` | Events are immutable facts; duplicates with same UUID are identical |
| Offline sync retry: 5s / 30s / 5m, max 3 | Avoids hammering network; preserves events in queue |
| Token refresh before sync | Avoids silent sync failure on expired JWT |
| Profile hydration fails silently if network unreachable | No spinner on boot for offline users |
| Training plans are solo-build, no approval workflow | Sam confirmed: trainer builds solo, publishes, done |
| Training plan export via `window.print()` | No new library; consistent with existing transcript print |
| Confidence survey blocks on tap only, never on dismiss | Low friction; don't gate training on a survey |
| Confidence survey `null` if skipped | Never block progression; `null` excluded from delta average |
| Badges computed on demand, not stored | Events already contain everything; avoids a computed-state table |
| Leaderboard hidden if fewer than 4 opted-in Soldiers | Privacy; a section of 3 makes individual scores trivially identifiable |
| Issue reports display "Soldier (pseudonymous)" to admin | Protects safe-space principle |
| Reminder emails via Supabase Edge Function + Resend | No new server infrastructure; Supabase already in use |
| `under_review` flag lives in ICT config file | Config is auditable source; registry checks it at load |
| NPA, PIV, PB tool models are procedurally generated Three.js | Offline single-file constraint; no external assets |
| Role checks use SECURITY DEFINER helpers in a non-exposed `private` schema (2.1) | The spec's `exists (select … from user_roles)` policy on `user_roles` recurses infinitely under RLS |
| Soldiers self-select their section (`user_roles` role `soldier`, one per user); every other role is admin-granted (2.1) | The roster (2.2) needs section membership; a Soldier only exposes their own data by joining |
| `admin` is never requestable; the first admin is granted once by SQL (2.1) | No path from the app to admin; the request check constraint allows only trainer/leadership |
| Approve/deny runs through one `review_role_request` RPC (SECURITY INVOKER) (2.1/2.6) | Grant and request status change together or not at all; RLS still applies to every write |
| Admin queue ships with 2.1 (requests + org structure; issue queue waits for 3.4) | Without it, no request can be approved, so 2.1 would not be usable |
| `leadership` role shows no extra nav until leadership views exist | Avoids an empty page |
| Trainer views share the Soldier's own progress rules (`engine/progress.js`) (2.2) | A trainer and a Soldier can never see different statuses for the same record |
| Roster omits "skill level" (2.2) | `profiles` has no skill-level field; rank is shown in the name instead |
| `run.completed` now records `errorLog: [{step, code}]` (additive field) (2.4) | Weak spots need per-step misses; older runs lack it and are counted separately, never as zero misses |
| Weak spots use evaluation runs only; miss rate = runs with ≥1 error on the step ÷ evaluation runs of that task (2.4) | Evaluation is the graded mode; counting per run stops one bad run with repeated errors from inflating the rate |
| Heat map adds an "in progress" state (gray, labelled …) (2.3) | Distinguishes started-but-not-GO from no data without adding a fifth colour |
| Plans RLS is per section, not per role (2.5) | The spec's policies let any trainer edit any unit's plan tasks and rosters; attendees must be Soldiers of the plan's section |
| Plans save through one `save_training_plan` RPC (SECURITY INVOKER) (2.5) | Plan, tasks and roster change together or not at all |
| "Prep" on the Soldier's card opens the first plan task that isn't GO-current, in practice mode (2.5) | The app has no practice queue; this is the smallest honest version of "queue tasks for practice" |
| Delete asks for a second click ("Confirm delete"), not a browser dialog (2.5) | Browser dialogs block the page; an inline confirm is auditable and testable |
| New plans cannot be dated in the past; edits of past plans are allowed (2.5) | Prevents typos on create without locking old records |
| Confidence questions are inline (intro + top of the after-action review), not a modal (3.2) | Never blocks; works with keyboard and scripted test flows; one tap answers |
| Pre answer lives on `run.completed` as `confidence_pre`; post is a new `run.confidence` event linked by run uuid (3.2) | `run.completed` is written before the debrief appears, and events are append-only |
| `confidence_pre` is omitted when the question was not shown (debrief retry, targeted practice), `null` when shown but skipped (3.2) | Keeps "not asked" distinct from "declined" for the fellowship measure |
| Confidence data excluded from xAPI export (3.2) | Survey answers, not learning statements |
| Streak/weekly counts: `run.completed` (any mode) + `practice.completed`; week is Mon–Sun local time (3.3) | Matches spec "completed run"; local week matches the Soldier's calendar |
| Weekly goal stored as a device preference (3.3) | No server change; resets to 3 on a new device |
| "All 68W ICTs Complete" (was "All 68W GO") = every 68W ICT available in this build is GO and current (3.3) | Badge stays meaningful as packages are added (it can be lost when a new 68W ICT ships) |
| Badge toast only when this device records training, never on sync pull (3.3) | Avoids a burst of old toasts on a new device; `achievement.earned` syncs so it never repeats |
| Leaderboard: both the Soldier opt-in and the trainer's section switch must be on; viewer must be opted in (3.3) | Reciprocal privacy: you see it only if you are on it |
| Leaderboard computed by a SECURITY DEFINER function returning rank + "First L." + is-me only (3.3) | Soldiers cannot read peers' events; no counts, MOS or unit leave the database |
| "This month" for the leaderboard = calendar month in UTC (3.3) | Server-side and unambiguous; differs from local month by at most hours |
| Leaderboard names: first word + initial of last word of the profile name; one word → initial only; blank → "Soldier" (3.3) | Never exposes a full surname |
| Under-review flag is a server table (`content_flags`), not `pkg.TASK.under_review` (3.4) | An admin can flag from the queue without a code release; cached on the device for offline |
| Reports carry a device `client_id`; a duplicate (23505) counts as delivered (3.4) | Offline re-sends never double-file; Postgres row security does not allow skip-on-conflict inserts here |
| Report outbox is per account on the device and sends on sign-in, on reconnect, and after each submit (3.4) | Same reliability as event sync; a report written by one account is never sent under another |
| Report inserts cannot set their own status; admin queue query never selects `user_id` (3.4) | Pseudonymous by construction, not just by display |
| Validation entries need a task and at least one date; past expirations allowed and shown "Expired" (3.5) | An entry with no dates tracks nothing; otherwise no date rules, per spec |
| Validation task list = every catalog task (planned ones get `cat:<slug>` ids), not just sim packages (3.5) | Soldiers hold validations for tasks VITAL does not simulate yet |
| Validation entries are online-only (no device copy) (3.5) | Server table with trainer visibility; the card says so when offline |
| Trainer roster shows each Soldier's earliest expiry (expired first) with the "Self-reported reference only" footnote (3.5) | Most urgent item at a glance; never presented as official status |
| Reminder email function deployed and scheduled daily, but inert until a Resend key and verified sender are set (3.5) | External account and domain are Sam's call; function rejects calls without the CRON_SECRET header |
| Plan-build time = visible time from "New plan" to a successful publish, recorded as a `plan.built` event on the trainer's device; edits are not timed | No RPC change; cancelling discards the timer; hidden-tab time is not counted |
| Unit metrics come from one SECURITY DEFINER function returning monthly aggregates only, scoped to the caller's sections (trainer → own sections, leadership → their unit's subtree, admin → all) | Leaders never read individual records; same pattern as the leaderboard |
| Leadership access is requestable in Settings; the admin picks the unit level (MTF/unit/section) at approval | Leaders lead units, not single sections |
| Monthly active = ≥1 completed run or practice in the UTC calendar month, among Soldiers currently in the sections | Matches the streak rule; current membership keeps the denominator honest |
| Lane clock = sum of time on task across the lane's runs; lane GO = every task GO and within the limit; a NO-GO does not stop the lane | Deterministic on every device; practice value of finishing the lane |
| Lanes run evaluation only, one attempt per task, and never ask the confidence questions (field omitted = not asked) | Keeps lane runs comparable and the fellowship confidence measure clean |
| No composite "readiness score" | A new opaque number would invite misreading as competence; lane results and the ready % already exist |
| Nudge: at most one line, first match of plan-prep → overdue → idle ≥7 days → one run short of weekly goal; "Not today" hides that kind for the day | Points at a useful action without nagging |
| Trainer roster tags Soldiers inactive ≥14 days | Supports the anti-goal "Soldiers don't open it between required events" |

---

## Open Questions for Sam (non-blocking — answer before Phase 3 builds)

1. **Baseline numbers** (Follow-up #3): Table VIII / I–VII first-time GO rate this year; # retests + estimated hours; % of 68Ws current on ICTs; average sustainment time per Soldier per month. Required to set fellowship measure targets and prioritize Phase 3.1 ICT content.
2. **New ICT prioritization** (Phase 3.1): Which tasks to build first depends on where Table failures are concentrated. Sam to confirm once baseline numbers are in.
3. **Weekly goal default** (Phase 3.3): 3 sims/week is my call. If the unit's training tempo makes that unrealistic, adjust before launch.
4. **DA Form 7742 mapping** (Follow-up #6 — Phase 5 only): Sam to upload a releasable copy when available.
5. **Equipment field in ICT configs** (Phase 2.5 prerequisite): The training plan builder shows equipment needed for each task. This requires a `TASK.equipment` array in each ICT config. Currently missing. Builder will add it to all 4 existing packages as part of Phase 1.4 / Phase 2.5 work, using the existing kit lists as source. Sam to confirm items are accurate before Phase 2 ships.
