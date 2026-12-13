// main.js — VITAL shell: boot, prefs, registry, router, pages (home, catalog, task detail, records,
// instructor, help, settings, about), first-run onboarding, and the 3D body map. The runner owns everything in-task.
import './frameguard.js'; // must stay the first import: stops the app inside a cross-origin frame (VITAL-08)
import { $, $$, esc, createBus, fmtDate, fmtAgo, mmss, newUuid } from './engine/util.js';
import { FAVICON } from './assets/brand.js';
import { signIn, signUp, signOut, getSession, onAuthChange, getProfile, updateProfile, refreshIfNeeded, pushEvents, pullEvents, sendPasswordReset, updatePassword, setRecoverySession, getMyRoles, sendIssue, listIssues, setIssueStatus, listContentFlags, setContentFlag, listMyValidations, saveValidation, deleteValidation, getMyAccountStatus, listAccounts, reviewAccount } from './auth.js';
import { passwordProblem, authErrorText, RESET_SENT } from './authmsg.js';
import { wipeLocal, signOutText } from './signout.js';
import { ACCOUNT_KEY, accountGate, nextCache, accountActions, ACCOUNT_STATUS_LABEL } from './account.js';
import { validateLane, laneOrder, laneResult, completedRecord, laneHistory, limitFromMinutes, QUICK_LANE_ID } from './lanes.js';
import { nudge } from './nudge.js';
import { valStatus, upcomingExpiries, taskOptions, taskLabel, validateEntry, VAL_NOTE_MAX } from './validation.js';
import { ISSUE_NOTE_MAX, ISSUE_STATUS, newReport, reportRow, issueWhere, partitionQueue } from './issues.js';
import { isoDate } from './dates.js';
import { confidencePairs, CONF_MIN_TASK, CONF_MIN_DASH } from './engine/progress.js';
import { streak, weekProgress, clampGoal, badges, newlyEarned, WEEKLY_GOAL_DEFAULT } from './gamify.js';
import { rolesState, navVisibility } from './roles.js';
import { parseRecovery, resetFormState } from './recovery.js';
import { createSync, syncText, resetText } from './sync.js';
import { mergeProfile, profilePayload, hydrateAction, profileDirtyFor, shouldMarkDirty, eraseProfileReset } from './profile.js';
import { createStore, BACKUP_MAX_BYTES } from './engine/store.js';
import { createRegistry } from './engine/registry.js';
import { createRenderer, disposeTree } from './engine/render.js';
import { createRunner } from './engine/runner.js';
import { createCasualty } from './engine/casualty.js';
import { kitThumb, toolImg } from './engine/thumbs.js';
import { MOS } from './catalog.js';
import tq from './ict/tq/index.js';
import io from './ict/io/index.js';
import orient from './ict/orient/index.js';
import nd from './ict/nd/index.js';

const ENGINE_VERSION = '2.0.0-proto';
const bus = createBus();
const store = createStore(bus);
const sync = createSync({ store, api: { refresh: refreshIfNeeded, pushEvents, pullEvents }, emit: bus.emit });
const syncSoon = () => { if (acctGate() !== 'allow') return; retryProfile(); sync.pull().then(() => sync.push()).catch(() => {}); }; // never awaited: sync must not block boot
const renderSyncStatus = () => { const el = $('#syncStatus'); if (el) el.textContent = syncText(sync.status, fmtAgo); };
bus.on('sync:status', renderSyncStatus);
bus.on('store:append', (e) => { if (['run.completed', 'run.confidence', 'test.submitted', 'ict.completed', 'practice.completed', 'orientation.completed', 'lane.completed', 'lane.abandoned'].includes(e.type)) sync.push(); });
// Phase 3.3 badges: checked only when this device records training (never on a sync pull), so a badge announces once,
// here, and the achievement.earned event it writes stops it repeating on any device that syncs the record.
bus.on('store:append', (e) => { if (!['run.completed', 'practice.completed', 'ict.completed', 'orientation.completed'].includes(e.type)) return;
  if (lastView === 'dashboard') queueMicrotask(renderGame);
  const fresh = newlyEarned(badges(store.events, badgeCtx()), store.events); if (!fresh.length) return;
  fresh.forEach((b) => store.append('achievement.earned', { badge: b.id }));
  sync.push().then(() => sync.push()); // a push already in flight did not include these; send them right after it
  announce(`Badge earned: ${fresh.map((b) => b.label).join(', ')}`);
});
window.addEventListener('online', () => { retryProfile(); sync.push(); });
const registry = createRegistry();
[tq, io, nd, orient].forEach((p) => registry.register(p));

// ---------- preferences (device-local) ----------
const PREF_KEY = 'ictse.prefs.v1';
const DEFAULT_PREFS = { viewAs: 'admin', theme: 'light', text: 'md', motion: 'full', sound: 'on', quality: 'high', onboarded: false, mos: '', creditUrl: '', profileDirty: '', goal: String(WEEKLY_GOAL_DEFAULT), nudgeX: {} };
let prefs = { ...DEFAULT_PREFS };
try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch { /* storage blocked: defaults, in-memory */ }
const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* in-memory only */ } };
const mq = matchMedia('(prefers-color-scheme: light)');
const themeNow = () => (prefs.theme === 'system' ? (mq.matches ? 'light' : 'dark') : prefs.theme);

let R;
try { R = createRenderer($('#gl')); }
catch (err) { $('#fatal').hidden = false; $('#fatal').textContent = 'WebGL failed to start — the 3D simulator needs a WebGL-capable browser. Catalog and records still work. ' + err.message; }
const runner = R ? createRunner({ R, store, bus }) : null;

// Inject favicon as inline data URI (no network call)
const faviconEl = document.getElementById('favicon');
if (faviconEl) faviconEl.href = 'data:image/svg+xml,' + encodeURIComponent(FAVICON);

const SEG_PREFS = { sTheme: 'theme', sText: 'text', sMotion: 'motion', sSound: 'sound', sQuality: 'quality', sGoal: 'goal', sViewAs: 'viewAs' };
let applied3D = {};
function applyPrefs() {
  const d = document.documentElement, t = themeNow();
  d.dataset.theme = t; d.dataset.text = prefs.text; d.dataset.motion = prefs.motion;
  if (applied3D.t !== t) R?.setTheme(t); if (applied3D.q !== prefs.quality) R?.setQuality(prefs.quality); applied3D = { t, q: prefs.quality }; runner?.setPrefs({ sound: prefs.sound === 'on', creditUrl: prefs.creditUrl });
  $$('#v-settings .seg').forEach((g) => { const k = SEG_PREFS[g.id]; if (!k) return; $$('button', g).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === prefs[k])); });
}
mq.addEventListener?.('change', applyPrefs);

const isTask = (p) => p.kind !== 'orientation';
const playable = () => registry.ids().filter((id) => registry.get(id).validation.ok && isTask(registry.get(id).pkg));
const titles = () => Object.fromEntries(registry.all().map(({ pkg }) => [pkg.id, `${pkg.TASK.number} ${pkg.TASK.title}`]));
const STATUS = { 'not-started': 'Not started', 'in-progress': 'In progress', complete: 'GO · current', due: 'Sustain soon', overdue: 'Overdue', planned: 'In development' };
// Signed 1-decimal confidence change, e.g. +1.3 (Phase 3.2).
const fmtDelta = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1);
const chip = (s) => `<span class="st st-${s}">${STATUS[s] || s}</span>`;
const entryStatus = (it) => (it.pkg && registry.get(it.pkg) ? store.progress(it.pkg).status : 'planned');
const orientDone = () => store.events.some((e) => e.type === 'orientation.completed');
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
// Profile sync. prefs.profileDirty = user id whose local edit is not yet confirmed on the server; it is cleared only when
// updateProfile resolves true, and while set the server copy never overwrites local (hydrate pushes instead of merging).
// Nothing is read or written while the device record is bound to another account (sync paused).
const syncPaused = () => sync.status.state === 'paused-other-account';
let profileRev = 0;
function markProfileEdited() { profileRev++; if (session && shouldMarkDirty(syncPaused())) { prefs.profileDirty = session.user.id; savePrefs(); } pushProfile(); }
function pushProfile() {
  if (!session || syncPaused()) return Promise.resolve(false);
  const uid = session.user.id, rev = profileRev, payload = profilePayload(store.learner, prefs.mos);
  const done = (ok) => { if (ok && rev === profileRev && prefs.profileDirty === uid) { prefs.profileDirty = ''; savePrefs(); } return ok; };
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
  });
}
function renderPending(g) {
  const denied = g === 'denied';
  $('#pendKicker').textContent = denied ? 'Account not approved' : 'Account request';
  $('#pendTitle').textContent = denied ? 'This account was not approved.' : 'Waiting for approval.';
  $('#pendBody').textContent = denied ? 'An administrator did not approve this account for VITAL. If you think this is a mistake, contact your VITAL administrator.'
    : 'Your request to use VITAL was received. An administrator reviews every new account before it can be used. Check back after it has been approved.';
  $('#pendWho').textContent = session?.user?.email ? `Signed in as ${session.user.email}` : '';
}
$('#pendCheck').addEventListener('click', async () => { $('#pendCheck').disabled = true; await checkAccount(); $('#pendCheck').disabled = false; });

function hydrateProfile() {
  if (!session) return;
  checkAccount();
  if (acctGate() !== 'allow') { pushProfile(); return; } // pending: only the profile (name for the admin) goes up
  loadRoles();
  const uid = session.user.id, act = () => hydrateAction({ paused: syncPaused(), dirty: profileDirtyFor(prefs, uid) });
  const a = act();
  if (a === 'skip') return;
  if (a === 'push') { pushProfile().then((ok) => { if (ok && session && session.user.id === uid && act() === 'merge') hydrateProfile(); }); return; }
  getProfile(uid).then((p) => { if (!session || session.user.id !== uid || act() !== 'merge') return; const m = mergeProfile(p, store.learner, prefs); if (m.changed) { store.setLearner(m.learner); prefs.mos = m.mos; savePrefs(); route(); if (!$('#onb').hidden) { const seed = (id, v) => { const el = $(id); if (el && !el.value && v) el.value = v; }; seed('#oName', m.learner.name); seed('#oUnit', m.learner.unit); seed('#oMos', m.mos); } } }).catch(() => {});
}
let recoveryFailed = false, recoveryActive = false, recoveryTokensOk = false; // recoveryActive: this page load holds a live password-recovery session
const LINK_ERROR_MSG = 'That link is invalid or has expired. Sign in or request a new link.';
const AUTH_VIEWS = ['landing', 'login', 'register', 'reset-password'];

function setAuthMode(authView) {
  // authView: 'landing'|'login'|'register'|false
  const inAuth = !!authView;
  $('#shell').hidden = inAuth;
  [...AUTH_VIEWS, 'pending'].forEach((id) => {
    const el = $(`#v-${id}`);
    if (el) el.hidden = authView !== id;
  });
}

// ---------- router ----------
const VIEWS = ['dashboard', 'catalog', 'task', 'records', 'lanes', 'instructor', 'admin', 'help', 'settings', 'about'];
let lastView = 'dashboard', lastArg = null, pendingMode = null, pendingLane = null;
function launch(id, mode) { pendingMode = mode || null; location.hash = '#ict-' + id; }
function route() {
  const h = (location.hash || '#dashboard').slice(1);
  closeDrawer();

  // Auth views — no session required
  if (AUTH_VIEWS.includes(h)) {
    setAuthMode(h);
    if (h === 'reset-password') {
      const f = resetFormState({ session: !!session, recoveryActive, recoveryFailed });
      $('#resetSubmit').disabled = !f.enabled;
      showAuthError('#resetMsg', f.msg);
    }
    return;
  }

  // All other views require a session
  if (!session) { location.hash = '#landing'; return; }
  // Pending or not-approved account: only the approval screen (the server already refuses all data).
  const gate = acctGate();
  if (gate !== 'allow') { if (runner?.active) runner.close(); setAuthMode('pending'); renderPending(gate); return; }

  setAuthMode(false);

  if (h.startsWith('ict-')) {
    const id = h.slice(4), r = registry.get(id);
    if (!r || !r.validation.ok || !runner) { location.hash = '#catalog'; return; }
    if (lane && !pendingLane) abandonLane(); // reached a task some other way (back button, link): the lane is over
    if (!runner.active || runner.pkg.id !== id) runner.open(r.pkg, { mode: pendingMode, lane: pendingLane }); pendingMode = null; pendingLane = null;
    return;
  }
  if (runner?.active) runner.close(false);
  if (lane) abandonLane();
  const i = h.indexOf('-'), view0 = i < 0 ? h : h.slice(0, i), arg = i < 0 ? null : h.slice(i + 1);
  const v = VIEWS.includes(view0) ? view0 : 'dashboard'; lastView = v; lastArg = arg;
  $$('.view').forEach((el) => (el.hidden = el.id !== `v-${v}`));
  const navKey = v === 'task' ? 'catalog' : v;
  $$('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === navKey ? 'page' : 'false'));
  ({ dashboard: renderDashboard, catalog: () => renderCatalog(arg), task: () => renderTask(arg), records: renderRecords, lanes: () => renderLanes(arg), instructor: renderInstructor, admin: renderAdmin, help: () => crumbs(['Help & tutorials']), settings: renderSettings, about: renderAbout })[v]();
  $('#shellMain').scrollTop = 0;
  if (routedOnce) $(`#v-${v} h1`)?.focus({ preventScroll: true }); routedOnce = true;
}
let routedOnce = false;
window.addEventListener('hashchange', route);
bus.on('runner:exit', (o) => {
  if (lane) { abandonLane(); location.hash = '#lanes'; return; }
  const to = o?.to;
  location.hash = to ? '#' + to : lastView === 'task' && lastArg ? '#task-' + lastArg : '#' + (lastView || 'dashboard');
});
function crumbs(parts) { $('#crumbs').innerHTML = parts.map((p, i) => (i === parts.length - 1 ? `<b>${esc(p)}</b>` : `<span>${p}</span><span aria-hidden="true">›</span>`)).join(''); }

// ---------- mobile drawer ----------
function closeDrawer() { $('#side').classList.remove('open'); $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').addEventListener('click', () => { const o = !$('#side').classList.contains('open'); $('#side').classList.toggle('open', o); $('#scrim').hidden = !o; $('#menuBtn').setAttribute('aria-expanded', o); });
$('#scrim').addEventListener('click', closeDrawer);
$('#side').addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) closeDrawer(); });

// ---------- search (top bar → catalog) ----------
let catQuery = '', catFilter = 'all', catMos = null;
$('#topSearch').addEventListener('input', (e) => { catQuery = e.target.value; if (lastView !== 'catalog') location.hash = '#catalog'; else renderCatalog(); });

// ---------- HOME ----------
function recommend() {
  const ps = playable().map((id) => ({ id, p: store.progress(id) }));
  return ps.find((x) => x.p.status === 'overdue') || ps.find((x) => x.p.status === 'in-progress') || ps.find((x) => x.p.status === 'due') || ps.find((x) => x.p.status === 'not-started') || null;
}
// ---------- Phase 3.3: streak, weekly goal, badges ----------
const ids68W = () => (MOS.find((m) => m.code === '68W')?.items || []).map((i) => i.pkg).filter((id) => id && registry.get(id)?.validation.ok);
const badgeCtx = () => ({ ids68W: [...new Set(ids68W())], now: Date.now() });
let announceTimer = 0;
function announce(text) { const t = $('#toast'); t.className = 'toast ok'; t.style.left = t.style.top = t.style.width = ''; t.textContent = text; t.hidden = false; clearTimeout(announceTimer); announceTimer = setTimeout(() => (t.hidden = true), 4200); }
function renderGame() {
  const ev = store.events, s = streak(ev, today()), w = weekProgress(ev, today(), clampGoal(prefs.goal)), list = badges(ev, badgeCtx()), got = list.filter((b) => b.earned).length;
  const C = 2 * Math.PI * 34, f = Math.min(1, w.done / w.goal);
  $('#dGame').innerHTML = `<div class="cardhead"><h2>Training habits</h2><a href="#settings" class="lnk">Weekly goal</a></div>
    <div class="gamerow"><div class="streak" aria-label="Streak: ${s} day${s === 1 ? '' : 's'} in a row"><span class="flame" aria-hidden="true">🔥</span><b>${s}</b><small>day streak</small></div>
    <div class="week"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34" class="trk"/>${w.done ? `<circle cx="40" cy="40" r="34" class="val" stroke-dasharray="${C * f} ${C}" transform="rotate(-90 40 40)"/>` : ''}</svg>
      <div><b>${w.done} of ${w.goal}</b><small>sims this week (Mon–Sun)${w.done >= w.goal ? ' · goal met' : ''}</small></div></div></div>
    <h3>Badges <small class="muted">${got} of ${list.length}</small></h3><ul class="badgeshelf">${list.map((b) => `<li class="${b.earned ? 'got' : ''}" title="${esc(b.desc)}"><span aria-hidden="true">${b.earned ? '★' : '☆'}</span><b>${esc(b.label)}</b><small>${b.earned ? (b.earnedAt ? 'Earned ' + fmtDate(b.earnedAt) : 'Earned') : esc(b.desc)}</small></li>`).join('')}</ul>
    <p class="small muted">Streaks and badges track your practice habit only. They are not a measure of clinical competence.</p>`;
}
function renderDashboard() {
  crumbs(['Home']);
  const L = store.learner, ids = playable(), k = store.kpis(ids), cf = confidencePairs(store.events);
  const pct = k.available ? Math.round((k.complete / k.available) * 100) : 0, hr = new Date().getHours();
  $('#dDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  $('#dGreeting').textContent = `${hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'}${L.name ? ', ' + (L.rank && !L.name.toLowerCase().startsWith(L.rank.toLowerCase()) ? L.rank + ' ' : '') + L.name : ''}`;
  $('#dSub').textContent = L.unit ? `${L.unit}${prefs.mos ? ' · ' + prefs.mos : ''}` : 'Your training readiness at a glance.';
  $('#dProfileCta').innerHTML = L.name ? '' : '<a class="btn" href="#settings">Set up profile</a>';
  const C = 2 * Math.PI * 52;
  $('#dRing').innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="trk"/>${pct ? `<circle cx="60" cy="60" r="52" class="val" stroke-dasharray="${(C * pct) / 100} ${C}" transform="rotate(-90 60 60)"/>` : ''}</svg><div class="ringtxt"><b>${pct}%</b><span>ready</span></div>`;
  $('#dReadyTxt').innerHTML = `<b>${k.complete} of ${k.available}</b> available ICTs are GO and current.${k.due ? ` <span class="warn">${k.due} need sustainment within 30 days.</span>` : ''}`;
  const tile = (label, val, sub, cls = '') => `<div class="card kpi ${cls}"><small>${label}</small><b>${val}</b><span>${sub}</span></div>`;
  $('#dKpis').innerHTML = tile('ICTs GO', `${k.complete}<i>/ ${k.available}</i>`, 'available in engine') + tile('Eval GO rate', k.goRate == null ? '—' : `${k.goRate}<i>%</i>`, `${k.evalRuns} evaluation run${k.evalRuns === 1 ? '' : 's'}`)
    + tile('Knowledge pass', k.testPassRate == null ? '—' : `${k.testPassRate}<i>%</i>`, '100% required per attempt') + tile('Sustainment', k.due, 'due ≤ 30 days', k.due ? 'alert' : '') + tile('Hands-on time', `${k.minutes}<i>min</i>`, 'in 3D simulation')
    + (cf.n >= CONF_MIN_DASH ? tile('Confidence gain', fmtDelta(cf.avg), `avg after − before · ${cf.n} evaluation runs`) : '');
  $('#dKpis').classList.toggle('six', cf.n >= CONF_MIN_DASH);
  const r = recommend();
  if (r) {
    const p = r.p, pk = registry.get(r.id).pkg, fresh = p.status === 'not-started';
    const verb = { overdue: 'Overdue — sustain now', 'in-progress': 'Continue training', due: 'Sustain soon', 'not-started': 'Recommended next' }[p.status];
    $('#dNext').innerHTML = `<div><p class="kicker">${verb}</p><h2>${esc(pk.TASK.title)}</h2><p class="meta"><span class="mono">${esc(pk.TASK.number)}</span> · ${esc(pk.TASK.mos.join(' / '))} · ${pk.STEPS.length} steps</p>
      <div class="nextstats">${chip(p.status)}<span>Eval GO <b>${p.evalGo}/${p.evalRuns}</b></span><span>Tests passed <b>${p.testsPassed}/${p.tests}</b></span>${p.lastPlayed ? `<span>Last ${fmtAgo(p.lastPlayed)}</span>` : ''}</div>
      <div class="row">${fresh ? `<button class="primary" data-launch="${pk.id}" data-mode="instructional">Practice (guided)</button><button data-launch="${pk.id}" data-mode="evaluation">Evaluate</button>` : `<button class="primary" data-launch="${pk.id}" data-mode="evaluation">Evaluate (GO / NO-GO)</button><button data-launch="${pk.id}" data-mode="instructional">Practice</button>`}<a class="btn quiet" href="#task-${pk.id}">Details</a></div></div>
      ${heroImg(pk, 240).replace('<img', '<img class="heroimg"')}`;
  } else $('#dNext').innerHTML = '<div><p class="kicker">All current</p><h2>Every available ICT is GO and current.</h2><div class="row"><a class="btn" href="#catalog">Browse catalog</a></div></div>';
  $('#dMos').innerHTML = `<div class="cardhead"><h2>Progress by MOS</h2><a href="#catalog" class="lnk">Open catalog</a></div><ul class="mosbars">${MOS.map((m) => {
    const av = m.items.filter((i) => i.pkg && registry.get(i.pkg)?.validation.ok), done = av.filter((i) => ['complete', 'due'].includes(store.progress(i.pkg).status)).length, w = av.length ? (done / av.length) * 100 : 0;
    return `<li><a href="#catalog-${m.code.toLowerCase()}"><span class="code">${m.code}</span><span class="nm">${esc(m.name)}</span><span class="bar"><i style="width:${w}%"></i></span><span class="cnt">${av.length ? `${done}/${av.length}` : '—'}<small>${m.items.length - av.length} in dev.</small></span></a></li>`;
  }).join('')}</ul>`;
  const acts = store.activity(6);
  $('#dAct').innerHTML = `<div class="cardhead"><h2>Recent activity</h2><a href="#records" class="lnk">All records</a></div>${acts.length ? `<ol class="timeline">${acts.map(actRow).join('')}</ol>` : '<p class="empty">No training yet. Start with the orientation, then your first ICT.</p>'}`;
  const od = orientDone();
  renderNudge(); renderGame(); renderValHome();
  $('#dOrient').hidden = od;
  if (!od) $('#dOrient').innerHTML = `<span class="oi"><svg class="ico" viewBox="0 0 24 24" style="width:26px;height:26px"><path d="M8 5v14l11-7z"/></svg></span><div><h2>New here? Take the 3-minute orientation</h2><p>Learn every control the simulator grades — orbit, kit drag-and-drop, handles and holds — on a real 3D casualty. Not scored.</p></div><a class="btn primary" href="#ict-orient-101">Start orientation</a>`;
  renderBodyMap();
}
function actRow(e) {
  const t = registry.get(e.ict)?.pkg.TASK.short || e.ict;
  const m = e.type === 'run.completed' ? [e.mode === 'evaluation' ? (e.go ? 'go' : 'nogo') : 'inst', e.mode === 'evaluation' ? (e.go ? '✓' : '✕') : 'P', `${e.mode === 'evaluation' ? (e.go ? 'GO' : 'NO-GO') : 'Practice run'} · ${t}`, `${mmss(e.time)} · ${e.errors} error${e.errors === 1 ? '' : 's'}`]
    : e.type === 'test.submitted' ? [e.pass ? 'go' : 'nogo', e.pass ? '✓' : '✕', `Knowledge check ${e.pass ? 'passed' : 'not passed'} · ${t}`, `${e.correct}/${e.total} correct`]
    : e.type === 'ict.completed' ? ['done', '★', `Task complete · ${t}`, 'Recorded on this device']
    : e.type === 'practice.completed' ? ['inst', 'P', `Targeted practice · ${t}`, `${e.steps.length} step${e.steps.length > 1 ? 's' : ''}`]
    : e.type === 'orientation.completed' ? ['done', '✓', 'Orientation complete', `${mmss(e.time || 0)}`]
    : ['', '–', `Run abandoned · ${t}`, `at ${e.step || '—'}`];
  return `<li class="tl-${m[0]}"><span class="tdot">${m[1]}</span><span><b>${esc(m[2])}</b><span>${esc(m[3])}</span></span><time>${fmtAgo(e.ts)}</time></li>`;
}

// ---------- 3D body map: the real casualty mesh, rendered once top-down; task markers projected from joints ----------
const REGION_BONES = { head: ['head'], chest: ['spine_03'], torso: ['spine_01'], pelvis: ['pelvis'], shoulder: ['upperarm_r'], arm: ['upperarm_r', 'lowerarm_r'], forearm: ['lowerarm_r', 'hand_r'], hand: ['hand_r'], thigh: ['thigh_r', 'calf_r'] };
let bodyMap = null;
function buildBodyMap() {
  if (bodyMap || !R) return bodyMap;
  try {
    const cas = createCasualty(R, {}), pos = {};
    Object.entries(REGION_BONES).forEach(([k, b]) => { const v = b.map((n) => cas.jointWorld(n)); const c = v.reduce((a, x) => a.add(x), v[0].clone().multiplyScalar(0)).multiplyScalar(1 / v.length); pos[k] = [c.x, c.y, c.z]; });
    const shot = R.snapshot(cas.root, { w: 320, h: 560, ortho: true, dir: [0, 1, 0], up: [-1, 0, 0], pad: 1.0 });
    bodyMap = { url: shot.url, spots: Object.fromEntries(Object.entries(pos).map(([k, p]) => [k, shot.project(p)])) };
    cas.dispose();
  } catch (e) { console.error('Body map render failed', e); bodyMap = { url: null, spots: {} }; }
  return bodyMap;
}
function renderBodyMap() {
  const el = $('#bodyMap'), bm = buildBodyMap();
  if (!bm || !bm.url) { el.innerHTML = '<p class="empty">3D body map unavailable (WebGL off).</p>'; return; }
  const byRegion = {}, seen = new Set(), ORDER = ['overdue', 'due', 'in-progress', 'not-started', 'complete', 'planned'];
  MOS.forEach((m) => m.items.forEach((it) => { const key = it.pkg || it.title; if (seen.has(key)) return; seen.add(key); (byRegion[it.region] ||= []).push({ ...it, status: entryStatus(it) }); }));
  const spots = Object.entries(byRegion).filter(([r]) => bm.spots[r]).map(([r, items]) => {
    const live = items.filter((i) => i.pkg), s = (live.length ? live : items).map((i) => i.status).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
    const [u, v] = bm.spots[r], tip = items.map((i) => `${i.title} — ${STATUS[i.status]}`).join('\n');
    return `<button class="spot" data-s="${s}" data-region="${r}" style="left:${(u * 100).toFixed(2)}%;top:${(v * 100).toFixed(2)}%" aria-label="${esc(r)}: ${esc(tip)}" title="${esc(tip)}">${items.length}</button>`;
  }).join('');
  el.innerHTML = `<div class="fig"><img src="${bm.url}" alt="3D casualty figure with task locations">${spots}</div>`;
}
$('#bodyMap').addEventListener('click', (e) => {
  const b = e.target.closest('.spot'); if (!b) return; const r = b.dataset.region;
  const live = MOS.flatMap((m) => m.items).find((i) => i.region === r && i.pkg && registry.get(i.pkg));
  if (live) location.hash = '#task-' + live.pkg; else { catQuery = ''; $('#topSearch').value = ''; catMos = null; location.hash = '#catalog'; }
});

// ---------- CATALOG ----------
function catalogEntries() {
  const map = new Map();
  MOS.forEach((m) => m.items.forEach((it) => { const key = it.pkg || it.title; if (!map.has(key)) map.set(key, { ...it, mos: [] }); map.get(key).mos.push(m.code); }));
  return [...map.values()].map((it) => ({ ...it, pk: it.pkg && registry.get(it.pkg), status: entryStatus(it) }));
}
function renderCatalog(arg) {
  crumbs(['Task catalog']);
  if (arg) catMos = arg.toUpperCase(); if (catMos == null) catMos = 'ALLMOS';
  const all = catalogEntries(), q = catQuery.trim().toLowerCase();
  $('#mosNav').innerHTML = [['ALLMOS', 'All MOS', all.length], ...MOS.map((m) => [m.code, `${m.code} · ${m.name}`, m.items.length])].map(([c, n, k]) => `<button data-mos="${c}" aria-pressed="${c === catMos}"><span>${esc(n)}</span><span>${k}</span></button>`).join('');
  const grp = MOS.find((m) => m.code === catMos);
  let items = grp ? all.filter((i) => i.mos.includes(grp.code)) : all;
  if (catFilter === 'available') items = items.filter((i) => i.pk); if (catFilter === 'planned') items = items.filter((i) => !i.pk);
  if (q) items = items.filter((i) => `${i.mos.join(' ')} ${i.title} ${i.region} ${i.pk?.pkg.TASK.number || ''}`.toLowerCase().includes(q));
  items.sort((a, b) => (b.pk ? 1 : 0) - (a.pk ? 1 : 0));
  $('#catGroupTitle').textContent = grp ? `${grp.code} — ${grp.name}` : 'All tasks';
  $('#catGroupSub').textContent = `${grp ? grp.branch + ' · ' : ''}${items.filter((i) => i.pk).length} available · ${items.filter((i) => !i.pk).length} in development${q ? ` · matching “${catQuery.trim()}”` : ''}`;
  $('#catList').innerHTML = items.length ? items.map((it) => {
    if (it.pk) { const pk = it.pk.pkg, v = it.pk.validation;
      return `<li class="tcard live"><div class="tim">${heroImg(pk, 220) || ICON_PLANNED}</div><div class="tb"><p class="num">${esc(pk.TASK.number)}</p><p class="ttl">${esc(it.title)}</p>
        <div class="tags">${chip(it.status)}${reviewBadge(pk.id)}${it.mos.map((c) => `<span class="tag">${c}</span>`).join('')}</div>
        <div class="tf"><span class="small">3D · ${pk.STEPS.length} steps${v.ok ? '' : ' · <b class="bad">Quarantined</b>'}</span>${v.ok ? `<a class="btn sm primary" href="#task-${pk.id}" aria-label="Open ${esc(it.title)}">Open</a>` : `<span class="tag bad" title="${esc(v.issues.join('; '))}">Blocked</span>`}</div></div></li>`; }
    return `<li class="tcard planned"><div class="tim">${ICON_PLANNED}</div><div class="tb"><p class="num">Task # pending source document</p><p class="ttl">${esc(it.title)}</p><div class="tags">${chip('planned')}${it.mos.map((c) => `<span class="tag">${c}</span>`).join('')}</div><div class="tf"><span class="small">Body region: ${esc(it.region)}</span></div></div></li>`;
  }).join('') : '<li class="empty">No tasks match.</li>';
  const live = new Set(all.filter((i) => i.pk).map((i) => i.pkg)).size;
  $('#catSummary').textContent = `${MOS.length} MOS groups · ${live} available ICT packages · ${all.filter((i) => !i.pk).length} in development`;
  $('#navCount').textContent = live;
}
$('#mosNav').addEventListener('click', (e) => { const b = e.target.closest('[data-mos]'); if (!b) return; catMos = b.dataset.mos; renderCatalog(); });
$('#catFilters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; catFilter = b.dataset.f; $$('#catFilters [data-f]').forEach((x) => x.setAttribute('aria-pressed', x === b)); renderCatalog(); });

// ---------- TASK DETAIL ----------
function renderTask(id) {
  const r = registry.get(id);
  if (!r || !isTask(r.pkg)) { location.hash = '#catalog'; return; }
  const pk = r.pkg, t = pk.TASK, p = store.progress(pk.id), v = r.validation, li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
  crumbs(['<a href="#catalog" class="lnk">Task catalog</a>', t.short]);
  const facts = [['Status', chip(p.status)], ['Evaluation runs', `${p.evalGo} GO / ${p.evalRuns}`], ['Best GO time', Number.isFinite(p.bestTime) ? mmss(p.bestTime) : '—'], ['Practice runs', p.instrRuns], ['Knowledge checks passed', `${p.testsPassed} / ${p.tests}`], ['Last trained', p.lastPlayed ? fmtAgo(p.lastPlayed) : '—'], ['Sustain by', p.dueAt ? fmtDate(p.dueAt) : '—'], ['Confidence gain', (() => { const c = confidencePairs(store.events, pk.id); return c.n >= CONF_MIN_TASK ? `${fmtDelta(c.avg)} <small class="muted">(${c.n} runs)</small>` : '—'; })()]];
  $('#taskBody').innerHTML = `
    <div class="tdhead"><div><p class="kicker"><span class="mono">${esc(t.number)}</span> · ${esc(t.mos.join(' / '))}</p><h1 id="tdTitle" tabindex="-1">${esc(t.title)}</h1>
      <p class="badges">${t.verified ? '<span class="badge ok">SME verified</span>' : '<span class="badge warn">Pending SME verification</span>'}${reviewBadge(pk.id)}<span class="badge">3D · ${pk.STEPS.length} steps</span><span class="badge">${pk.QUESTION_BANK.length}-item question bank</span>${v.ok ? '<span class="badge ok">Contract valid</span>' : '<span class="badge warn">Quarantined</span>'}</p>
      <p class="lead" style="margin-top:12px">${esc(t.summary)}</p></div><div class="tdimg">${heroImg(pk, 300)}</div></div>
    <div class="tdgrid"><div class="stack">
      <div class="card"><h2>Conditions &amp; standards</h2><div class="cs"><div><h3>Conditions</h3><p>${esc(t.conditions)}</p></div><div><h3>Standards</h3><p>${esc(t.standards)}</p></div></div></div>
      <div class="card" style="border-color:color-mix(in srgb,var(--nogo) 35%,transparent)"><h2 class="bad">Cautions</h2><ul class="cautions">${li(t.cautions)}</ul></div>
      <div class="card"><h2>Procedure · ${pk.STEPS.length} validated steps</h2><ol class="stepl">${pk.STEPS.map((s) => `<li><span><b>${esc(s.title)}</b><span>${esc(s.ref)}</span></span></li>`).join('')}</ol></div>
      <div class="card"><h2>Kit</h2><p class="small" style="margin:-4px 0 12px">Everything in the tray. Not every item is correct for this task.</p><div class="kit">${pk.TOOLS.map((x) => `<figure>${toolImg(R, pk, x)}<figcaption>${esc(x.label)}</figcaption></figure>`).join('')}</div></div>
      <div class="card"><h2>Learning objectives</h2><ul class="cautions">${li(pk.OBJECTIVES.map((o) => o.text))}</ul></div>
      <div class="card"><h2>References</h2><ul class="reflist">${li(t.refs)}</ul>${t.modelNote ? `<p class="small" style="margin-top:10px">${esc(t.modelNote)}</p>` : ''}</div>
    </div><div class="stack">
      <div class="card"><h2>Start</h2><div class="launch">
        <button class="opt" data-launch="${pk.id}" data-mode="instructional"${v.ok ? '' : ' disabled'}><b>Practice · Instructional</b><small>Hints and coaching, wider tolerances, no time pressure, no failure.</small></button>
        <button class="opt primary" data-launch="${pk.id}" data-mode="evaluation"${v.ok ? '' : ' disabled'}><b>Evaluate · GO / NO-GO</b><small>No hints, standard tolerances, timer on. Safety-critical errors end the run.</small></button></div>
        <p class="small" style="margin-top:12px">After a GO: 10-question knowledge check, 100% to pass.</p>
        <p class="small"><button type="button" class="linkbtn" data-issue-ict="${esc(pk.id)}">Report an issue with this task</button></p></div>
      <div class="card"><h2>Your record</h2>${facts.map(([a, b]) => `<div class="factrow"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
      <div class="card"><h2>Recent attempts</h2>${(() => { const ev = store.events.filter((e) => e.ict === pk.id && ['run.completed', 'test.submitted', 'run.abandoned', 'ict.completed', 'practice.completed'].includes(e.type)).slice(-6).reverse(); return ev.length ? `<ol class="timeline">${ev.map(actRow).join('')}</ol>` : '<p class="empty small">No attempts yet.</p>'; })()}</div>
      <div class="card"><h2>Scope</h2><h3>Included</h3><ul class="cautions small">${li(t.scopeIn)}</ul><h3 style="margin-top:10px">Not included</h3><ul class="cautions small">${li(t.scopeOut)}</ul></div>
      <div class="callout"><b>Training aid only.</b> Supplements hands-on training. Real care follows current guidelines and unit SOP.</div>
    </div></div>`;
  $('#tdTitle').focus({ preventScroll: true });
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-launch]'); if (b && !b.disabled) launch(b.dataset.launch, b.dataset.mode); });

// ---------- RECORDS ----------
function transcriptTable(ids, prog) {
  return `<div class="tablewrap"><table class="stack"><thead><tr><th>ICT</th><th>Status</th><th class="num">Eval GO</th><th class="num">Best time</th><th class="num">Tests passed</th><th>Completed</th><th>Sustain by</th></tr></thead><tbody>${ids.map((id) => { const pk = registry.get(id).pkg, p = prog(id);
    return `<tr><td data-l="ICT"><a class="lnk" href="#task-${pk.id}">${esc(pk.TASK.short)}</a><br><small class="mono muted">${esc(pk.TASK.number)}</small></td><td data-l="Status">${chip(p.status)}</td><td data-l="Eval GO" class="num">${p.evalGo}/${p.evalRuns}</td><td data-l="Best time" class="num">${Number.isFinite(p.bestTime) ? mmss(p.bestTime) : '—'}</td><td data-l="Tests passed" class="num">${p.testsPassed}/${p.tests}</td><td data-l="Completed">${p.completedAt ? fmtDate(p.completedAt) : '—'}</td><td data-l="Sustain by">${p.dueAt ? fmtDate(p.dueAt) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
}
// ---------- Phase 3.5: validation tracker (self-reported, reference only) ----------
const VAL_LABEL = { expired: 'Expired', soon: 'Expires ≤30 days', ok: 'Current', none: 'No expiry entered' };
const valChip = (st) => `<span class="badge${st === 'expired' ? ' bad' : st === 'soon' ? ' warn' : st === 'ok' ? ' ok' : ''}">${VAL_LABEL[st]}</span>`;
function renderValHome() {
  const host = $('#dVal'), list = upcomingExpiries(myVals, today()); host.hidden = !list.length; if (!list.length) { host.innerHTML = ''; return; }
  host.innerHTML = `<div class="cardhead"><h2>Validation expirations</h2><a href="#records" class="lnk">Manage</a></div><ul class="vlist">${list.map((e) => `<li><b>${esc(taskLabel(VAL_TASKS, e.ict_id))}</b><span>${valChip(valStatus(e, today()))} <span class="mono">${esc(e.expiration_date)}</span></span></li>`).join('')}</ul><p class="small muted">Self-reported reference only. Not official validation status.</p>`;
}
function renderVals() {
  const host = $('#recVal'); if (!host) return;
  const sel = $('#vIct'); if (!sel.options.length) sel.innerHTML = `<option value="">— Choose task —</option>${VAL_TASKS.map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('')}`;
  const off = !session || myVals === null; $$('#valForm input, #valForm select, #vSave').forEach((el) => (el.disabled = off));
  if (off) { host.innerHTML = `<p class="small">${session ? 'Unavailable offline — connect to view or add entries.' : 'Sign in to keep validation dates.'}</p>`; return; }
  host.innerHTML = myVals.length ? `<ul class="vlist">${myVals.map((e) => `<li><div><b>${esc(taskLabel(VAL_TASKS, e.ict_id))}</b><small>Validated ${esc(e.validated_date || '—')} · Expires ${esc(e.expiration_date || '—')}${e.note ? ' · ' + esc(e.note) : ''}</small></div>
    <span>${valChip(valStatus(e, today()))} <button class="btn sm" data-val-edit="${esc(e.id)}">Edit</button><button class="btn sm" data-val-del="${esc(e.id)}">${valDelArm === e.id ? 'Confirm delete' : 'Delete'}</button></span></li>`).join('')}</ul>` : '<p class="small">No entries yet.</p>';
  $('#vSave').textContent = valEdit ? 'Save changes' : 'Add entry'; $('#vCancel').hidden = !valEdit;
}
const valMsg = (t, cls) => { $('#vMsg').className = 'small ' + cls; $('#vMsg').textContent = t; };
function valFormClear() { valEdit = null; ['#vIct', '#vDate', '#vExp', '#vNote'].forEach((s) => ($(s).value = '')); }
$('#vSave').addEventListener('click', async () => {
  if (!session || myVals === null) return;
  const f = { ict_id: $('#vIct').value, validated_date: $('#vDate').value || null, expiration_date: $('#vExp').value || null, note: $('#vNote').value.trim().slice(0, VAL_NOTE_MAX) || null };
  const bad = validateEntry(f); if (bad) { valMsg(bad, 'bad'); return; }
  $('#vSave').disabled = true; const r = await saveValidation(valEdit, f); $('#vSave').disabled = false;
  if (r.error) { valMsg('Could not save: ' + r.error.message, 'bad'); return; }
  valMsg(valEdit ? 'Entry updated.' : 'Entry added.', 'ok'); valFormClear(); myVals = (await listMyValidations(session.user.id)) ?? myVals; renderVals();
});
$('#valForm').addEventListener('submit', (e) => { e.preventDefault(); $('#vSave').click(); });
$('#vCancel').addEventListener('click', () => { valFormClear(); valMsg('', ''); renderVals(); });
$('#recVal').addEventListener('click', async (e) => {
  const ed = e.target.closest('[data-val-edit]'), dl = e.target.closest('[data-val-del]');
  if (ed) { const v = myVals.find((x) => x.id === ed.dataset.valEdit); if (!v) return; valEdit = v.id; valDelArm = null; $('#vIct').value = v.ict_id; $('#vDate').value = v.validated_date || ''; $('#vExp').value = v.expiration_date || ''; $('#vNote').value = v.note || ''; valMsg('Editing entry.', ''); renderVals(); $('#vIct').focus(); return; }
  if (!dl) return; const id = dl.dataset.valDel;
  if (valDelArm !== id) { valDelArm = id; renderVals(); return; }
  valDelArm = null; const r = await deleteValidation(id);
  if (r.error) { valMsg('Could not delete: ' + r.error.message, 'bad'); renderVals(); return; }
  if (valEdit === id) valFormClear(); myVals = (myVals || []).filter((x) => x.id !== id); valMsg('Entry deleted.', 'ok'); renderVals();
});
function renderRecords() {
  crumbs(['My training']);
  const L = store.learner, ids = playable();
  $('#recLearner').innerHTML = `<div><small>Learner ID (pseudonymous)</small><b class="mono">${esc(L.id)}</b></div><div><small>Name</small><b>${esc(L.name || '—')}</b></div><div><small>Unit</small><b>${esc(L.unit || '—')}</b></div><div><small>Orientation</small><b>${orientDone() ? '<span class="ok">Complete</span>' : 'Not yet'}</b></div><a class="btn" href="#settings" style="justify-self:start">Edit profile</a>`;
  $('#recTable').innerHTML = transcriptTable(ids, (id) => store.progress(id)); renderVals();
  const acts = store.activity(40);
  $('#recAct').innerHTML = acts.length ? `<ol class="timeline">${acts.map(actRow).join('')}</ol>` : '<p class="empty">No activity yet.</p>';
  const x = store.toXapi(titles());
  $('#recXapi').innerHTML = `<p class="small" style="font-size:14px">${store.events.length} events → <b>${x.length}</b> xAPI statements (ADL verbs). Stored ${store.persistent ? 'on this device and synced to your VITAL account when online' : '<b class="warn">in memory only — this browser blocks storage; export before closing</b>'}.</p>
    <div class="row"><button class="primary" data-act="dlx">Download xAPI (.json)</button><button data-act="copyx">Copy to clipboard</button><button class="ghostbtn" data-act="reset">Erase records…</button></div>
    ${x.length ? `<details><summary>Preview latest statement</summary><pre>${esc(JSON.stringify(x[x.length - 1], null, 2))}</pre></details>` : ''}`;
}

// ---------- INSTRUCTOR ----------
let insPkg = null;
function renderInstructor() {
  crumbs(['Instructor']);
  $('#insReg').innerHTML = `<div class="tablewrap"><table><thead><tr><th>Package</th><th>Kind</th><th>Version</th><th>Contract</th><th>Notes</th></tr></thead><tbody>${registry.all().map(({ pkg, validation: v }) => `<tr><td><b>${esc(pkg.TASK.short)}</b><br><small class="mono muted">${esc(pkg.id)}</small></td><td>${pkg.kind === 'orientation' ? 'Orientation' : 'ICT'}</td><td class="mono">${esc(pkg.version)}</td><td class="${v.ok ? 'ok' : 'bad'}">${v.ok ? '✓ Valid' : '✕ ' + v.issues.length + ' issue(s)'}</td><td class="small">${esc([...v.issues, ...v.warn].join(' · ') || '—')}</td></tr>`).join('')}</tbody></table></div>`;
  const ids = playable(); if (!insPkg || !ids.includes(insPkg)) insPkg = ids[0];
  if (!insPkg) { $('#insTol').innerHTML = $('#insQ').innerHTML = ''; $('#insPkg').innerHTML = ''; $('#insQn').textContent = 'No valid ICT packages loaded.'; return; }
  $('#insPkg').innerHTML = ids.map((id) => `<option value="${id}"${id === insPkg ? ' selected' : ''}>${esc(registry.get(id).pkg.TASK.short)}</option>`).join('');
  const pk = registry.get(insPkg).pkg, keys = [...new Set(Object.values(pk.MODES).flatMap((m) => Object.keys(m.tol || {})))];
  $('#insTol').innerHTML = `<div class="tablewrap"><table><thead><tr><th>Tolerance</th>${Object.values(pk.MODES).map((m) => `<th class="num">${esc(m.label)}</th>`).join('')}</tr></thead><tbody>${keys.map((k) => `<tr><td class="mono">${esc(k)}</td>${Object.values(pk.MODES).map((m) => `<td class="num mono">${m.tol?.[k] ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  $('#insQn').textContent = `${pk.QUESTION_BANK.length} items · ${pk.QUIZ?.perAttempt || 10} per attempt · 100% to pass`;
  $('#insQ').innerHTML = pk.QUESTION_BANK.map((q) => { const st = pk.STEPS.find((s) => s.id === q.step);
    return `<li><div class="qm"><span class="tag">${esc(q.id)}</span><span class="tag">${esc(q.step)} · ${esc(st?.title || '?')}</span></div><p><b>${esc(q.q)}</b></p><p class="ans">✓ ${esc(q.c[q.a])}</p><p class="small">${esc(q.why)}</p></li>`; }).join('');
}
$('#insPkg').addEventListener('change', (e) => { insPkg = e.target.value; renderInstructor(); });

// ---------- roles (admin only) ----------
// The server (RLS) is the authority; this only decides which links and controls to show. null = not loaded / offline.
let roles = rolesState(null), rolesSeq = 0, admIssues = null;
// Phase 3.5: myVals = own validation entries (null = not loaded/offline).
let myVals = null, valEdit = null, valDelArm = null;
const VAL_TASKS = taskOptions(MOS);
// Phase 3.4 content flags (ict_id -> under review), cached on the device so the badge also shows offline.
const FLAG_KEY = 'ictse.flags.v1';
let flags = (() => { try { return JSON.parse(localStorage.getItem(FLAG_KEY) || '{}') || {}; } catch { return {}; } })();
const underReview = (id) => flags[id] === true;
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
  listContentFlags().then((rows) => { if (seq !== rolesSeq || !rows) return; flags = Object.fromEntries(rows.map((r) => [r.ict_id, !!r.under_review])); try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch { /* storage blocked */ } });
  flushIssues();
  listMyValidations(uid).then((v) => { if (seq !== rolesSeq || !session || session.user.id !== uid) return; myVals = v; if (lastView === 'dashboard' && !$('#v-dashboard').hidden) renderValHome(); if (lastView === 'records' && !$('#v-records').hidden) renderVals(); });
  return getMyRoles(uid).then((r) => {
    if (seq !== rolesSeq || !session || session.user.id !== uid) return;
    roles = rolesState(r); applyRoleNav(); refreshAdminCount();
  });
}
// Sign-out / account switch: drop every other-account record from memory and from the page (incl. the print sheet).
function clearRoles() {
  rolesSeq++; admSeq++; roles = rolesState(null); setAdminCount(0); admAccts = admIssues = myVals = valEdit = valDelArm = null; applyRoleNav(); renderNudge();
  ['#admAccts', '#printRec', '#admIssues', '#admFlags', '#recVal', '#dVal'].forEach((sel) => { const el = $(sel); if (el) el.innerHTML = ''; });
}
const roleMsg = (sel, err, okText) => { $(sel).className = 'small ' + (err ? 'bad' : 'ok'); $(sel).textContent = !err ? okText : err.local ? err.message : 'Could not save: ' + err.message; };
// ---------- shared helpers + dashboard nudge ----------
const today = () => isoDate(new Date());
const ictName = (id) => registry.get(id)?.pkg.TASK.short || id;
// Practice lanes (§3): lane = the session being run (null when none).
let lane = null;
function renderNudge() {
  const host = $('#dNudge'); if (!host) return;
  const n = session ? nudge({ events: store.events, today: today(), status: (id) => store.progress(id).status, name: ictName, ids: playable(), goal: clampGoal(prefs.goal), dismissed: prefs.nudgeX || {} }) : null;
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
  if (admAccts === null) { host.innerHTML = '<p class="small bad">Could not load accounts (offline?). Use Refresh.</p>'; return; }
  if (admAcctFilter === 'pending') setAdminCount(admAccts.length);
  if (!admAccts.length) { host.innerHTML = `<p class="small">${admAcctFilter === 'pending' ? 'No accounts waiting for approval.' : 'None.'}</p>`; return; }
  const me = session?.user?.id, LBL = { approve: 'Approve', deny: 'Deny', suspend: 'Suspend' };
  host.innerHTML = `<div class="tablewrap"><table><thead><tr><th>Person</th><th>Email</th><th>Requested</th><th>Status</th><th></th></tr></thead><tbody>${admAccts.map((a) =>
    `<tr><td data-l="Person"><b>${esc([a.rank, a.full_name].filter(Boolean).join(' ') || 'No profile name')}</b><br><small class="muted">${esc([a.mos, a.unit].filter(Boolean).join(' · ') || '—')}</small></td>` +
    `<td data-l="Email">${esc(a.email || '—')}</td><td data-l="Requested">${esc(fmtDate(Date.parse(a.requested_at)))}</td><td data-l="Status">${esc(ACCOUNT_STATUS_LABEL[a.status] || a.status)}${a.user_id === me ? ' <small class="muted">(you)</small>' : ''}</td>` +
    `<td><div class="row">${accountActions(a, me).map((act) => `<button class="btn sm${act === 'approve' ? ' primary' : ''}" data-acct="${esc(a.user_id)}" data-do="${act}">${LBL[act]}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function setAdminCount(n) { const el = $('#navAdminCount'); el.hidden = !(n > 0); el.textContent = n > 0 ? String(n) : ''; el.setAttribute('aria-label', `${n} account${n === 1 ? '' : 's'} waiting for approval`); }
function refreshAdminCount() { if (roles.isAdmin) listAccounts('pending').then((rows) => { if (rows && roles.isAdmin) setAdminCount(rows.length); }); else setAdminCount(0); }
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
  $('#admIssues').innerHTML = '<p class="small">Loading…</p>';
  listIssues().then((q) => { if (seq !== admSeq || !roles.isAdmin) return; admIssues = q; renderAdmIssues(); });
  listContentFlags().then((rows) => { if (seq !== admSeq || !roles.isAdmin || !rows) return; flags = Object.fromEntries(rows.map((r) => [r.ict_id, !!r.under_review])); renderAdmIssues(); });
}
// Pseudonymous: the query never selects user_id, so the admin cannot see who filed a report.
function renderAdmIssues() {
  const host = $('#admIssues'), title = (id) => registry.get(id)?.pkg.TASK.short;
  const flagRows = playable().map((id) => `<div class="setrow"><div><b>${esc(title(id))}</b><small>${underReview(id) ? 'Shows “Under review” to Soldiers' : 'No flag'}</small></div><div class="seg" data-flag="${esc(id)}"><button data-v="on" aria-pressed="${underReview(id)}">Under review</button><button data-v="off" aria-pressed="${!underReview(id)}">Clear</button></div></div>`).join('');
  $('#admFlags').innerHTML = flagRows;
  if (admIssues === null) { host.innerHTML = '<p class="small bad">Could not load reports (offline?). Use Refresh.</p>'; return; }
  if (!admIssues.length) { host.innerHTML = '<p class="small">No open reports.</p>'; return; }
  host.innerHTML = `<ul class="issues">${admIssues.map((r) => `<li><p><b>${esc(issueWhere(r, title))}</b> <span class="badge${r.status === 'open' ? ' warn' : ''}">${esc(ISSUE_STATUS[r.status] || r.status)}</span></p>
    <p class="small muted">Soldier (pseudonymous) · ${esc(fmtDate(r.created_at))}</p>${r.note ? `<p class="inote">${esc(r.note)}</p>` : '<p class="small muted">No note.</p>'}
    <div class="row">${r.status === 'open' ? `<button class="btn sm" data-iss="${esc(r.id)}" data-st="under_review">Mark under review</button>` : ''}<button class="btn sm" data-iss="${esc(r.id)}" data-st="resolved">Resolve</button></div></li>`).join('')}</ul>`;
}
$('#v-admin').addEventListener('click', async (e) => {
  if (e.target.closest('[data-viewas]')) return setViewAs('admin');
  const b = e.target.closest('[data-iss]');
  if (b) { b.disabled = true; const r = await setIssueStatus(b.dataset.iss, b.dataset.st); roleMsg('#admIssueMsg', r.error, b.dataset.st === 'resolved' ? 'Report resolved.' : 'Marked under review.');
    if (!r.error) { if (b.dataset.st === 'resolved') admIssues = admIssues.filter((x) => x.id !== b.dataset.iss); else admIssues = admIssues.map((x) => (x.id === b.dataset.iss ? { ...x, status: b.dataset.st } : x)); } renderAdmIssues(); return; }
  const f = e.target.closest('[data-flag] button'); if (!f) return;
  const id = f.closest('[data-flag]').dataset.flag, on = f.dataset.v === 'on'; if (underReview(id) === on) return;
  const r = await setContentFlag(id, on); if (!r.error) { flags = { ...flags, [id]: on }; try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch { /* storage blocked */ } }
  roleMsg('#admIssueMsg', r.error, on ? 'Task flagged as under review.' : 'Flag cleared.'); renderAdmIssues();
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
    if (sent.size) writeQueue(readQueue().filter((r) => !sent.has(r?.client_id))); return sent.size; })().finally(() => { issueBusy = null; });
  return issueBusy;
}
window.addEventListener('online', () => flushIssues());
function openIssue(ctx) {
  issueCtx = ctx; $('#issueWhere').textContent = issueWhere({ ict_id: ctx.ict, step_id: ctx.step, question_id: ctx.question }, (id) => registry.get(id)?.pkg.TASK.short);
  $('#issueNote').value = ''; $('#issueCount').textContent = `0 / ${ISSUE_NOTE_MAX}`; $('#issueMsg').textContent = ''; $('#issueSend').disabled = false; $('#issueDlg').hidden = false; $('#issueNote').focus();
}
bus.on('issue:open', openIssue);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-issue-ict]'); if (b) openIssue({ ict: b.dataset.issueIct }); });
$('#issueNote').addEventListener('input', () => { $('#issueCount').textContent = `${$('#issueNote').value.length} / ${ISSUE_NOTE_MAX}`; });
$('#issueCancel').addEventListener('click', () => { $('#issueDlg').hidden = true; issueCtx = null; });
$('#issueDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); $('#issueDlg').hidden = true; issueCtx = null; } });
$('#issueSend').addEventListener('click', async () => {
  if (!issueCtx || !session) return; $('#issueSend').disabled = true;
  const r = newReport(issueCtx, $('#issueNote').value, session.user.id);
  if (!writeQueue([...readQueue(), r])) { $('#issueMsg').className = 'small bad'; $('#issueMsg').textContent = 'Could not save on this device (storage blocked).'; $('#issueSend').disabled = false; return; }
  await flushIssues(); const queued = readQueue().some((x) => x?.client_id === r.client_id);
  $('#issueMsg').className = 'small ok'; $('#issueMsg').textContent = queued ? 'Saved on this device — it will send when you are back online.' : 'Received — the admin will review.';
  setTimeout(() => { if (issueCtx && $('#issueSend').disabled) { $('#issueDlg').hidden = true; issueCtx = null; } }, 1600);
});
$('#admRefresh').addEventListener('click', () => loadRoles().then(() => { if (!$('#v-admin').hidden) renderAdmin(); }));
// ---------- PRACTICE LANES (design 2026-12-12 §3) ----------
// A lane runs existing ICTs back to back in evaluation mode. The runner tags each run with the lane session; the lane
// result is computed from those run events (lanes.js), so the after-action review is identical on every device.
function startLane(def) {
  const bad = validateLane(def, playable()); if (bad) return bad;
  if (!runner) return 'The 3D simulator is unavailable in this browser.';
  const seed = (Date.now() ^ 0x9e3779b9) >>> 0, order = laneOrder(def.tasks, def.randomize, seed), sessionId = newUuid();
  store.append('lane.started', { session: sessionId, lane: def.id || QUICK_LANE_ID, title: def.title.trim(), order, limit: def.timeLimitSec ?? null, randomize: !!def.randomize, seed, source: def.source || 'self' });
  lane = { session: sessionId, title: def.title.trim(), order, pos: 0 };
  launchLaneTask(); return null;
}
function launchLaneTask() { pendingLane = { session: lane.session, title: lane.title, pos: lane.pos, n: lane.order.length }; launch(lane.order[lane.pos], 'evaluation'); }
function abandonLane() { if (!lane) return; store.append('lane.abandoned', { session: lane.session, at: lane.pos }); lane = null; }
function finishLane() { const id = lane.session, r = laneResult(store.events, id); lane = null; if (r) store.append('lane.completed', completedRecord(r)); location.hash = '#lanes-' + id; }
bus.on('lane:next', (o) => { if (!lane || o?.session !== lane.session) return; lane.pos++; if (lane.pos < lane.order.length) launchLaneTask(); else finishLane(); });

const LANE_ST = { go: ['ok', 'Lane GO'], nogo: ['bad', 'Lane NO-GO'], abandoned: ['', 'Left early'], incomplete: ['', 'Not finished'] };
const laneChip = (st) => `<span class="badge ${LANE_ST[st][0]}">${LANE_ST[st][1]}</span>`;
function renderLanes(arg) {
  const aar = arg ? laneResult(store.events, arg) : null;
  if (arg && !aar) { location.hash = '#lanes'; return; }
  crumbs(aar ? ['<a href="#lanes" class="lnk">Practice lanes</a>', 'Lane review'] : ['Practice lanes']);
  $('#lnAar').hidden = !aar; $('#lnMain').hidden = !!aar;
  if (aar) { renderLaneAar(aar); return; }
  const ids = playable();
  const had = new Set($$('#lqTasks [data-lq]').filter((c) => c.checked).map((c) => c.dataset.lq));
  $('#lqTasks').innerHTML = ids.map((id) => `<label><input type="checkbox" data-lq="${id}"${had.has(id) ? ' checked' : ''}><span>${esc(ictName(id))}</span></label>`).join('');
  const h = laneHistory(store.events).slice(0, 15);
  $('#lnHist').innerHTML = h.length ? `<ul class="vlist">${h.map((x) => `<li><div><b>${esc(x.title)}</b><small>${fmtDate(x.ts)}${x.time != null ? ' · ' + mmss(x.time) : ''}${x.limit ? ' of ' + mmss(x.limit) + ' limit' : ''}</small></div><span>${laneChip(x.status)}${x.status === 'go' || x.status === 'nogo' ? ` <a class="btn sm" href="#lanes-${esc(x.session)}">Review</a>` : ''}</span></li>`).join('')}</ul>` : '<p class="empty">No lanes run yet.</p>';
}
function renderLaneAar(r) {
  const pkgOf = (id) => registry.get(id)?.pkg, n = (v) => (Number.isFinite(+v) ? +v : 0);
  const rows = r.tasks.map((t, i) => `<tr><td data-l="#">${i + 1}</td><td data-l="Task">${esc(ictName(t.ict))}</td><td data-l="Result" class="${t.missing ? '' : t.go ? 'ok' : 'bad'}">${t.missing ? 'Not run' : t.go ? 'GO' : 'NO-GO'}${t.reason && pkgOf(t.ict)?.ERRORS[t.reason] ? `<br><small>${esc(pkgOf(t.ict).ERRORS[t.reason].title)}</small>` : ''}</td><td data-l="Time" class="num">${t.missing ? '—' : mmss(t.time)}</td><td data-l="Errors" class="num">${t.missing ? '—' : n(t.errors)}</td></tr>`).join('');
  const errs = r.tasks.filter((t) => t.errorLog.length).map((t) => { const pk = pkgOf(t.ict);
    return `<li><b>${esc(ictName(t.ict))}</b><ul>${t.errorLog.map((e) => `<li>${esc(pk?.STEPS.find((x) => x.id === e.step)?.title || e.step)} — ${esc(pk?.ERRORS[e.code]?.title || e.code)}</li>`).join('')}</ul></li>`; }).join('');
  const weak = r.tasks.filter((t) => !t.missing && !t.go && registry.get(t.ict)?.validation.ok);
  $('#lnAar').innerHTML = `<div class="card"><div class="cardhead"><h2>${esc(r.title)}</h2><a class="btn sm" href="#lanes">All lanes</a></div>
    <p class="kicker">Lane after-action review · ${fmtDate(r.startedAt)}</p>
    <div class="laneverdict">${laneChip(r.go ? 'go' : 'nogo')}<span>Time on task <b class="mono">${mmss(r.time)}</b>${r.limit ? ` of <b class="mono">${mmss(r.limit)}</b> limit` : ' · no time limit'}</span>${r.overLimit ? '<span class="bad">Time limit exceeded</span>' : ''}${!r.complete ? '<span class="bad">Not every task was run</span>' : ''}</div>
    <div class="tablewrap" style="margin-top:14px"><table class="stack"><thead><tr><th>#</th><th>Task</th><th>Result</th><th class="num">Time</th><th class="num">Errors</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h3 style="margin-top:16px">Errors by task</h3>${errs ? `<ul class="small">${errs}</ul>` : '<p class="small">No errors logged.</p>'}
    <div class="row" style="margin-top:12px">${weak.map((t) => `<button class="btn sm primary" data-launch="${esc(t.ict)}" data-mode="instructional">Practice ${esc(ictName(t.ict))}</button>`).join('')}<button class="btn sm" data-lane-again="${esc(r.session)}">Run this lane again</button></div>
    <p class="small muted" style="margin-top:12px">Lane time = time on task across the lane's runs (reading and review screens are not counted). Practice lane result — not an official Medic Table and not Table credit. Training aid; supplements hands-on training.</p></div>`;
}
$('#v-lanes').addEventListener('click', (e) => {
  const ag = e.target.closest('[data-lane-again]'); if (!ag) return;
  const s0 = store.events.find((x) => x.type === 'lane.started' && x.session === ag.dataset.laneAgain); if (!s0) return;
  const bad = startLane({ title: String(s0.title || 'Quick lane'), tasks: Array.isArray(s0.order) ? s0.order : [], timeLimitSec: s0.limit ?? null, randomize: !!s0.randomize, source: 'self' });
  if (bad) announce(bad);
});
$('#lnQuick').addEventListener('submit', (e) => {
  e.preventDefault();
  const tasks = $$('#lqTasks [data-lq]').filter((c) => c.checked).map((c) => c.dataset.lq);
  const bad = startLane({ title: 'Quick lane', tasks, timeLimitSec: limitFromMinutes($('#lqLimit').value), randomize: $('#lqRandom').checked, source: 'self' });
  if (bad) roleMsg('#lqMsg', { local: true, message: bad });
});

// ---------- SETTINGS / ABOUT ----------
function renderSettings() {
  crumbs(['Settings']); renderSyncStatus();
  $('#sCredit').value = prefs.creditUrl || ''; $('#sCreditMsg').textContent = '';
  const L = store.learner; $('#sName').value = L.name || ''; $('#sUnit').value = L.unit || ''; $('#setLid').textContent = 'Learner ID ' + L.id;
  $('#sMos').innerHTML = `<option value="">—</option>${MOS.map((m) => `<option value="${m.code}"${prefs.mos === m.code ? ' selected' : ''}>${m.code} · ${esc(m.name)}</option>`).join('')}`;
  applyPrefs();
}
$('#setProfile').addEventListener('submit', (e) => { e.preventDefault(); store.setLearner({ name: $('#sName').value.trim().slice(0, 40), unit: $('#sUnit').value.trim().slice(0, 40) }); prefs.mos = $('#sMos').value; savePrefs(); markProfileEdited(); $('#setSaved').hidden = false; setTimeout(() => ($('#setSaved').hidden = true), 1600); });
$('#v-settings').addEventListener('click', (e) => {
  const b = e.target.closest('.seg button'); if (!b) return; const k = SEG_PREFS[b.parentElement.id]; if (!k) return;
  prefs[k] = b.dataset.v; savePrefs(); applyPrefs(); if (k === 'viewAs') applyRoleNav();
});
$('#setUnit').addEventListener('submit', (e) => {
  e.preventDefault(); const v = $('#sCredit').value.trim();
  if (v && !/^https:\/\/[^\s]+$/i.test(v)) { $('#sCreditMsg').textContent = 'Link must start with https:// and contain no spaces.'; $('#sCreditMsg').className = 'small bad'; return; }
  prefs.creditUrl = v; savePrefs(); applyPrefs(); $('#sCreditMsg').className = 'small ok'; $('#sCreditMsg').textContent = v ? 'Saved — shown on completion screens.' : 'Cleared.';
});
function renderAbout() { crumbs(['About']); $('#abVer').textContent = `Engine ${ENGINE_VERSION} · ${registry.all().length} packages · ${R ? '3D ready' : '3D unavailable'} · runs offline`; }

// ---------- records backup / restore / print ----------
function showText(afterSel, text, note) { const host = $(afterSel); host.textContent = note; let ta = host.nextElementSibling; if (!ta || ta.tagName !== 'TEXTAREA') { ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 8; ta.style.cssText = 'width:100%;font:12px var(--mono);background:var(--bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:10px'; host.after(ta); } ta.value = text; ta.focus(); ta.select(); }
$('#restoreFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return; const msg = $('#restoreMsg');
  try { if (f.size > BACKUP_MAX_BYTES) throw new Error('That file is too large to be a VITAL backup.'); const rep = {}; const n = store.restore(JSON.parse(await f.text()), rep); msg.className = 'small ok'; msg.textContent = `Restored ${n} new event${n === 1 ? '' : 's'} from ${f.name}.` + (rep.rejected ? ` ${rep.rejected} damaged or unrecognized record${rep.rejected === 1 ? ' was' : 's were'} skipped.` : ''); }
  catch (err) { msg.className = 'small bad'; msg.textContent = 'Restore failed: ' + err.message; }
  e.target.value = '';
});
function printTranscript() {
  const L = store.learner, rows = playable().map((id) => { const pk = registry.get(id).pkg, p = store.progress(id); return `<tr><td>${esc(pk.TASK.title)}<br><small>${esc(pk.TASK.number)}</small></td><td>${STATUS[p.status]}</td><td>${p.evalGo}/${p.evalRuns}</td><td>${p.testsPassed}/${p.tests}</td><td>${p.completedAt ? fmtDate(p.completedAt) : '—'}</td><td>${p.dueAt ? fmtDate(p.dueAt) : '—'}</td></tr>`; }).join('');
  $('#printRec').innerHTML = `<h1>ICT Training Transcript</h1><p class="pr-sub">${esc(L.name || '________________')} · ${esc(L.unit || '________________')} · Learner ${esc(L.id)} · generated ${esc(new Date().toISOString())}</p>
    <table><tr><th style="width:auto">ICT</th><th style="width:auto">Status</th><th style="width:auto">Eval GO</th><th style="width:auto">Tests passed</th><th style="width:auto">Completed</th><th style="width:auto">Sustain by</th></tr>${rows}</table>
    <p class="pr-note">Self-reported training-aid record — not an official record of ICT currency. Simulator and knowledge-check results only. ICT credit requires hands-on validation by a qualified trainer IAW unit SOP.</p>`;
  window.print();
}

// ---------- global actions ----------
// Embedded viewers (e.g. a sandboxed iframe) block file downloads and often the clipboard: fall back to selectable text.
const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();
function showExportText() {
  const box = $('#recXapi'); let ta = box.querySelector('textarea');
  if (!ta) { ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 10; ta.setAttribute('aria-label', 'xAPI statements (select all and copy)'); ta.style.cssText = 'width:100%;margin-top:12px;font:12px var(--mono);background:var(--bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:10px'; box.appendChild(ta);
    const n = document.createElement('p'); n.className = 'small'; n.textContent = 'Downloads and clipboard are blocked here. Select all text below and copy it, or open the offline file to download.'; box.appendChild(n); }
  ta.value = JSON.stringify(store.toXapi(titles()), null, 1); ta.focus(); ta.select();
}
function downloadBackup() {
  const json = JSON.stringify(store.backup(), null, 1);
  if (FRAMED) { showText('#restoreMsg', json, 'Downloads are blocked here — select all and copy, then save as a .json file.'); return; }
  const u = URL.createObjectURL(new Blob([json], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = `ict-backup-${store.learner.id}-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'profile') { $('#pfName').value = store.learner.name; $('#pfUnit').value = store.learner.unit; $('#profileDlg').hidden = false; $('#pfName').focus(); }
  if (a === 'copyx') { try { await navigator.clipboard.writeText(JSON.stringify(store.toXapi(titles()), null, 1)); e.target.textContent = 'Copied ✓'; } catch { showExportText(); } }
  if (a === 'dlx' && FRAMED) { showExportText(); return; }
  if (a === 'dlx') { const blob = new Blob([JSON.stringify(store.toXapi(titles()), null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = `ict-record-${store.learner.id}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  if (a === 'reset') { $('#rsBody').textContent = resetText(sync.status); $('#resetDlg').hidden = false; $('#resetNo').focus(); }
  if (a === 'onboard') openOnboarding(0);
  if (a === 'backup') downloadBackup();
  if (a === 'printtx') printTranscript();
  if (a === 'signout') startSignOut();
  if (a === 'signout-backup') downloadBackup(); // the dialog stays open: sign out after saving the file
});
$('#profileForm').addEventListener('submit', (e) => { e.preventDefault(); store.setLearner({ name: $('#pfName').value.trim().slice(0, 40), unit: $('#pfUnit').value.trim().slice(0, 40) }); $('#profileDlg').hidden = true; markProfileEdited(); route(); });
$('#pfCancel').addEventListener('click', () => ($('#profileDlg').hidden = true));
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
$('#soNo').addEventListener('click', () => ($('#soDlg').hidden = true));
// Erase: local clear + rebind to the current user (synced records download again on the next pull). A pending profile edit
// made under another account is dropped so it can never be pushed to this account; then this account's profile loads.
$('#resetYes').addEventListener('click', () => { const er = eraseProfileReset(syncPaused()); store.reset(); if (er.clearLearner) store.setLearner({ name: '', unit: '', rank: '' }); if (er.clearMos) prefs.mos = ''; if (er.clearDirty && prefs.profileDirty) { prefs.profileDirty = ''; } savePrefs(); sync.rebind(); $('#resetDlg').hidden = true; route(); hydrateProfile(); });
$('#syncNow').addEventListener('click', syncSoon);
bus.on('store:learner', () => { const L = store.learner, n = L.name; $('#whoInit').textContent = n ? n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() : '··'; $('#meName').textContent = n || 'Set up your profile'; $('#meSub').textContent = n ? (L.unit || 'Learner ' + L.id) : 'Name and unit'; });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawer(); ['#profileDlg', '#resetDlg', '#exitDlg', '#soDlg'].forEach((s) => ($(s).hidden = true)); } });

// ---------- first-run onboarding ----------
let onbStep = 0;
const ONB = [
  { art: () => heroImg(tq, 260), body: () => `<p class="kicker">Welcome</p><h2 id="onbT">Train critical tasks on a 3D casualty</h2><p>VITAL lets you practice and self-evaluate Individual Critical Tasks with validated hands-on interaction — then proves knowledge with a check you must pass at 100%.</p>
      <ul class="feat"><li><span class="fi">1</span><span><b>Real anatomy, real devices.</b> Every action is checked by position, angle and sequence — no click-through.</span></li><li><span class="fi">2</span><span><b>Practice, then evaluate.</b> Guided mode coaches you; evaluation mode is GO / NO-GO.</span></li><li><span class="fi">3</span><span><b>Works offline, syncs to your account.</b> Your record is saved on this device and syncs to your VITAL account when online. Export it any time.</span></li></ul>` },
  { art: () => '<svg viewBox="0 0 24 24" width="84" height="84" class="ico" style="width:84px;height:84px;stroke:var(--accent-text)"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    body: () => `<p class="kicker">Profile</p><h2 id="onbT">Who is training?</h2><p>Used on your record and export. Saved on this device and synced to your VITAL account — never enter SSN or DoD ID.</p>
      <div class="formgrid"><label>Name or rank &amp; name<input id="oName" maxlength="40" value="${esc(store.learner.name)}" placeholder="e.g. SSG Casner" autocomplete="off"></label><label>Unit<input id="oUnit" maxlength="40" value="${esc(store.learner.unit)}" placeholder="e.g. BACH HESD" autocomplete="off"></label>
      <label>Primary MOS<select id="oMos"><option value="">—</option>${MOS.filter((m) => m.code !== 'ALL').map((m) => `<option value="${m.code}"${prefs.mos === m.code ? ' selected' : ''}>${m.code} · ${esc(m.name)}</option>`).join('')}</select></label></div>`,
    leave() { store.setLearner({ name: $('#oName').value.trim().slice(0, 40), unit: $('#oUnit').value.trim().slice(0, 40) }); prefs.mos = $('#oMos').value; savePrefs(); markProfileEdited(); } },
  { art: () => '<svg viewBox="0 0 24 24" class="ico" style="width:84px;height:84px;stroke:var(--accent-text)"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    body: () => `<p class="kicker">Display</p><h2 id="onbT">Set up your view</h2><p>Change these any time in Settings.</p>
      <p class="small" style="margin:14px 0 0"><b>Theme</b></p><div class="chooser" data-k="theme">${[['system', 'System'], ['dark', 'Dark'], ['light', 'Light']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${prefs.theme === v}">${l}</button>`).join('')}</div>
      <p class="small" style="margin:14px 0 0"><b>Graphics</b></p><div class="chooser" data-k="quality" style="grid-template-columns:1fr 1fr">${[['high', 'High quality'], ['low', 'Battery saver']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${prefs.quality === v}">${l}</button>`).join('')}</div>` },
  { art: () => heroImg(tq, 260), body: () => `<p class="kicker">Orientation</p><h2 id="onbT">Learn the controls in 3 minutes</h2><p>A short guided run on a 3D casualty teaches every control the simulator grades: orbit and zoom, dragging kit onto the body, drop zones, handles and holds. Nothing is scored.</p>
      <div class="callout info">Recommended before your first ICT. You can replay it from Help any time.</div>`, next: 'Start orientation', skip: true },
];
function openOnboarding(i) { onbStep = i; $('#onb').hidden = false; renderOnb(); }
function renderOnb() {
  const s = ONB[onbStep];
  $('#onbArt').innerHTML = s.art() || ''; $('#onbBody').innerHTML = s.body();
  $('#onbDots').innerHTML = ONB.map((_, i) => `<i class="${i === onbStep ? 'on' : ''}"></i>`).join('');
  $('#onbBack').textContent = onbStep === 0 ? 'Skip' : s.skip ? 'Skip for now' : 'Back';
  $('#onbNext').textContent = s.next || 'Continue';
  ($('#onbBody input') || $('#onbNext')).focus();
}
function finishOnb(go) { prefs.onboarded = true; savePrefs(); $('#onb').hidden = true; if (go) location.hash = '#ict-orient-101'; else route(); }
$('#onbNext').addEventListener('click', () => { ONB[onbStep].leave?.(); if (onbStep === ONB.length - 1) finishOnb(true); else { onbStep++; renderOnb(); } });
$('#onbBack').addEventListener('click', () => { if (onbStep === 0 || ONB[onbStep].skip) return finishOnb(false); ONB[onbStep].leave?.(); onbStep--; renderOnb(); });
$('#onbBody').addEventListener('click', (e) => { const b = e.target.closest('.chooser button'); if (!b) return; const k = b.parentElement.dataset.k; prefs[k] = b.dataset.v; savePrefs(); applyPrefs(); $$('button', b.parentElement).forEach((x) => x.setAttribute('aria-pressed', x === b)); });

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
if (!store.persistent) { const p = $('#offPill'); p.innerHTML = '<i style="background:var(--warn)"></i>Not saving — export records'; p.title = 'This browser blocks local storage. Records last until you close the tab.'; }
// Skip link must not change the hash (the router owns it).
$('#skipLink').addEventListener('click', (e) => { e.preventDefault(); $('.view:not([hidden]) h1')?.focus(); });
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
function showAuthError(id, msg) { const el = $(id); el.textContent = msg; el.hidden = !msg; }

$('#authToLogin').addEventListener('click', () => { location.hash = '#login'; });
$('#authToRegister').addEventListener('click', () => { location.hash = '#register'; });
$('#loginToRegister').addEventListener('click', () => { location.hash = '#register'; });
$('#registerToLogin').addEventListener('click', () => { location.hash = '#login'; });

$('#authSubmit').addEventListener('click', async () => {
  showAuthError('#authError', '');
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;
  if (!email || !password) { showAuthError('#authError', 'Email and password are required.'); return; }
  $('#authSubmit').disabled = true;
  const { session: s, error } = await signIn(email, password);
  $('#authSubmit').disabled = false;
  if (error) { showAuthError('#authError', authErrorText('signin', error)); return; }
  session = s;
  if (s) { sync.setUser(s.user.id); hydrateProfile(); syncSoon(); }
  location.hash = '#dashboard';
});

$('#regSubmit').addEventListener('click', async () => {
  showAuthError('#regError', '');
  const name = $('#regName').value.trim();
  const rank = $('#regRank').value;
  const mos = $('#regMos').value;
  const unit = $('#regUnit').value.trim();
  const email = $('#regEmail').value.trim();
  const password = $('#regPassword').value;
  const confirm = $('#regConfirm').value;
  if (!name || !rank || !mos || !unit || !email || !password) { showAuthError('#regError', 'All fields are required.'); return; }
  if (password !== confirm) { showAuthError('#regError', 'Passwords do not match.'); return; }
  const pwBad = passwordProblem(password, email); if (pwBad) { showAuthError('#regError', pwBad); return; }
  $('#regSubmit').disabled = true;
  const { session: s, error } = await signUp(email, password, { full_name: name, rank, mos, unit });
  $('#regSubmit').disabled = false;
  if (error) { showAuthError('#regError', authErrorText('signup', error)); return; }
  session = s;
  if (s) { sync.setUser(s.user.id); hydrateProfile(); syncSoon(); }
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
$('#forgotLink').addEventListener('click', () => {
  $('#forgotLink').hidden = true; $('#v-forgot').hidden = false;
  $('#forgotEmail').value = $('#authEmail').value.trim();
  const m = $('#forgotMsg'); m.textContent = ''; m.hidden = true;
  forgotNet();
});
$('#forgotBack').addEventListener('click', () => { $('#v-forgot').hidden = true; $('#forgotLink').hidden = false; });
window.addEventListener('online', forgotNet);
window.addEventListener('offline', forgotNet);
$('#forgotSubmit').addEventListener('click', async () => {
  const m = $('#forgotMsg'), email = $('#forgotEmail').value.trim();
  if (!navigator.onLine) { forgotNet(); return; }
  if (!email) { m.textContent = 'Email is required.'; m.hidden = false; return; }
  $('#forgotSubmit').disabled = true;
  const { error } = await sendPasswordReset(email, location.origin + location.pathname);
  $('#forgotSubmit').disabled = !navigator.onLine;
  m.textContent = error && /reach the server|Too many/.test(authErrorText('reset-request-net', error)) ? authErrorText('reset-request-net', error) : RESET_SENT; m.hidden = false; // never says whether the email has an account
});
$('#resetSubmit').addEventListener('click', async () => {
  showAuthError('#resetMsg', '');
  const pw = $('#resetPw').value, pc = $('#resetPwConfirm').value;
  if (pw !== pc) { showAuthError('#resetMsg', 'Passwords do not match.'); return; }
  const pwBad = passwordProblem(pw, session?.user?.email || ''); if (pwBad) { showAuthError('#resetMsg', pwBad); return; }
  $('#resetSubmit').disabled = true;
  const { error } = await updatePassword(pw);
  $('#resetSubmit').disabled = false;
  if (error) { showAuthError('#resetMsg', authErrorText('reset-update', error)); return; }
  $('#resetPw').value = ''; $('#resetPwConfirm').value = ''; recoveryActive = false;
  if (session) { sync.setUser(session.user.id); syncSoon(); hydrateProfile(); }
  location.hash = '#dashboard';
});

// Populate MOS select on registration form
(function populateMosSelect() {
  const sel = $('#regMos');
  if (!sel) return;
  MOS.forEach((m) => { const o = document.createElement('option'); o.value = m.code; o.textContent = `${m.code} · ${m.name}`; sel.appendChild(o); });
})();

// ---------- boot ----------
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
  session = await getSession();
  if (session && !recoveryFailed && (recoveryTokensOk || (rec.isRecovery && rec.access_token && rec.access_token === session.access_token))) recoveryActive = true;
  if (linkError && session) history.replaceState({}, '', location.pathname + '#dashboard');
  const recBoot = rec.isRecovery || !!rec.recoveryError || location.hash === '#reset-password';
  if (rec.isRecovery) history.replaceState({}, '', location.pathname + '#reset-password');
  applyPrefs();
  bus.emit('store:learner');
  renderCatalog();
  route();
  if (session && !recBoot) { sync.setUser(session.user.id); hydrateProfile(); syncSoon(); }
  if (linkError) { if (session) surfaceError(LINK_ERROR_MSG); else showAuthError('#authError', LINK_ERROR_MSG); }
  renderSyncStatus();
  $('#boot').remove();
  if (session && !recBoot && !prefs.onboarded && !(location.hash || '').startsWith('#ict-') && !AUTH_VIEWS.includes((location.hash || '').slice(1))) openOnboarding(0);
  onAuthChange((event, s) => {
    session = s;
    if (event === 'PASSWORD_RECOVERY') { recoveryActive = true; if (location.hash === '#reset-password') route(); else location.hash = '#reset-password'; return; }
    if (!s) { sync.setUser(null); recoveryActive = false; clearRoles(); }
    if (!s && !AUTH_VIEWS.includes((location.hash || '').slice(1))) location.hash = '#landing';
    if (s && AUTH_VIEWS.includes((location.hash || '').slice(1)) && location.hash !== '#reset-password') location.hash = '#dashboard';
  });
})();
window.__ICT = { bus, store, registry, runner, R, prefs, get S() { return runner?.S; }, get pkg() { return runner?.pkg; }, get A() { return runner?.pkg?.A; }, get scene() { return runner?.scene; } };
