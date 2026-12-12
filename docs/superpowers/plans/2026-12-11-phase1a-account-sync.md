# Phase 1A — Profile Hydration, Cloud Sync, Password Reset — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Soldier signs up on any device, trains, and picks up where they left off on another device. Their profile comes from Supabase, their training log mirrors to Supabase, and they can reset a forgotten password.

**Architecture:** All sync and merge logic lives in pure, DOM-free modules (`src/sync.js`, `src/profile.js`, `src/recovery.js`) plus additions to `src/engine/store.js`. Node unit-tests them directly with an injected fake API. `src/auth.js` stays the only file that touches `@supabase/supabase-js`. `src/main.js` only wires the parts together. The localStorage event log stays the source of truth; Supabase is a mirror.

**Tech Stack:** esbuild IIFE bundle, `@supabase/supabase-js` v2, plain Node ESM test scripts (`node ict-sim-engine/tests/*.mjs`, exit code = result), Playwright (Node) for built-HTML checks.

**Spec:** `docs/superpowers/specs/2026-12-11-vital-platform-roadmap.md`: Phase 1 §1.1, §1.2, §1.3. §1.4 (NPA/PIV/PB packages) is **out of scope here**. It is an independent subsystem and gets its own plan (Phase 1B).

## Global Constraints

- `npm run build` in `ict-sim-engine/engine/` still produces one file, `dist/ict_sim_engine.html`, with no CDN links. Network is used only for Supabase auth/sync.
- No new runtime libraries beyond esbuild, three.js, Supabase JS, and the embedded fonts.
- Stable IDs: no existing `id`/`data-*` attribute, event name, or stored-record format changes. New IDs only.
- The `ictse-backup` format is append-only. Adding a `uuid` field to events is allowed; old backups (no `uuid`) must still restore without loss.
- No hidden behavior: every retry delay, cap, and skip reason is a named constant or a visible status string.
- UI copy keeps "training aid" framing; nothing claims clinical authority.
- Offline boot: no spinner and no error when the network is unreachable. Local prefs/log are shown as-is.

## Decisions this plan makes (deviations from / refinements of the spec)

| Decision | Why |
|---|---|
| Legacy client UUID = the literal string `legacy:${ts}:${type}:${ict ?? ''}` (no hash) | Deterministic, human-auditable, same key `restore()` already dedups on. Uniqueness only has to hold per user (`unique (user_id, client_uuid)`). |
| Pull cursor is the server's `created_at` (ISO string), not event `ts` | An offline device that pushes week-old events late would be missed by a `ts > lastSyncTs` filter on other devices. `created_at` is assigned at insert, so it catches them. |
| Pushed-state is a Set of client UUIDs in `ictse.sync.v1`, not a ts high-water mark | A high-water mark can skip an event appended in the same millisecond as a push snapshot. Upserts use `ignoreDuplicates`, so a re-push is harmless anyway. |
| The device log is **bound to one account** (`ictse.sync.v1.userId`). A different account signing in on the same device → sync is paused with a visible status, not run | The local log is not per-user. Syncing it under a second account would upload one Soldier's record as another's. The fix is user-visible: "Reset local record" in Settings re-binds. |
| Learner gets a `rank` field (`store.learner.rank`). MOS stays in `prefs.mos` | Spec §1.1 lists rank in both places. One home avoids drift. |
| Empty server profile fields never overwrite non-empty local ones | `profiles` columns default to `''`. A fresh profile row must not blank a name the Soldier typed offline. |
| Recovery detection accepts both `?type=recovery…` (query) and `#…type=recovery…` (fragment) and also the `PASSWORD_RECOVERY` auth event | supabase-js v2's implicit flow delivers tokens in the fragment. The spec describes query params. Handling both keeps the flow working whichever one arrives. |

## Review Focus

1. **Second account on a shared device**: Soldier B signs in where Soldier A trained. Expected: no upload of A's events under B; Settings shows the pause reason. *(Task 2 test `binds to first user`, Task 5 status string.)*
2. **Old backup restored after sync ships**: a backup with no `uuid` fields restores, gains legacy UUIDs, and pushes once. *(Task 1 test `restore legacy backup then ensureUuids`.)*
3. **Server profile with empty fields**: hydration keeps the local name/unit. *(Task 4 test `empty server fields keep local`.)*
4. **Network drops mid-push**: queue stays intact, retry follows 5 s → 30 s → 5 min, then stops for the session. *(Task 2 test `retry schedule and cap`.)*
5. **Recovery link opened with no network / expired link**: the reset view shows a clear message instead of a blank shell or a redirect loop. *(Task 6 e2e `reset view without session`.)*

---

## File Structure

| File | Responsibility |
|---|---|
| `src/engine/util.js` (modify) | add `newUuid()` |
| `src/engine/store.js` (modify) | `uuid` on append; `ensureUuids()`; `mergeEvents()`; `restore()` re-uses `mergeEvents`; learner `rank` |
| `src/sync.js` (create) | `createSync()`: push/pull queue, user binding, retry schedule, status. No DOM, no Supabase import |
| `src/profile.js` (create) | `mergeProfile()`: server profile → learner/prefs merge rule |
| `src/recovery.js` (create) | `parseRecovery(href)`: detect recovery links |
| `src/auth.js` (modify) | Supabase calls: profile, events, refresh, reset password |
| `src/main.js` (modify) | wiring: boot hydration, sync triggers, Settings status, forgot/reset UI handlers |
| `template.html` (modify) | `v-forgot` (inside `v-login`), `v-reset-password`, `syncStatus` |
| `supabase/migrations/20261211000000_training_events.sql` (create) | table + RLS from spec §1.2 |
| `ict-sim-engine/tests/sync_unit.mjs` (create) | Node unit tests for store/sync/profile/recovery |
| `ict-sim-engine/tests/auth_contract.mjs`, `auth_dom.mjs` (modify) | new exports / IDs |
| `ict-sim-engine/tests/auth_reset.mjs` (create) | Playwright checks on built HTML |

All test commands run from the repo root.

---

### Task 1: Event UUIDs and shared merge in the store

**Files:**
- Modify: `ict-sim-engine/engine/src/engine/util.js`, `ict-sim-engine/engine/src/engine/store.js`
- Create: `ict-sim-engine/tests/sync_unit.mjs`

**Interfaces:**
- Produces:
  - `newUuid(): string`: `crypto.randomUUID()` when present, else an RFC-4122 v4 string built from `crypto.getRandomValues` (file:// and old browsers).
  - `legacyUuid(ev): string` (exported from store.js): `` `legacy:${ev.ts}:${ev.type}:${ev.ict ?? ''}` ``
  - `store.append(type, data)`: events now carry `uuid: newUuid()`.
  - `store.ensureUuids(): number`: gives every event lacking `uuid` its `legacyUuid`, saves, returns the count changed.
  - `store.mergeEvents(incoming: object[]): number`: adds events whose identity (`uuid ?? legacyUuid(e)`) is not already present. Rejects entries without numeric `ts` or string `type`. Sorts by `ts`, renumbers `id` 1..n, saves, emits `store:reset`, returns the count added.
  - `store.restore(b)`: same validation and learner behavior as today, but delegates the event merge to `mergeEvents`.
  - `store.learner.rank`: string, default `''`. `setLearner` accepts it.

- [ ] **Step 1: Write the failing tests** in `sync_unit.mjs`. The file is a tiny harness: `test(name, fn)`, `assert` from `node:assert/strict`, print `PASS/FAIL name`, `process.exit(failures ? 1 : 0)`. Stub `globalThis.localStorage` with a Map-backed object before importing the store. Bus = `createBus()`.
  - `append assigns uuid`: `store.append('run.completed',{ict:'tq-tfc'}).uuid` matches `/^[0-9a-f-]{36}$/`.
  - `newUuid without randomUUID`: temporarily delete `crypto.randomUUID` → result still matches v4 regex `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`.
  - `ensureUuids fills legacy`: seed an event `{id:1,ts:1000,type:'run.completed',ict:'tq-tfc'}` with no uuid → `ensureUuids()===1`, its uuid `=== 'legacy:1000:run.completed:tq-tfc'`, second call returns `0`.
  - `mergeEvents dedups by uuid and renumbers`: local `[a(ts 2000)]`, merge `[a copy, b(ts 1000)]` → returns `1`, `events.map(e=>e.ts)` deep-equals `[1000,2000]`, ids `[1,2]`.
  - `mergeEvents matches legacy against uuid-less`: local event has no uuid (ts 3000), incoming has `uuid:'legacy:3000:…'` for the same event → returns `0`.
  - `mergeEvents rejects junk`: `[null, {ts:'x',type:'a'}, {ts:1}]` → returns `0`.
  - `restore legacy backup then ensureUuids`: restore `{format:'ictse-backup',schema:1,learner:{name:'A'},events:[{id:1,ts:5,type:'run.completed',ict:'x'}]}` → returns `1`. Then `ensureUuids()===1`.
  - `learner rank`: `setLearner({rank:'SPC'})` → `store.learner.rank==='SPC'`.

- [ ] **Step 2: Run, expect failures**: `node ict-sim-engine/tests/sync_unit.mjs` → FAIL lines (no `uuid`, `ensureUuids is not a function`).
- [ ] **Step 3: Implement** the interfaces above. The default learner becomes `{ id, name:'', unit:'', rank:'' }`; existing records without `rank` read as `''` (use `L.rank || ''` at read sites).
- [ ] **Step 4: Run**: same command → all PASS, exit 0.
- [ ] **Step 5: Regression**: `node ict-sim-engine/tests/auth_contract.mjs && node ict-sim-engine/tests/auth_dom.mjs` → both pass.
- [ ] **Step 6: Commit**: `feat(store): client event UUIDs and shared mergeEvents`

---

### Task 2: Sync engine (`src/sync.js`)

**Files:**
- Create: `ict-sim-engine/engine/src/sync.js`
- Test: `ict-sim-engine/tests/sync_unit.mjs` (append)

**Interfaces:**
- Consumes: `store.events`, `store.ensureUuids()`, `store.mergeEvents()` (Task 1).
- Produces:
  ```js
  export const SYNC_KEY = 'ictse.sync.v1';
  export const RETRY_DELAYS_MS = [5000, 30000, 300000]; // spec §1.2: 5 s, 30 s, 5 min; max 3 per session
  export function createSync({ store, api, storage = localStorage, setTimer = setTimeout, isOnline = () => navigator.onLine, emit = () => {} })
  // api: { refresh(): Promise<boolean>, pushEvents(userId, rows[]): Promise<void>, pullEvents(userId, sinceIso|null): Promise<{rows: {payload, created_at}[]}> }
  // returns:
  //   setUser(userId|null): void
  //   push(): Promise<'ok'|'nothing'|'offline'|'paused'|'failed'>
  //   pull(): Promise<number>            // events merged; 0 when offline/paused
  //   rebind(): void                     // clear stored state and bind to the current user (called after store.reset())
  //   get status(): { state: 'idle'|'syncing'|'offline'|'paused-other-account'|'error', queued: number, lastSync: string|null, retriesLeft: number }
  ```
  Persisted state in `SYNC_KEY`: `{ userId, pushed: string[], cursor: string|null, lastSync: string|null }`.
  Row shape sent to `api.pushEvents` (spec §1.2 marshaling): `{ client_uuid: e.uuid, ict_id: e.ict ?? '', event_type: e.type, payload: e, ts: e.ts }`. `ict_id` is `not null` in SQL and some events (none today, but future) may lack `ict`, so `''` is used, never `null`.
  Behavior rules:
  - **Binding:** on the first `setUser(id)` with no stored `userId`, bind to `id`. If the stored `userId` ≠ `id`, the state is `paused-other-account` and both `push` and `pull` return without calling the API.
  - **push:** `ensureUuids()`; `queued` = events whose uuid is not in `pushed`. Not online → `'offline'`. `await api.refresh()` false → `'offline'` (spec: token expiry offline, skip silently). Send all queued in one call. On success add the uuids to `pushed`, set `lastSync = new Date().toISOString()`. On throw → state `error`; if `retriesLeft > 0` schedule `push` via `setTimer` with the next `RETRY_DELAYS_MS` entry, decrement; return `'failed'`.
  - **pull:** online + refresh OK → `api.pullEvents(userId, cursor)` → `store.mergeEvents(rows.map(r => r.payload))`, add the pulled uuids to `pushed` (they are already on the server), set `cursor` to the max `created_at`, return the added count.
  - Every state change calls `emit('sync:status', status)`.

- [ ] **Step 1: Write the failing tests** with a fake api that records calls and a fake `setTimer` that records `(fn, ms)` without running:
  - `push sends queued rows once`: 2 appended events → `push()==='ok'`, `api.pushed[0].length===2`, row has `client_uuid`, `event_type`, `payload.ts`. A second `push()==='nothing'` with no new API call.
  - `offline skips without api`: `isOnline=()=>false` → `'offline'`, zero api calls, `status.queued===2`.
  - `refresh failure skips`: `refresh` resolves `false` → `'offline'`, no `pushEvents` call.
  - `retry schedule and cap`: `pushEvents` always throws → after the first `push()`, `timers[0].ms===5000`. Run `timers[i].fn()` in turn; the delays are `[5000,30000,300000]`, and after the 4th failure no new timer is added; `status.retriesLeft===0`, `status.queued===2` (queue intact).
  - `binds to first user`: `setUser('A')`, push ok; new sync on the same storage, `setUser('B')` → `status.state==='paused-other-account'`, `push()==='paused'`, `pull()===0`, zero api calls.
  - `rebind clears`: after the paused case, `rebind()` → state not paused, stored `userId==='B'`, `pushed` empty.
  - `pull merges and advances cursor`: api returns 2 rows with `created_at` `'2026-12-11T10:00:00Z'` / `'…11:00:00Z'` → `pull()===2`, the next `pullEvents` call receives `'2026-12-11T11:00:00Z'`, and a following `push()==='nothing'` (pulled events are not re-pushed).
- [ ] **Step 2: Run, expect FAIL** (module missing).
- [ ] **Step 3: Implement** `src/sync.js` to the interface above.
- [ ] **Step 4: Run → all PASS.**
- [ ] **Step 5: Commit**: `feat(sync): offline-first event sync engine with retry and account binding`

---

### Task 3: Supabase table and `auth.js` API surface

**Files:**
- Create: `supabase/migrations/20261211000000_training_events.sql` (the spec §1.2 SQL verbatim, plus `create index training_events_user_created on public.training_events (user_id, created_at);`)
- Modify: `ict-sim-engine/engine/src/auth.js`, `ict-sim-engine/tests/auth_contract.mjs`

**Interfaces:**
- Produces (all `export async function`, in `auth.js`):
  - `getProfile(userId) → Promise<{full_name,rank,mos,unit}|null>`: `null` on any error (offline-silent per spec §1.1).
  - `updateProfile(userId, {full_name, rank, mos, unit}) → Promise<boolean>`: upsert into `profiles`.
  - `refreshIfNeeded() → Promise<boolean>`: if the session expires in < 60 s, call `sb.auth.refreshSession()`. Returns false on no session or failure.
  - `pushEvents(userId, rows) → Promise<void>`: `sb.from('training_events').upsert(rows.map(r => ({...r, user_id:userId})), { onConflict:'user_id,client_uuid', ignoreDuplicates:true })`. **Throws** on error (the sync engine needs to see failure).
  - `pullEvents(userId, sinceIso) → Promise<{rows}>`: select `payload, created_at` where `user_id = userId` and (if `sinceIso`) `created_at > sinceIso`, order by `created_at` asc. Throws on error.
  - `sendPasswordReset(email, redirectTo) → Promise<{error?}>`, `updatePassword(password) → Promise<{error?}>`, `setRecoverySession(access_token, refresh_token) → Promise<{error?}>`.
- The auth.js `sync` api object for Task 5 is `{ refresh: refreshIfNeeded, pushEvents, pullEvents }`.

- [ ] **Step 1: Extend `auth_contract.mjs`**: add `getProfile, updateProfile, refreshIfNeeded, pushEvents, pullEvents, sendPasswordReset, updatePassword, setRecoverySession` to the required-exports list. Also assert that `supabase/migrations/20261211000000_training_events.sql` exists and contains `enable row level security` and `unique (user_id, client_uuid)`.
- [ ] **Step 2: Run** `node ict-sim-engine/tests/auth_contract.mjs` → FAIL listing the 8 missing exports and the missing migration.
- [ ] **Step 3: Write the migration and the functions.**
- [ ] **Step 4: Run** the contract → PASS. Run `cd ict-sim-engine/engine && npm run build` (with `SUPABASE_URL`/`SUPABASE_ANON_KEY` set) → it builds.
- [ ] **Step 5: Apply the migration to the live project.** This is outward-facing: **ask Sam first.** Then use the Supabase MCP `apply_migration` (name `training_events`), and check with `list_tables` that `training_events` exists with RLS enabled. Run `get_advisors` (security) → no new findings for `training_events`.
- [ ] **Step 6: Commit**: `feat(auth): training_events table and sync/profile/reset API`

---

### Task 4: Profile hydration

**Files:**
- Create: `ict-sim-engine/engine/src/profile.js`
- Modify: `ict-sim-engine/engine/src/main.js` (boot block ~L476; `#setProfile` submit L316; `#profileForm` submit L366; onboarding `leave()` L382; dashboard `dGreeting` L141)
- Test: `ict-sim-engine/tests/sync_unit.mjs` (append)

**Interfaces:**
- Produces: `mergeProfile(profile|null, learner, prefs) → { learner: {name, unit, rank}, mos: string, changed: boolean }`. Field map: `full_name→name`, `unit→unit`, `rank→rank`, `mos→mos`. For each field, a non-empty trimmed server value wins; otherwise the local value is kept. `changed` is true iff any value differs from local.
- `main.js` gains `pushProfile()`: when `session` exists, call `updateProfile(session.user.id, { full_name: L.name, rank: L.rank || '', mos: prefs.mos || '', unit: L.unit })` without awaiting it (fire-and-forget; failures warn only). It is called after each of the three local profile saves.

- [ ] **Step 1: Failing tests**:
  - `null profile keeps local`: `mergeProfile(null,{name:'A',unit:'U',rank:''},{mos:'68W'})` → `changed===false`, name `'A'`, mos `'68W'`.
  - `server wins when non-empty`: server `{full_name:'SPC Doe',rank:'SPC',mos:'68W',unit:'BACH'}` vs empty local → all four copied, `changed===true`.
  - `empty server fields keep local`: server `{full_name:'',rank:'  ',mos:'',unit:''}` vs local name `'SSG X'` → name `'SSG X'`, `changed===false`.
- [ ] **Step 2: Run → FAIL. Step 3: Implement `profile.js`.** **Step 4: Run → PASS.**
- [ ] **Step 5: Wire boot**: after `session = await getSession()` and the first `route()`, if there is a session, do not await on the critical path: `getProfile(session.user.id).then(p => { const m = mergeProfile(p, store.learner, prefs); if (m.changed) { store.setLearner(m.learner); prefs.mos = m.mos; savePrefs(); route(); } })`. Do the same after a successful `signIn`. Wire `pushProfile()` into the three save sites. Show rank in the greeting when present: `` `${L.rank ? L.rank + ' ' : ''}${L.name}` `` only if `L.name` doesn't already start with the rank.
- [ ] **Step 6: Verify manually** (dev build, live Supabase, test account): sign in → Settings shows the profile's name/unit/MOS without typing; edit the unit and save → the `profiles` row updates (check via MCP `execute_sql: select unit from profiles where id = …`). DevTools offline + reload → no error, local values shown.
- [ ] **Step 7: Commit**: `feat(profile): hydrate learner from Supabase profile and write back on save`

---

### Task 5: Wire cloud sync into the shell

**Files:**
- Modify: `ict-sim-engine/engine/src/main.js`, `ict-sim-engine/engine/template.html` (Settings: add `<p class="small" id="syncStatus" aria-live="polite"></p>` to the Profile card, plus a button `id="syncNow"` "Sync now")

**Interfaces:**
- Consumes: `createSync` (Task 2), the auth.js api (Task 3).
- Status copy (exact strings, rendered into `#syncStatus` on every `sync:status` event):
  - idle: `Synced ${fmtAgo(lastSync)}` (or `Not yet synced` when null), plus ` · ${queued} waiting` when queued > 0
  - syncing: `Syncing…`
  - offline: `Offline — ${queued} record(s) will sync when you reconnect`
  - paused-other-account: `Cloud sync paused: this device's training record belongs to a different account. Use "Reset training record" below to start fresh for this account.`
  - error: `Sync failed — will retry (${retriesLeft} left this session)`, or with 0 left: `Sync failed — will retry next session`

- [ ] **Step 1: Wire**: `const sync = createSync({ store, api, emit: bus.emit })`. Boot with a session: `sync.setUser(session.user.id); sync.pull().then(() => sync.push())`. After `signIn` success: the same. `bus.on('store:append', e => { if (['run.completed','test.submitted','ict.completed','practice.completed','orientation.completed'].includes(e.type)) sync.push(); })` (write-on-completion). `window.addEventListener('online', () => sync.push())`. `onAuthChange` with a null session → `sync.setUser(null)`. The `#resetYes` handler also calls `sync.rebind()` after `store.reset()`. `#syncNow` → `sync.pull().then(() => sync.push())`.
- [ ] **Step 2: Extend `auth_dom.mjs`** with `syncStatus` and `syncNow` → run → PASS.
- [ ] **Step 3: Build, then the regression suite**: `npm run build`, `node ict-sim-engine/tests/auth_route.mjs` → PASS (Supabase blocked; boot must not hang or throw).
- [ ] **Step 4: Two-device check (manual, live)**: Browser profile 1 signs in, completes an orientation run → `select count(*) from training_events where user_id=…` = number of local events. Browser profile 2 (fresh storage) signs in with the same account → Records shows the same runs; Settings shows `Synced just now`. Profile 2 signs out and a **different** account signs in → the paused message is shown and the row count for the second account stays 0.
- [ ] **Step 5: Commit**: `feat(sync): sync training log on boot, completion and reconnect; Settings status`

---

### Task 6: Password reset

**Files:**
- Create: `ict-sim-engine/engine/src/recovery.js`, `ict-sim-engine/tests/auth_reset.mjs`
- Modify: `ict-sim-engine/engine/template.html`, `ict-sim-engine/engine/src/main.js`, `ict-sim-engine/tests/auth_dom.mjs`, `supabase/config.toml` (no change needed if `additional_redirect_urls` already lists the Pages URL. It does: `https://michjt19.github.io/vital/`)

**Interfaces:**
- `parseRecovery(href) → { isRecovery: boolean, access_token?: string, refresh_token?: string }`: checks both `URL.searchParams` and the fragment parsed as `URLSearchParams(hash.slice(1))`; `isRecovery` iff `type === 'recovery'`.
- Template (inside `v-login`'s `.auth-card`, under `#authSubmit`): `<button type="button" id="forgotLink" class="linkbtn">Forgot password?</button>` and a `<div id="v-forgot" hidden>` holding `forgotEmail`, `forgotSubmit`, `forgotMsg`, `forgotBack`. A new auth-view section `v-reset-password` (same `auth-view` shell as `v-login`) with `resetPw`, `resetPwConfirm`, `resetSubmit`, `resetMsg`. The `forgotLink` ID is an addition to the spec's ID list.
- `AUTH_VIEWS` gains `'reset-password'`. `route()` for `#reset-password` without a session shows `resetMsg`: `This reset link has expired or was already used. Request a new one from Sign in.` and disables `resetSubmit`.
- Exact copy: success `Check your email for a reset link.`; offline `Password reset requires a network connection.`; mismatch `Passwords do not match.`; too short `Password must be at least 8 characters.` (same rule as register); done → route to `#dashboard`.

- [ ] **Step 1: Failing unit tests** (append to `sync_unit.mjs`):
  - `parseRecovery query`: `'https://x/vital/?type=recovery&access_token=a&refresh_token=r'` → `{isRecovery:true, access_token:'a', refresh_token:'r'}`.
  - `parseRecovery fragment`: `'https://x/vital/#access_token=a&refresh_token=r&type=recovery'` → `isRecovery:true`.
  - `parseRecovery normal`: `'https://x/vital/#dashboard'` → `isRecovery:false`.
- [ ] **Step 2: Extend `auth_dom.mjs`** with the 11 new IDs (`v-forgot, forgotLink, forgotEmail, forgotSubmit, forgotMsg, forgotBack, v-reset-password, resetPw, resetPwConfirm, resetSubmit, resetMsg`). Run both → FAIL.
- [ ] **Step 3: Implement** `recovery.js`, the template, and the handlers:
  - Boot, **before** `getSession()`: `const rec = parseRecovery(location.href)`. If it has tokens in the query, `await sb setSession` via `setRecoverySession(access_token, refresh_token)` (Task 3). After session resolves, `if (rec.isRecovery) { history.replaceState({}, '', location.pathname + '#reset-password'); }`.
  - `onAuthChange`: `event === 'PASSWORD_RECOVERY'` → `location.hash = '#reset-password'`. The existing "session + auth view → dashboard" redirect must skip `reset-password`.
  - Forgot: `redirectTo = location.origin + location.pathname`. Toggle `forgotSubmit.disabled = !navigator.onLine` on show and on `online`/`offline` events, writing the offline copy into `forgotMsg`.
- [ ] **Step 4: Run unit + DOM tests → PASS.**
- [ ] **Step 5: Write `auth_reset.mjs`** (Playwright, same skeleton as `auth_route.mjs`, Supabase routes aborted):
  - `forgot toggles`: goto `#login`, click `#forgotLink` → `#v-forgot` visible.
  - `forgot offline`: `context.setOffline(true)`, reopen → `#forgotSubmit` disabled, `#forgotMsg` contains `requires a network connection`.
  - `reset view without session`: goto `#reset-password` → `#v-reset-password` visible, `#resetSubmit` disabled, `#resetMsg` contains `expired`. The URL hash is still `#reset-password` (no redirect loop to `#landing`).
  - `landing gate intact`: goto `#dashboard` → `#v-landing` visible (re-asserts auth_route).
- [ ] **Step 6: Build → run `node ict-sim-engine/tests/auth_reset.mjs` → PASS.**
- [ ] **Step 7: Live check (manual)**: request a reset for the test account → the email arrives → the link opens the app on `#reset-password` → set a new password → lands on the dashboard → sign out/in with the new password works.
- [ ] **Step 8: Commit**: `feat(auth): forgot-password and reset-password flow`

---

### Task 7: Phase gate

- [ ] **Step 1: Full suite** from repo root: `node ict-sim-engine/tests/sync_unit.mjs && node ict-sim-engine/tests/auth_contract.mjs && node ict-sim-engine/tests/auth_dom.mjs && node ict-sim-engine/tests/auth_route.mjs && node ict-sim-engine/tests/auth_reset.mjs` → all exit 0. Run the existing engine scenario suite as it is run today (the `eng_*.py` scripts). The `tq-tfc` evaluation still reaches the debrief and `run.completed` now carries a `uuid`.
- [ ] **Step 2: Single-file check**: `grep -Eo 'https?://[^"'"'"' )]+' dist/ict_sim_engine.html | sort -u`. The only hosts are the baked Supabase URL and the existing in-copy reference links. No CDN.
- [ ] **Step 3: Backup round-trip**: export a backup from the built app, reset, restore → the same run count. Restore a pre-Phase-1A backup fixture (no `uuid`) → it restores with no loss.
- [ ] **Step 4: Report** in the CLAUDE.md format (Intent · Implementation · Risks · How to test · What must not break), then use superpowers:finishing-a-development-branch.
