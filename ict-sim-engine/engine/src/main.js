// main.js — VITAL shell: boot, prefs, registry, router, pages (home, catalog, task detail, records,
// lanes, admin, help, settings, about), first-run onboarding, and the 3D body map. The runner owns everything in-task.
import './frameguard.js'; // must stay the first import: stops the app inside a cross-origin frame (VITAL-08)
import { $, $$, esc, createBus, fmtDate, fmtAgo, mmss, newUuid } from './engine/util.js';
import { FAVICON } from './assets/brand.js';
import { signIn, signUp, signOut, deleteMyAccount, getSession, onAuthChange, getProfile, updateProfile, refreshIfNeeded, pushEvents, pullEvents, sendPasswordReset, updatePassword, setRecoverySession, getMyRoles, sendIssue, listIssues, setIssueStatus, listMyReports, replyIssue, answerIssue, readReplies, listContentFlags, setContentFlag, listMyValidations, saveValidation, deleteValidation, getMyAccountStatus, listAccounts, reviewAccount } from './auth.js';
import { passwordProblem, authErrorText, resetRequestText } from './authmsg.js';
import { wipeLocal, deviceHandedOver, EVENTS_KEY, signOutText, deleteConfirmed, deleteAccountText, deleteAccount } from './signout.js';
import { ACCOUNT_KEY, accountGate, nextCache, accountActions, ACCOUNT_STATUS_LABEL } from './account.js';
import { validateLane, laneOrder, laneResult, completedRecord, laneHistory, limitFromMinutes, QUICK_LANE_ID, LANE_SKILL_MSG } from './lanes.js';
import { lanesPage, lanesRecent, RECENT } from './lanes-page.js';
import { nudge } from './nudge.js';
import { valStatus, upcomingExpiries, taskOptions, taskLabel, validateEntry, VAL_NOTE_MAX, valTaskGroups, valLabels, keptOption, isSkillEntry } from './validation.js';
import { ICTL_SL1 } from './ictl-sl1.js';
import { ISSUE_NOTE_MAX, newReport, reportRow, issueWhere, partitionQueue, OPEN_STATUSES, CLOSED_STATUSES, REPLY_KINDS, messagesOf, isClosed, isWaiting, needsAdmin, unreadIn, firstKind, myTag, adminTag, replyNotice, adminOrder } from './issues.js';
import { isoDate } from './dates.js';
import { homeState, homeOrder, homeCard, homeNote, taskNote, longDate, HOME_TAG, TASK_TABS } from './home.js';
import { confidencePairs, CONF_MIN_TASK, CONF_MIN_DASH, sustainDaysFor } from './engine/progress.js';
import { streak, weekProgress, clampGoal, badges, newlyEarned, WEEKLY_GOAL_DEFAULT } from './gamify.js';
import { rolesState, navVisibility } from './roles.js';
import { parseRecovery, resetFormState } from './recovery.js';
import { createSync, SYNC_KEY, syncText, resetText } from './sync.js';
import { mergeProfile, profilePayload, emptiedFields, hydrateAction, profileDirtyFor, shouldMarkDirty, eraseProfileReset, signupFill } from './profile.js';
import { createStore } from './engine/store.js';
import { onboardDue, ONBOARD_EVENT } from './onboarding.js';
import { createTour } from './tour.js';
import { createRegistry, validatePackage, kindOf, taskNumberLabel, shownStatus } from './engine/registry.js';
import { canonId, canonFlags } from './engine/aliases.js';
import { controlsHtml, CASE_CONTROLS } from './engine/guide.js';
import { createRenderer, disposeTree } from './engine/render.js';
import { reduced } from './engine/motion.js';
import { createRunner } from './engine/runner.js';
import { stepTitle, errorTitle } from './engine/scoring.js';
import { toolImg } from './engine/thumbs.js';
import { MOS, ADDITIONAL_SKILLS, RETIRED, SHELVED_MOS, ACTIVE_PACKAGES } from './catalog.js';
import tq from './ict/tq/index.js';
import io from './ict/io/index.js';
import mh from './ict/mh/index.js';
import ci from './ict/ci/index.js';
import orient from './ict/orient/index.js';
import nd from './ict/nd/index.js';
import derm from './ict/derm/index.js';
import gyn from './ict/gyn/index.js';
import tele from './ict/tele/index.js';
import dental from './ict/dental/index.js';
import gi from './ict/gi/index.js';
import { createCasePlayer } from './engine/caseplayer.js';
import { missedPlan } from './engine/missed.js';
import { createTraumaLane } from './trauma/player.js';
import { traumaReview, keep } from './trauma/review.js';
import { createMedicalLane } from './medical/player.js';
import { medicalReview, keep as keepMedical } from './medical/review.js';

// One version for the whole app (package.json, injected by build.mjs and dev.mjs).
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
const SHORT_VERSION = APP_VERSION.split('.').slice(0, 2).join('.'); // 2.4.0 -> 2.4
document.querySelectorAll('.appVer').forEach((el) => { el.textContent = `v${SHORT_VERSION}`; });
const bus = createBus();
// Sustainment cycle per package (D15): an ICT's ICTL SL1 frequency (looked up by its task number); skills have none.
// `registry` is declared below; this is only called after packages are registered.
const sustainCycle = (id) => { const r = registry.get(id); return r && kindOf(r.pkg) === 'ict' ? sustainDaysFor(r.pkg.TASK.number) : null; };
const store = createStore(bus, { cycleDays: sustainCycle });
const sync = createSync({ store, api: { refresh: refreshIfNeeded, pushEvents, pullEvents }, emit: bus.emit });
// Sync is automatic (there is no manual "Sync now"): pull + push on sign-in, boot, reconnect and when the app comes back
// into view; every recorded action is pushed to the account right after it is written (see store:append below).
const syncSoon = () => { if (acctGate() !== 'allow') return; retryProfile(); sync.pull().then(() => { maybeOnboard(); return sync.push(); }).catch(() => {}); }; // never awaited: sync must not block boot
const renderSyncStatus = () => { const el = $('#syncStatus'); if (el) el.textContent = syncText(sync.status, fmtAgo); const fix = $('#syncFix'); if (fix) fix.hidden = !syncPaused(); };
bus.on('sync:status', renderSyncStatus);
// Every action is saved to the account: completions push at once; in-run events (run.started, ict.opened, ...) are
// batched by a 1 s debounce so a run does not send one request per event. push() already coalesces concurrent calls.
const PUSH_NOW = ['run.completed', 'run.confidence', 'test.submitted', 'ict.completed', 'practice.completed', 'orientation.completed', ONBOARD_EVENT, 'lane.completed', 'lane.abandoned', 'lane.coached'];
let pushTimer = 0;
bus.on('store:append', (e) => { clearTimeout(pushTimer); if (PUSH_NOW.includes(e.type)) sync.push().then(() => sync.push()); else pushTimer = setTimeout(() => sync.push(), 1000); });
// Phase 3.3 badges: checked only when this device records training (never on a sync pull), so a badge announces once,
// here, and the achievement.earned event it writes stops it repeating on any device that syncs the record.
bus.on('store:append', (e) => { if (!['run.completed', 'practice.completed', 'ict.completed', 'orientation.completed'].includes(e.type)) return;
  if (lastView === 'dashboard') queueMicrotask(renderGame);
  const fresh = newlyEarned(badges(store.view, badgeCtx()), store.view); if (!fresh.length) return;
  fresh.forEach((b) => store.append('achievement.earned', { badge: b.id }));
  sync.push().then(() => sync.push()); // a push already in flight did not include these; send them right after it
  announce(`New badge${fresh.length > 1 ? 's' : ''}: ${fresh.map((b) => b.label).join(' and ')}`);
});
window.addEventListener('online', () => syncSoon());
// VITAL is open in another tab too, and that tab just changed what this device holds (the browser tells only the other tabs).
window.addEventListener('storage', (e) => {
  if (e.storageArea !== localStorage) return;
  if (deviceHandedOver(e)) { location.reload(); return; }
  if (e.key === EVENTS_KEY) store.refresh(); else if (e.key === SYNC_KEY) sync.refresh();
});
// Back in view (tab switch, phone unlock): pick up records made on other devices. At most once a minute.
let lastFocusSync = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (session && acctGate() === 'allow') sync.push(); return; } // leaving: send anything still queued
  if (session && Date.now() - lastFocusSync > 60000) { lastFocusSync = Date.now(); syncSoon(); }
});
const registry = createRegistry();
// ICTs and Additional skills (D4). The orientation is NOT registered: it is not an ICT or a skill, never listed, and
// launched only from the end of the first-run tour (route ORIENT_ROUTE). It is still checked against the contract here.
[io, mh, ci, tq, nd].forEach((p) => registry.register(p));
// Sick-call case tasks are registered only once switched on, so a build without them behaves exactly as before.
[derm, gyn, tele, dental, gi].filter((p) => ACTIVE_PACKAGES.includes(p.id)).forEach((p) => registry.register(p));
const orientCheck = validatePackage(orient);
if (!orientCheck.ok) console.error('[registry] orientation quarantined:', orientCheck.issues);
const ORIENT_ROUTE = 'orientation';
let orientTicket = false; // one-shot: set only by the first-run tour's "Start orientation", consumed when the route opens

// ---------- preferences (device-local) ----------
const PREF_KEY = 'ictse.prefs.v1';
const DEFAULT_PREFS = { viewAs: 'admin', theme: 'light', text: 'md', motion: 'full', sound: 'on', quality: 'high', mos: '', profileDirty: '', profileEmptied: [], goal: String(WEEKLY_GOAL_DEFAULT), nudgeX: {} };
let prefs = { ...DEFAULT_PREFS };
try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch { /* storage blocked: defaults, in-memory */ }
const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* in-memory only */ } };
const mq = matchMedia('(prefers-color-scheme: light)');
const themeNow = () => (prefs.theme === 'system' ? (mq.matches ? 'light' : 'dark') : prefs.theme);

let R;
try { R = createRenderer($('#gl')); }
catch (err) { $('#fatal').hidden = false; $('#fatal').textContent = 'WebGL failed to start — the 3D simulator needs a WebGL-capable browser. Catalog and records still work. ' + err.message; }
const runner = R ? createRunner({ R, store, bus }) : null;
const casePlayer = R ? createCasePlayer({ R, store, bus }) : null;
const laneDeps = { store, sound: () => prefs.sound !== 'off', reduced,
  lost: () => surfaceError('The 3D view was lost (graphics driver reset or memory pressure). Close other tabs, then open the lane again. An Evaluation you had started is saved as left early.') };
const traumaLane = __LANES_V2__ && R ? createTraumaLane({ ...laneDeps, review: { keep } }) : null;
const medicalLane = __LANES_V2__ && R ? createMedicalLane({ ...laneDeps, review: { keep: keepMedical } }) : null;
const isCase = (p) => p?.player === 'case';

// Inject favicon as inline data URI (no network call)
const faviconEl = document.getElementById('favicon');
if (faviconEl) faviconEl.href = 'data:image/svg+xml,' + encodeURIComponent(FAVICON);

const SEG_PREFS = { sTheme: 'theme', sText: 'text', sMotion: 'motion', sSound: 'sound', sQuality: 'quality', sGoal: 'goal', sViewAs: 'viewAs' };
let applied3D = {};
function applyPrefs() {
  const d = document.documentElement, t = themeNow();
  d.dataset.theme = t; d.dataset.text = prefs.text; d.dataset.motion = prefs.motion;
  if (applied3D.t !== t) R?.setTheme(t); if (applied3D.q !== prefs.quality) R?.setQuality(prefs.quality); applied3D = { t, q: prefs.quality }; runner?.setPrefs({ sound: prefs.sound === 'on' });
  $$('#v-settings .seg').forEach((g) => { const k = SEG_PREFS[g.id]; if (!k) return; $$('button', g).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === prefs[k])); });
}
mq.addEventListener?.('change', applyPrefs);

const isTask = (p) => kindOf(p) !== 'orientation';
const isActive = (id) => ACTIVE_PACKAGES.includes(canonId(id));
// Knowledge checks belong to the older hands-on tasks. Their figures show only for a task that has a check, or a soldier who has taken one.
const hasQuiz = (id) => registry.get(id).pkg.QUESTION_BANK.length > 0;
const SOON = 'New tasks are coming soon.';
const SOON_MORE = 'We are rebuilding them one at a time. Your past training records are saved.';
// Every registered ICT, live or not: used only where a stored id depends on it (validation tracker).
const registeredIctIds = () => registry.ids().filter((id) => registry.get(id).validation.ok && kindOf(registry.get(id).pkg) === 'ict');
// playable: every live, launchable package (ICTs + Additional skills). ictIds / skillIds keep the two apart (D4): only ICTs
// feed ICT readiness, KPIs, recommendations, sustainment nudges and the transcript; skills have their own sections.
const playable = () => registry.ids().filter((id) => registry.get(id).validation.ok && isTask(registry.get(id).pkg) && isActive(id));
const ictIds = () => playable().filter((id) => kindOf(registry.get(id).pkg) === 'ict');
const skillIds = () => playable().filter((id) => kindOf(registry.get(id).pkg) === 'skill');
const fullTitle = (pkg) => (kindOf(pkg) === 'ict' ? `${pkg.TASK.number} ${pkg.TASK.title}` : pkg.TASK.title);
const titles = () => Object.fromEntries([...registry.all().map(({ pkg }) => [pkg.id, fullTitle(pkg)]), [orient.id, orient.TASK.title]]);
// Signed 1-decimal confidence change, e.g. +1.3 (Phase 3.2).
const fmtDelta = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1);
const isSkill = (pk) => kindOf(pk) === 'skill';
const heroImg = (pkg, w = 240) => { const u = R && pkg.heroTool ? kitThumbBig(pkg, w) : null; return u ? `<img src="${u}" alt="">` : ''; };
const BIG = new Map();
function kitThumbBig(pkg, w) {
  const k = pkg.id + ':' + w; if (BIG.has(k)) return BIG.get(k);
  let url = null; try { const m = pkg.toolModel?.(pkg.heroTool); if (m) { url = R.snapshot(m, { w, h: Math.round(w * 0.8), dir: pkg.toolView?.[pkg.heroTool] }).url; disposeTree(m); } } catch (e) { console.error('hero render', e); }
  BIG.set(k, url); return url;
}
const ICON_PLANNED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6.5V12c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6.5z"/><path d="M12 8v5M12 16v.5"/></svg>';

// ---------- auth state ----------
let session = null;
// Turns on what a signed-in account needs: its sync, its saved profile and its record. Once per account, however the session arrived: this
// tab's own form, start-up, another tab, or a sign-in server that answered late. route() calls it, so no signed-in page opens without it.
let startedFor = null;
function startAccount() {
  if (!session || startedFor === session.user.id) return;
  startedFor = session.user.id; sync.setUser(startedFor); hydrateProfile(); syncSoon();
}
// Setup prompts stay hidden until the account's saved profile has been checked, so they never flash on a new device.
let profileChecked = false;
function renderSetupPrompts() {
  const need = profileChecked && !store.learner.name;
  $('#meCard').hidden = !need;
  $('#dProfileCta').innerHTML = need ? '<a class="btn" href="#settings">Set up profile</a>' : '';
}
function markProfileChecked() { profileChecked = true; renderSetupPrompts(); }
// Profile sync. prefs.profileDirty = user id whose local edit is not yet confirmed on the server; it is cleared only when
// updateProfile resolves true, and while set the server copy never overwrites local (hydrate pushes instead of merging).
// prefs.profileEmptied = the details emptied in that edit; only those are sent as blanks (profile.js).
// Nothing is read or written while the device record is bound to another account (sync paused).
const syncPaused = () => sync.status.state === 'paused-other-account';
let profileRev = 0;
function markProfileEdited(emptied = []) {
  profileRev++;
  if (session && shouldMarkDirty(syncPaused())) {
    const uid = session.user.id, waiting = profileDirtyFor(prefs, uid) ? prefs.profileEmptied : [];
    prefs.profileEmptied = [...new Set([...waiting, ...emptied])]; prefs.profileDirty = uid; savePrefs();
  }
  pushProfile();
}
function pushProfile() {
  if (!session || syncPaused()) return Promise.resolve(false);
  const uid = session.user.id, rev = profileRev, payload = profilePayload(store.learner, prefs.mos, profileDirtyFor(prefs, session.user.id) ? prefs.profileEmptied : []);
  const done = (ok) => { if (ok && rev === profileRev && prefs.profileDirty === uid) { prefs.profileDirty = ''; prefs.profileEmptied = []; savePrefs(); } return ok; };
  if (!Object.keys(payload).length) return Promise.resolve(done(true));
  return updateProfile(uid, payload).then((ok) => { if (!ok) console.warn('profile push failed; will retry on next sync'); return done(ok); });
}
function retryProfile() { if (session && profileDirtyFor(prefs, session.user.id)) pushProfile(); }
// ---------- account approval gate (SECURITY_AUDIT.md VITAL-01) ----------
// The server (RLS) is the authority; this only decides whether the page shows the "awaiting approval" screen.
let acctServer = null, acctCache = (() => { try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null'); } catch { return null; } })(), acctSeq = 0;
const acctGate = () => accountGate(session?.user?.id, acctServer, acctCache);
function checkAccount() {
  if (!session) return Promise.resolve();
  const uid = session.user.id, seq = ++acctSeq, before = acctGate();
  return getMyAccountStatus(uid).then((st) => {
    if (seq !== acctSeq || !session || session.user.id !== uid) return;
    acctServer = st; acctCache = nextCache(uid, st, acctCache);
    try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acctCache)); } catch { /* storage blocked */ }
    const now = acctGate();
    if (now !== before) { if (now === 'allow') { location.hash = '#dashboard'; hydrateProfile(); syncSoon(); } route(); }
    else if (now !== 'allow') renderPending(now);
    return st; // the server's answer; null = no answer
  });
}
function renderPending(g) {
  const denied = g === 'denied';
  const asked = Date.parse(session?.user?.created_at || ''); // signing up is the request
  $('#pendTitle').textContent = denied ? 'This account was not approved.' : 'Waiting for approval';
  $('#pendBody').textContent = denied ? 'An administrator did not approve this account for VITAL. If you think this is a mistake, contact the Site Administrator.'
    : `We received your request${asked ? ` on ${longDate(asked)}` : ''}. Your first patient will be here as soon as your account is approved.`;
  $('#pendHelp').hidden = denied; $('#pendMail').hidden = denied; // true while account approval sends no email (supabase migration account_approval)
}
$('#pendCheck').addEventListener('click', async () => {
  const say = (t) => { $('#pendResult').textContent = t; };
  const before = acctGate(); $('#pendCheck').disabled = true; say('Checking…'); const st = await checkAccount(); $('#pendCheck').disabled = false;
  const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  say(st === null ? 'VITAL could not check just now. Look at your connection, then try again.' // no answer from the server
    : st !== before ? '' : `Checked at ${at}. ${st === 'pending' ? 'Not approved yet.' : 'No change.'}`); // changed: the page itself now says so
});

function hydrateProfile() {
  if (!session) return;
  checkAccount();
  if (acctGate() !== 'allow') { pushProfile(); return; } // pending: only the profile (name for the admin) goes up
  loadRoles();
  const uid = session.user.id, act = () => hydrateAction({ paused: syncPaused(), dirty: profileDirtyFor(prefs, uid) });
  const a = act();
  if (a === 'skip') { markProfileChecked(); return; }
  if (a === 'push') { pushProfile().then((ok) => { if (ok && session && session.user.id === uid && act() === 'merge') hydrateProfile(); }); return; }
  const rev = profileRev;
  getProfile(uid).then((p) => {
    if (!session || session.user.id !== uid) return;
    if (rev !== profileRev) { hydrateProfile(); return; } // edited while this answer was on its way: it is out of date, so ask again
    if (act() !== 'merge') return;
    // Details typed at registration travel with the account; they fill fields still blank on the server and this device.
    const signup = signupFill(p, session.user.user_metadata, store.learner, prefs.mos);
    const m = mergeProfile(signup || p, store.learner, prefs);
    if (m.changed) { store.setLearner(m.learner); prefs.mos = m.mos; savePrefs(); route(); }
    if (signup) markProfileEdited();
    markProfileChecked();
  }).catch(markProfileChecked);
}
let recoveryFailed = false, recoveryActive = false, recoveryTokensOk = false; // recoveryActive: this page load holds a live password-recovery session
const LINK_ERROR_MSG = 'That link is invalid or has expired. Sign in or request a new link.';
const AUTH_VIEWS = ['landing', 'login', 'register', 'reset-password'];
const PUBLIC_PAGES = ['privacy', 'accessibility']; // readable before anyone has an account; two pages in one frame, #v-info
let publicBack = 'landing'; // where a public page's back link goes: the page it was opened from
const PUBLIC_BACK = { landing: 'Back to the start page', login: 'Back to sign in', register: 'Back to your request', 'reset-password': 'Back to your new password' };
// The start page's header and footer on every other signed-out page, so each is written once (template.html, #v-landing).
// The header has one way on: Request access on the sign-in page, Sign out for someone waiting for approval, Sign in elsewhere.
document.querySelectorAll('[data-site="foot"]').forEach((el) => { const f = $('#v-landing .vp-foot').cloneNode(true); f.querySelector('[id]').removeAttribute('id'); const box = document.createElement('div'); box.className = 'vp-in'; box.append(f); el.replaceChildren(box); });
function siteHeader(view) {
  const el = $(`#v-${view} [data-site="head"]`), waiting = view === 'pending' || (view === 'info' && !!session); if (!el) return;
  const go = waiting && acctGate() === 'allow' ? '<a class="btn vp-go" href="#dashboard">Home</a>' : waiting ? '<button type="button" class="vp-go" data-act="signout">Sign out</button>' : view === 'login' ? '<a class="btn vp-go" href="#register">Request access</a>' : '<a class="btn vp-go" href="#login">Sign in</a>';
  const html = `${$('#v-landing .vp-proto').outerHTML}<div class="vp-in vp-bar"><a class="vp-wm" href="${waiting ? '#dashboard' : '#landing'}" aria-label="VITAL Simulation Platform home"><svg viewBox="0 0 728 158" aria-hidden="true"><use href="#wmPath"/></svg></a>${go}</div>`;
  if (el.dataset.shown !== html) { el.innerHTML = html; el.dataset.shown = html; } // unchanged: leave it, so the keyboard stays where it is
}

function setAuthMode(authView) {
  // authView: 'landing'|'login'|'register'|'reset-password'|'pending'|'info'|false
  const inAuth = !!authView;
  $('#shell').hidden = inAuth; if (inAuth) siteHeader(authView);
  [...AUTH_VIEWS, 'pending', 'info'].forEach((id) => {
    const el = $(`#v-${id}`);
    if (el) el.hidden = authView !== id;
  });
}

// ---------- router ----------
// Every page names itself in the browser tab, in history and to a screen reader. A task or a lane uses its own name.
const PAGE_NAMES = { login: 'Sign in', register: 'Request access', 'reset-password': 'Choose a new password', pending: 'Waiting for approval', privacy: 'Privacy', accessibility: 'Accessibility',
  dashboard: 'Home', catalog: 'Task catalog', task: 'Task', records: 'My training', lanes: 'Practice lanes', admin: 'Admin', help: 'Help & tutorials', reports: 'My reports', settings: 'Settings', about: 'About', 'lane-trauma': 'Trauma lane', 'lane-medical': 'Medical lane' };
const nameTab = (name) => { document.title = name ? `${name} | VITAL` : 'VITAL Simulation Platform'; };
// Focus goes to the heading of a page that has just opened. Not on the first page of a visit, and not when the same page is only drawn again.
let shownPage = '';
function arrive(page, heading) { const was = shownPage; shownPage = page; if (was && was !== page) [...document.querySelectorAll(heading)].find((el) => el.offsetParent)?.focus({ preventScroll: true }); }
// Help & tutorials "Controls": rendered from the Simulation Guide's lists (guide.js) so both always match (D4 addendum).
// Each list shows only while a task that uses it is switched on, so Help never describes controls nobody can reach.
$('#helpCtl').innerHTML = controlsHtml(esc);
$('#helpCaseCtl').innerHTML = controlsHtml(esc, CASE_CONTROLS);
const livePlayers = registry.ids().filter(isActive).map((id) => isCase(registry.get(id).pkg));
$('#helpHandsOn').hidden = !livePlayers.includes(false); $('#helpCase').hidden = !livePlayers.includes(true);
const VIEWS = ['dashboard', 'catalog', 'task', 'records', 'lanes', 'admin', 'help', 'reports', 'settings', 'about'];
let lastView = 'dashboard', lastArg = null, pendingMode = null, pendingLane = null;
function launch(id, mode) { pendingMode = mode || null; location.hash = '#ict-' + id; }
// Closes whatever run is open; true if one was. silent = with no "left early" record.
function closeRuns(silent) {
  const open = document.body.classList.contains('in-ict');
  if (runner?.active) runner.close(silent); for (const player of [casePlayer, traumaLane, medicalLane]) player?.close(silent);
  return open;
}
function route() {
  const h = (location.hash || '#dashboard').slice(1);
  closeDrawer();
  // A run belongs to a signed-in, approved soldier: on every other page it closes, so it never covers the page. With nobody signed in, nothing is
  // written: another tab may have just signed out and wiped this device.
  if (([...AUTH_VIEWS, ...PUBLIC_PAGES].includes(h) || !session || acctGate() !== 'allow') && closeRuns(!session) && !session) announce('Your sign-in ended, so this run was closed. Sign in to start again.', true);

  // Auth views — no session required
  if (AUTH_VIEWS.includes(h)) {
    setAuthMode(h); publicBack = h; nameTab(PAGE_NAMES[h]);
    if (h === 'reset-password') {
      const f = resetFormState({ session: !!session, recoveryActive, recoveryFailed });
      $('#resetSubmit').disabled = !f.enabled;
      showAuthError('#resetMsg', f.msg);
    }
    arrive(h, `#v-${h} h1`); return;
  }

  // Privacy and accessibility — no session required; someone signed in and approved reads Privacy on About
  if (PUBLIC_PAGES.includes(h)) {
    const member = !!session && acctGate() === 'allow'; if (member && h === 'privacy') { location.replace('#about'); return; }
    setAuthMode('info');
    // Signed in but not approved yet: back leads to the approval screen (route() shows it for any app page).
    const [to, label] = member ? ['about', 'Back to About'] : session ? ['dashboard', 'Back'] : [publicBack, PUBLIC_BACK[publicBack]];
    $('#infoBack').href = '#' + to; $('#infoBack').textContent = label;
    $('#infoPagePrivacy').hidden = h !== 'privacy'; $('#infoPageAccess').hidden = h !== 'accessibility';
    $('#accIn').hidden = !member; $('#accOut').hidden = member; // reporting needs an approved account
    nameTab(PAGE_NAMES[h]); shownPage = h; $('#v-info').scrollTop = 0; $(h === 'privacy' ? '#infoTitle' : '#infoAccessTitle').focus();
    return;
  }

  // All other views require a session
  if (!session) { location.hash = '#landing'; return; }
  startAccount();
  // Pending or not-approved account: only the approval screen (the server already refuses all data).
  const gate = acctGate();
  if (gate !== 'allow') { setAuthMode('pending'); renderPending(gate); nameTab(gate === 'denied' ? 'Account not approved' : PAGE_NAMES.pending); arrive('pending', '#pendTitle'); return; }

  setAuthMode(false);

  // Deep links under pre-D4 package ids (#ict-tq-tfc, #task-io-0237 ...) are rewritten in place to the current id
  // (aliases.js), so the run opened is the renamed package and a later route() call never reopens it.
  const am = /^(ict|task)-(.+)$/.exec(h);
  if (am && canonId(am[2]) !== am[2]) { history.replaceState(null, '', `#${am[1]}-${canonId(am[2])}`); return route(); }

  // Orientation (D4): one-time, launched only by the first-run tour (orientTicket). Any other visit goes Home.
  if (h === ORIENT_ROUTE) {
    if (runner?.active && runner.pkg.id === orient.id) return;
    if (!orientTicket || !runner || !orientCheck.ok) { orientTicket = false; location.hash = '#dashboard'; return; }
    orientTicket = false;
    if (lane) abandonLane();
    nameTab(orient.TASK.short); runner.open(orient, { mode: 'instructional' }); pendingMode = null; pendingLane = null;
    return;
  }

  const practice = { 'lane-trauma': traumaLane, 'lane-medical': medicalLane }[h]; for (const l of [traumaLane, medicalLane]) if (l !== practice) l?.close();
  if (practice) {
    if (runner?.active) runner.close(false); casePlayer?.close(); if (lane) abandonLane();
    nameTab(PAGE_NAMES[h]); practice.open(); return;
  }

  if (h.startsWith('ict-')) {
    const id = h.slice(4), r = registry.get(id);
    if (!r || !r.validation.ok || !isActive(id) || !runner) { location.hash = '#catalog'; return; }
    if (lane && !pendingLane) abandonLane(); // reached a task some other way (back button, link): the lane is over
    nameTab(r.pkg.TASK.short);
    if (isCase(r.pkg)) {
      if (casePlayer.active && casePlayer.pkg.id === id) return;
      if (!pendingMode) { location.replace('#task-' + id); return; } // the task page is where a mode is chosen
      casePlayer.open(r.pkg, { mode: pendingMode }); pendingMode = null; pendingLane = null; return;
    }
    if (!runner.active || runner.pkg.id !== id) runner.open(r.pkg, { mode: pendingMode, lane: pendingLane }); pendingMode = null; pendingLane = null;
    return;
  }
  if (runner?.active) runner.close(false);
  casePlayer?.close();
  if (lane) abandonLane();
  const i = h.indexOf('-'), view0 = i < 0 ? h : h.slice(0, i), arg = i < 0 ? null : h.slice(i + 1);
  const v = VIEWS.includes(view0) ? view0 : 'dashboard'; lastView = v; lastArg = arg; if (v !== 'reports') freshReplies.clear();
  $$('.view').forEach((el) => (el.hidden = el.id !== `v-${v}`));
  nameTab((v === 'task' && registry.get(canonId(arg || ''))?.pkg?.TASK.short) || PAGE_NAMES[v]);
  const navKey = v === 'task' ? 'catalog' : v;
  $$('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === navKey ? 'page' : 'false'));
  $('#navCount').textContent = catalogEntries(myMos()).length; // sidebar badge follows the profile MOS
  ({ dashboard: renderDashboard, catalog: () => renderCatalog(), task: () => renderTask(arg), records: renderRecords, lanes: () => renderLanes(arg), admin: renderAdmin, help: () => crumbs(['Help & tutorials']), reports: openReports, settings: renderSettings, about: renderAbout })[v]();
  $('#shellMain').scrollTop = 0;
  // Focus goes to the new page's heading, except when typing in the search box is what opened Tasks: the cursor stays there.
  const searching = v === 'catalog' && document.activeElement === $('#topSearch');
  if (shownPage && !searching) $(`#v-${v} h1`)?.focus({ preventScroll: true }); shownPage = v;
  tour?.refocus(); // a tour step navigates here: keep focus on its coach card, not the page heading
}
// Records that arrive from the account or another tab: the open page is drawn again, so it never shows an older record than the device holds. Only pages
// that show the record: Settings may hold a half-filled form, a lane review never changes, and an open run is left alone. The soldier keeps their place.
const RECORD_PAGES = { dashboard: renderDashboard, catalog: renderCatalog, task: () => renderTask(lastArg), records: renderRecords,
  lanes: () => { if (lastArg) return; if (__LANES_V2__) renderLanesRecent($$('#lnHist li').length > RECENT); else renderLanes(); } };
let redrawDue = false;
bus.on('store:reset', () => { if (!redrawDue) { redrawDue = true; setTimeout(redrawPage); } }); // later: the store may still be in the middle of a save
function redrawPage() {
  redrawDue = false; const draw = RECORD_PAGES[lastView], view = $(`#v-${lastView}`), main = $('#shellMain');
  if (!draw || !session || $('#shell').hidden || view.hidden || document.body.classList.contains('in-ict')) return;
  const top = main.scrollTop, at = document.activeElement, tag = at && view.contains(at) ? at.cloneNode(false).outerHTML : ''; draw();
  if (!at || at === document.body) document.activeElement?.blur();
  else (at.isConnected ? at : [...view.querySelectorAll(at.localName)].find((el) => el.cloneNode(false).outerHTML === tag) || view.querySelector('h1'))?.focus({ preventScroll: true });
  main.scrollTop = top;
}
let tour = null; // the guided tour (created with the onboarding section below)
window.addEventListener('hashchange', route);
bus.on('runner:exit', (o) => {
  if (lane) { abandonLane(); location.hash = '#lanes'; return; }
  const to = o?.to;
  location.hash = to ? '#' + to : lastView === 'task' && lastArg ? '#task-' + lastArg : '#' + (lastView || 'dashboard');
});
function crumbs(parts) { $('#crumbs').innerHTML = parts.map((p, i) => (i === parts.length - 1 ? `<b>${esc(p)}</b>` : `<span>${p}</span><span aria-hidden="true">›</span>`)).join(''); }

// ---------- mobile drawer ----------
function closeDrawer() { $('#side').classList.remove('open'); $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').addEventListener('click', () => { const o = !$('#side').classList.contains('open'); $('#side').classList.toggle('open', o); $('#scrim').hidden = !o; $('#menuBtn').setAttribute('aria-expanded', o); if (o) $('#side .nav a').focus({ preventScroll: true }); });
// The open menu covers the page: moving out of it with the keyboard closes it, and Escape goes back to its button.
for (const el of [$('#side'), $('#menuBtn')]) el.addEventListener('focusout', (e) => { const to = e.relatedTarget; if ($('#side').classList.contains('open') && to && !$('#side').contains(to) && to !== $('#menuBtn')) closeDrawer(); });
$('#side').addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#side').classList.contains('open')) { closeDrawer(); $('#menuBtn').focus(); } });
$('#scrim').addEventListener('click', closeDrawer);
$('#side').addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) closeDrawer(); });

// ---------- search (top bar → catalog) ----------
let catQuery = '', catTab = 'all'; // catTab: the pressed tab on Tasks (TASK_TABS), kept until the page is reloaded
$('#topSearch').addEventListener('input', (e) => { catQuery = e.target.value; catTab = 'all'; if (lastView !== 'catalog') location.hash = '#catalog'; else renderCatalog(); });

// ---------- HOME ----------
// The soldier's ICTs, neediest first (rules in home.js). ICTs only: Additional skills are never "your next task" or due for ICT sustainment (D4)
const homeRows = () => homeOrder(ictIds().map((id) => ({ id, p: store.progress(id) })), today());
// ---------- Phase 3.3: streak, weekly goal, badges ----------
const ids68W = () => (MOS.find((m) => m.code === '68W')?.items || []).map((i) => i.pkg).filter((id) => id && registry.get(id)?.validation.ok && isActive(id));
const badgeCtx = () => ({ ids68W: [...new Set(ids68W())], ictIds: ictIds(), now: Date.now(), cycleDays: sustainCycle }); // ictIds: ICT-named badges count ICTs only (D4 addendum)
let announceTimer = 0; const ANNOUNCE_MS = 8000; // long enough to read twice
// stay = until the next page is opened, for news that must not be missed.
function announce(text, stay = false) {
  const t = $('#toast'), hide = () => { t.hidden = true; }; t.className = 'toast ok'; t.style.left = t.style.top = t.style.width = ''; t.textContent = text; t.hidden = false;
  clearTimeout(announceTimer); if (stay) window.addEventListener('hashchange', hide, { once: true }); else announceTimer = setTimeout(hide, ANNOUNCE_MS);
}
function renderGame() {
  const ev = store.view, s = streak(ev, today()), w = weekProgress(ev, today(), clampGoal(prefs.goal)), list = badges(ev, badgeCtx()).filter((b) => b.id !== 'orientation' || b.earned), got = list.filter((b) => b.earned).length; // Orientation badge: shown only to accounts that earned it (D4 addendum)
  const open = !!$('#dGame details')?.open; // a redraw keeps the badge list as the soldier left it
  $('#dGame').innerHTML = `<h2>This week</h2><span class="hbars" aria-hidden="true">${Array.from({ length: w.goal }, (_, k) => `<i class="${k < w.done ? 'f' : ''}"></i>`).join('')}</span>
    <p class="week">${w.done > w.goal ? `<b>${w.done}</b> runs, goal of ${w.goal} met` : `<b>${w.done} of ${w.goal}</b> runs`}</p><p class="streak"><b>${s}</b> ${s === 1 ? 'day' : 'days'} in a row</p>
    <details${open ? ' open' : ''}><summary><b>${got} of ${list.length}</b> badges</summary><ul class="badgeshelf">${list.map((b) => `<li class="${b.earned ? 'got' : ''}" title="${esc(b.desc)}"><span aria-hidden="true">${b.earned ? '★' : '☆'}</span><b>${esc(b.label)}</b><small>${b.earned ? (b.earnedAt ? 'Earned ' + longDate(b.earnedAt) : 'Earned') : esc(b.desc)}</small></li>`).join('')}</ul></details>
    <p class="hnote">This tracks your practice habit only. It is not a measure of clinical competence.</p>`;
}
const TAG_ICO = { over: '<path d="M8 2 14.6 13.6H1.4zM8 6.4v3.4M8 11.9v.1"/>', nogo: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>', go: '<path d="M2.5 8.5l3.7 3.7 7.3-8"/>', warn: '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.6V8l2.4 1.6"/>', info: '<circle cx="8" cy="8" r="6.2"/><path d="M8 8V1.8A6.2 6.2 0 0 1 8 14.2z" fill="currentColor"/>', none: '<circle cx="8" cy="8" r="5.6"/>' };
const homeTag = (text, tone) => `<span class="htag ${tone}"><svg viewBox="0 0 16 16" aria-hidden="true">${TAG_ICO[tone]}</svg>${esc(text)}</span>`;
// One task's status in Home's words: [text, tone]. Tasks, the task's own page, My training and the printed transcript all use it.
// p.status goes through shownStatus first. A completed skill reads "Complete · GO" (D4 addendum).
const taskWords = (pk, p) => { const s = homeState(p), [text, tone] = HOME_TAG[s]; return [isSkill(pk) && s === 'current' ? 'Complete · GO' : text, tone]; };
const taskTag = (pk, p) => homeTag(...taskWords(pk, p));
function renderDashboard() {
  const L = store.learner, hr = new Date().getHours();
  const hello = `${hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'}${L.name ? ', ' + (L.rank && !L.name.toLowerCase().startsWith(L.rank.toLowerCase()) ? L.rank + ' ' : '') + L.name : ''}`;
  crumbs([hello]); $('#dGreeting').textContent = hello; // the top bar shows it; the page heading is the same words for screen readers
  renderSetupPrompts(); renderReplyNotice();
  const [top, ...rest] = homeRows(), host = $('#dMore'); host.hidden = !top;
  if (!top) $('#dNext').innerHTML = `<div class="hn-t"><h2>${SOON}</h2><p>${SOON_MORE}</p></div>`;
  else {
    const pk = registry.get(top.id).pkg, c = homeCard(top.p, !!missedPlan(pk, top.p.lastGraded));
    $('#dNext').innerHTML = `<div class="hn-i">${heroImg(pk, 400) || ICON_PLANNED}</div><div class="hn-t">${homeTag(c.tag, c.tone)}<h2>${esc(pk.TASK.title)}</h2><p>${esc(c.text)}</p>
      <div class="row">${c.buttons.map(([mode, label], k) => (mode === 'open' ? `<a class="btn${k ? '' : ' primary'}" href="#task-${pk.id}">${label}</a>` : `<button${k ? '' : ' class="primary"'} data-launch="${pk.id}" data-mode="${mode}">${label}</button>`)).join('')}</div></div>`;
    host.innerHTML = `<div class="hhead"><h2>More tasks</h2><a class="hlnk" href="#catalog">All tasks</a></div>${rest.length ? `<ul class="hcards">${rest.slice(0, 4).map(({ id, p }) => { const t = registry.get(id).pkg;
      return `<li><a href="#task-${t.id}"><span class="hc-i">${heroImg(t, 220) || ICON_PLANNED}</span><span class="hc-t"><b>${esc(t.TASK.short)}</b>${homeTag(...HOME_TAG[homeState(p)])}<small>${esc(homeNote(p))}</small></span></a></li>`; }).join('')}</ul>` : ''}`;
  }
  const acts = store.activity(12).filter((e) => e.type !== 'ict.completed').slice(0, 3); // a pass is already listed as its GO run; My training lists every entry
  $('#dAct').innerHTML = `<div class="cardhead"><h2>Recent activity</h2></div>${acts.length ? `<ol class="hacts">${acts.map(homeAct).join('')}</ol>` : '<p class="empty">No training yet. Start your first task with guided practice.</p>'}`;
  renderNudge(); renderGame(); renderValHome();
}
// One line of Recent activity on Home: result, task, date. My training has the times and errors (actRow).
function homeAct(e) {
  const graded = e.type === 'run.completed' && e.mode === 'evaluation' && e.result !== 'decision-only';
  const what = graded ? homeTag(...HOME_TAG[e.go ? 'current' : 'missed']) : `<span class="hwhat">${e.type === 'test.submitted' ? (e.pass ? 'Check passed' : 'Check not passed') : e.type === 'run.abandoned' ? 'Left early' : 'Practice'}</span>`;
  return `<li>${what}<b>${esc(ictName(e.ict))}</b><time datetime="${isoDate(new Date(e.ts))}">${longDate(e.ts)}</time></li>`;
}
// Readiness figures (My training): the ring and the number tiles. ICTs only (D4).
function renderReadiness() {
  const ids = ictIds(), k = store.kpis(ids), cf = confidencePairs(store.view.filter((e) => ids.includes(e.ict)));
  const pct = k.available ? Math.round((k.complete / k.available) * 100) : 0, C = 2 * Math.PI * 52;
  $('#dRing').innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="trk"/>${pct ? `<circle cx="60" cy="60" r="52" class="val" stroke-dasharray="${(C * pct) / 100} ${C}" transform="rotate(-90 60 60)"/>` : ''}</svg><div class="ringtxt"><b>${pct}%</b><span>ready</span></div>`;
  $('#dReadyTxt').innerHTML = `You have an up-to-date GO on <b>${k.complete} of ${k.available}</b> tasks in VITAL.${k.due ? ` <span class="warn">${k.due} need${k.due === 1 ? 's' : ''} sustainment within 30 days.</span>` : ''}`;
  const quiz = ids.some(hasQuiz) || k.testPassRate != null, conf = cf.n >= CONF_MIN_DASH;
  const tile = (label, val, sub, cls = '') => `<div class="card kpi ${cls}"><small>${label}</small><b>${val}</b><span>${sub}</span></div>`;
  $('#dKpis').innerHTML = tile('ICTs GO', `${k.complete}<i>/ ${k.available}</i>`, 'available in engine') + tile('Eval GO rate', k.goRate == null ? '—' : `${k.goRate}<i>%</i>`, `ICTs only · ${k.evalRuns} evaluation run${k.evalRuns === 1 ? '' : 's'}`)
    + (quiz ? tile('Knowledge pass', k.testPassRate == null ? '—' : `${k.testPassRate}<i>%</i>`, 'ICTs only · 100% required per attempt') : '') + tile('Sustainment', k.due, 'due ≤ 30 days', k.due ? 'alert' : '') + tile('Hands-on time', `${k.minutes}<i>min</i>`, 'ICTs only · in 3D simulation')
    + (conf ? tile('Confidence gain', fmtDelta(cf.avg), `avg after − before · ${cf.n} evaluation runs`) : '');
  $('#dKpis').classList.toggle('six', quiz && conf); $('#dKpis').classList.toggle('four', !quiz && !conf); // five tiles is the default width
}
function actRow(e) {
  const t = ictName(e.ict);
  const m = e.type === 'run.completed' ? [e.mode === 'evaluation' && e.result !== 'decision-only' ? (e.go ? 'go' : 'nogo') : 'inst', e.mode === 'evaluation' && e.result !== 'decision-only' ? (e.go ? '✓' : '✕') : 'P', `${e.mode === 'evaluation' ? (e.result === 'decision-only' ? 'Decision-only practice' : e.go ? 'GO' : 'NO-GO') : 'Practice run'} · ${t}`, `${mmss(e.time)} · ${e.errors} error${e.errors === 1 ? '' : 's'}`]
    : e.type === 'test.submitted' ? [e.pass ? 'go' : 'nogo', e.pass ? '✓' : '✕', `Knowledge check ${e.pass ? 'passed' : 'not passed'} · ${t}`, `${e.correct}/${e.total} correct`]
    : e.type === 'ict.completed' ? ['done', '★', `${isSkill(registry.get(e.ict)?.pkg) ? 'Skill practice complete' : 'Task complete'} · ${t}`, 'Saved to your record']
    : e.type === 'practice.completed' ? ['inst', 'P', `${e.run ? 'Practice what you missed' : 'Targeted practice'} · ${t}`, `${e.steps.length} step${e.steps.length > 1 ? 's' : ''}`]
    : ['', '–', `Run abandoned · ${t}`, `at ${e.step || '—'}`];
  return `<li class="tl-${m[0]}"><span class="tdot">${m[1]}</span><span><b>${esc(m[2])}</b><span>${esc(m[3])}</span></span><time>${fmtAgo(e.ts)}</time></li>`;
}

// ---------- CATALOG ----------
// Individual critical tasks: only delivered ICTs (registered package) for the learner's profile MOS.
// No MOS set, or an MOS VITAL does not cover yet → a prompt to set it in Settings, no tasks.
function myMos() { return MOS.find((m) => m.code === prefs.mos) || null; }
// grp: an MOS group or ADDITIONAL_SKILLS (same shape).
function catalogEntries(grp) {
  const seen = new Set();
  return (grp ? grp.items : []).filter((it) => it.pkg && registry.get(it.pkg) && isActive(it.pkg) && !seen.has(it.pkg) && seen.add(it.pkg))
    .map((it) => { const pk = registry.get(it.pkg), p = store.progress(it.pkg); return { ...it, pk, p: isSkill(pk.pkg) ? { ...p, status: shownStatus(pk.pkg, p.status), dueAt: null } : p }; });
}
// One catalog card. tag = the group chip (MOS code for an ICT, "Additional skill" for a Non-ICT). The number line is the
// ICT task number, or "Additional skill" (no number) for a skill (D4).
// The status tag uses the same states and words as Home. A skill never shows a sustain-by date (D4 addendum).
function catCard(it, tag) {
  const pk = it.pk.pkg, v = it.pk.validation, sk = isSkill(pk), more = reviewBadge(pk.id) + (sk ? `<span class="tag">${esc(tag)}</span>` : '');
  return `<li class="tcard live"><div class="tim">${taskTag(pk, it.p)}${heroImg(pk, 220) || ICON_PLANNED}</div><div class="tb"><p class="num">${esc(taskNumberLabel(pk))}</p><p class="ttl">${esc(it.title)}</p>
      <p class="tnote">${esc(taskNote(it.p))}</p>${more ? `<div class="tags">${more}</div>` : ''}
      <div class="tf"><span class="small">${v.ok ? '' : '<b class="bad">Quarantined</b>'}</span>${v.ok ? `<a class="btn sm primary" href="#task-${pk.id}" aria-label="Open ${esc(it.title)}">Open</a>` : `<span class="tag bad" title="${esc(v.issues.join('; '))}">Blocked</span>`}</div></div></li>`;
}
$('#catList').addEventListener('click', (e) => { if (!e.target.closest('#catClear')) return; catQuery = ''; $('#topSearch').value = ''; renderCatalog(); $('#topSearch').focus(); });
const CAT_EMPTY = { all: '', work: 'Nothing needs work right now.', due: 'Nothing is due in the next 30 days.', new: 'You have started every task.', go: 'No tasks here right now. Pass a test to add one.' };
$('#catTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-cattab]'); if (!b) return; catTab = b.dataset.cattab; renderCatalog(); $(`#catTabs [data-cattab="${catTab}"]`).focus(); });
function renderCatalog() {
  crumbs(['Task catalog']); $('#catTabs').hidden = true;
  const grp = myMos(), all = catalogEntries(grp), q = catQuery.trim().toLowerCase();
  if (!grp) {
    $('#catSummary').textContent = ''; $('#catSkillsSec').hidden = true; $('#catSkills').innerHTML = '';
    $('#catList').innerHTML = `<li class="empty" id="catNoMos">${prefs.mos ? `VITAL does not cover ${esc(prefs.mos)} yet. It currently supports 68W only.` : 'Choose your MOS to see your individual critical tasks.'} <a href="#settings" class="lnk">Set your MOS in Settings</a></li>`;
    return;
  }
  if (!playable().length) {
    $('#catSummary').textContent = ''; $('#catSkillsSec').hidden = true; $('#catSkills').innerHTML = '';
    $('#catList').innerHTML = `<li class="empty" id="catSoon"><b>${SOON}</b><br>${SOON_MORE}</li>`;
    return;
  }
  const hit = (code) => (i) => !q || `${code} ${i.title} ${i.region} ${taskNumberLabel(i.pk.pkg)}`.toLowerCase().includes(q);
  const items = homeOrder(all.filter(hit(grp.code)), null), inTab = (t) => items.filter((i) => !t.states || t.states.includes(homeState(i.p))), tab = TASK_TABS.find((t) => t.id === catTab), shown = inTab(tab);
  const none = !!q && !items.length; // nothing matches the search: a row of zeros helps nobody, so the tabs go and Clear search comes
  $('#catTabs').hidden = !all.length || none;
  $('#catTabs').innerHTML = TASK_TABS.map((t) => `<button type="button" data-cattab="${t.id}" aria-pressed="${t === tab}">${t.label} <b>${inTab(t).length}</b></button>`).join('');
  const sAll = catalogEntries(ADDITIONAL_SKILLS), skills = sAll.filter(hit('additional skill non-ict'));
  $('#catSummary').textContent = q ? `${items.length + skills.length} matching “${catQuery.trim()}”` : '';
  $('#catList').innerHTML = shown.length ? shown.map((it) => catCard(it, grp.code)).join('') : `<li class="empty">${none ? 'No ICTs match. <button type="button" class="btn sm" id="catClear">Clear search</button>' : q ? 'No ICTs match.' : all.length ? CAT_EMPTY[tab.id] : 'No ICTs delivered yet.'}</li>`;
  // Additional skills (Non-ICTs): own section after the ICTs, never mixed into the ICT list (D4).
  $('#catSkillsSec').hidden = !sAll.length || !!tab.states; // the tabs sort ICTs only, so the skills show under All
  $('#catSkills').innerHTML = skills.length ? skills.map((it) => catCard(it, 'Additional skill')).join('') : '<li class="empty">No additional skills match.</li>';
}

// ---------- TASK DETAIL ----------
function renderTask(id) {
  const r = registry.get(id);
  if (!r || !isTask(r.pkg) || !isActive(id)) { location.hash = '#catalog'; return; }
  const pk = r.pkg, t = pk.TASK, p = store.progress(pk.id), v = r.validation, li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
  crumbs(['<a href="#catalog" class="lnk">Task catalog</a>', t.short]);
  if (isCase(pk)) { renderCaseTask(pk); return; }
  const sk = isSkill(pk); // Additional skill: no "Sustain by" / due status (D4 addendum)
  const facts = [['Status', taskTag(pk, { ...p, status: shownStatus(pk, p.status) })], ['Evaluation runs', `${p.evalGo} GO / ${p.evalRuns}`], ['Best GO time', Number.isFinite(p.bestTime) ? mmss(p.bestTime) : '—'], ['Practice runs', p.instrRuns], ['Knowledge checks passed', `${p.testsPassed} / ${p.tests}`], ['Last trained', p.lastPlayed ? fmtAgo(p.lastPlayed) : '—'], ...(sk ? [] : [['Sustain by', p.dueAt ? fmtDate(p.dueAt) : '—']]), ['Confidence gain', (() => { const c = confidencePairs(store.view, pk.id); return c.n >= CONF_MIN_TASK ? `${fmtDelta(c.avg)} <small class="muted">(${c.n} runs)</small>` : '—'; })()]];
  $('#taskBody').innerHTML = `
    <div class="tdhead"><div><p class="kicker"><span class="mono">${esc(taskNumberLabel(pk))}</span> · ${esc(t.mos.join(' / '))}</p><h1 id="tdTitle" tabindex="-1">${esc(t.title)}</h1>
      <p class="badges">${reviewBadge(pk.id)}<span class="badge">3D · ${pk.STEPS.length} steps</span><span class="badge">${pk.QUESTION_BANK.length}-item question bank</span>${v.ok ? '<span class="badge ok">Contract valid</span>' : '<span class="badge warn">Quarantined</span>'}</p>
      <p class="lead" style="margin-top:12px">${esc(t.summary)}</p></div><div class="tdimg">${heroImg(pk, 300)}</div></div>
    <div class="tdgrid"><div class="stack">
      <div class="card"><h2>Conditions &amp; standards</h2><div class="cs"><div><h3>Conditions</h3><p>${esc(t.conditions)}</p></div><div><h3>Standards</h3><p>${esc(t.standards)}</p></div></div></div>
      <div class="card" style="border-color:color-mix(in srgb,var(--nogo) 35%,transparent)"><h2 class="bad">Cautions</h2><ul class="cautions">${li(t.cautions)}</ul></div>
      <div class="card"><h2>Procedure · ${pk.STEPS.length} steps</h2><ol class="stepl">${pk.STEPS.map((s) => `<li><span><b>${esc(s.title)}</b><span>${esc(s.ref)}</span></span></li>`).join('')}</ol></div>
      <div class="card"><h2>Kit</h2><p class="small" style="margin:-4px 0 12px">Everything in the tray. Not every item is correct for this task.</p><div class="kit">${pk.TOOLS.map((x) => `<figure>${toolImg(R, pk, x)}<figcaption>${esc(x.label)}</figcaption></figure>`).join('')}</div></div>
      <div class="card"><h2>Learning objectives</h2><ul class="cautions">${li(pk.OBJECTIVES.map((o) => o.text))}</ul></div>
      <div class="card"><h2>References</h2><ul class="reflist">${li(t.refs)}</ul>${t.modelNote ? `<p class="small" style="margin-top:10px">${esc(t.modelNote)}</p>` : ''}</div>
    </div><div class="stack">
      <div class="card"><h2>Start</h2><div class="launch">
        <button class="opt" data-launch="${pk.id}" data-mode="instructional"${v.ok ? '' : ' disabled'}><b>Practice · Instructional</b><small>Hints and coaching, wider tolerances, no time pressure, no failure.</small></button>
        <button class="opt primary" data-launch="${pk.id}" data-mode="evaluation"${v.ok ? '' : ' disabled'}><b>Evaluate · GO / NO-GO</b><small>${pk.MODES.evaluation.continueAfterCritical ? 'No hints, standard tolerances. A critical miss makes the run NO-GO; the run continues to the end and the review lists every miss.' : 'No hints, standard tolerances, timer on. Safety-critical errors end the run.'}</small></button></div>
        <p class="small" style="margin-top:12px">After a GO: 10-question knowledge check, 100% to pass.</p>
        <p class="small"><button type="button" class="linkbtn" data-issue-ict="${esc(pk.id)}">Report an issue with this task</button></p></div>
      <div class="card"><h2>Your record</h2>${facts.map(([a, b]) => `<div class="factrow"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
      <div class="card"><h2>Recent attempts</h2>${(() => { const ev = store.view.filter((e) => e.ict === pk.id && ['run.completed', 'test.submitted', 'run.abandoned', 'ict.completed', 'practice.completed'].includes(e.type)).slice(-6).reverse(); return ev.length ? `<ol class="timeline">${ev.map(actRow).join('')}</ol>` : '<p class="empty small">No attempts yet.</p>'; })()}</div>
      <div class="card"><h2>Scope</h2><h3>Included</h3><ul class="cautions small">${li(t.scopeIn)}</ul><h3 style="margin-top:10px">Not included</h3><ul class="cautions small">${li(t.scopeOut)}</ul></div>
      <div class="callout">VITAL supplements hands-on training. Real care follows current guidelines and unit SOP.</div>
    </div></div>`;
  $('#tdTitle').focus({ preventScroll: true });
}
// Task page for a sick-call case: the TE&O Task / Conditions / Standards and the two ways to run it (no kit, no quiz).
function renderCaseTask(pk) {
  const t = pk.TASK, missed = missedPlan(pk, store.progress(pk.id).lastGraded); // only when this soldier's last test of this task was a NO-GO
  $('#taskBody').innerHTML = `<div class="tdhead"><div><p class="kicker"><span class="mono">${esc(t.number)}</span></p><h1 id="tdTitle" tabindex="-1">${esc(t.title)}</h1>
      ${reviewBadge(pk.id) ? `<p class="badges">${reviewBadge(pk.id)}</p>` : ''}<p class="lead" style="margin-top:12px">${esc(t.summary)}</p></div></div>
    <div class="tdgrid"><div class="stack"><div class="card"><h2>Conditions &amp; standards</h2><div class="cs"><div><h3>Conditions</h3><p>${esc(t.conditions)}</p></div><div><h3>Standards</h3><p>${esc(t.standards)}</p></div></div></div>
      <div class="card" style="border-color:color-mix(in srgb,var(--nogo) 35%,transparent)"><h2 class="bad">Cautions</h2><ul class="cautions">${t.cautions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="card"><h2>References</h2><ul class="reflist">${t.refs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    <div class="stack"><div class="card"><h2>Start</h2><div class="launch">
        ${missed ? `<button class="opt primary" data-launch="${pk.id}" data-mode="missed"><b>Practice what you missed</b><small>From your test on ${longDate(missed.ts)}: ${missed.steps.length === 1 ? 'one step' : `${missed.steps.length} steps`}, coached.</small></button>` : ''}
        <button class="opt" data-launch="${pk.id}" data-mode="instructional"><b>Instruction</b><small>${missed ? 'The whole task, coached step by step.' : 'Coached step by step. Start here the first time.'}</small></button>
        <button class="opt${missed ? '' : ' primary'}" data-launch="${pk.id}" data-mode="evaluation"><b>Evaluation</b><small>No help, no hints. Test yourself as if it were the real thing.</small></button></div>
        <p class="small" style="margin-top:12px"><button type="button" class="linkbtn" data-issue-ict="${esc(pk.id)}">Report an issue with this task</button></p></div>
      <div class="callout">VITAL supplements hands-on training. Real care follows current guidelines and unit SOP.</div></div></div>`;
  $('#tdTitle').focus({ preventScroll: true });
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-launch]'); if (b && !b.disabled) launch(b.dataset.launch, b.dataset.mode); });

// ---------- RECORDS ----------
// Records list live tasks plus any pulled task the soldier already has a record for, so nothing earned disappears.
const recordIds = (kind) => registry.ids().filter((id) => kindOf(registry.get(id).pkg) === kind && registry.get(id).validation.ok
  && (isActive(id) || store.view.some((e) => e.ict === id && ['run.completed', 'test.submitted', 'ict.completed', 'practice.completed'].includes(e.type))));
// skill = the Additional skills table (D4 addendum): no "Sustain by" column and no due status.
function transcriptTable(ids, prog, head = 'ICT', skill = false) {
  if (!ids.length) return '<p class="empty small">None available in this version.</p>';
  const quiz = ids.some((id) => hasQuiz(id) || prog(id).tests);
  return `<div class="tablewrap"><table class="stack"><thead><tr><th>${head}</th><th>Status</th><th class="num">Eval GO</th><th class="num">Best time</th>${quiz ? '<th class="num">Tests passed</th>' : ''}<th>Completed</th>${skill ? '' : '<th>Sustain by</th>'}</tr></thead><tbody>${ids.map((id) => { const pk = registry.get(id).pkg, p = prog(id);
    return `<tr><td data-l="${head}">${isActive(id) ? `<a class="lnk" href="#task-${pk.id}">${esc(pk.TASK.short)}</a>` : `<b>${esc(pk.TASK.short)}</b>`}<br><small class="mono muted">${esc(taskNumberLabel(pk))}</small></td><td data-l="Status">${taskTag(pk, { ...p, status: shownStatus(pk, p.status) })}</td><td data-l="Eval GO" class="num">${p.evalGo}/${p.evalRuns}</td><td data-l="Best time" class="num">${Number.isFinite(p.bestTime) ? mmss(p.bestTime) : '—'}</td>${quiz ? `<td data-l="Tests passed" class="num">${p.testsPassed}/${p.tests}</td>` : ''}<td data-l="Completed">${p.completedAt ? fmtDate(p.completedAt) : '—'}</td>${skill ? '' : `<td data-l="Sustain by">${p.dueAt ? fmtDate(p.dueAt) : '—'}</td>`}</tr>`; }).join('')}</tbody></table></div>`;
}
// ---------- Phase 3.5: validation tracker (self-reported, reference only) ----------
const VAL_LABEL = { expired: 'Expired', soon: 'Expires ≤30 days', ok: 'Current', none: 'No expiry entered', skill: 'Additional skill · no expiry' };
const valChip = (st) => `<span class="badge${st === 'expired' ? ' bad' : st === 'soon' ? ' warn' : st === 'ok' ? ' ok' : ''}">${VAL_LABEL[st]}</span>`;
function renderValHome() {
  const host = $('#dVal'), list = upcomingExpiries(myVals, today()); host.hidden = !list.length; if (!list.length) { host.innerHTML = ''; return; }
  host.innerHTML = `<div class="cardhead"><h2>Validation expirations</h2></div><ul class="vlist">${list.map((e) => `<li><b>${esc(taskLabel(VAL_LABELS, e.ict_id))}</b><span>${valChip(valStatus(e, today()))} ${longDate(e.expiration_date)}</span></li>`).join('')}</ul><p class="small muted">Self-reported reference only. Not official validation status.</p>`;
}
function renderVals() {
  const host = $('#recVal'); if (!host) return;
  if (!$('#vIct').options.length) valSelect();
  const off = !session || myVals === null; $$('#valForm input, #valForm select, #vSave').forEach((el) => (el.disabled = off)); valExpField();
  if (off) { host.innerHTML = `<p class="small">${session ? 'Unavailable without a connection — reconnect to view or add entries.' : 'Sign in to keep validation dates.'}</p>`; return; }
  host.innerHTML = myVals.length ? `<ul class="vlist">${myVals.map((e) => `<li><div><b>${esc(taskLabel(VAL_LABELS, e.ict_id))}</b><small>${isSkillEntry(e.ict_id) ? `Observed ${esc(e.validated_date || '—')}${e.expiration_date ? ` · Stored expiry ${esc(e.expiration_date)} (not tracked for Additional skills)` : ''}` : `Validated ${esc(e.validated_date || '—')} · Expires ${esc(e.expiration_date || '—')}`}${e.note ? ' · ' + esc(e.note) : ''}</small></div>
    <span>${valChip(valStatus(e, today()))} <button class="btn sm" data-val-edit="${esc(e.id)}">Edit</button><button class="btn sm" data-val-del="${esc(e.id)}">${valDelArm === e.id ? 'Confirm delete' : 'Delete'}</button></span></li>`).join('')}</ul>` : '<p class="small">No entries yet.</p>';
  $('#vSave').textContent = valEdit ? 'Save changes' : 'Add entry'; $('#vCancel').hidden = !valEdit;
}
const valMsg = (t, cls) => { $('#vMsg').className = 'small ' + cls; $('#vMsg').textContent = t; };
function valFormClear() { valEdit = null; valSelect(); ['#vIct', '#vDate', '#vExp', '#vNote'].forEach((s) => ($(s).value = '')); valExpField(); }
// D15: Additional-skill entries carry no expiry, so the Expires input is hidden and disabled while a skill is selected.
// Saving a skill entry never sets a new expiry; editing an older skill entry keeps its stored expiry unchanged (readable).
function valExpField() { const sk = isSkillEntry($('#vIct').value); $('#vExpWrap').hidden = sk; $('#vExp').disabled = sk || !session || myVals === null; }
$('#vIct').addEventListener('change', valExpField);
$('#vSave').addEventListener('click', async () => {
  if (!session || myVals === null) return;
  const sk = isSkillEntry($('#vIct').value), kept = valEdit ? myVals.find((x) => x.id === valEdit)?.expiration_date ?? null : null;
  const f = { ict_id: $('#vIct').value, validated_date: $('#vDate').value || null, expiration_date: sk ? kept : $('#vExp').value || null, note: $('#vNote').value.trim().slice(0, VAL_NOTE_MAX) || null };
  const bad = validateEntry(f); if (bad) { valMsg(bad, 'bad'); return; }
  $('#vSave').disabled = true; const r = await saveValidation(valEdit, f); $('#vSave').disabled = false;
  if (r.error) { valMsg('Could not save: ' + r.error.message, 'bad'); return; }
  valMsg(valEdit ? 'Entry updated.' : 'Entry added.', 'ok'); valFormClear(); myVals = (await listMyValidations(session.user.id)) ?? myVals; renderVals();
});
$('#valForm').addEventListener('submit', (e) => { e.preventDefault(); $('#vSave').click(); });
$('#vCancel').addEventListener('click', () => { valFormClear(); valMsg('', ''); renderVals(); });
$('#recVal').addEventListener('click', async (e) => {
  const ed = e.target.closest('[data-val-edit]'), dl = e.target.closest('[data-val-del]');
  if (ed) { const v = myVals.find((x) => x.id === ed.dataset.valEdit); if (!v) return; valEdit = v.id; valDelArm = null; valSelect(v.ict_id) /* keeps the stored id (D4 addendum) */; $('#vDate').value = v.validated_date || ''; $('#vExp').value = v.expiration_date || ''; $('#vNote').value = v.note || ''; valMsg('Editing entry.', ''); renderVals(); valExpField(); $('#vIct').focus(); return; }
  if (!dl) return; const id = dl.dataset.valDel;
  if (valDelArm !== id) { valDelArm = id; renderVals(); return; }
  valDelArm = null; const r = await deleteValidation(id);
  if (r.error) { valMsg('Could not delete: ' + r.error.message, 'bad'); renderVals(); return; }
  if (valEdit === id) valFormClear(); myVals = (myVals || []).filter((x) => x.id !== id); valMsg('Entry deleted.', 'ok'); renderVals();
});
function renderRecords() {
  crumbs(['My training']);
  const L = store.learner;
  $('#recLearner').innerHTML = `<div><small>Learner ID (pseudonymous)</small><b class="mono">${esc(L.id)}</b></div><div><small>Name</small><b>${esc(L.name || '—')}</b></div><div><small>Unit</small><b>${esc(L.unit || '—')}</b></div><a class="btn" href="#settings" style="justify-self:start">Edit profile</a>`;
  renderReadiness();
  $('#recTable').innerHTML = transcriptTable(recordIds('ict'), (id) => store.progress(id)); // ICTs only
  const sk = recordIds('skill'); $('#recSkillsCard').hidden = !sk.length; $('#recSkills').innerHTML = transcriptTable(sk, (id) => store.progress(id), 'Skill', true); // Additional skills (Non-ICTs), D4
  renderVals();
  const acts = store.activity(40);
  $('#recAct').innerHTML = acts.length ? `<ol class="timeline">${acts.map(actRow).join('')}</ol>` : '<p class="empty">No activity yet.</p>';
  const x = store.toXapi(titles());
  $('#recXapi').innerHTML = `<p class="small" style="font-size:14px">${store.events.length} events → <b>${x.length}</b> xAPI statements (ADL verbs). Stored ${store.persistent ? 'in your VITAL account' : '<b class="warn">in memory only — this browser blocks storage; export before closing</b>'}.</p>
    <div class="row"><button class="primary" data-act="dlx">Download xAPI (.json)</button><button data-act="copyx">Copy to clipboard</button></div>
    ${x.length ? `<details><summary>Preview latest statement</summary><pre>${esc(JSON.stringify(x[x.length - 1], null, 2))}</pre></details>` : ''}`;
}

// ---------- roles (admin only) ----------
// The server (RLS) is the authority; this only decides which links and controls to show. null = not loaded / offline.
let roles = rolesState(null), rolesSeq = 0, admIssues = null;
// Own reports with their replies (null = not loaded / offline). Kept in memory only, never on the device.
let myReports = null, reportsFailed = false; const freshReplies = new Set(), answerDrafts = {};
// Phase 3.5: myVals = own validation entries (null = not loaded/offline).
let myVals = null, valEdit = null, valDelArm = null;
// Validation tracker (D4 addendum): all 32 SL1 ICTs from the ICTL (src/ictl-sl1.js; package id when the ICT has a package,
// 'ictl:<task number>' otherwise — id formats documented in validation.js) plus the Additional skills. Labels also cover
// retired 68W entries and shelved MOS tasks in older records ('cat:<slug>' ids), and pre-D4 package ids (taskLabel maps them).
const VAL_GROUPS = valTaskGroups(ICTL_SL1, registeredIctIds().map((id) => ({ id, number: registry.get(id).pkg.TASK.number })), taskOptions([ADDITIONAL_SKILLS]));
const VAL_TASKS = [...VAL_GROUPS.icts, ...VAL_GROUPS.skills], VAL_LABELS = valLabels(VAL_GROUPS, ICTL_SL1, taskOptions([...MOS, ADDITIONAL_SKILLS, ...RETIRED, ...SHELVED_MOS]));
// Task picker. keep = the stored id of the entry being edited: if it is no longer offered it is shown as a disabled,
// selected option so saving keeps the entry's task unchanged (never rewritten to a current id).
function valSelect(keep = null) {
  const opt = (o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`, k = keptOption(VAL_TASKS.map((o) => o.id), VAL_LABELS, keep);
  $('#vIct').innerHTML = `<option value="">— Choose task —</option>${k ? `<option value="${esc(k.id)}" disabled data-kept="1">${esc(k.label)}</option>` : ''}<optgroup label="ICTs (Skill Level 1)">${VAL_GROUPS.icts.map(opt).join('')}</optgroup><optgroup label="Additional skills (Non-ICTs)">${VAL_GROUPS.skills.map(opt).join('')}</optgroup>`;
  if (keep) { const o = [...$('#vIct').options].find((x) => x.value === keep); if (o) o.selected = true; }
}
// Phase 3.4 content flags (ict_id -> under review), cached on the device so the badge also shows offline.
const FLAG_KEY = 'ictse.flags.v1';
// The cache ({ ict_id: bool }) may predate D4 and hold old ids: it goes through the same canonFlags mapping as server rows.
let flags = (() => { try { const c = JSON.parse(localStorage.getItem(FLAG_KEY) || '{}') || {}; return canonFlags(Object.entries(c).map(([ict_id, under_review]) => ({ ict_id, under_review }))); } catch { return {}; } })();
const underReview = (id) => flags[canonId(id)] === true; // flags under pre-D4 ids are mapped by canonFlags (aliases.js)
const reviewBadge = (id) => (underReview(id) ? '<span class="badge warn" title="An admin is reviewing reported content in this task.">⚠ Under review</span>' : '');
function applyRoleNav() {
  const v = navVisibility(roles, prefs.viewAs);
  $('#navAdmin').hidden = !v.admin; $('#sViewAsRow').hidden = !v.viewSwitch; $('#viewAsBar').hidden = !v.soldierView;
  if (lastView === 'admin' && !$('#v-admin').hidden) renderAdmin();
}
function setViewAs(v) { prefs.viewAs = v; savePrefs(); applyPrefs(); applyRoleNav(); }
$('#viewAsBack').addEventListener('click', () => setViewAs('admin'));
function loadRoles() {
  if (!session) return Promise.resolve();
  const uid = session.user.id, seq = ++rolesSeq;
  listContentFlags().then((rows) => { if (seq !== rolesSeq || !rows) return; flags = canonFlags(rows); try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch { /* storage blocked */ } });
  flushIssues(); loadMyReports();
  listMyValidations(uid).then((v) => { if (seq !== rolesSeq || !session || session.user.id !== uid) return; myVals = v; if (lastView === 'dashboard' && !$('#v-dashboard').hidden) renderValHome(); if (lastView === 'records' && !$('#v-records').hidden) renderVals(); });
  return getMyRoles(uid).then((r) => {
    if (seq !== rolesSeq || !session || session.user.id !== uid) return;
    roles = rolesState(r); applyRoleNav(); refreshAdminCount();
  });
}
// Sign-out / account switch: drop every other-account record from memory and from the page (incl. the print sheet).
function clearRoles() {
  rolesSeq++; admSeq++; roles = rolesState(null); admPending = admToAnswer = 0; showAdminCount(); admAccts = admIssues = admReply = myReports = myVals = valEdit = valDelArm = null; reportsFailed = false; freshReplies.clear(); for (const k in answerDrafts) delete answerDrafts[k];
  applyRoleNav(); renderNudge(); renderReplyNotice(); // own reports go too: the next account must not see them
  ['#admAccts', '#printRec', '#admIssues', '#admFlags', '#rpMine', '#recVal', '#dVal'].forEach((sel) => { const el = $(sel); if (el) el.innerHTML = ''; });
}
const roleMsg = (sel, err, okText) => { $(sel).className = 'small ' + (err ? 'bad' : 'ok'); $(sel).textContent = !err ? okText : err.local ? err.message : 'Could not save: ' + err.message; };
// ---------- shared helpers + dashboard nudge ----------
const today = () => isoDate(new Date());
const ictName = (id) => registry.get(id)?.pkg.TASK.short || (id === orient.id ? orient.TASK.short : id); // registry.get maps pre-D4 ids
// Practice lanes (§3): lane = the session being run (null when none).
let lane = null;
function renderNudge() {
  const host = $('#dNudge'); if (!host) return;
  const n = session ? nudge({ events: store.view, today: today(), status: (id) => store.progress(id).status, name: ictName, ids: homeRows().map((r) => r.id), goal: clampGoal(prefs.goal), dismissed: { ...(prefs.nudgeX || {}), overdue: today() } }) // overdue is the top card's job now; here only "one more run meets your goal"
    : null;
  host.hidden = !n; if (!n) { host.innerHTML = ''; return; }
  host.innerHTML = `<p>${esc(n.text)}</p><div class="row"><button class="btn sm primary" data-launch="${esc(n.ict)}" data-mode="${n.mode}">${esc(n.cta)}: ${esc(ictName(n.ict))}</button><button class="btn sm quiet" data-nudge-x="${esc(n.kind)}">Not today</button></div>`;
}
$('#dNudge').addEventListener('click', (e) => { const b = e.target.closest('[data-nudge-x]'); if (!b) return; prefs.nudgeX = { ...(prefs.nudgeX || {}), [b.dataset.nudgeX]: today() }; savePrefs(); renderNudge(); });

// Account requests (SECURITY_AUDIT.md VITAL-01): every new account waits here for an admin decision.
let admAccts = null, admAcctFilter = 'pending';
function loadAdmAccts(seq = admSeq) {
  $('#admAccts').innerHTML = '<p class="small">Loading…</p>';
  return listAccounts(admAcctFilter).then((rows) => { if (seq !== admSeq || !roles.isAdmin) return; admAccts = rows; renderAdmAccts(); });
}
function renderAdmAccts() {
  const host = $('#admAccts');
  $$('#admAcctFilter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === admAcctFilter)));
  if (admAccts === null) { host.innerHTML = '<p class="small bad">Could not load accounts (check your connection). Use Refresh.</p>'; return; }
  if (admAcctFilter === 'pending') { admPending = admAccts.length; showAdminCount(); }
  if (!admAccts.length) { host.innerHTML = `<p class="small">${admAcctFilter === 'pending' ? 'No accounts waiting for approval.' : 'None.'}</p>`; return; }
  const me = session?.user?.id, LBL = { approve: 'Approve', deny: 'Deny', suspend: 'Suspend' };
  host.innerHTML = `<div class="tablewrap"><table><thead><tr><th>Person</th><th>Email</th><th>Requested</th><th>Status</th><th><span class="vh">Decision</span></th></tr></thead><tbody>${admAccts.map((a) =>
    `<tr><td data-l="Person"><b>${esc([a.rank, a.full_name].filter(Boolean).join(' ') || 'No profile name')}</b><br><small class="muted">${esc([a.mos, a.unit].filter(Boolean).join(' · ') || '—')}</small></td>` +
    `<td data-l="Email">${esc(a.email || '—')}</td><td data-l="Requested">${esc(fmtDate(Date.parse(a.requested_at)))}</td><td data-l="Status">${esc(ACCOUNT_STATUS_LABEL[a.status] || a.status)}${a.user_id === me ? ' <small class="muted">(you)</small>' : ''}</td>` +
    `<td><div class="row">${accountActions(a, me).map((act) => `<button class="btn sm${act === 'approve' ? ' primary' : ''}" data-acct="${esc(a.user_id)}" data-do="${act}">${LBL[act]}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>`;
}
// The number on Admin: accounts waiting for approval plus reports that need a look (new, or the Soldier answered).
let admPending = 0, admToAnswer = 0;
function showAdminCount() { const n = admPending + admToAnswer, el = $('#navAdminCount'); el.hidden = !n; el.textContent = n ? String(n) : ''; el.setAttribute('aria-label', `${admPending} account${admPending === 1 ? '' : 's'} waiting for approval, ${admToAnswer} report${admToAnswer === 1 ? '' : 's'} to look at`); }
function refreshAdminCount() {
  if (!roles.isAdmin) { admPending = admToAnswer = 0; showAdminCount(); return; }
  listAccounts('pending').then((rows) => { if (rows && roles.isAdmin) { admPending = rows.length; showAdminCount(); } });
  listIssues(OPEN_STATUSES).then((rows) => { if (rows && roles.isAdmin) { admToAnswer = rows.filter(needsAdmin).length; showAdminCount(); } });
}
$('#admAcctFilter').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b || b.dataset.v === admAcctFilter) return; admAcctFilter = b.dataset.v; loadAdmAccts(); });
$('#admAccts').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-acct]'); if (!b) return;
  b.closest('.row').querySelectorAll('button').forEach((x) => (x.disabled = true));
  const r = await reviewAccount(b.dataset.acct, b.dataset.do === 'approve');
  roleMsg('#admAcctMsg', r.error, b.dataset.do === 'approve' ? 'Approved — they can use VITAL the next time they sign in or check again.' : b.dataset.do === 'suspend' ? 'Suspended — their access stops now.' : 'Not approved.');
  await loadAdmAccts(); if (admAcctFilter !== 'pending') refreshAdminCount();
});

// Admin: account requests, issue reports and content flags.
let admSeq = 0;
function renderAdmin() {
  crumbs(['Admin']);
  if (navVisibility(roles, prefs.viewAs).soldierView) { $('#admAccts').innerHTML = '<p class="small">You are in Soldier view, so admin tools are hidden. <button type="button" class="btn sm" data-viewas="admin">Back to admin view</button></p>'; $('#admIssues').innerHTML = $('#admFlags').innerHTML = ''; return; }
  if (!roles.isAdmin) { $('#admAccts').innerHTML = `<p class="small">${roles.loaded ? 'Admin role required.' : 'Checking access…'}</p>`; $('#admIssues').innerHTML = $('#admFlags').innerHTML = ''; return; }
  const seq = ++admSeq; loadAdmAccts(seq);
  loadAdmIssues(seq); renderAdmFlags();
  listContentFlags().then((rows) => { if (seq !== admSeq || !roles.isAdmin || !rows) return; flags = canonFlags(rows); renderAdmFlags(); });
}
let admIssueFilter = 'open', admReply = null; // admReply = the reply being written: { id, kind, text }
function loadAdmIssues(seq = admSeq, quiet = false) {
  if (!quiet) { admReply = null; $('#admIssues').innerHTML = '<p class="small">Loading…</p>'; }
  $$('#admIssueFilter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === admIssueFilter)));
  const want = admIssueFilter;
  return listIssues(want === 'open' ? OPEN_STATUSES : CLOSED_STATUSES).then((q) => {
    if (seq !== admSeq || want !== admIssueFilter || !roles.isAdmin) return;
    admIssues = q; if (q && want === 'open') { admToAnswer = q.filter(needsAdmin).length; showAdminCount(); } renderAdmIssues();
  });
}
$('#admIssueFilter').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b || b.dataset.v === admIssueFilter || !roles.isAdmin) return; admIssueFilter = b.dataset.v; $('#admIssueMsg').textContent = ''; loadAdmIssues(); });
// Pseudonymous: the query never selects user_id, so the admin cannot see who filed a report.
const taskShort = (id) => registry.get(id)?.pkg.TASK.short;
// One report's messages, oldest first. The report's own note is the first one. side = whose screen: 'admin' or 'me'.
function reportThread(r, side) {
  const who = (admin) => (admin ? (side === 'admin' ? 'Admin' : 'VITAL admin') : side === 'admin' ? 'Soldier (pseudonymous)' : 'You');
  const line = (admin, at, body) => `<li><p class="small"><b>${who(admin)}</b> · ${esc(fmtDate(at))}</p>${body ? `<p class="inote">${esc(body)}</p>` : '<p class="small muted">No note.</p>'}</li>`;
  return `<ol class="rp-thread">${line(false, r.created_at, r.note)}${messagesOf(r).map((m) => line(m.by_admin, m.created_at, m.body)).join('')}</ol>`;
}
function renderAdmFlags() {
  const title = taskShort;
  const flagRows = playable().map((id) => `<div class="setrow"><div><b>${esc(title(id))}</b><small>${underReview(id) ? 'Shows “Under review” to Soldiers' : 'No flag'}</small></div><div class="seg" data-flag="${esc(id)}" role="group" aria-label="${esc(title(id))}"><button data-v="on" aria-pressed="${underReview(id)}">Under review</button><button data-v="off" aria-pressed="${!underReview(id)}">Clear</button></div></div>`).join('');
  $('#admFlags').innerHTML = flagRows;
}
function replyForm(r) {
  return `<form class="rp-form" data-reply="${esc(r.id)}"><fieldset><legend>Kind of reply</legend><div class="seg" role="group" aria-label="Kind of reply">${Object.entries(REPLY_KINDS).map(([k, [name]]) => `<button type="button" data-kind="${k}" aria-pressed="${admReply.kind === k}">${name}</button>`).join('')}</div><p class="small" id="repHelp" role="status">${REPLY_KINDS[admReply.kind][1]}</p></fieldset>
    <label for="repText">Your reply</label><textarea id="repText" rows="3" maxlength="${ISSUE_NOTE_MAX}">${esc(admReply.text)}</textarea><p class="small">They see this as “VITAL admin”. VITAL does not show you who they are. Do not include patient or personal information.</p><p class="small bad" id="repMsg" role="status"></p>
    <div class="row"><button type="submit" class="primary">Send reply</button><button type="button" data-reply-cancel>Cancel</button></div></form>`;
}
function renderAdmIssues() {
  const host = $('#admIssues');
  if (admIssues === null) { host.innerHTML = '<p class="small bad">Could not load reports (check your connection). Use Refresh.</p>'; return; }
  if (!admIssues.length) { host.innerHTML = `<p class="small">No ${admIssueFilter} reports.</p>`; return; }
  // Closing without a reply is only for task mistakes nobody has replied to yet; the database refuses it for accessibility problems.
  const actions = (r) => `<div class="row"><button class="btn sm${isWaiting(r) ? '' : ' primary'}" data-write="${esc(r.id)}">Write a reply</button>${r.status === 'open' ? `<button class="btn sm" data-iss="${esc(r.id)}" data-st="under_review">Mark under review</button>` : ''}${!r.accessibility && r.status !== 'question' ? `<button class="btn sm" data-iss="${esc(r.id)}" data-st="resolved">Close without a reply</button>` : ''}</div>`;
  host.innerHTML = `<ul class="issues">${adminOrder(admIssues).map((r) => { const [text, cls] = adminTag(r);
    return `<li><div class="rp-head"><h3>${esc(issueWhere(r, taskShort))}</h3><span class="badge${cls}">${esc(text)}</span>${r.accessibility ? '<span class="badge">Accessibility</span>' : ''}</div>${reportThread(r, 'admin')}${isClosed(r) ? '' : admReply?.id === r.id ? replyForm(r) : actions(r)}</li>`; }).join('')}</ul>`;
}
$('#admIssues').addEventListener('input', (e) => { if (e.target.id === 'repText' && admReply) admReply.text = e.target.value; });
$('#admIssues').addEventListener('click', (e) => {
  const w = e.target.closest('[data-write]'), k = e.target.closest('[data-kind]');
  if (w) { const r = admIssues.find((x) => x.id === w.dataset.write); admReply = { id: r.id, kind: firstKind(r), text: '' }; $('#admIssueMsg').textContent = ''; renderAdmIssues(); $('#repText').focus(); }
  else if (k) { admReply.kind = k.dataset.kind; $$('[data-kind]', k.parentNode).forEach((b) => b.setAttribute('aria-pressed', String(b === k))); $('#repHelp').textContent = REPLY_KINDS[admReply.kind][1]; }
  else if (e.target.closest('[data-reply-cancel]')) { const id = admReply.id; admReply = null; renderAdmIssues(); $(`[data-write="${CSS.escape(id)}"]`)?.focus(); }
});
$('#admIssues').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!admReply) return; const { id, kind } = admReply, text = $('#repText').value.trim(), send = $('[type=submit]', e.target);
  if (!text) { $('#repMsg').textContent = 'Write a reply first.'; $('#repText').focus(); return; }
  send.disabled = true; $('#repMsg').textContent = ''; const r = await replyIssue(id, kind, text);
  if (r.error) { if (admReply?.id === id && $('#repMsg')) { $('#repMsg').textContent = 'Could not send: ' + r.error.message; send.disabled = false; } return; }
  admReply = null; roleMsg('#admIssueMsg', null, kind === 'question' ? 'Question sent.' : 'Reply sent and report closed. It is now under Closed.'); await loadAdmIssues(admSeq, true); $('#admIssuesT').focus({ preventScroll: true });
});
$('#v-admin').addEventListener('click', async (e) => {
  if (e.target.closest('[data-viewas]')) return setViewAs('admin');
  const b = e.target.closest('[data-iss]');
  if (b) { b.disabled = true; const r = await setIssueStatus(b.dataset.iss, b.dataset.st), gone = r.error?.code === 'gone'; // no open report matched: another admin screen got there first
    roleMsg('#admIssueMsg', gone ? { message: 'this report was changed on another screen. The list below is up to date.' } : r.error, b.dataset.st === 'resolved' ? 'Closed without a reply. It is now under Closed.' : 'Marked under review. The Soldier sees this in My reports.');
    if (r.error && !gone) b.disabled = false; else { await loadAdmIssues(admSeq, true); $('#admIssuesT').focus({ preventScroll: true }); } return; }
  const f = e.target.closest('[data-flag] button'); if (!f) return;
  const id = f.closest('[data-flag]').dataset.flag, on = f.dataset.v === 'on'; if (underReview(id) === on) return;
  const r = await setContentFlag(id, on); if (!r.error) { flags = { ...flags, [id]: on }; try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch { /* storage blocked */ } }
  roleMsg('#admIssueMsg', r.error, on ? 'Task flagged as under review.' : 'Flag cleared.'); renderAdmFlags();
});

// ---------- My reports: what this Soldier reported, and the replies ----------
const waitingReports = () => (session ? partitionQueue(readQueue(), session.user.id).mine : []); // written here, not sent yet
function loadMyReports() {
  if (!session) return Promise.resolve(); const uid = session.user.id, seq = rolesSeq;
  return listMyReports(uid).then((rows) => {
    if (seq !== rolesSeq || !session || session.user.id !== uid) return;
    reportsFailed = !rows; if (rows) myReports = rows; renderReplyNotice(); if (lastView === 'reports' && !$('#v-reports').hidden && !$('#shell').hidden) renderReports();
  });
}
// The menu link appears once there is a report; the number and Home's notice count reports with a reply nobody has opened yet.
function renderReplyNotice() {
  const n = (myReports || []).filter((r) => unreadIn(r).length).length, c = $('#navReportsCount'), note = replyNotice(myReports, taskShort);
  $('#navReports').hidden = !myReports?.length && !waitingReports().length;
  c.hidden = !n; c.textContent = n ? String(n) : ''; c.setAttribute('aria-label', `${n} with a new reply`);
  $('#dReply').innerHTML = note ? `<div class="nudge"><p><b>${esc(note.title)}</b><br>${esc(note.text)}</p><div class="row"><a class="btn primary" href="#reports">${esc(note.button)}</a></div></div>` : '';
}
function openReports() { crumbs(['My reports']); renderReports(); loadMyReports(); }
function renderReports() {
  const host = $('#rpMine'); if (host.contains(document.activeElement) && document.activeElement.matches('textarea')) return; // never redraw under someone's typing
  const queued = waitingReports(), rows = myReports || [], unread = rows.flatMap(unreadIn);
  rows.filter((r) => unreadIn(r).length).forEach((r) => freshReplies.add(r.id));
  const problem = reportsFailed ? `<p class="small bad" role="status">Could not load your reports (check your connection). <button type="button" class="linkbtn" data-reports-again>Try again</button></p>` : '';
  const card = (r, [text, tone], more = '') => `<li class="card"><div class="rp-head"><h2>${esc(issueWhere(r, taskShort))}</h2>${tone === 'wait' ? `<span class="badge warn">${esc(text)}</span>` : homeTag(text, tone)}${freshReplies.has(r.id) ? '<span class="badge">New reply</span>' : ''}</div>${r.accessibility ? '<p class="small">Accessibility problem</p>' : ''}${reportThread(r, 'me')}${more}</li>`;
  const answer = (r) => `<form class="rp-form" data-answer="${esc(r.id)}"><label for="ans-${esc(r.id)}">Your answer</label><textarea id="ans-${esc(r.id)}" rows="3" maxlength="${ISSUE_NOTE_MAX}">${esc(answerDrafts[r.id] || '')}</textarea><p class="small">Goes to the VITAL admin without your name. Do not include patient or personal information.</p><p class="small bad" role="status"></p><div class="row"><button type="submit" class="primary">Send answer</button></div></form>`;
  host.innerHTML = problem + (queued.length || rows.length
    ? `<ul class="rp-list">${queued.map((q) => card({ ...q, id: q.client_id, created_at: q.ts }, ['Waiting to send', 'wait'], '<p class="small">Not sent yet. VITAL tries again when your connection returns or you next open it. Stay signed in until it is sent.</p>')).join('')}${rows.map((r) => card(r, myTag(r), isWaiting(r) ? answer(r) : r.status === 'resolved' ? '<p class="small">The VITAL admin closed this report without a reply.</p>' : '')).join('')}</ul>`
    : problem ? '' : myReports ? '<div class="card"><p>You have not sent any reports. To send one, open a task page and choose <b>Report an issue with this task</b>.</p></div>' : '<p class="small">Loading…</p>');
  if (unread.length) { const top = Math.max(...unread.map((m) => m.id)), now = new Date().toISOString(); // shown now, so read. If the server cannot be told, they count as new again next time.
    readReplies(top).then((x) => { if (x.error) return; unread.forEach((m) => { m.read_at = now; }); renderReplyNotice(); }); }
}
$('#rpMine').addEventListener('input', (e) => { const f = e.target.closest('[data-answer]'); if (f) answerDrafts[f.dataset.answer] = e.target.value; });
$('#rpMine').addEventListener('click', (e) => { if (e.target.closest('[data-reports-again]')) loadMyReports(); });
$('#rpMine').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, id = f.dataset.answer, box = $('textarea', f), msg = $('[role=status]', f), send = $('[type=submit]', f), text = box.value.trim();
  if (!text) { msg.textContent = 'Write an answer first.'; box.focus(); return; }
  send.disabled = true; msg.textContent = ''; const r = await answerIssue(id, text);
  if (r.error) { msg.textContent = 'Could not send: ' + r.error.message; send.disabled = false; return; }
  delete answerDrafts[id]; $('#rpTitle').focus({ preventScroll: true }); announce('Answer sent.'); await loadMyReports();
});

// ---------- Phase 3.4: report-an-issue dialog + device outbox ----------
const ISSUE_KEY = 'ictse.issues.v1';
const readQueue = () => { try { return JSON.parse(localStorage.getItem(ISSUE_KEY) || '[]'); } catch { return []; } };
const writeQueue = (q) => { try { localStorage.setItem(ISSUE_KEY, JSON.stringify(q)); return true; } catch { return false; } };
let issueCtx = null, issueBusy = null;
function flushIssues() {
  if (!session || issueBusy) return issueBusy || Promise.resolve(); const uid = session.user.id;
  issueBusy = (async () => { const { mine } = partitionQueue(readQueue(), uid); const sent = new Set();
    for (const r of mine) { const res = await sendIssue(reportRow(r)); if (res.error) break; sent.add(r.client_id); }
    if (sent.size) { writeQueue(readQueue().filter((r) => !sent.has(r?.client_id))); loadMyReports(); } return sent.size; })().finally(() => { issueBusy = null; });
  return issueBusy;
}
window.addEventListener('online', () => { flushIssues(); if (reportsFailed) loadMyReports(); });
const issueLabels = () => { const a = $('#issueAccess').checked; $('#issueLbl').textContent = a ? 'What happened?' : 'Note (optional)'; $('#issueTip').hidden = !a; $('#issueCount').textContent = `${$('#issueNote').value.length} / ${ISSUE_NOTE_MAX}`; };
const closeIssue = () => { $('#issueDlg').hidden = true; issueCtx = null; };
function openIssue(ctx) {
  issueCtx = ctx; $('#issueWhere').textContent = issueWhere({ ict_id: ctx.ict, step_id: ctx.step, question_id: ctx.question }, taskShort);
  $('#issueNote').value = ''; $('#issueAccess').checked = !!ctx.access; issueLabels(); $('#issueMsg').textContent = ''; $('#issueSend').disabled = false; $('#issueForm').hidden = false; $('#issueDone').hidden = true; $('#issueDlg').setAttribute('aria-labelledby', 'issT'); $('#issueDlg').hidden = false; $('#issueNote').focus();
}
bus.on('issue:open', openIssue);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-issue-ict]'); if (b) openIssue({ ict: b.dataset.issueIct }); });
$('#accReport').addEventListener('click', () => openIssue({ access: true })); // the Accessibility page: about the whole site
$('#issueNote').addEventListener('input', issueLabels); $('#issueAccess').addEventListener('change', () => { $('#issueMsg').textContent = ''; issueLabels(); });
$('#issueCancel').addEventListener('click', closeIssue); $('#issueOk').addEventListener('click', closeIssue);
$('#issueDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeIssue(); } });
$('#issueSend').addEventListener('click', async () => {
  if (!issueCtx || !session) return; const ctx = issueCtx, access = $('#issueAccess').checked;
  if (access && !$('#issueNote').value.trim()) { $('#issueMsg').textContent = 'Say what happened before you send.'; $('#issueNote').focus(); return; } // an empty accessibility report cannot be acted on
  $('#issueSend').disabled = true; $('#issueMsg').textContent = '';
  const r = newReport(ctx, $('#issueNote').value, session.user.id, Date.now(), access);
  if (!writeQueue([...readQueue(), r])) { $('#issueMsg').textContent = 'Could not save on this device (storage blocked).'; $('#issueSend').disabled = false; return; }
  await flushIssues(); const queued = readQueue().some((x) => x?.client_id === r.client_id); renderReplyNotice();
  if (issueCtx !== ctx) return; // closed while it was sending
  $('#issueDoneT').textContent = queued ? 'Saved on this device' : 'Received'; $('#issueDoneP').textContent = `${queued ? 'Not sent yet. VITAL tries again when your connection returns or you next open it. Stay signed in until it is sent. ' : ''}Any reply will appear on your Home page. You can see your report under My reports.`;
  $('#issueForm').hidden = true; $('#issueDone').hidden = false; $('#issueDlg').setAttribute('aria-labelledby', 'issueDoneT'); $('#issueOk').focus(); // Done carries the message as its description, so a screen reader says it
});
$('#admRefresh').addEventListener('click', () => loadRoles().then(() => { if (!$('#v-admin').hidden) renderAdmin(); }));
// ---------- PRACTICE LANES (design 2026-12-12 §3) ----------
// A lane runs existing ICTs back to back in evaluation mode. The runner tags each run with the lane session; the lane
// result is computed from those run events (lanes.js), so the after-action review is identical on every device.
function startLane(def) {
  const bad = validateLane(def, ictIds().filter((id) => !isCase(registry.get(id).pkg)), skillIds()); if (bad) return bad; // new lanes: ICTs only (D4 addendum, D12)
  if (!runner) return 'The 3D simulator is unavailable in this browser.';
  const seed = (Date.now() ^ 0x9e3779b9) >>> 0, order = laneOrder(def.tasks, def.randomize, seed), sessionId = newUuid();
  store.append('lane.started', { session: sessionId, lane: def.id || QUICK_LANE_ID, title: def.title.trim(), order, limit: def.timeLimitSec ?? null, randomize: !!def.randomize, seed, source: def.source || 'self' });
  lane = { session: sessionId, title: def.title.trim(), order, pos: 0 };
  launchLaneTask(); return null;
}
function launchLaneTask() { pendingLane = { session: lane.session, title: lane.title, pos: lane.pos, n: lane.order.length }; launch(lane.order[lane.pos], 'evaluation'); }
function abandonLane() { if (!lane) return; store.append('lane.abandoned', { session: lane.session, at: lane.pos }); lane = null; }
function finishLane() { const id = lane.session, r = laneResult(store.view, id); lane = null; if (r) store.append('lane.completed', completedRecord(r)); location.hash = '#lanes-' + id; }
bus.on('lane:next', (o) => { if (!lane || o?.session !== lane.session) return; lane.pos++; if (lane.pos < lane.order.length) launchLaneTask(); else finishLane(); });

const LANE_ST = { go: ['ok', 'Lane GO'], nogo: ['bad', 'Lane NO-GO'], abandoned: ['', 'Left early'], incomplete: ['', 'Not finished'] };
const laneChip = (st) => `<span class="badge ${LANE_ST[st][0]}">${LANE_ST[st][1]}</span>`;
function renderLanes(arg) {
  const aar = arg ? laneResult(store.view, arg) : null;
  if (arg && !aar) { location.hash = '#lanes'; return; }
  crumbs(aar ? ['<a href="#lanes" class="lnk">Practice lanes</a>', 'Lane review'] : ['Practice lanes']);
  $('#lnAar').hidden = !aar; $('#lnMain').hidden = !!aar;
  if (aar) { renderLaneAar(aar); return; }
  if (__LANES_V2__) { renderLanesRecent(); return; }
  const ids = playable();
  const had = new Set($$('#lqTasks [data-lq]').filter((c) => c.checked).map((c) => c.dataset.lq));
  const box = (id) => `<label><input type="checkbox" data-lq="${id}"${had.has(id) ? ' checked' : ''}><span>${esc(ictName(id))}</span></label>`;
  const ic = ids.filter((id) => kindOf(registry.get(id).pkg) === 'ict' && !isCase(registry.get(id).pkg)); // lanes are built from ICT scenarios only (D4 addendum, D12)
  $('#lqTasks').innerHTML = ic.length ? `<p class="small lqgrp"><b>ICTs</b></p>${ic.map(box).join('')}` : `<p class="empty small">${SOON}</p>`;
  const h = laneHistory(store.view).slice(0, 15);
  $('#lnHist').innerHTML = h.length ? `<ul class="vlist">${h.map((x) => `<li><div><b>${esc(x.title)}</b><small>${fmtDate(x.ts)}${x.time != null ? ' · ' + mmss(x.time) : ''}${x.limit ? ' of ' + mmss(x.limit) + ' limit' : ''}</small></div><span>${laneChip(x.status)}${x.status === 'go' || x.status === 'nogo' ? ` <a class="btn sm" href="#lanes-${esc(x.session)}">Review</a>` : ''}</span></li>`).join('')}</ul>` : '<p class="empty">No lanes run yet.</p>';
}
// New Practice lanes page (D37): the last few lanes, or where to start. Every lane ever run stays listed and opens for review.
const LANE_WORD = { go: ['ok', 'Practice GO'], nogo: ['bad', 'Practice NO-GO'], abandoned: ['', 'Left early'], incomplete: ['', 'Not finished'] };
function renderLanesRecent(all = false) {
  $('#lnHist').innerHTML = lanesRecent(laneHistory(store.view).map((x) => ({ title: esc(x.title), when: fmtDate(x.ts) + (x.time != null ? ', ' + mmss(x.time) : ''), cls: LANE_WORD[x.status][0], label: LANE_WORD[x.status][1], href: x.status === 'go' || x.status === 'nogo' ? '#lanes-' + esc(x.session) : null })), all);
}
function renderLaneAar(r) {
  if (r.kind === 'trauma' || r.kind === 'medical') { $('#lnAar').innerHTML = (r.kind === 'trauma' ? traumaReview : medicalReview)(r, { date: fmtDate(r.startedAt) }); return; }
  const pkgOf = (id) => registry.get(id)?.pkg, n = (v) => (Number.isFinite(+v) ? +v : 0);
  const rows = r.tasks.map((t, i) => `<tr><td data-l="#">${i + 1}</td><td data-l="Task">${esc(ictName(t.ict))}${kindOf(pkgOf(t.ict)) === 'skill' ? ' <small class="muted">(Additional skill)</small>' : ''}</td><td data-l="Result" class="${t.missing ? '' : t.go ? 'ok' : 'bad'}">${t.missing ? 'Not run' : t.go ? 'GO' : 'NO-GO'}${t.reason && pkgOf(t.ict)?.ERRORS[t.reason] ? `<br><small>${esc(errorTitle(pkgOf(t.ict), t.reason))}</small>` : ''}</td><td data-l="Time" class="num">${t.missing ? '—' : mmss(t.time)}${t.paused > 0 ? `<br><small class="muted">guide ${mmss(t.paused)}</small>` : ''}</td><td data-l="Errors" class="num">${t.missing ? '—' : n(t.errors)}</td></tr>`).join('');
  const errs = r.tasks.filter((t) => t.errorLog.length).map((t) => { const pk = pkgOf(t.ict);
    return `<li><b>${esc(ictName(t.ict))}</b><ul>${t.errorLog.map((e) => `<li>${esc(stepTitle(pk, e.step))} — ${esc(errorTitle(pk, e.code))}${e.critical ? ' (critical)' : ''}</li>`).join('')}</ul></li>`; }).join('');
  const weak = r.tasks.filter((t) => !t.missing && !t.go && registry.get(t.ict)?.validation.ok);
  $('#lnAar').innerHTML = `<div class="card"><div class="cardhead"><h2>${esc(r.title)}</h2><a class="btn sm" href="#lanes">All lanes</a></div>
    <p class="kicker">Lane after-action review · ${fmtDate(r.startedAt)}</p>
    <div class="laneverdict">${laneChip(r.go ? 'go' : 'nogo')}<span>Time on task <b class="mono">${mmss(r.time)}</b>${r.limit ? ` of <b class="mono">${mmss(r.limit)}</b> limit` : ' · no time limit'}</span>${r.overLimit ? '<span class="bad">Time limit exceeded</span>' : ''}${!r.complete ? '<span class="bad">Not every task was run</span>' : ''}</div>
    ${r.paused > 0 ? `<p class="small" id="lnGuidePaused">Simulation Guide open: <b class="mono">${mmss(r.paused)}</b> (clock paused — not counted in time on task or the time limit).</p>` : ''}
    <div class="tablewrap" style="margin-top:14px"><table class="stack"><thead><tr><th>#</th><th>Task</th><th>Result</th><th class="num">Time</th><th class="num">Errors</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h3 style="margin-top:16px">Errors by task</h3>${errs ? `<ul class="small">${errs}</ul>` : '<p class="small">No errors logged.</p>'}
    <div class="row" style="margin-top:12px">${weak.map((t) => `<button class="btn sm primary" data-launch="${esc(t.ict)}" data-mode="instructional">Practice ${esc(ictName(t.ict))}</button>`).join('')}${__LANES_V2__ ? '' : r.order.some((id) => isSkill(pkgOf(id))) ? `<span class="small muted" id="lnNoAgain">${esc(LANE_SKILL_MSG)} This older lane includes one, so it cannot be run again.</span>` : `<button class="btn sm" data-lane-again="${esc(r.session)}">Run this lane again</button>`}</div>
    <p class="small muted" style="margin-top:12px">Lane time = time on task across the lane's runs (reading and review screens are not counted). Practice lane result — not an official Medic Table and not Table credit. Training aid; supplements hands-on training.</p></div>`;
}
$('#v-lanes').addEventListener('click', (e) => {
  const ag = e.target.closest('[data-lane-again]'); if (!ag) return;
  const s0 = store.view.find((x) => x.type === 'lane.started' && x.session === ag.dataset.laneAgain); if (!s0) return; // view: pre-D4 ids mapped
  const bad = startLane({ title: String(s0.title || 'Quick lane'), tasks: Array.isArray(s0.order) ? s0.order : [], timeLimitSec: s0.limit ?? null, randomize: !!s0.randomize, source: 'self' });
  if (bad) announce(bad);
});
if (__LANES_V2__) {
  $('#v-lanes').innerHTML = lanesPage();
  $('#v-lanes').addEventListener('click', (e) => { if (e.target.closest('[data-ln-all]')) { renderLanesRecent(true); $('#lnHist li:nth-child(4) a')?.focus(); } });
  $('#v-about .vp-cred').insertAdjacentHTML('beforeend', ' Practice lanes photos: Cpl. Jesus Menchaca (trauma) and Staff Sgt. Emily Held (medical), via DVIDS. The appearance of U.S. Department of Defense (DoD) visual information does not imply or constitute DoD endorsement.');
} else $('#lnQuick').addEventListener('submit', (e) => {
  e.preventDefault();
  const tasks = $$('#lqTasks [data-lq]').filter((c) => c.checked).map((c) => c.dataset.lq);
  const bad = startLane({ title: 'Quick lane', tasks, timeLimitSec: limitFromMinutes($('#lqLimit').value), randomize: $('#lqRandom').checked, source: 'self' });
  if (bad) roleMsg('#lqMsg', { local: true, message: bad });
});

// ---------- SETTINGS / ABOUT ----------
function renderSettings() {
  crumbs(['Settings']); renderSyncStatus();
  const L = store.learner; $('#sName').value = L.name || ''; $('#sUnit').value = L.unit || ''; $('#setLid').textContent = 'Learner ID ' + L.id;
  $('#sMos').innerHTML = `<option value="">—</option>${MOS.map((m) => `<option value="${m.code}"${prefs.mos === m.code ? ' selected' : ''}>${m.code} · ${esc(m.name)}</option>`).join('')}`;
  applyPrefs(); profileShown = profileForm();
}
// What the profile form held when it was last filled in or saved, to tell a detail the soldier emptied from one that was never there.
const profileForm = () => ({ unit: $('#sUnit').value, mos: $('#sMos').value });
let profileShown = {};
$('#setProfile').addEventListener('submit', (e) => { e.preventDefault(); const emptied = emptiedFields(profileShown, profileForm()); profileShown = profileForm(); store.setLearner({ name: $('#sName').value.trim().slice(0, 40), unit: $('#sUnit').value.trim().slice(0, 40) }); prefs.mos = $('#sMos').value; savePrefs(); markProfileEdited(emptied); $('#setSaved').hidden = false; setTimeout(() => ($('#setSaved').hidden = true), 1600); });
$('#v-settings').addEventListener('click', (e) => {
  const b = e.target.closest('.seg button'); if (!b) return; const k = SEG_PREFS[b.parentElement.id]; if (!k) return;
  prefs[k] = b.dataset.v; savePrefs(); applyPrefs(); if (k === 'viewAs') applyRoleNav();
});
function renderAbout() { crumbs(['About']); }
$('#abPrivacyMore').addEventListener('click', (e) => {
  const open = $('#abPrivacyAll').hidden;
  $('#abPrivacyAll').hidden = !open; e.currentTarget.setAttribute('aria-expanded', open); e.currentTarget.textContent = `${open ? 'Hide' : 'Read'} full privacy details`;
});
// The public Privacy page shows About's own wording, so the two can never disagree. There it is headings and paragraphs in one column, like Accessibility.
$('#infoPrivacy').innerHTML = $$('#abPrivacyAll dl > div').map((d) => `<h2>${d.querySelector('dt').innerHTML}</h2><p>${d.querySelector('dd').innerHTML}</p>`).join('') + $('#abPrivacyAll dl + p').outerHTML;

// ---------- records print ----------
function printTranscript() {
  // Additional skills (D4 addendum): no "Sustain by" column, no due status.
  const L = store.learner, quizIn = (list) => list.some((id) => hasQuiz(id) || store.progress(id).tests), row = (quiz) => (id) => { const pk = registry.get(id).pkg, p = store.progress(id), skl = isSkill(pk); return `<tr><td>${esc(pk.TASK.title)}<br><small>${esc(taskNumberLabel(pk))}</small></td><td>${taskWords(pk, { ...p, status: shownStatus(pk, p.status) })[0]}</td><td>${p.evalGo}/${p.evalRuns}</td>${quiz ? `<td>${p.testsPassed}/${p.tests}</td>` : ''}<td>${p.completedAt ? fmtDate(p.completedAt) : '—'}</td>${skl ? '' : `<td>${p.dueAt ? fmtDate(p.dueAt) : '—'}</td>`}</tr>`; };
  const ic = recordIds('ict'), icQuiz = quizIn(ic), rows = ic.map(row(icQuiz)).join(''), sk = recordIds('skill'), skQuiz = quizIn(sk), head = (c, quiz, skl = false) => `<tr><th style="width:auto">${c}</th><th style="width:auto">Status</th><th style="width:auto">Eval GO</th>${quiz ? '<th style="width:auto">Tests passed</th>' : ''}<th style="width:auto">Completed</th>${skl ? '' : '<th style="width:auto">Sustain by</th>'}</tr>`;
  $('#printRec').innerHTML = `<h1>ICT Training Transcript</h1><p class="pr-sub">${esc(L.name || '________________')} · ${esc(L.unit || '________________')} · Learner ${esc(L.id)} · generated ${esc(new Date().toISOString())}</p>
    <table>${head('ICT', icQuiz)}${rows}</table>${sk.length ? `<h2>Additional skills (Non-ICTs)</h2><table>${head('Skill', skQuiz, true)}${sk.map(row(skQuiz)).join('')}</table><p class="pr-note">Additional skills: practice records only — not ICTs, not Table credit.</p>` : ''}
    <p class="pr-note">Self-reported training-aid record — not an official record of ICT currency. Simulator and knowledge-check results only. ICT credit requires hands-on validation by a qualified trainer IAW unit SOP.</p>`;
  window.print();
}

// ---------- global actions ----------
// Embedded viewers (e.g. a sandboxed iframe) block file downloads and often the clipboard: fall back to selectable text.
const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();
function showExportText() {
  const box = $('#recXapi'); let ta = box.querySelector('textarea');
  if (!ta) { ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 10; ta.setAttribute('aria-label', 'xAPI statements (select all and copy)'); ta.style.cssText = 'width:100%;margin-top:12px;font:12px var(--mono);background:var(--bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:10px'; box.appendChild(ta);
    const n = document.createElement('p'); n.className = 'small'; n.textContent = 'Downloads and clipboard are blocked here. Select all text below and copy it, or open VITAL in a full browser tab to download.'; box.appendChild(n); }
  ta.value = JSON.stringify(store.toXapi(titles()), null, 1); ta.focus(); ta.select();
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'copyx') { try { await navigator.clipboard.writeText(JSON.stringify(store.toXapi(titles()), null, 1)); e.target.textContent = 'Copied ✓'; } catch { showExportText(); } }
  if (a === 'dlx' && FRAMED) { showExportText(); return; }
  if (a === 'dlx') { const blob = new Blob([JSON.stringify(store.toXapi(titles()), null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = `ict-record-${store.learner.id}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  if (a === 'reset') { $('#rsBody').textContent = resetText(sync.status); $('#resetDlg').hidden = false; $('#resetNo').focus(); }
  if (a === 'printtx') printTranscript();
  if (a === 'tour') openOnboarding(false); // replay: never offers the orientation again (D4)
  if (a === 'signout') startSignOut();
  if (a === 'delete-account') openDeleteAccount();
});
$('#resetNo').addEventListener('click', () => ($('#resetDlg').hidden = true));
// Sign-out = sync, then wipe this device (SECURITY_AUDIT.md VITAL-14). Records that could not be sent are never
// discarded without asking. The page reloads afterwards so no personal data survives in memory either.
let signingOut = false;
const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
async function startSignOut() {
  if (signingOut) return; signingOut = true;
  try { if (session && acctGate() === 'allow' && navigator.onLine) await within(sync.push(), 8000); } catch { /* counted below */ }
  signingOut = false;
  const n = (sync.status.queued || 0) + (sync.status.skipped || 0) + readQueue().length;
  if (n > 0) { $('#soBody').textContent = signOutText(n, navigator.onLine); $('#soDlg').hidden = false; $('#soNo').focus(); return; }
  finishSignOut();
}
async function finishSignOut() {
  $('#soDlg').hidden = true; signingOut = true;
  try { await within(signOut(), 5000); } catch { /* offline: the local session is removed below regardless */ }
  session = null; clearRoles(); wipeLocal(localStorage);
  location.hash = '#landing'; location.reload();
}
$('#soYes').addEventListener('click', finishSignOut);
// Self-service account deletion (plan 2026-12-21). The button stays off until DELETE is typed. Only after the server
// confirms the delete is this device wiped (same wipe as sign-out); on failure nothing local changes.
const DELETED_FLAG = 'vital.accountDeleted'; // sessionStorage: survives the reload, shows one notice on the landing page
function openDeleteAccount() {
  const n = (sync.status.queued || 0) + (sync.status.skipped || 0) + readQueue().length;
  $('#delBody').textContent = deleteAccountText(n); $('#delType').value = ''; $('#delYes').disabled = true; $('#delMsg').textContent = '';
  $('#delDlg').hidden = false; $('#delType').focus();
}
$('#delType').addEventListener('input', () => { $('#delYes').disabled = !deleteConfirmed($('#delType').value); });
$('#delNo').addEventListener('click', () => ($('#delDlg').hidden = true));
$('#delExport').addEventListener('click', () => ($('#delDlg').hidden = true));
$('#delYes').addEventListener('click', async () => {
  if (!deleteConfirmed($('#delType').value)) return;
  $('#delYes').disabled = true; $('#delNo').disabled = true; $('#delMsg').className = 'small'; $('#delMsg').textContent = 'Deleting your account…';
  const r = await deleteAccount(deleteMyAccount, () => {
    session = null; clearRoles(); wipeLocal(localStorage);
    try { sessionStorage.setItem(DELETED_FLAG, '1'); } catch { /* storage blocked: no notice, the delete still happened */ }
    location.hash = '#landing'; location.reload();
  });
  if (r.error) { $('#delMsg').className = 'small bad'; $('#delMsg').textContent = `Your account was not deleted: ${r.error.message}`; $('#delYes').disabled = !deleteConfirmed($('#delType').value); $('#delNo').disabled = false; }
});
try { if (sessionStorage.getItem(DELETED_FLAG)) { sessionStorage.removeItem(DELETED_FLAG); $('#landingMsg').hidden = false; } } catch { /* storage blocked */ }
$('#soNo').addEventListener('click', () => ($('#soDlg').hidden = true));
// Start fresh: only offered while sync is paused because this device's record belongs to another account (#syncFix).
// Local clear + rebind to the current user, whose cloud record then downloads on the next pull. A pending profile edit
// made under another account is dropped so it can never be pushed to this account; then this account's profile loads.
$('#resetYes').addEventListener('click', () => { const er = eraseProfileReset(syncPaused()); store.reset(); if (er.clearLearner) store.setLearner({ name: '', unit: '', rank: '' }); if (er.clearMos) prefs.mos = ''; if (er.clearDirty && prefs.profileDirty) { prefs.profileDirty = ''; } savePrefs(); sync.rebind(); $('#resetDlg').hidden = true; route(); hydrateProfile(); syncSoon(); });
bus.on('store:learner', renderSetupPrompts);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawer(); ['#resetDlg', '#exitDlg', '#soDlg', '#delDlg'].forEach((s) => ($(s).hidden = true)); } });

// ---------- first-run onboarding ----------
// Shown once per account, on its first sign-in: the rule is onboardDue (onboarding.js). Checked once per page load,
// after the first successful pull; if that pull fails it is checked again on the next sync.
let onbChecked = false;
function maybeOnboard() {
  if (onbChecked || !session) return;
  const st = sync.status;
  if (st.state !== 'idle' || !st.lastSync || acctGate() !== 'allow') return; // record not read yet: try again next sync
  onbChecked = true;
  if (onboardDue({ signedIn: true, gate: acctGate(), syncState: st.state, lastSync: st.lastSync, events: store.events, hash: location.hash, recovery: recoveryActive, open: tour.open })) openOnboarding(true);
}
// The tour itself (welcome → overview → live walkthrough of the real pages → Settings profile) lives in tour.js.
tour = createTour({
  $, esc, go: (h) => { location.hash = h; }, closeDrawer, reduced,
  navIcon: (nav) => $(`.side [data-nav="${nav}"] svg`)?.outerHTML || '',
  // offerOrientation: only on the first-run tour of an account that has not finished or skipped onboarding (D4).
  ctx: () => { const L = store.learner, mine = myMos();
    return { name: L.name || '', unit: L.unit || '', mos: prefs.mos, hasMos: !!mine, mosCodes: MOS.map((m) => m.code), profileFilled: !!(L.name && L.unit && mine),
      firstTask: (mine && catalogEntries(mine)[0]?.pkg) || ictIds()[0] || playable()[0] || null, hero: heroImg(orient, 260), offerOrientation: orientOffer() }; },
  profile: () => ({ name: $('#sName').value, unit: $('#sUnit').value, mos: $('#sMos').value }),
  saveProfile: () => $('#setProfile').requestSubmit(),
  done(result, stepId) {
    const offer = orientOffer(); // read before onboarding.completed is written
    if (!store.events.some((e) => e.type === ONBOARD_EVENT)) store.append(ONBOARD_EVENT, { skipped: result === 'skip', step: stepId });
    tourFirstRun = false;
    if (result === 'orient' && offer) { orientTicket = true; location.hash = '#' + ORIENT_ROUTE; } else location.hash = '#dashboard';
  },
});
// first = opened by the first-run rule (maybeOnboard); false = replay from Help ("Take the tour").
let tourFirstRun = false;
const orientOffer = () => tourFirstRun && orientCheck.ok && !!runner && !store.events.some((e) => e.type === ONBOARD_EVENT || e.type === 'orientation.completed');
function openOnboarding(first = false) { if (!tour.open) { tourFirstRun = !!first; tour.start(0); } }

// ---------- robustness: fail loudly, never silently ----------
function surfaceError(msg) {
  const f = $('#fatal'); f.hidden = false;
  f.innerHTML = `<b>Something went wrong.</b> ${esc(msg).slice(0, 300)} <button class="btn sm" id="fatalReload">Reload</button> <button class="btn sm quiet" id="fatalHide">Dismiss</button>`;
  $('#fatalReload').onclick = () => location.reload(); $('#fatalHide').onclick = () => (f.hidden = true);
}
// Uncaught errors (VITAL-29): the user sees a generic line with a short reference; the detail goes to the console only,
// where support can match it by the same reference. Messages the app writes itself (below) are still shown in full.
const unexpected = (detail) => { const ref = newUuid().slice(0, 8); console.error(`[VITAL ${ref}]`, detail); surfaceError(`An unexpected error occurred (ref ${ref}). Reload to continue — completed runs are already saved.`); };
window.addEventListener('error', (e) => { if (e.message) unexpected(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => unexpected(e.reason));
$('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); surfaceError('The 3D view was lost (graphics driver reset or memory pressure). Reload to continue — completed runs are already saved.'); });
if (store.recovered) surfaceError(`Your saved record was unreadable (other version or damaged). It was set aside as "${store.recovered}" in this browser's storage, not deleted.`);
if (!store.persistent) { const p = $('#offPill'); p.hidden = false; p.innerHTML = '<i style="background:var(--warn)"></i>Not saving — export records'; p.title = 'This browser blocks local storage. Records last until you close the tab.'; }
// Skip link must not change the hash (the router owns it).
$('#skipLink').addEventListener('click', (e) => { e.preventDefault(); $('.view:not([hidden]) h1')?.focus(); });
// A dialog that closes gives focus back to what opened it, so nobody using a keyboard starts over at the top of the page.
let beforeDialog = null;
document.addEventListener('focusin', (e) => { if (!e.target.closest('.dlg')) beforeDialog = e.target; });
{ const closed = new MutationObserver((list) => list.forEach(({ target: d }) => { const at = document.activeElement;
  if (d.hidden && (!at || at === document.body || d.contains(at)) && beforeDialog?.isConnected) beforeDialog.focus({ preventScroll: true }); }));
document.querySelectorAll('.dlg').forEach((d) => closed.observe(d, { attributes: true, attributeFilter: ['hidden'] })); }
// Keep Tab focus inside any open modal dialog.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return; const dlg = [...document.querySelectorAll('.dlg')].find((d) => !d.hidden); if (!dlg) return;
  const f = [...dlg.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
  if (!f.length) return; const first = f[0], last = f[f.length - 1];
  if (!dlg.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
  else if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
  else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
});

// ---------- auth form handlers ----------
// The message sits above the form, so bring it into view when the form is scrolled down to its button.
function showAuthError(id, msg) { const el = $(id); el.textContent = msg; el.hidden = !msg; if (msg) el.scrollIntoView({ block: 'nearest' }); }

// Real forms, so Enter in a field does what the button does. A disabled button also blocks Enter (no double sends).
// The fields have no name attributes on purpose: nothing typed can ever end up in the page address.
const onSubmit = (id, fn) => $(id).addEventListener('submit', (e) => { e.preventDefault(); hidePasswords(); fn(); });

// A problem with one field is said under that field, and tied to it for a screen reader. A problem with the whole form goes above it.
function fieldError(id, msg) {
  const el = $(id), ref = `${el.id}Err`, hint = $(`#${el.id}Hint`) ? `${el.id}Hint` : ''; let p = $(`#${ref}`);
  if (msg) {
    if (!p) { p = document.createElement('small'); p.id = ref; p.className = 'form-bad'; (el.closest('.form-pw') || el).after(p); }
    p.textContent = msg; el.setAttribute('aria-invalid', 'true');
  } else { p?.remove(); el.removeAttribute('aria-invalid'); }
  const by = [msg ? ref : '', hint].filter(Boolean).join(' '); if (by) el.setAttribute('aria-describedby', by); else el.removeAttribute('aria-describedby');
}
// fields = [[id, what to say when it is empty, a check for a filled one (optional)], …]. Marks every field with a problem, goes to the first, and
// returns whether the form can be sent.
function fieldsOk(fields) {
  let first = null;
  for (const [id, empty, check] of fields) {
    const el = $(id), v = el.closest('.form-pw') ? el.value : el.value.trim(); // a space can be part of a password
    const msg = !v ? empty : el.type === 'email' && !el.validity.valid ? 'Enter a full email address, like soldier@army.mil.' : check?.(v) || '';
    fieldError(id, msg); if (msg && !first) first = el;
  }
  first?.focus(); return !first;
}
document.querySelectorAll('.auth-form').forEach((f) => f.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid')) fieldError(`#${e.target.id}`, ''); }));
// Show / Hide in a password field. Sending the form, or leaving the page, hides it again.
function showPassword(b, on) { $(`#${b.dataset.show}`).type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); }
function hidePasswords() { document.querySelectorAll('[data-show]').forEach((b) => showPassword(b, false)); }
document.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => showPassword(b, b.textContent === 'Show')));
window.addEventListener('hashchange', hidePasswords);

// Landing page: three screens, one in front. Pointing at a screen or its words brings it forward; so does a click or the Tab key.
// The first time they are seen, the middle one is in front and the first comes forward, once. Never with reduced motion.
// Pointing: 60 ms on a step is enough, counted from arriving there, so a hand that keeps moving is not kept waiting and one that only
// passes over changes nothing. After a change the mouse must go 32 px before it can bring another: the screens slide under it, and a hand is never quite still.
const stepBox = $('#v-landing .vp-how'), steps = [...stepBox.children]; let stepWait = 0, stepNext = -1, mouseAt = [-99, -99], stepAt = mouseAt;
const stopStep = () => { clearTimeout(stepWait); stepNext = -1; };
const showStep = (n) => { stopStep(); stepAt = mouseAt; stepBox.dataset.on = n; };
steps.forEach((li, i) => {
  li.addEventListener('click', () => showStep(i)); li.addEventListener('focusin', () => showStep(i)); li.addEventListener('pointerleave', stopStep);
  li.addEventListener('pointermove', (e) => { // the mouse moving over it, not a screen sliding under a resting mouse
    if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return;
    mouseAt = [e.clientX, e.clientY];
    if (stepBox.dataset.on === String(i)) return stopStep();
    if (stepNext === i || Math.hypot(mouseAt[0] - stepAt[0], mouseAt[1] - stepAt[1]) < 32) return;
    stopStep(); stepNext = i; stepWait = setTimeout(showStep, 60, i);
  });
});
if (!laneDeps.reduced()) {
  showStep(1);
  new IntersectionObserver((seen, watch) => { if (seen.some((x) => x.isIntersecting)) { watch.disconnect(); stepWait = setTimeout(showStep, 700, 0); } }).observe(stepBox);
}

$('#authToLogin').addEventListener('click', () => { location.hash = '#login'; });
$('#authToRegister').addEventListener('click', () => { location.hash = '#register'; });
$('#loginToRegister').addEventListener('click', () => { location.hash = '#register'; });
$('#registerToLogin').addEventListener('click', () => { location.hash = '#login'; });

onSubmit('#loginForm', async () => {
  showAuthError('#authError', '');
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;
  if (!fieldsOk([['#authEmail', 'Enter your email address.'], ['#authPassword', 'Enter your password.']])) return;
  $('#authSubmit').disabled = true;
  const { session: s, error } = await signIn(email, password);
  $('#authSubmit').disabled = false;
  if (error) { showAuthError('#authError', authErrorText('signin', error)); return; }
  session = s;
  startAccount();
  location.hash = '#dashboard';
});

onSubmit('#regForm', async () => {
  showAuthError('#regError', '');
  const name = $('#regName').value.trim();
  const rank = $('#regRank').value;
  const mos = $('#regMos').value;
  const unit = $('#regUnit').value.trim();
  const email = $('#regEmail').value.trim();
  const password = $('#regPassword').value;
  if (!fieldsOk([['#regName', 'Enter your full name.'], ['#regRank', 'Choose your rank.'], ['#regMos', 'Choose your MOS.'], ['#regUnit', 'Enter your unit.'], ['#regEmail', 'Enter your email address.'],
    ['#regPassword', 'Choose a password.', (v) => passwordProblem(v, email)]])) return;
  $('#regSubmit').disabled = true;
  const { session: s, error } = await signUp(email, password, { full_name: name, rank, mos, unit });
  $('#regSubmit').disabled = false;
  if (error) { showAuthError('#regError', authErrorText('signup', error)); return; }
  session = s;
  startAccount();
  location.hash = '#dashboard';
});

// Forgot / reset password
const forgotNet = () => {
  const off = !navigator.onLine;
  $('#forgotSubmit').disabled = off;
  const m = $('#forgotMsg');
  if (off) { m.textContent = 'Password reset requires a network connection.'; m.hidden = false; }
  else if (m.textContent === 'Password reset requires a network connection.') { m.textContent = ''; m.hidden = true; }
};
// The reset form takes the place of the sign-in form. Coming back to #login always shows the sign-in form.
function showForgot(on) { $('#v-signin').hidden = on; $('#v-forgot').hidden = !on; nameTab(on ? 'Reset your password' : PAGE_NAMES.login); }
$('#forgotLink').addEventListener('click', () => {
  showForgot(true); fieldError('#forgotEmail', '');
  $('#forgotEmail').value = $('#authEmail').value.trim();
  const m = $('#forgotMsg'); m.textContent = ''; m.hidden = true;
  forgotNet(); $('#forgotEmail').focus();
});
$('#forgotBack').addEventListener('click', () => { showForgot(false); $('#authEmail').focus(); });
window.addEventListener('hashchange', () => { if (location.hash === '#login') showForgot(false); });
window.addEventListener('online', forgotNet);
window.addEventListener('offline', forgotNet);
onSubmit('#forgotForm', async () => {
  const m = $('#forgotMsg'), email = $('#forgotEmail').value.trim();
  if (!navigator.onLine) { forgotNet(); return; }
  if (!fieldsOk([['#forgotEmail', 'Enter your email address.']])) return;
  $('#forgotSubmit').disabled = true;
  const { error } = await sendPasswordReset(email, location.origin + location.pathname);
  $('#forgotSubmit').disabled = !navigator.onLine;
  m.textContent = resetRequestText(error); m.hidden = false; // never says whether the email has an account
});
onSubmit('#resetForm', async () => {
  showAuthError('#resetMsg', '');
  const pw = $('#resetPw').value;
  if (!fieldsOk([['#resetPw', 'Choose a password.', (v) => passwordProblem(v, session?.user?.email || '')]])) return;
  $('#resetSubmit').disabled = true;
  const { error } = await updatePassword(pw);
  $('#resetSubmit').disabled = false;
  if (error) { showAuthError('#resetMsg', authErrorText('reset-update', error)); return; }
  $('#resetPw').value = ''; recoveryActive = false;
  startAccount();
  location.hash = '#dashboard';
});

// Populate MOS select on registration form
(function populateMosSelect() {
  const sel = $('#regMos');
  if (!sel) return;
  MOS.forEach((m) => { const o = document.createElement('option'); o.value = m.code; o.textContent = `${m.code} · ${m.name}`; sel.appendChild(o); });
})();

// ---------- boot ----------
// A saved sign-in that has run out must be renewed by the sign-in server first. When that server is down or silent, the library keeps trying for 28
// seconds or more. VITAL opens after this long without it: the start page says why, and the page asked for opens once the server answers.
const SIGNIN_WAIT_MS = 6000;
let lateFor = ''; // the address asked for, while that answer is still out
(async () => {
  const rec = parseRecovery(location.href);
  if (rec.isRecovery && rec.access_token && rec.refresh_token && location.search.includes('access_token')) {
    const { error: rerr } = await setRecoverySession(rec.access_token, rec.refresh_token);
    if (rerr) recoveryFailed = true; else recoveryTokensOk = true;
    history.replaceState({}, '', location.pathname + '#reset-password');
  }
  // Recovery-link errors go to the reset view; any other auth-link error is stripped and shown generically.
  const linkError = !!rec.error && !rec.recoveryError;
  if (rec.error) history.replaceState({}, '', location.pathname + (linkError ? '#login' : '#reset-password'));
  if (rec.recoveryError) recoveryFailed = true;
  const saved = await within(getSession(), SIGNIN_WAIT_MS), late = saved === undefined; // null = an answer: nobody is signed in
  session = saved || null;
  const asked = location.hash || '#dashboard'; if (late && !asked.includes('=')) { lateFor = asked; $('#landingWait').hidden = false; } // = is a link from an email, not a page
  if (session && !recoveryFailed && (recoveryTokensOk || (rec.isRecovery && rec.access_token && rec.access_token === session.access_token))) recoveryActive = true;
  if (linkError && session) history.replaceState({}, '', location.pathname + '#dashboard');
  const recBoot = rec.isRecovery || !!rec.recoveryError || location.hash === '#reset-password';
  if (rec.isRecovery) history.replaceState({}, '', location.pathname + '#reset-password');
  applyPrefs();
  bus.emit('store:learner');
  route();
  if (!recBoot) startAccount();
  if (linkError) { if (session) surfaceError(LINK_ERROR_MSG); else showAuthError('#authError', LINK_ERROR_MSG); }
  renderSyncStatus();
  $('#boot').remove();
  onAuthChange((event, s) => {
    session = s;
    if (event === 'PASSWORD_RECOVERY') { recoveryActive = true; if (location.hash === '#reset-password') route(); else location.hash = '#reset-password'; return; }
    if (!s) { sync.setUser(null); startedFor = null; recoveryActive = false; clearRoles(); }
    const wanted = lateFor && !AUTH_VIEWS.includes(lateFor.slice(1)) ? lateFor : '#dashboard';
    if (s || event === 'SIGNED_OUT') { lateFor = ''; $('#landingWait').hidden = true; } // the server has answered
    const at = (location.hash || '').slice(1);
    if (!s && ![...AUTH_VIEWS, ...PUBLIC_PAGES].includes(at)) location.hash = '#landing';
    if (s && AUTH_VIEWS.includes(at) && at !== 'reset-password') location.hash = wanted; // route() starts the account
    else if (s && !AUTH_VIEWS.includes(at)) setTimeout(startAccount); // already past sign-in: only a different account starts here. Later, because auth calls made inside this callback wait on it.
  });
})();
window.__ICT = { bus, store, registry, orient, runner, R, prefs, get S() { return runner?.S; }, get pkg() { return runner?.pkg; }, get A() { return runner?.pkg?.A; }, get scene() { return runner?.scene; }, casePlayer, traumaLane, medicalLane };
