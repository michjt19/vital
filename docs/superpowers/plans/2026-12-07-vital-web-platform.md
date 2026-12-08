# VITAL Web Platform — Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a React/Vite web application with a public landing page and an authenticated soldier dashboard, backed by Supabase Auth and Postgres, as a DHA Innovation Fellowship proof-of-concept.

**Architecture:** New `web/` Vite + React app at repo root, independent of the existing `ict-sim-engine/` engine (which remains untouched). Supabase handles auth (email/password) and stores soldier profiles. The authenticated interior is a framework with realistic placeholder data — the sim engine integrates later via iframe.

**Tech Stack:** Vite 5, React 18, React Router 6, Supabase JS v2, plain CSS (no framework — custom Army palette tokens), Supabase Auth + Postgres.

**Spec:** `docs/superpowers/plans/2026-12-07-vital-web-platform.md` (this document)

## Global Constraints

- Army color palette: black `#0a0a0a`, tan/coyote `#b5924c`, gold `#c9a84c`, off-white `#f5f0e8`, muted green accent `#4a5c3a`
- Font: system-ui stack — no Google Fonts dependency
- No CSS framework (Tailwind, Bootstrap, etc.) — custom CSS with CSS variables
- Supabase project ref: `sebunpcvjeccozxsxgbq` (already linked)
- All env vars prefixed `VITE_` and loaded from `web/.env.local` (gitignored)
- React Router — no Next.js, no SSR
- MOS list sourced from `ict-sim-engine/engine/src/catalog.js` — copy the `MOS` array into `web/src/data/catalog.js` (do not import across package boundaries)
- "Training aid only" disclaimer must appear in the authenticated shell footer
- Task numbers and task titles must not be invented — use only what exists in the copied catalog

## Review Focus

- **Supabase session persistence:** After page refresh, the user should remain logged in. Relies on `onAuthStateChange` being wired before any route renders protected content — test that a hard refresh on `/dashboard` does not flash the login page then redirect, but stays on dashboard.
- **Self-registration with profile:** `supabase.auth.signUp` creates the auth user, but the soldier profile row (rank, MOS, unit) must be inserted into `profiles` in the same flow. Test that a newly registered user who refreshes `/dashboard` sees their name and MOS, not empty fields.
- **Protected route edge case — loading state:** Between mount and the first `onAuthStateChange` callback, `session` is null. The protected route must render a loading state, not redirect to login. Test that `/dashboard` with a valid session in localStorage does not flash to `/login`.
- **MOS catalog filter:** The dashboard task list must show only tasks matching the soldier's MOS (plus `ALL`). Test that a soldier registered as `68W` sees both ALL-soldier tasks and 68W tasks, and does NOT see 68C tasks.
- **Sign-out clears state:** After sign-out, navigating to `/dashboard` must redirect to `/login`. Test that the session is null after `supabase.auth.signOut()` and the protected route redirects.

---

## File Structure

```
web/
├── index.html
├── package.json
├── vite.config.js
├── .env.local                  # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (gitignored)
├── public/
│   └── vital-og.png            # placeholder OG image (copy any 1200x630 PNG)
└── src/
    ├── main.jsx                # React root, BrowserRouter
    ├── App.jsx                 # Route tree: public + protected
    ├── supabase.js             # createClient singleton
    ├── AuthContext.jsx         # session state, onAuthStateChange, useAuth hook
    ├── data/
    │   └── catalog.js          # MOS array copied from engine (no cross-package import)
    ├── components/
    │   ├── ProtectedRoute.jsx  # redirects to /login if no session; loading state
    │   ├── NavPublic.jsx       # landing page nav (logo + Sign In / Get Access)
    │   └── NavApp.jsx          # authenticated nav (logo, dashboard link, sign out)
    ├── pages/
    │   ├── Landing.jsx         # public home: hero, what/why, task preview, CTA
    │   ├── Login.jsx           # sign in form
    │   ├── Register.jsx        # self-registration: email, password, rank, MOS, unit
    │   └── Dashboard.jsx       # authenticated: soldier profile summary + task catalog
    └── styles/
        ├── tokens.css          # CSS custom properties: palette, spacing, type
        ├── global.css          # reset, body, typography
        ├── landing.css         # landing page styles
        ├── auth.css            # login/register form styles
        └── dashboard.css       # authenticated shell styles
```

**Supabase schema (one migration file):**
```
supabase/migrations/20261207000000_profiles.sql
```

---

## Task 1: Repo scaffold — Vite + React app + Supabase client

**Files:**
- Create: `web/package.json`
- Create: `web/vite.config.js`
- Create: `web/index.html`
- Create: `web/src/main.jsx`
- Create: `web/src/App.jsx` (stub — single route `/` returning `<div>VITAL</div>`)
- Create: `web/src/supabase.js`
- Create: `web/src/styles/tokens.css`
- Create: `web/src/styles/global.css`
- Create: `web/.env.local` (not committed — add to `.gitignore`)

**Interfaces:**
- Produces: `createClient` singleton exported as `supabase` from `web/src/supabase.js`
- Produces: CSS custom properties `--c-black`, `--c-tan`, `--c-gold`, `--c-off-white`, `--c-green` in `tokens.css`

- [ ] **Step 1: Confirm `.env.local` is gitignored**

Check `web/.env.local` is covered by the root `.gitignore` (it already ignores `.env.local`). If the `web/` prefix breaks the match, add `web/.env.local` to the root `.gitignore`.

- [ ] **Step 2: Scaffold `web/package.json`**

```json
{
  "name": "vital-web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.26.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.0",
    "vite": "^5.4.0"
  }
}
```

- [ ] **Step 3: Create `web/vite.config.js`**

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()] });
```

- [ ] **Step 4: Create `web/index.html`**

Standard Vite HTML shell. Title: `VITAL — Virtual Individual Task Assessment & Learning`. Mount div id `root`. Script src `./src/main.jsx` type `module`. Link `src/styles/tokens.css` and `src/styles/global.css`.

- [ ] **Step 5: Create `web/src/main.jsx`**

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>
);
```

- [ ] **Step 6: Create `web/src/App.jsx` stub**

Single `<Routes>` with one `<Route path="/" element={<div>VITAL</div>} />`. Import will expand in later tasks.

- [ ] **Step 7: Create `web/src/supabase.js`**

```js
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
```

- [ ] **Step 8: Create `web/src/styles/tokens.css`**

Define CSS custom properties:
- `--c-black: #0a0a0a`
- `--c-tan: #b5924c`
- `--c-gold: #c9a84c`
- `--c-off-white: #f5f0e8`
- `--c-green: #4a5c3a`
- `--c-surface: #ffffff`
- `--c-muted: #6b7280`
- Spacing scale: `--sp-1` through `--sp-8` (4px steps: 4, 8, 16, 24, 32, 48, 64, 96)
- Type: `--font-body: system-ui, -apple-system, sans-serif`; `--font-mono: ui-monospace, monospace`

- [ ] **Step 9: Create `web/src/styles/global.css`**

Import `tokens.css`. CSS reset (box-sizing, margin 0). Body: `font-family: var(--font-body)`, `background: var(--c-surface)`, `color: var(--c-black)`. Smooth scroll. Focus-visible outline using `--c-gold`.

- [ ] **Step 10: Install dependencies**

Run from `web/`: `npm install`

- [ ] **Step 11: Start dev server and verify**

Run from `web/`: `npm run dev`. Navigate to `localhost:5173`. Expect: white page with text "VITAL". No console errors.

- [ ] **Step 12: Commit**

```
git add web/
git commit -m "feat: scaffold VITAL web app (Vite + React + Supabase client)"
```

---

## Task 2: Supabase profiles table migration

**Files:**
- Create: `supabase/migrations/20261207000000_profiles.sql`

**Interfaces:**
- Produces: `profiles` table with columns `id` (uuid, FK to `auth.users`), `rank` (text), `mos` (text), `unit` (text), `full_name` (text), `created_at` (timestamptz)
- Produces: Row-Level Security policy: users can read and update only their own row

- [ ] **Step 1: Create migration file**

```sql
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null default '',
  rank text not null default '',
  mos text not null default '',
  unit text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);
```

- [ ] **Step 2: Apply migration**

Run from repo root: `npx supabase db push`

Verify in Supabase dashboard: `profiles` table exists with correct columns and RLS enabled.

- [ ] **Step 3: Commit**

```
git add supabase/migrations/
git commit -m "feat: add profiles table with RLS"
```

---

## Task 3: Auth context + protected route

**Files:**
- Create: `web/src/AuthContext.jsx`
- Create: `web/src/components/ProtectedRoute.jsx`
- Modify: `web/src/App.jsx` — add AuthProvider wrapper

**Interfaces:**
- Produces: `useAuth()` hook returning `{ session, user, loading }` from `AuthContext`
- Produces: `<ProtectedRoute>` component — renders children if session exists, shows loading spinner while `loading === true`, redirects to `/login` if `session === null && !loading`
- Consumes: `supabase` from `./supabase.js`

- [ ] **Step 1: Create `web/src/AuthContext.jsx`**

`AuthProvider` component that:
1. Calls `supabase.auth.getSession()` on mount to populate initial session
2. Subscribes to `supabase.auth.onAuthStateChange` and updates session state
3. Sets `loading = false` after first session check resolves
4. Exposes `{ session, user: session?.user ?? null, loading }` via context

Export `useAuth` hook: `const useAuth = () => useContext(AuthContext)`.

- [ ] **Step 2: Wrap App in AuthProvider**

In `web/src/App.jsx`, wrap the `<Routes>` tree with `<AuthProvider>`.

- [ ] **Step 3: Create `web/src/components/ProtectedRoute.jsx`**

```jsx
import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading…</div>;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}
```

- [ ] **Step 4: Verify loading state behavior (Review Focus #3)**

Manually test: with a valid Supabase session in localStorage, navigate directly to `/dashboard`. Confirm no flash to `/login` — the loading state renders briefly, then dashboard appears.

- [ ] **Step 5: Commit**

```
git add web/src/AuthContext.jsx web/src/components/ProtectedRoute.jsx web/src/App.jsx
git commit -m "feat: auth context, session persistence, protected route"
```

---

## Task 4: Register + Login pages

**Files:**
- Create: `web/src/pages/Register.jsx`
- Create: `web/src/pages/Login.jsx`
- Create: `web/src/data/catalog.js`
- Create: `web/src/styles/auth.css`
- Modify: `web/src/App.jsx` — add `/register` and `/login` routes

**Interfaces:**
- Consumes: `supabase` from `../supabase.js`; `useAuth` from `../AuthContext`
- Consumes: `MOS` array from `./data/catalog.js` (for MOS dropdown)
- Produces: On successful register → inserts profile row → redirects to `/dashboard`
- Produces: On successful login → redirects to `/dashboard`

- [ ] **Step 1: Copy catalog data**

Create `web/src/data/catalog.js` by copying the `MOS` array verbatim from `ict-sim-engine/engine/src/catalog.js`. Export as `export const MOS = [...]`. Also copy `REGIONS`. Do not import across package boundaries.

- [ ] **Step 2: Create `web/src/styles/auth.css`**

Centered card layout (max-width 420px, margin auto, padding `--sp-5`). Army palette: form labels in `--c-black`, input borders `--c-tan` on focus `--c-gold`. Submit button: `background: --c-black`, `color: --c-off-white`, hover background `--c-green`. Error message style in muted red. Link text in `--c-tan`.

- [ ] **Step 3: Create `web/src/pages/Login.jsx`**

Fields: email, password. On submit: `supabase.auth.signInWithPassword({ email, password })`. On success: `navigate('/dashboard')`. On error: display `error.message`. Link to `/register` for new users. If `session` already exists on mount, redirect to `/dashboard` immediately.

- [ ] **Step 4: Create `web/src/pages/Register.jsx`**

Fields: full name, rank (text input), MOS (select from `MOS` array — `code` as value, `name` as label), unit, email, password, confirm password. On submit:
1. Validate passwords match client-side
2. `supabase.auth.signUp({ email, password })`
3. On auth success, insert into `profiles`: `{ id: user.id, full_name, rank, mos, unit }`
4. Navigate to `/dashboard`

Display error if signUp fails. Link to `/login` for existing users.

- [ ] **Step 5: Add routes in `App.jsx`**

```jsx
<Route path="/login" element={<Login />} />
<Route path="/register" element={<Register />} />
<Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
```

`Dashboard` is a stub `<div>Dashboard</div>` for now — replaced in Task 6.

- [ ] **Step 6: Verify profile insert (Review Focus #2)**

Register a test account. After redirect to `/dashboard`, refresh the page. Open Supabase dashboard → Table Editor → `profiles`. Confirm the row exists with correct rank, MOS, and unit.

- [ ] **Step 7: Verify sign-out redirect (Review Focus #5)**

In browser console: `await supabase.auth.signOut()`. Then navigate to `/dashboard`. Confirm redirect to `/login`.

- [ ] **Step 8: Commit**

```
git add web/src/pages/ web/src/data/ web/src/styles/auth.css web/src/App.jsx
git commit -m "feat: register and login pages with Supabase auth and profile insert"
```

---

## Task 5: Public landing page

**Files:**
- Create: `web/src/pages/Landing.jsx`
- Create: `web/src/components/NavPublic.jsx`
- Create: `web/src/styles/landing.css`
- Modify: `web/src/App.jsx` — wire `/` to `<Landing />`

**Interfaces:**
- Consumes: `useAuth` from `../AuthContext` (NavPublic shows "Dashboard" if already signed in)
- Produces: Navigates to `/register` on primary CTA; `/login` on sign-in link

- [ ] **Step 1: Create `web/src/components/NavPublic.jsx`**

Sticky top nav. Left: "VITAL" wordmark in `--c-gold` on `--c-black` background. Right: "Sign In" link to `/login`; "Get Access" button (gold outline) to `/register`. If `session` exists, show "Go to Dashboard" instead.

- [ ] **Step 2: Create `web/src/styles/landing.css`**

Sections:
- **Hero:** full-viewport, `background: --c-black`, centered text. Title large (clamp 2.5rem–5rem), subtitle in `--c-off-white`. Two CTA buttons: primary (gold fill, black text), secondary (ghost outline). Subtle tan diagonal stripe or geometric accent.
- **What is VITAL:** 3-column grid of feature cards. Light background `--c-off-white`. Icons inline SVG. Card border-left `4px solid --c-tan`.
- **Task preview strip:** dark background, horizontal scroll of task cards showing task name, MOS badge, status chip (styled like the engine's `.st` chips). Placeholder content — 4–5 cards.
- **CTA banner:** `background: --c-green`, white text, centered sign-up button.
- **Footer:** `background: --c-black`, `color: --c-off-white`. Left: VITAL logo + tagline. Right: "Training aid only" disclaimer in `--c-tan`. Copyright line.

- [ ] **Step 3: Create `web/src/pages/Landing.jsx`**

Sections (each its own `<section>` with matching CSS class):

**Hero:**
- Headline: "Train Anywhere. Stay Ready."
- Subhead: "VITAL brings Army Individual Critical Task training to any browser — no skills lab, no travel, no scheduling."
- Primary CTA: "Get Access" → `/register`
- Secondary: "See How It Works" → smooth scroll to `#what`

**What is VITAL (`id="what"`):**
- 3 feature cards:
  1. "3D Simulation" — "Practice procedural tasks on a realistic 3D casualty model — tourniquet, IO, needle decompression, and more."
  2. "Doctrine-Aligned" — "Every task maps to an Army task number. Evaluation mode scores you against the standard."
  3. "Track Readiness" — "Your training record follows you. Know your GO/NO-GO status and when sustainment is due."

**Task preview strip:**
- Label: "Tasks available now"
- 4 placeholder cards: TQ (tq-tfc, ALL), IO (io-0237, 68W), NCD (nd-ncd, 68W), and one "coming soon" placeholder
- Each card: task title, MOS badge, a status chip

**CTA banner:**
- "Ready to train?" headline
- "Create your free account — takes 30 seconds." subtext
- "Get Access" button → `/register`

**Footer:** as described in Step 2.

- [ ] **Step 4: Wire `/` route**

In `App.jsx` add `<Route path="/" element={<Landing />} />`.

- [ ] **Step 5: Visual check**

Start dev server. Load `localhost:5173`. Confirm: hero is full-viewport black with gold title, feature cards render, task strip is visible, footer shows disclaimer. Resize to 375px mobile width — confirm no horizontal scroll, text readable.

- [ ] **Step 6: Commit**

```
git add web/src/pages/Landing.jsx web/src/components/NavPublic.jsx web/src/styles/landing.css web/src/App.jsx
git commit -m "feat: public landing page with hero, features, task preview, and CTA"
```

---

## Task 6: Authenticated dashboard shell

**Files:**
- Create: `web/src/pages/Dashboard.jsx`
- Create: `web/src/components/NavApp.jsx`
- Create: `web/src/styles/dashboard.css`

**Interfaces:**
- Consumes: `useAuth` from `../AuthContext` for `user.id`
- Consumes: `supabase` from `../supabase.js` to fetch `profiles` row
- Consumes: `MOS` from `../data/catalog.js` to filter tasks by soldier's MOS
- Produces: Rendered dashboard with soldier header, KPI strip, and task catalog filtered by MOS

- [ ] **Step 1: Create `web/src/components/NavApp.jsx`**

Top nav on `--c-black` background. Left: "VITAL" wordmark in `--c-gold`. Center (desktop): "Dashboard" nav link. Right: soldier name + rank (from profile), "Sign Out" button that calls `supabase.auth.signOut()` then navigates to `/`.

- [ ] **Step 2: Create `web/src/styles/dashboard.css`**

Layout: `NavApp` fixed top, main content with `padding-top` to clear nav. Sidebar-free for now — single column.

- **Profile header card:** `background: --c-black`, `color: --c-off-white`. Left: rank + name in large type, MOS code + unit below. Right: gold "VITAL" badge/shield placeholder icon.
- **KPI strip:** 4 stat tiles (tasks available, completed, GO rate, minutes trained). Tile background `--c-off-white`, stat number in `--c-gold`, label in `--c-muted`. Border-top `3px solid --c-tan`.
- **Task catalog section:** heading "My Tasks", subtitle shows MOS code. Task cards in a responsive grid (1-col mobile, 2-col tablet, 3-col desktop). Card: task title, MOS badge, status chip, "Launch" button (disabled + "Coming Soon" label for unplayable tasks; active gold for playable ones). Card border-left `4px solid` colored by status (green=complete, gold=in-progress, tan=not-started, muted=planned).
- **Footer strip (inside authenticated shell):** `font-size: 0.75rem`, `color: --c-muted`. "Training aid only. Real care follows current guidelines and unit SOPs."

- [ ] **Step 3: Create `web/src/pages/Dashboard.jsx`**

On mount: fetch `profiles` row for `user.id`. Show loading state while fetching.

Profile header: display `rank`, `full_name`, `mos`, `unit` from fetched profile.

KPI strip (all placeholder values for now — hardcode realistic numbers):
- Tasks Available: derived from filtering `MOS` catalog by soldier's MOS (count tasks with a `pkg`)
- Completed: `0`
- GO Rate: `—`
- Minutes Trained: `0`

Task catalog: filter `MOS` entries where `entry.code === profile.mos || entry.code === 'ALL'`. Flatten to task items. Render each as a card with:
- Task title
- MOS badge (`entry.code`)
- Status chip: `planned` if no `pkg`, else `not-started`
- "Launch" button: disabled if no `pkg` (label "Coming Soon"); active if `pkg` exists (label "Launch — opens soon" for now, full launch wired later)

- [ ] **Step 4: Verify MOS catalog filter (Review Focus #4)**

Register a soldier with MOS `68W`. Confirm dashboard shows ALL-soldier tasks (tourniquet) AND 68W tasks (IO, NCD). Register a second soldier with MOS `68C`. Confirm they do NOT see 68W tasks.

- [ ] **Step 5: Verify session persistence on refresh (Review Focus #1)**

While on `/dashboard`, hard-refresh (F5). Confirm: loading state appears briefly, then dashboard renders with correct profile — no redirect to `/login`.

- [ ] **Step 6: Commit**

```
git add web/src/pages/Dashboard.jsx web/src/components/NavApp.jsx web/src/styles/dashboard.css
git commit -m "feat: authenticated dashboard with profile header, KPI strip, and MOS-filtered task catalog"
```

---

## Task 7: Wire full route tree + final polish

**Files:**
- Modify: `web/src/App.jsx` — ensure all routes complete, add 404 fallback
- Modify: `web/src/styles/global.css` — add loading screen style, smooth transitions

**Interfaces:**
- Consumes: all pages and components from Tasks 4–6

- [ ] **Step 1: Complete `App.jsx` route tree**

```jsx
<Routes>
  <Route path="/" element={<Landing />} />
  <Route path="/login" element={<Login />} />
  <Route path="/register" element={<Register />} />
  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
  <Route path="*" element={<Navigate to="/" replace />} />
</Routes>
```

- [ ] **Step 2: Add loading screen style**

In `global.css`: `.loading-screen` — full viewport, flex center, `--c-black` background, animated gold spinner or pulsing "VITAL" wordmark.

- [ ] **Step 3: End-to-end smoke test**

Walk the full flow:
1. `/` — landing page renders, CTA navigates to `/register`
2. `/register` — fill form, submit — lands on `/dashboard` with correct profile
3. Hard refresh `/dashboard` — stays on dashboard (no login flash)
4. Sign out from nav — lands on `/`
5. `/login` — sign back in — lands on `/dashboard`
6. Navigate to `/anything-else` — redirects to `/`

- [ ] **Step 4: Final commit**

```
git add web/src/App.jsx web/src/styles/global.css
git commit -m "feat: complete route tree, 404 fallback, loading screen polish"
```
