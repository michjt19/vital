# Content-free build: fellowship metrics, practice lanes, nudges — Design

**Status:** Builder-owned (Sam: "You have full control … execute", 2026-12-12) · **Date:** 2026-12-12
**Scope rule:** Nothing here needs a source document. No doctrine content (task lists of Medic Tables, standards, time limits) is invented. Official Tables arrive later as data in a slot built now.

## Intent & why

The fellowship measures four things: confidence gain, eval GO-rate trend, monthly active users (80%+ of enrolled Soldiers), and trainer plan-build time under 15 minutes. Three are already recorded; none are reported anywhere a leader can see them, and plan-build time is not recorded at all. Phase 4 (Tables Prep) is blocked on lane sheets, but its engine — chaining several tasks into one timed, graded run with a combined after-action review — is content-free. And the anti-goal "Soldiers don't open it between required events" has no counter yet.

## Goals

1. **Plan-build timing** — record how long a trainer actually spends building each new plan.
2. **Unit metrics view** — the four fellowship measures, month by month, for the caller's scope, exportable as CSV.
3. **Practice lanes** — a lane is an ordered set of existing ICTs run back to back in evaluation mode on one clock, with an optional time limit and a combined AAR. Trainers publish lanes to their section; Soldiers can also build a quick lane for themselves. Official Medic Tables later load as data into the same structure.
4. **Nudges** — one in-app line on the Soldier's dashboard pointing at the most useful next action (upcoming plan, overdue task, lapsed habit, weekly goal within reach).

## Non-goals

- Any official Table content, standard or time limit.
- A composite "readiness score" beyond what exists (ready % ring). A new opaque score would invite misreading as competence; lane results stand on their own.
- Email/push nudges (email needs the Resend key; push needs a service worker, which conflicts with the single-file rule).

## Anti-goals

- A lane screen that looks like an official Table or a GO that looks like Table credit.
- Metrics that expose an individual Soldier to leadership.
- A nudge that nags (more than one line, or shown when nothing useful applies).

## Constraints

Project CLAUDE.md non-negotiables apply: offline single file, no new runtime libraries, stable IDs (only additions), training-aid copy, append-only backup format. Event additions are additive fields/types only.

## Approaches considered

**Plan-build time.** (a) new `build_seconds` column set through `save_training_plan` — needs a signature change (drop + recreate the RPC). (b) a `plan.built` event in the trainer's own synced event log — no schema change, append-only, same sync path as everything else. **Chosen: (b).**

**Metrics data access.** (a) let leadership read `training_events` through RLS — exposes every Soldier's record. (b) a SECURITY DEFINER function that returns only monthly aggregates for the caller's scope. **Chosen: (b)**, same pattern as `section_leaderboard`.

**Lane chaining.** (a) a new runner — duplicates the engine. (b) a thin lane session in the shell that opens each package in the existing runner with a `lane` option; the runner only changes its intro (evaluation forced, no confidence question) and its debrief buttons (Next task / Finish lane). **Chosen: (b).**

## Design

### 1. Plan-build timing
- Opening **New plan** starts a timer; it counts only while the page is visible (`visibilitychange`). Cancel discards it. Editing an existing plan is never timed.
- On a successful publish the trainer's device appends `plan.built { plan, unit, sec }` (whole seconds). It syncs like any event (`ict_id` = '').
- The publish confirmation shows the time ("Built in 6 min 12 s").
- `PLAN_TARGET_SEC = 900` (15 min) is a named constant in `metrics.js`.

### 2. Unit metrics (`#v-metrics`, nav `data-nav="metrics"`)
- Visible to trainer (their sections), leadership (every section under their granted unit), admin (all sections).
- Server: `public.unit_metrics(p_months int)` SECURITY DEFINER returns jsonb `{ enrolled, sections, months: [{ month, active, eval_runs, eval_go, conf_pairs, conf_sum, plans, plan_sec_median, plans_under_target }] }`. Enrolled = Soldiers currently in scope sections. Active in a month = ≥1 `run.completed` or `practice.completed` that month (same rule as streaks). Months are calendar months in UTC (same as the leaderboard). No user ids, names or per-Soldier rows leave the database.
- Client shows four tiles (current month) and a month table; MAU tile shows % against the 80% target; plan tile shows median vs 15 min. Footnote when enrolled < 3: "fewer than 3 Soldiers — not representative". CSV download (and selectable-text fallback when framed). Copy: "Training-aid usage measures. Not a measure of clinical competence."
- Leadership access: Settings gains **Request leadership access** (`#reqLeader`). Admin approval of a leadership request offers every unit level (MTF/unit/section), not only sections.

### 3. Practice lanes
- **Lane definition** (pure, `lanes.js`): `{ id, title, tasks: [ictId…] (1–8, distinct), timeLimitSec: null | 60–7200, randomize: bool, source: 'unit' | 'self' | 'official', ref? }`. `validateLane()` returns an error string or null. `OFFICIAL_LANES = []` — the slot for Medic Tables once the lane sheets arrive (`source: 'official'` requires `ref`).
- **Server:** `public.training_lanes (id, unit_id, title, tasks text[], time_limit_sec, randomize, notes, created_by, created_at, updated_at)`; RLS: trainers/admin manage their sections' lanes, section Soldiers read.
- **Soldier page** `#v-lanes` (nav `data-nav="lanes"`): section lanes, a quick-lane builder (pick tasks, optional limit, randomize), and lane history. Banner: "Unit-built practice lane — not an official Medic Table. Training aid only."
- **Run:** Start builds the order (shuffled when `randomize`, seeded and recorded), appends `lane.started { lane, session, title, order, limit, source }`, and opens task 1 in evaluation mode. Each `run.completed` in a lane carries `lane: session`. After each debrief: **Next task** / **Finish lane**. Leaving mid-lane appends `lane.abandoned { session, at }`.
- **Lane clock** = sum of time-on-task of the lane's runs (reading intros and debriefs is not counted). Auditable and identical on every device.
- **Lane result** (`lane.completed { session, lane, title, tasks: [{ ict, run, go, time, errors }], go, time, limit, source }`): GO only when every task is GO and (if a limit is set) the lane clock is within it. A NO-GO on one task does not stop the lane.
- **Lane AAR** `#lanes-<session>`: verdict, clock vs limit, per-task row (GO/NO-GO, time, errors), and every logged error by task and step, plus "Practice weakest task" actions. Re-openable from history.
- **Trainer "Lanes" tab:** create/edit/delete section lanes; results table — per lane: attempts, lane GO rate, and each Soldier's last result.

### 4. Nudges
- `nudge(ctx)` (pure, `nudge.js`) returns at most one `{ kind, text, action }`, first match wins:
  1. a rostered plan within 3 days with a task not GO-current → "Training on Tue: prep IO";
  2. an overdue task → "IO is overdue — sustain it";
  3. no completed run in ≥7 days (and at least one before) → "It's been 9 days — a 5-minute practice keeps skills fresh";
  4. weekly goal one run away → "One more sim hits your weekly goal".
- Rendered as one line above the dashboard's next-task card; dismiss hides that nudge kind for today (device pref).
- Trainer roster: rows with last activity ≥ 14 days get an "Inactive 14 d+" tag (named constant).

## Left to the builder
Copy wording, layout within the existing clinical theme, test structure (unit tests for pure modules, Playwright against mocked REST as in `trainer_ui.py`).
