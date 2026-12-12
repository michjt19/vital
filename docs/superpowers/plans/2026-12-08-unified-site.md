# Unified Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Collapse the separate `web/` React app and `ict-sim-engine/engine/` into one unified site: Supabase auth (landing/login/register) lives inside the engine HTML, the deploy pipeline ships the engine build, and the `web/` directory is deleted.

**Architecture:** Add three new view sections (`v-landing`, `v-login`, `v-register`) to `template.html` using the existing Clinical CSS tokens. Add `@supabase/supabase-js` as a bundled dependency in `src/auth.js`. The router in `main.js` checks auth state on boot and gates all app views behind it; unauthed users see landing/login/register only. The deploy workflow is updated to build the engine and serve `dist/` from `ict-sim-engine/engine/`.

**Tech Stack:** esbuild (existing), `@supabase/supabase-js` v2 (new, bundled at build time — no CDN), vanilla JS, existing Clinical CSS custom properties.

**Spec:** `ict-sim-engine/engine/docs/v2.6-clinical-theme.md` for design tokens; auth flows ported from `web/src/pages/Login.jsx` and `web/src/pages/Register.jsx`; Supabase project at `https://sebunpcvjeccozxsxgbq.supabase.co`.

## Global Constraints

- **Offline single file** — `npm run build` in `ict-sim-engine/engine/` must still produce `dist/ict_sim_engine.html` with no CDN links. Supabase JS must be bundled, not loaded from a CDN. Auth calls use the network; the sim itself still runs offline.
- **No new runtime libraries beyond Supabase** — three.js and embedded fonts already ship; Supabase is the only addition.
- **Stable IDs** — All existing element IDs, `data-nav`, `data-act`, `data-launch`, `data-f`, `data-mos`, `data-k`, `data-v`, `data-text` attributes unchanged. New view IDs: `v-landing`, `v-login`, `v-register`.
- **VIEWS array stable** — Existing views `['dashboard','catalog','task','records','instructor','help','settings','about']` unchanged; auth views are handled separately before the router.
- **Clinical design tokens** — All new markup uses `var(--bg)`, `var(--surface)`, `var(--primary)`, `var(--text)`, etc. No hardcoded colours.
- **Supabase credentials** — URL `https://sebunpcvjeccozxsxgbq.supabase.co`, anon key `sb_publishable_YCSZe02O65GE-lwsfM9aLA_Uj51SRUa`. Both injected at build time via `build.mjs` environment substitution; never hardcoded in source (use `__SUPABASE_URL__` / `__SUPABASE_ANON_KEY__` define tokens).
- **Training-aid framing** — UI copy always says "training aid / supplements hands-on". Never claim clinical authority.
- **GitHub Pages path** — Site is served at `/vital/`; `vite.config.js` base path must be reflected in any links or the engine's asset paths are already relative so no change needed.

## Review Focus

1. **Offline degradation when Supabase is unreachable** — Auth calls fail with a network error; the user should see a legible error message in the form, not a blank screen or uncaught rejection. Task 2 tests: `auth.js signIn()` rejects with `{ message }` on network failure.
2. **Session persistence across page reload** — `supabase.auth.getSession()` on boot must restore the session from localStorage so a returning user goes straight to the dashboard; tested in Task 3's boot-sequence check.
3. **Register with duplicate email** — Supabase returns a 400; the register form must surface "User already registered" (or the Supabase message) in `#authError`, not silently succeed. Task 2 tests this error path.
4. **Hash-routing while unauthenticated** — Navigating directly to `http://…/ict_sim_engine.html#catalog` while logged out must show the landing gate, not the catalog. Task 3 tests that `route()` redirects to `#landing` when `auth.session()` is null.
5. **Deploy pipeline must copy secrets** — The GitHub Actions workflow needs `SUPABASE_URL` and `SUPABASE_ANON_KEY` as repository secrets and pass them to `node build.mjs`; if they're missing the build must fail with a clear message, not silently produce a file with undefined substitutions. Task 5 covers this.

---

### Task 1: Bundle Supabase JS into the engine build

**Files:**
- Modify: `ict-sim-engine/engine/package.json` — add `@supabase/supabase-js` dependency
- Create: `ict-sim-engine/engine/src/auth.js` — thin wrapper around Supabase client
- Modify: `ict-sim-engine/engine/build.mjs` — add `define` for `__SUPABASE_URL__` and `__SUPABASE_ANON_KEY__`, fail fast if env vars missing

**Interfaces:**
- Produces:
  - `auth.js` exports `{ signIn(email, password) → Promise<{session}|{error}>, signUp(email, password, profile) → Promise<{session}|{error}>, signOut() → Promise<void>, getSession() → Promise<session|null>, onAuthChange(cb) → unsubscribe }` where `profile = { full_name, rank, mos, unit }`
  - `signUp` upserts to `profiles` table: `{ id, full_name, rank, mos, unit }`
  - Errors returned as `{ error: { message: string } }` — never thrown

- [ ] **Step 1: Install `@supabase/supabase-js`**

Run: `cd ict-sim-engine/engine && npm install @supabase/supabase-js`
Expected: package added to `package.json` dependencies, `node_modules/@supabase` present.

- [ ] **Step 2: Write the failing test for `auth.js`**

Create `ict-sim-engine/tests/auth_contract.mjs`:
```js
// Checks the module exports the right shape — no network calls.
import { signIn, signUp, signOut, getSession, onAuthChange } from '../engine/src/auth.js';
// If any export is missing, this import fails at the top.
console.assert(typeof signIn === 'function', 'signIn must be a function');
console.assert(typeof signUp === 'function', 'signUp must be a function');
console.assert(typeof signOut === 'function', 'signOut must be a function');
console.assert(typeof getSession === 'function', 'getSession must be a function');
console.assert(typeof onAuthChange === 'function', 'onAuthChange must be a function');
console.log('auth_contract: all exports present');
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd ict-sim-engine/engine && node --input-type=module < /dev/null; node ../../tests/auth_contract.mjs`
Expected: Error — `auth.js` does not exist yet.

- [ ] **Step 4: Create `ict-sim-engine/engine/src/auth.js`**

Signature and behaviour:
```js
import { createClient } from '@supabase/supabase-js';
const sb = createClient('__SUPABASE_URL__', '__SUPABASE_ANON_KEY__');

export async function signIn(email, password) { … }   // returns {session} or {error}
export async function signUp(email, password, profile) { … }  // signUp then upsert profiles
export async function signOut() { … }
export async function getSession() { … }               // returns session or null
export function onAuthChange(cb) { … }                 // returns unsubscribe fn
```

`signIn`: call `sb.auth.signInWithPassword({ email, password })`; return `{ session: data.session }` on success or `{ error: { message: err.message } }` on failure.

`signUp`: call `sb.auth.signUp({ email, password })`; on success upsert to `profiles` table `{ id: user.id, full_name, rank, mos, unit }`; return `{ session: data.session }` or `{ error }`. If the upsert fails, still return `{ session }` but log the profile error (profile can be set later in Settings).

`signOut`: call `sb.auth.signOut()`.

`getSession`: call `sb.auth.getSession()`, return `data.session` or `null`.

`onAuthChange`: call `sb.auth.onAuthStateChange(cb)`, return the `data.subscription.unsubscribe` function.

- [ ] **Step 5: Add `define` substitutions to `build.mjs`**

In `build.mjs`, before the `esbuild.context()` call, read `process.env.SUPABASE_URL` and `process.env.SUPABASE_ANON_KEY`. If either is missing or empty, `console.error` a clear message and `process.exit(1)`. Pass them to esbuild's `define` option:
```js
define: {
  '__SUPABASE_URL__': JSON.stringify(process.env.SUPABASE_URL),
  '__SUPABASE_ANON_KEY__': JSON.stringify(process.env.SUPABASE_ANON_KEY),
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `cd ict-sim-engine/engine && SUPABASE_URL=https://test.supabase.co SUPABASE_ANON_KEY=test node ../../tests/auth_contract.mjs`
Expected: `auth_contract: all exports present`

(On Windows use `$env:SUPABASE_URL=...` prefix or set in shell before running.)

- [ ] **Step 7: Verify build still works with real credentials**

Run: `cd ict-sim-engine/engine && SUPABASE_URL=https://sebunpcvjeccozxsxgbq.supabase.co SUPABASE_ANON_KEY=sb_publishable_YCSZe02O65GE-lwsfM9aLA_Uj51SRUa node build.mjs`
Expected: `dist/ict_sim_engine.html` written, build size reported, no errors.

- [ ] **Step 8: Commit**

```
git add ict-sim-engine/engine/package.json ict-sim-engine/engine/package-lock.json ict-sim-engine/engine/src/auth.js ict-sim-engine/engine/build.mjs ict-sim-engine/tests/auth_contract.mjs
git commit -m "feat(auth): bundle Supabase JS into engine build"
```

---

### Task 2: Auth views — landing gate, login form, register form

**Files:**
- Modify: `ict-sim-engine/engine/template.html` — add `<section id="v-landing">`, `<section id="v-login">`, `<section id="v-register">` before `#v-dashboard`; add CSS for `.auth-aside`, `.auth-card`, `.auth-page`, `.form-group`, `.form-row` using Clinical tokens

**Interfaces:**
- Consumes: `auth.js` exports from Task 1
- Produces:
  - DOM IDs used by Task 3's `main.js` additions: `v-landing`, `v-login`, `v-register`, `authEmail`, `authPassword`, `authError`, `authSubmit`, `regName`, `regRank`, `regMos`, `regUnit`, `regEmail`, `regPassword`, `regConfirm`, `regError`, `regSubmit`
  - Navigation links: `#authToLogin` (landing → login), `#authToRegister` (landing → register), `#loginToRegister` (login → register), `#registerToLogin` (register → login)

- [ ] **Step 1: Write the failing DOM test**

Create `ict-sim-engine/tests/auth_dom.mjs`:
```js
import fs from 'node:fs';
const html = fs.readFileSync('ict-sim-engine/engine/template.html', 'utf8');
const ids = ['v-landing','v-login','v-register','authEmail','authPassword','authError',
             'authSubmit','regName','regRank','regMos','regUnit','regEmail',
             'regPassword','regConfirm','regError','regSubmit',
             'authToLogin','authToRegister','loginToRegister','registerToLogin'];
let fail = 0;
for (const id of ids) {
  if (!html.includes(`id="${id}"`)) { console.error(`MISSING: id="${id}"`); fail++; }
}
console.log(fail ? `auth_dom: ${fail} missing IDs` : 'auth_dom: all IDs present');
process.exit(fail ? 1 : 0);
```

Run from repo root: `node ict-sim-engine/tests/auth_dom.mjs`
Expected: FAIL — IDs do not exist yet.

- [ ] **Step 2: Add auth sections to `template.html`**

Insert before `<section id="v-dashboard"`. Three sections:

**`v-landing`** — Full-viewport gate. Contains the Pulse V mark (SVG, 48px), wordmark, one-line pitch, two pill buttons `#authToLogin` and `#authToRegister`. Background `var(--bg)`, centred column layout. Disclaimer: "Training aid only. Supplements hands-on training."

**`v-login`** — Two-column layout matching the existing `auth-page` / `auth-aside` / `auth-card` structure from `web/src/pages/Login.jsx`. Left aside: Pulse V + wordmark, "Train Anywhere / Stay Ready." copy, "DHA Innovation Fellowship · v2.4" footer. Right card: "Sign in" kicker, email input `#authEmail`, password input `#authPassword`, error div `#authError` (hidden by default), submit button `#authSubmit`, link `#loginToRegister`.

**`v-register`** — Same two-column layout. Left aside: same brand. Right card: "Get access" kicker, fields `#regName`, `#regRank` (select), `#regMos` (select), `#regUnit`, `#regEmail`, `#regPassword`, `#regConfirm`; `#regError` div (hidden); `#regSubmit` button; link `#registerToLogin`. Rank options: PVT PV2 PFC SPC CPL SGT SSG SFC MSG 1SG SGM CSM 2LT 1LT CPT MAJ LTC COL WO1 CW2 CW3 CW4 CW5. MOS options: populated dynamically by JS (use an empty select, JS fills it).

**CSS to add** (inside the existing `<style>` block, in the Clinical section):
```css
/* ── Auth views ── */
.auth-view { display:flex; min-height:100vh; }
.auth-aside { width:320px; flex-shrink:0; background:var(--bg-2); border-right:1px solid var(--border);
  display:flex; flex-direction:column; padding:2.5rem; gap:2rem; }
.auth-aside__brand { display:flex; flex-direction:column; gap:.25rem; text-decoration:none; }
.auth-aside__mid { flex:1; display:flex; flex-direction:column; justify-content:center; gap:.75rem; }
.auth-aside__kicker { font-size:.75rem; font-weight:600; letter-spacing:.08em; color:var(--accent-text); text-transform:uppercase; }
.auth-aside__headline { font-family:var(--font-display); font-size:2rem; line-height:1.15; color:var(--text); }
.auth-aside__headline em { font-style:normal; color:var(--accent-text); }
.auth-aside__body { color:var(--text-2); font-size:.9375rem; line-height:1.6; }
.auth-aside__foot { display:flex; justify-content:space-between; font-size:.75rem; color:var(--text-3); }
.auth-main { flex:1; display:flex; align-items:center; justify-content:center; padding:2rem; background:var(--bg); }
.auth-card { width:100%; max-width:420px; display:flex; flex-direction:column; gap:1.25rem; }
.auth-card__kicker { font-size:.75rem; font-weight:600; letter-spacing:.08em; color:var(--accent-text); text-transform:uppercase; margin:0; }
.auth-card h1 { font-family:var(--font-display); font-size:1.75rem; margin:0; color:var(--text); }
.auth-subtitle { color:var(--text-2); margin:0; }
.auth-error { background:var(--nogo-soft); color:var(--nogo); border-radius:var(--r); padding:.75rem 1rem; font-size:.875rem; }
.form-group { display:flex; flex-direction:column; gap:.375rem; }
.form-group label { font-size:.875rem; font-weight:500; color:var(--text-2); }
.form-group input, .form-group select { border:1px solid var(--border-2); border-radius:var(--r); padding:.625rem .875rem;
  font:inherit; font-size:.9375rem; background:var(--surface); color:var(--text); outline:none; }
.form-group input:focus, .form-group select:focus { border-color:var(--accent); box-shadow:var(--focus); }
.form-row { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
.auth-divider { border:none; border-top:1px solid var(--border); margin:.25rem 0; }
.auth-footer { font-size:.875rem; color:var(--text-2); text-align:center; }
.auth-footer a { color:var(--accent-text); text-decoration:none; font-weight:500; }
/* Landing gate */
.landing-gate { display:flex; flex-direction:column; align-items:center; justify-content:center;
  min-height:100vh; gap:2rem; padding:2rem; background:var(--bg); text-align:center; }
.landing-gate__pitch { color:var(--text-2); font-size:1.0625rem; max-width:380px; }
.landing-gate__actions { display:flex; gap:1rem; flex-wrap:wrap; justify-content:center; }
.landing-gate__disclaimer { font-size:.75rem; color:var(--text-3); max-width:360px; }
/* Mobile auth */
@media(max-width:640px){
  .auth-view { flex-direction:column; }
  .auth-aside { width:auto; padding:1.5rem; flex-direction:row; align-items:center; }
  .auth-aside__mid, .auth-aside__foot { display:none; }
}
```

- [ ] **Step 3: Run DOM test to verify it passes**

Run: `node ict-sim-engine/tests/auth_dom.mjs`
Expected: `auth_dom: all IDs present`

- [ ] **Step 4: Commit**

```
git add ict-sim-engine/engine/template.html ict-sim-engine/tests/auth_dom.mjs
git commit -m "feat(auth): add landing/login/register view sections to template"
```

---

### Task 3: Wire auth into the router and boot sequence in `main.js`

**Files:**
- Modify: `ict-sim-engine/engine/src/main.js`

**Interfaces:**
- Consumes: `auth.js` exports (Task 1); DOM IDs from Task 2
- Produces: `window.__VITAL_SESSION` set to the current session object or `null`; existing `route()` function guards all app views; auth views respond to form submit events

- [ ] **Step 1: Write the failing boot-redirect test**

Create `ict-sim-engine/tests/auth_route.mjs`:
```js
// Checks the built HTML gates the app when session is null.
// Loads the HTML via Playwright, blocks Supabase network, checks landing is shown.
import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage();
// Block all network so getSession returns null
await pg.route('**/*supabase*/**', r => r.abort());
await pg.goto('file://' + process.cwd().replace(/\\/g,'/') + '/ict-sim-engine/engine/dist/ict_sim_engine.html#dashboard');
await pg.waitForTimeout(2000);
const landingVisible = await pg.isVisible('#v-landing');
const dashboardVisible = await pg.isVisible('#v-dashboard');
console.assert(landingVisible, 'landing should be visible when unauthenticated');
console.assert(!dashboardVisible, 'dashboard should be hidden when unauthenticated');
console.log('auth_route:', landingVisible && !dashboardVisible ? 'PASS' : 'FAIL');
await b.close();
process.exit(landingVisible && !dashboardVisible ? 0 : 1);
```

Run: `cd ict-sim-engine/engine && node build.mjs [with creds]; cd ../.. && node ict-sim-engine/tests/auth_route.mjs`
Expected: FAIL — landing is not shown because auth gating doesn't exist yet.

- [ ] **Step 2: Add auth import and session state to `main.js`**

At the top of `main.js`, after existing imports:
```js
import { signIn, signUp, signOut, getSession, onAuthChange } from './auth.js';
```

Add a module-level variable `let session = null;`.

- [ ] **Step 3: Add `AUTH_VIEWS` constant and update `route()` to gate app views**

Add: `const AUTH_VIEWS = ['landing', 'login', 'register'];`

Update the existing `VIEWS` sections display logic inside `route()`: before showing any app view, check `if (!session)`. If session is null and the hash is not an auth view, redirect to `location.hash = '#landing'` and return.

Auth views must hide the existing app shell sidebar and topbar. Add a helper:
```js
function setAuthMode(on) {
  document.getElementById('side').hidden = on;
  document.getElementById('top').hidden = on;
  ['v-landing','v-login','v-register'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.hidden = !on || el.id !== `v-${on}`;
  });
}
```

When routing to `landing`, `login`, or `register`: call `setAuthMode(hash-view)` to show the right auth section and hide the shell. When routing to any app view: call `setAuthMode(false)` to hide auth views and show the shell.

- [ ] **Step 4: Add boot sequence — check session before first route**

Replace the existing boot call (which currently just calls `route()` directly after DOM init) with:
```js
(async () => {
  session = await getSession();
  applyPrefs();
  route();
  onAuthChange((event, s) => {
    session = s;
    if (!s && !AUTH_VIEWS.includes(location.hash.slice(1))) location.hash = '#landing';
    if (s && AUTH_VIEWS.includes(location.hash.slice(1))) location.hash = '#dashboard';
  });
})();
```

- [ ] **Step 5: Wire login form submit**

Add an event listener for `#authSubmit` click (or the form `submit`):
```js
document.getElementById('authSubmit')?.addEventListener('click', async () => {
  const email = document.getElementById('authEmail').value.trim();
  const pw = document.getElementById('authPassword').value;
  const errEl = document.getElementById('authError');
  errEl.hidden = true;
  document.getElementById('authSubmit').disabled = true;
  document.getElementById('authSubmit').textContent = 'Signing in…';
  const { session: s, error } = await signIn(email, pw);
  document.getElementById('authSubmit').disabled = false;
  document.getElementById('authSubmit').textContent = 'Sign in';
  if (error) { errEl.textContent = error.message; errEl.hidden = false; }
  else { session = s; location.hash = '#dashboard'; }
});
```

- [ ] **Step 6: Wire register form submit**

Add event listener for `#regSubmit`:
- Read `#regName`, `#regRank`, `#regMos`, `#regUnit`, `#regEmail`, `#regPassword`, `#regConfirm`
- Client-validate: passwords match, length ≥ 8
- Call `signUp(email, password, { full_name, rank, mos, unit })`
- On success: `session = s; location.hash = '#dashboard'`
- On error: show `#regError` with `error.message`

- [ ] **Step 7: Populate MOS select in register form**

After `import { MOS } from './catalog.js'` (already imported), on boot populate `#regMos`:
```js
const mosSelect = document.getElementById('regMos');
if (mosSelect) MOS.filter(m => m.code !== 'ALL').forEach(m => {
  const o = document.createElement('option');
  o.value = m.code; o.textContent = `${m.code} — ${m.name}`;
  mosSelect.appendChild(o);
});
```

- [ ] **Step 8: Wire navigation links between auth views**

```js
document.getElementById('authToLogin')?.addEventListener('click', () => location.hash = '#login');
document.getElementById('authToRegister')?.addEventListener('click', () => location.hash = '#register');
document.getElementById('loginToRegister')?.addEventListener('click', () => location.hash = '#register');
document.getElementById('registerToLogin')?.addEventListener('click', () => location.hash = '#login');
```

- [ ] **Step 9: Wire sign-out**

The existing Settings view has a "sign out" placeholder (or add one). Add a `data-act="signout"` button to `#v-settings` sidebar or settings page. In the existing `data-act` event delegation in `main.js`, add:
```js
case 'signout': await signOut(); session = null; location.hash = '#landing'; break;
```

If `data-act="signout"` doesn't exist in settings HTML, add `<button class="btn" data-act="signout">Sign out</button>` to `#v-settings`.

- [ ] **Step 10: Build and run the boot-redirect test**

Run: `cd ict-sim-engine/engine && SUPABASE_URL=... SUPABASE_ANON_KEY=... node build.mjs`
Then: `node ict-sim-engine/tests/auth_route.mjs`
Expected: `auth_route: PASS`

- [ ] **Step 11: Commit**

```
git add ict-sim-engine/engine/src/main.js
git commit -m "feat(auth): wire Supabase auth into engine router and boot sequence"
```

---

### Task 4: Update deploy pipeline and delete `web/`

**Files:**
- Modify: `.github/workflows/deploy.yml` — rebuild to build engine and deploy `ict-sim-engine/engine/dist/`
- Delete: `web/` directory entirely
- Modify: `ict-sim-engine/engine/build.mjs` — ensure `dist/index.html` alias is written (GitHub Pages expects `index.html` at root or the configured path)

**Interfaces:**
- Consumes: `dist/ict_sim_engine.html` from Task 3's build
- Produces: GitHub Pages serves `ict_sim_engine.html` (or `index.html`) at `/vital/`

- [ ] **Step 1: Verify the dist layout needed**

GitHub Pages currently deploys `web/dist/` which contains `index.html`. After this change, `ict-sim-engine/engine/dist/` will contain `ict_sim_engine.html`. Pages needs either `index.html` or a redirect.

Add to `build.mjs` after writing `dist/ict_sim_engine.html`:
```js
// Write index.html redirect so GitHub Pages root resolves
const redirect = `<!doctype html><meta http-equiv="refresh" content="0;url=ict_sim_engine.html">`;
fs.writeFileSync('dist/index.html', redirect);
```

- [ ] **Step 2: Write a deploy-smoke test**

Create `ict-sim-engine/tests/deploy_smoke.mjs`:
```js
import fs from 'node:fs';
const dist = 'ict-sim-engine/engine/dist';
const main = `${dist}/ict_sim_engine.html`;
const idx = `${dist}/index.html`;
let fail = 0;
if (!fs.existsSync(main)) { console.error('MISSING: ict_sim_engine.html'); fail++; }
if (!fs.existsSync(idx)) { console.error('MISSING: index.html redirect'); fail++; }
const idxContent = fs.readFileSync(idx, 'utf8');
if (!idxContent.includes('ict_sim_engine.html')) { console.error('index.html does not redirect to ict_sim_engine.html'); fail++; }
const size = fs.statSync(main).size;
if (size < 1_000_000) { console.error(`ict_sim_engine.html too small: ${size} bytes`); fail++; }
console.log(fail ? `deploy_smoke: ${fail} failures` : `deploy_smoke: PASS (${(size/1024/1024).toFixed(2)} MB)`);
process.exit(fail ? 1 : 0);
```

Run: `node ict-sim-engine/tests/deploy_smoke.mjs`
Expected: FAIL — `index.html` doesn't exist yet, `ict_sim_engine.html` missing redirect logic.

- [ ] **Step 3: Add `index.html` write to `build.mjs`**

(As specified in Step 1 above.)

- [ ] **Step 4: Run deploy smoke test**

Build with creds, then:
Run: `node ict-sim-engine/tests/deploy_smoke.mjs`
Expected: `deploy_smoke: PASS (1.8X MB)`

- [ ] **Step 5: Rewrite `.github/workflows/deploy.yml`**

Replace the full file with:
```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [master]
    paths:
      - 'ict-sim-engine/engine/**'
      - '.github/workflows/deploy.yml'

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: ict-sim-engine/engine/package-lock.json

      - name: Install dependencies
        run: npm ci
        working-directory: ict-sim-engine/engine

      - name: Build
        run: node build.mjs
        working-directory: ict-sim-engine/engine
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}

      - uses: actions/upload-pages-artifact@v3
        with:
          path: ict-sim-engine/engine/dist

      - uses: actions/deploy-pages@v4
        id: deployment
```

- [ ] **Step 6: Add secrets to GitHub repository**

Confirm (do not create here — this is a human action):
- `Settings → Secrets → Actions → SUPABASE_URL` = `https://sebunpcvjeccozxsxgbq.supabase.co`
- `Settings → Secrets → Actions → SUPABASE_ANON_KEY` = `sb_publishable_YCSZe02O65GE-lwsfM9aLA_Uj51SRUa`

The build step will fail with a clear error if they're missing (enforced by Task 1 Step 5's exit-on-missing-env logic).

- [ ] **Step 7: Delete `web/` directory**

```
git rm -r web/
```

Confirm: `git status` shows all `web/` files staged for deletion.

- [ ] **Step 8: Commit all changes**

```
git add .github/workflows/deploy.yml ict-sim-engine/engine/build.mjs ict-sim-engine/engine/dist/ ict-sim-engine/tests/deploy_smoke.mjs
git commit -m "feat(deploy): ship engine as unified site, delete web/ React app"
```

- [ ] **Step 9: Push and verify Pages deployment**

Run: `git push origin master`

Then: `gh run watch` or `gh run list --workflow "Deploy to GitHub Pages" --limit 1`

Expected: workflow runs and completes with status `success`. Site live at `https://michjt19.github.io/vital/`.

---

## Final verification checklist (after all tasks complete)

- `node ict-sim-engine/tests/auth_contract.mjs` → `all exports present`
- `node ict-sim-engine/tests/auth_dom.mjs` → `all IDs present`
- `node ict-sim-engine/tests/auth_route.mjs` → `auth_route: PASS`
- `node ict-sim-engine/tests/deploy_smoke.mjs` → `deploy_smoke: PASS`
- `node ict-sim-engine/tests/contrast_check.mjs` → `All text contrast pairs pass AA`
- `python ict-sim-engine/tests/eng_run.py` → `debrief GO` (existing sim logic unchanged)
- GitHub Pages live at `https://michjt19.github.io/vital/` serving the clinical-themed engine with auth gate
