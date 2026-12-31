// caseplayer.js — screens for a sick-call case package (pkg.player === 'case'): step panel on the left, instrument tray
// along the bottom; the patient's replies are listed in the panel under the questions. All judging and grading lives in the package (pkg.judge,
// pkg.stepDone, pkg.stageErrors) and so do the task's own words and codes (CONTENT.CODES, CONTENT.COPY). Records use the
// runner's event formats.
// Instruction: the coached steps (pkg.CONTENT.FLOW) one per screen, each labelled with its TE&O part; a wrong pick is
// rejected and corrected at once, Next unlocks when the step is right. Each step says how, why it matters, what is still to
// do, and, once it is right, what it means for this patient.
// A task can bring its own screens, note fields and wording (all optional): pkg.screens(kit), pkg.blocked, pkg.record,
// pkg.reading, pkg.nowText, pkg.noteFields, pkg.noteRight, pkg.paint, and CONTENT.REFERENCE, CONTENT.WIDE, COPY.welcome and the briefs.
// Also optional: TOOLS[].at = { screen: kind }, the screens where an item counts and the kind of pick it is there (without it: treatment, on
// 'treat'); CONTENT.TAPS = { part: [kind, value] }, a pick made by tapping that part while examining; CONTENT.CLOSE = screens seen up close;
// COPY.directions, COPY.lieFirst and COPY.tapArea = a task's own words for the directions list (then the one chosen is also shown in full) and for tapping the belly.
// A task's own exam screen can mark the part to show first once the patient has moved (class cp-top).
// Evaluation (decisions D24): a test. After the brief, a list of actions (pkg.CONTENT.ACTIONS); each opens its own
// screen and the learner returns to the list. No step names, no prompts, no corrections, every pick accepted. The
// whole run is graded when the learner ends the encounter, including the order rules in the package's logic.
// Practice what you missed (missed.js): the coached run again, same patient, showing only the steps this soldier missed on their own last
// test. Every other step is done for them with the task's own right picks (pkg.rightPicks), through choose() like any pick, and can be read
// under "What you know so far". It is stored as practice.completed, never as a run, so it cannot change a GO or NO-GO.
import { viewPadHtml, wireViewPad } from './viewpad.js';
import { $, esc, shuffle, mulberry32, mmss } from './util.js';
import { createCaseScene } from './casescene.js';
import { loadBody } from './bodies.js';
import { loadLooks, lookFiles } from './patientskin.js';
import { arrived } from './download.js';
import { entryHtml, collectEntry } from './docentry.js';
import { measureVerdicts, runGo, errorTitle } from './scoring.js';
import { orderReview, resultHead, stepCount } from './casekit.js';
import { missedPlan } from './missed.js';
import { longDate } from '../home.js';
import { createAlgoView } from './algoview.js';
import { CASE_CONTROLS, controlsHtml, createPauseClock, pausedRec, pausedText } from './guide.js';

const svg = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  gloves: svg('<path d="M10 29v-6L5 16a2 2 0 0 1 3-2l3 3V6a2 2 0 0 1 4 0v8V4a2 2 0 0 1 4 0v10V6a2 2 0 0 1 4 0v10-5a2 2 0 0 1 4 0v9c0 4-2 6-3 9z"/>'),
  cuff: svg('<rect x="4" y="7" width="18" height="13" rx="3"/><path d="M22 14h3v8"/><circle cx="25" cy="25" r="3"/><path d="M9 11v5M13 11v5M17 11v5"/>'),
  spo2: svg('<path d="M6 12h15a5 5 0 0 1 0 10H6z"/><path d="M6 17h13M11 8h10"/><path d="M9 25h4"/>'),
  thermo: svg('<path d="M14 19V6a3 3 0 0 1 6 0v13a6 6 0 1 1-6 0z"/><path d="M17 12v11"/>'),
  watch: svg('<circle cx="16" cy="16" r="8"/><path d="M16 11v5l3 2M12 9l1-5h6l1 5M12 23l1 5h6l1-5"/>'),
  antifungal: svg('<path d="M10 9h12l-2 17h-8z"/><path d="M13 9V5h6v4M13 17h6"/>'),
  steroid: svg('<path d="M10 9h12l-2 17h-8z"/><path d="M13 9V5h6v4M16 14v7M13 17h6"/>'),
  antibiotic: svg('<rect x="9" y="11" width="14" height="17" rx="3"/><path d="M11 11V6h10v5M13 19h6"/>'),
  shears: svg('<circle cx="9" cy="23" r="4"/><circle cx="23" cy="23" r="4"/><path d="M12 20 24 4M20 20 8 4"/>'),
  tourniquet: svg('<rect x="3" y="13" width="26" height="7" rx="2"/><path d="M12 9l8 15M21 13v7"/>'),
  compress: svg('<rect x="4" y="15" width="24" height="12" rx="3"/><path d="M4 21h24M10 11c-2-2 2-4 0-7M16 11c-2-2 2-4 0-7M22 11c-2-2 2-4 0-7"/>'),
  cup: svg('<path d="M7 9h13l-1.6 18H8.6z"/><path d="M5.5 5h16v4h-16zM8 17h11.3"/><rect x="24" y="12" width="5" height="15" rx="2"/><path d="M26.5 16v4"/>'),
  ibuprofen: svg('<rect x="6" y="11" width="13" height="17" rx="3"/><path d="M8 11V6h9v5M9.5 19h6"/><circle cx="25" cy="25" r="3.5"/><path d="M22.5 25h5"/>'),
  fluconazole: svg('<rect x="4" y="7" width="24" height="18" rx="3"/><rect x="11" y="13" width="10" height="6" rx="3"/><path d="M16 13v6"/>'),
  metronidazole: svg('<rect x="4" y="7" width="24" height="18" rx="3"/><circle cx="11" cy="13" r="2"/><circle cx="21" cy="13" r="2"/><circle cx="11" cy="20" r="2"/><circle cx="21" cy="20" r="2"/>'),
  irrigate: svg('<path d="M12 4h8M16 4v5M11 9h10v12l-3 3h-4l-3-3z"/><path d="M11 13h4M11 17h4M16 24v3"/><path d="M8 29c1-2 2-2 3 0M21 29c1-2 2-2 3 0"/>'),
  gauze: svg('<rect x="5" y="8" width="22" height="16" rx="3"/><path d="M11 8v16M21 8v16M14 13h4M14 16h4M14 19h4"/>'),
  ertapenem: svg('<path d="M12 4h8v4h-8zM13 8v3l-3 3v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V14l-3-3V8"/><path d="M10 18h12M10 23h12"/>'),
  fluids: svg('<path d="M13 3h6M16 3v2M9 5h14v15l-4 4h-6l-4-4z"/><path d="M9 13h14M16 24v5"/>'),
  acetaminophen: svg('<rect x="8" y="11" width="16" height="17" rx="3"/><path d="M10 11V6h12v5M12 20h8"/>'),
  filling: svg('<path d="M9 5c3-2 4 0 7 0s4-2 7 0 4 6 2 11c-1 4-1 11-4 11s-1-8-5-8-2 8-5 8-3-7-4-11C5 11 6 7 9 5z"/><path d="M12 9.5h8v3.5a4 4 0 0 1-8 0z"/>'),
  cold: svg('<rect x="4" y="8" width="24" height="17" rx="4"/><path d="M16 11.5v10M11.7 14l8.6 5M20.3 14l-8.6 5"/>'),
  steth: svg('<path d="M9 4v7a6 6 0 0 0 12 0V4M7 4h4M19 4h4"/><path d="M15 17v4a6 6 0 0 0 11 3"/><circle cx="26" cy="20" r="3"/>'),
  bismuth: svg('<path d="M12 4h8v4h-8zM13 8v3l-4 4v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V15l-4-4V8"/><path d="M9 18c2-2 5 2 7 0s5-2 7 0"/>'),
  loperamide: svg('<rect x="4" y="7" width="24" height="18" rx="3"/><rect x="8" y="11" width="7" height="4" rx="2"/><rect x="17" y="11" width="7" height="4" rx="2"/><rect x="8" y="18" width="7" height="4" rx="2"/><rect x="17" y="18" width="7" height="4" rx="2"/>'),
  bisacodyl: svg('<rect x="9" y="11" width="14" height="17" rx="3"/><path d="M11 11V6h10v5"/><circle cx="13.5" cy="20" r="2"/><circle cx="19" cy="20" r="2"/>'),
  needle: svg('<path d="M5 27l8-8M11 15l6 6 9-9-6-6zM22 10l5-5M20 4l8 8"/>'),
};

export function createCasePlayer({ R, store, bus }) {
  let pkg = null, scene = null, run = null, drag = null, held = null, body = null, loading = null;
  const wrap = $('#case'), C = () => pkg.CONTENT;
  const coach = () => run.mode === 'instructional' && !run.record; // record = a finished step is being shown again, read only (stepRecord)
  const flow = () => (run ? mine(C().FLOW) : C().FLOW); // a step can belong to one patient only
  // Only what this patient is offered: list items can belong to one protocol (pkg.forCase).
  const mine = (list) => pkg.forCase(list, run.c);
  const care = () => C().CARE[run.c.protocol];
  const reading = (id, i) => (pkg.reading ? pkg.reading(run.c, run.a, id, i) : run.c.readings[id][i]); // i: 0 = first set, 1 = recheck
  const steps = () => (run.plan ? flow().filter((f) => run.plan.steps.some((s) => s.id === f.id)) : flow()); // the steps the learner does
  const cur = () => steps()[run.step];
  const plan = () => missedPlan(pkg, store.progress(pkg.id).lastGraded); // what this soldier missed on their last test of this task, or null
  // The screen being shown: the current step in Instruction, the open action (or 'menu') in Evaluation.
  const here = () => run.filling || run.record || (coach() ? cur().id : run.view); // filling = a step being done for the learner
  const at = (id) => here() === id;
  // Evaluation-only screens belong to the assessment; so does the action list.
  const stage = () => flow().find((f) => f.id === here())?.stage ?? 0;
  const partName = () => pkg.STEPS[stage()].title;
  // A second click on Next within this many ms of a step change is ignored, so a double-click cannot skip a step.
  // Input guard only: it never changes grading.
  const NEXT_GUARD_MS = 500;

  // Every panel's top line. During a run it carries the Simulation Guide (decisions D4), which pauses the run while open.
  const header = (mode) => `<header><button type="button" class="linkbtn" data-cp="exit">Exit</button>${run && !run.done ? '<button type="button" class="linkbtn cp-guide" data-cp="guide" aria-haspopup="dialog">Simulation Guide</button>' : ''}${mode ? `<span class="chip ${mode === 'evaluation' ? mode : 'instructional'}">${mode === 'evaluation' ? 'Evaluation' : 'Instruction'}</span>` : ''}</header>`;

  // ---------- the 3D patient ----------
  // The room is empty until a run starts, so the opening screen never shows which patient is coming.
  let shown = null;
  function setPatient(c) {
    if (!scene || shown !== c.id) { scene?.dispose(); scene = createCaseScene(R, c.scene, body); shown = c.id; }
  }
  function newRoom() { scene?.dispose(); scene = null; shown = null; setPatient(pkg.CASES[0]); scene.present(false); R.flyTo('full', null, true); }

  // ---------- Simulation Guide ----------
  // Same pop-up as the hands-on tasks. Time with it open is taken off the run's time and, in Evaluation, shown at the end.
  const guideClock = createPauseClock(); let guideOpen = false;
  function openGuide() {
    if (!run || run.done || guideOpen) return;
    guideOpen = true; guideClock.open(); held = null;
    $('#sgKicker').textContent = 'Run paused';
    $('#sgNote').textContent = `The run is paused until you close this guide.${coach() ? '' : ' Time with the guide open is shown in your results.'}`;
    $('#sgList').innerHTML = controlsHtml(esc, C().CONTROLS || CASE_CONTROLS); $('#sgTask').innerHTML = '';
    $('#simGuideDlg').hidden = false; $('#sgClose').focus();
  }
  function closeGuide() {
    if (!guideOpen) return;
    guideOpen = false; guideClock.close(); $('#simGuideDlg').hidden = true; panel.querySelector('[data-cp="guide"]')?.focus();
  }
  $('#sgClose').addEventListener('click', closeGuide);
  $('#simGuideDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape' && guideOpen) { e.preventDefault(); e.stopPropagation(); closeGuide(); } });

  // The ADTMC button floats over the scene, so it is there on every step and takes no room from the panel. A task whose source is
  // another book names it, and its button, in CONTENT.REFERENCE.
  const book = () => C().REFERENCE || { button: 'View ADTMC Algorithm', pages: C().ADTMC_PAGES, source: C().ADTMC_SOURCE };
  const algo = createAlgoView({ onClose: () => $('#cpAlgo').focus() });
  wrap.innerHTML = '<h1 class="vh" id="cpTask"></h1><p class="vh" id="cpLive" role="status"></p><div class="cp-panel" id="cpPanel"></div><button type="button" class="cp-algo" id="cpAlgo" data-cp="algo" aria-haspopup="dialog" hidden><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/></svg><span id="cpAlgoT">View ADTMC Algorithm</span></button>' + viewPadHtml() + '<div class="cp-tray" id="cpTray" role="toolbar" aria-label="Instrument tray" hidden></div><div class="cp-ghost" id="cpGhost" hidden></div>';
  const panel = $('#cpPanel'), tray = $('#cpTray'), ghost = $('#cpGhost'), algoBtn = $('#cpAlgo'), scene3d = $('#gl'), sceneName = scene3d.getAttribute('aria-label');
  const pad = wireViewPad($('#cpView'), (how) => { if (run && !run.done) { if (how === 'home') R.flyTo(view()); else R.moveView(how); } });

  // ---------- said aloud ----------
  // The panel is redrawn after every pick, and a screen reader does not notice that. So what is new since the last drawing (the step, an answer, a
  // reading, a correction) is also put in one hidden line it does read out. It only repeats words that are on the screen.
  const SPOKEN = '.cp-done,.cp-means,.cp-fix,.cp-miss,.cp-said-ok,.cp-reply,.cp-list li.ok,.cp-pairs li.ok,.cp-seen,.cp-result,.cp-slot.on,.cp-taught,.cp-lines .st,.cp-talk>li', AGAIN = '.cp-fix,.cp-miss,.cp-said-ok'; // AGAIN: said every time, even twice in a row
  const live = $('#cpLive'); let heard = new Set(), heardAt = '';
  const words = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  function tell() {
    const title = words(panel.querySelector('h2')), moved = title !== heardAt, now = [...panel.querySelectorAll(SPOKEN)].filter((el) => !el.closest('.cp-sofar'));
    const list = [...(moved ? [words(panel.querySelector('.cp-stepn')), title, words(panel.querySelector('.cp-how'))] : []), ...now.filter((el) => el.matches(AGAIN) || !heard.has(words(el))).map(words)].filter(Boolean);
    heard = new Set(now.map(words)); heardAt = title; if (!list.length) return;
    const text = list.map((t) => (/[.!?:]$/.test(t) ? t : `${t}.`)).join(' '); live.textContent = live.textContent === text ? `${text}\u00a0` : text; // a line that did not change is not read again
  }
  // More of the step below the edge: the last lines fade out instead of being cut through. On phones the whole panel scrolls, so nothing fades there.
  const fade = () => { const b = panel.querySelector('.cp-body'); b?.classList.toggle('below', b.scrollHeight - b.scrollTop - b.clientHeight > 8); };
  panel.addEventListener('scroll', fade, true); panel.addEventListener('toggle', fade, true);
  new MutationObserver(fade).observe(panel, { childList: true, subtree: true }); new ResizeObserver(fade).observe(panel);
  // A step with more words than room and nothing to press in it can be scrolled with the arrow keys once Tab reaches it.
  function reach() {
    const b = panel.querySelector('.cp-body'); if (!b || b.scrollHeight <= b.clientHeight + 1 || b.querySelector('button,select,input,a[href],summary')) return;
    b.tabIndex = 0; b.setAttribute('role', 'group'); b.setAttribute('aria-label', words(panel.querySelector('h2')));
  }

  function open(p, opts = {}) {
    close(true); pkg = p; own = p.screens ? p.screens(kit) : {};
    document.body.classList.add('in-ict', 'in-case'); wrap.hidden = false;
    store.append('ict.opened', { ict: pkg.id }); $('#cpTask').textContent = pkg.TASK.title; scene3d.setAttribute('aria-label', '3D patient. What you find is written in the panel.');
    // Both modes open on a short brief. Instruction lets the learner choose the patient; Evaluation draws one at random.
    // 'missed' needs a test with misses on record; without one it opens the whole coached task.
    const mode = opts.mode === 'evaluation' ? 'evaluation' : opts.mode === 'missed' && plan() ? 'missed' : 'instructional';
    if (pkg.BODY) getPatient(mode); else enter(mode);
  }
  function enter(mode) { $('#gl').hidden = false; R.setActive(true); R.setStill(() => !scene?.moving); newRoom(); if (mode === 'missed') welcomeMissed(plan()); else welcome(mode); } // unhide and size the canvas before framing

  // A task with its own 3D patient (pkg.BODY) fetches the model first. Nothing starts, and no other patient is shown, until it is here.
  function getPatient(mode) {
    const mine = {}; loading = mine; body = null;
    const say = (title, text, retry) => { panel.innerHTML = `${header(mode)}<div class="cp-body"><h2>${esc(title)}</h2><p class="cp-how">${esc(text)}</p></div><footer><span></span>${retry ? `<button type="button" class="primary" data-cp="retry" data-mode="${mode}">Try again</button>` : ''}</footer>`; tell(); };
    say('Getting the patient ready…', 'This takes a moment the first time.'); panel.querySelector('[data-cp="exit"]').focus();
    const looks = pkg.CASES.map((c) => c.scene.look), files = [pkg.BODY, ...lookFiles(looks)];
    panel.querySelector('.cp-body').insertAdjacentHTML('beforeend', '<div class="cp-load" role="progressbar" aria-label="Patient download" aria-valuemin="0" aria-valuemax="100"><span></span><i><b></b></i></div>');
    const bar = panel.querySelector('.cp-load'), show = () => { if (loading !== mine) return; const pct = Math.floor(arrived(files) * 100); bar.setAttribute('aria-valuenow', pct); bar.firstChild.textContent = pct < 100 ? `${pct}% downloaded` : 'Downloaded. Setting up the room.'; bar.querySelector('b').style.transform = `scaleX(${pct / 100})`; setTimeout(show, 120); };
    show();
    Promise.all([loadBody(pkg.BODY), loadLooks(looks)]).then(
      ([b]) => { if (loading !== mine) return; loading = null; body = b; enter(mode); },
      (e) => { if (loading !== mine) return; loading = null; console.warn('[patient] not loaded:', e.message || e); say('The patient did not load', 'Check your connection, then try again.', true); panel.querySelector('[data-cp="retry"]').focus(); });
  }

  // No run exists yet: nothing is timed or recorded until Start is pressed.
  function clear() { run = null; pad.close(); algo.reset(); algoBtn.hidden = true; tray.hidden = true; ghost.hidden = true; panel.classList.remove('wide', 'cols', 'res'); R.flyTo('full'); }
  function welcome(mode) {
    clear();
    const evalRun = mode === 'evaluation', copy = C().COPY;
    const brief = evalRun ? copy.evalBrief
      || `A Soldier comes to sick call with ${copy.evalComplaint}. Choose actions from the list in the order you would do them. Each opens its own screen; go back to the list when you are done. Order counts, and anything you give the patient cannot be taken back. Press End encounter when you are finished. No hints or corrections. Scored GO or NO-GO for practice.`
      : copy.coachBrief || `You will see one patient and work through ${stepCount(pkg)} coached steps. Choose a patient, then start.`;
    const t = pkg.TASK;
    panel.innerHTML = `${header(mode)}
      <div class="cp-body"><h2>${esc(copy.welcome || 'Welcome to sick call')}</h2><p class="cp-how">${esc(brief)}</p>
      <p class="cp-note">Equipment and medicine are in the tray. Drag an item onto the patient, or tap it and then the patient. ${esc(copy.toolSteps)} Tap the patient to examine. ${esc(copy.toolNote || 'View ADTMC Algorithm, top right, opens the pamphlet whenever you need it.')}</p>
      ${evalRun ? `<details class="cp-brief"><summary>Conditions and standards</summary><p><b>Conditions.</b> ${esc(t.conditions)}</p><p><b>Standards.</b> ${esc(t.standards)}</p></details>` : `<label class="cp-sel">Patient<select id="cpCase"><option value="random">Random</option>${pkg.CASES.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}</select></label>
      <p class="cp-note">${esc(copy.patientsNote)}</p>`}
      <p class="small muted">VITAL supplements hands-on training.</p></div>
      <footer><span></span><button type="button" class="primary" data-cp="begin" data-mode="${mode}">Start</button></footer>`;
    top(); tell(); panel.querySelector(evalRun ? '[data-cp="begin"]' : '#cpCase').focus();
  }
  // The opening screen of "Practice what you missed": which test it comes from, and each step to practice with what was missed there.
  let offered = null; // the plan on that screen, so Start runs exactly what was listed
  function welcomeMissed(m) {
    clear(); offered = m; const n = m.steps.length, ids = pkg.forCase(C().FLOW, pkg.CASES.find((c) => c.id === m.case)).map((f) => f.id);
    const filled = ids.slice(0, ids.indexOf(m.steps[n - 1].id)).some((id) => !m.steps.some((s) => s.id === id)); // a step they did not miss comes before one they did
    panel.innerHTML = `${header('missed')}
      <div class="cp-body"><h2 tabindex="-1">Practice what you missed</h2>
      <p class="cp-how">From your test on ${esc(longDate(m.ts))}. Same patient, ${n === 1 ? 'one step' : `${n} steps`}, coached.</p>
      <ol class="cp-plan">${m.steps.map((s) => `<li><b>${esc(s.title)}</b>${s.codes.map((code) => `<span>${esc(errorTitle(pkg, code))}</span>`).join('')}</li>`).join('')}</ol>
      ${filled ? '<p class="cp-note">Earlier steps you did not miss are done for you. To read what was found, open “What you know so far”.</p>' : ''}
      <p class="small muted">VITAL supplements hands-on training. Practice does not change your NO-GO. Only a new test can.</p></div>
      <footer><span></span><button type="button" class="primary" data-cp="begin" data-mode="missed">Start</button></footer>`;
    top(); reach(); panel.querySelector('h2').focus({ preventScroll: true });
  }
  const top = () => { panel.scrollTop = 0; wrap.scrollTop = 0; }; // on phones the whole panel scrolls; on a very small screen the page around it does
  function close(silent) {
    if (!pkg) return;
    if (run && !run.done && !silent) store.append('run.abandoned', { ict: pkg.id, mode: run.mode, time: elapsed(), step: `P${stage() + 1}` });
    closeGuide(); algo.reset(); algoBtn.hidden = true; scene?.dispose(); scene = null; shown = null; pkg = null; run = null; body = null; loading = null; drag = null; held = null; wrap.hidden = true; ghost.hidden = true; tray.hidden = true; panel.classList.remove('wide', 'more', 'cols', 'res');
    pad.close(); live.textContent = ''; heard = new Set(); heardAt = ''; scene3d.setAttribute('aria-label', sceneName);
    R.setActive(false); R.setStill(null); document.body.classList.remove('in-ict', 'in-case'); $('#gl').hidden = true;
  }
  const elapsed = () => Math.round((performance.now() - run.t0 - guideClock.total * 1000) / 100) / 10; // guide time is not counted

  function start(mode, pick, missed = null) { // missed = the plan (missed.js) when only the missed steps are practiced
    const c = pkg.CASES.find((x) => x.id === pick) || pkg.CASES[Math.floor(Math.random() * pkg.CASES.length)];
    const mix = mulberry32(Date.now() >>> 0);
    setPatient(c); scene.present(true); guideClock.reset(); algo.reset(); algoBtn.hidden = false; $('#cpAlgoT').textContent = book().button;
    run = { mode, c, pick, plan: missed, filling: '', record: '', a: pkg.newAnswers(), step: 0, log: [], t0: performance.now(), done: false, leaving: false, confirming: false, areas: false, miss: '', fix: null, say: '', notes: [],
      view: 'menu', seq: 0, askedAt: {}, movedAt: 0, questions: shuffle(pkg.forCase(C().QUESTIONS, c), mix), protocols: C().PROTOCOLS };
    store.append('run.started', { ict: pkg.id, mode, practice: !!missed });
    if (missed) fill();
    R.flyTo(missed || (C().CLOSE && coach()) ? view() : 'full'); render();
  }
  // Practice what you missed: does every earlier step that is not done yet the right way, in the task's order, then stops at the step the
  // learner is on. Their own steps are never touched: those are done before they can move on. tests/missed_unit.mjs proves the picks right.
  function fill() {
    const stop = cur().id;
    for (const f of flow()) {
      if (f.id === stop) break;
      if (pkg.stepDone(f.id, run.c, run.a)) continue;
      run.filling = f.id;
      pkg.rightPicks(f.id, run.c).forEach(([kind, value, extra]) => (kind === 'look' ? lookClosely() : choose(kind, value, kind === 'ask' ? f.id : extra)));
      run.filling = '';
    }
    run.say = '';
  }

  // ---------- sections: one per flow step ----------
  const chip = (kind, id, label, on) => `<button type="button" class="cp-chip${on ? ' on' : ''}" data-cp="pick" data-kind="${kind}" data-v="${esc(id)}" aria-pressed="${on}">${esc(label)}</button>`;
  const rows = (kind, list, chosen, multi) => list.map((o) => { const on = multi ? chosen.includes(o.v) : chosen === o.v; return `<label class="cp-row${on ? ' on' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="${kind}" data-kind="${kind}" value="${esc(o.v)}"${on ? ' checked' : ''}><span>${esc(o.t)}</span></label>`; }).join('');
  const select = (kind, list, chosen, label) => `<select data-kind="${kind}" aria-label="${esc(label)}"><option value="">Choose…</option>${list.map((o) => `<option value="${esc(o.v)}"${chosen === o.v ? ' selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  // Every step is built from the same block: a small label naming the part (with an optional quiet note), then its
  // controls. One block style everywhere keeps the panel's sizes and spacing the same from step to step.
  const part = (label, html, note = '') => `<div class="cp-part" role="group" aria-label="${esc(label)}"><p class="cp-label">${esc(label)}${note ? ` <span>${esc(note)}</span>` : ''}</p>${html}</div>`;
  const note = (text) => `<p class="cp-note">${esc(text)}</p>`;
  const tick = (ok, text) => `<li class="${ok ? 'ok' : ''}">${esc(text)}</li>`;
  const toolName = (id) => C().TOOLS.find((t) => t.id === id).label;
  // Checklists show progress in Instruction; in Evaluation they list only what has been done.
  // An open line names the vital sign, not the tool, so the learner still chooses the equipment. The one exception is
  // a `coach` line (Instruction only) for an item whose use is not obvious, such as timing breaths with the watch.
  const vitalsList = (taken) => `<ul class="cp-list">${C().VITAL_TOOLS.filter((id) => coach() || taken.includes(id)).map((id) => { const t = C().TOOLS.find((x) => x.id === id); return tick(taken.includes(id), taken.includes(id) ? reading(id, 0) : t.coach && coach() ? `${t.sign}: ${t.coach}` : t.sign); }).join('')}</ul>`;

  // Recheck: each vital sign with its first reading beside the new one, so the two can be compared.
  const recheckList = (a) => `<ul class="cp-pairs">${C().VITAL_TOOLS.filter((id) => coach() || a.taken.includes(id) || a.retaken.includes(id)).map((id) => { const t = C().TOOLS.find((x) => x.id === id), now = a.retaken.includes(id);
    return `<li class="${now ? 'ok' : ''}"><b>${esc(t.sign)}</b><span>Before: ${esc(a.taken.includes(id) ? reading(id, 0) : 'not taken')}</span><span>Now: ${esc(now ? reading(id, 1) : '…')}</span></li>`; }).join('')}</ul>`;

  const DONE = { gloves: 'Gloves on', ask: 'Questions asked', look: 'Red flags checked', vitals: 'Vital signs taken', protocol: 'Protocol picked', treat: 'Treatment decided', recheck: 'Recheck done', disposition: 'Disposition set', note: 'Note complete' };
  const doneText = (id) => C().DONE?.[id] || DONE[id];
  // Instruction's coaching for the current step: how and why until it is right, then what it means for this patient. One
  // replaces the other, and a correction replaces the why, so the panel never piles up text.
  const howTo = (id, ready) => (ready ? `<p class="cp-means"><b>What this means.</b> ${esc(care().means[id])}</p>` : `<p class="cp-how">${esc(care()[`${id}How`] || cur().how)}</p>`);
  const why = (id, ready) => (ready || run.fix ? '' : `<p class="cp-why"><b>Why.</b> ${esc(care().whyBy?.[id] || cur().why)}</p>`);
  const stillToDo = () => { const left = pkg.remaining(cur().id, run.c, run.a); return left.length ? `<p class="cp-left"><b>Still to do:</b> ${esc(left.join('; '))}.</p>` : ''; };

  // A conversation: three questions at a time (the next two on topic and one off topic). Instruction's first step opens
  // with the opener and offers the complaint questions; its red-flag step ('look') offers the protocol's red-flag questions.
  // Evaluation's 'talk' screen opens with the opener and offers all of them. Each screen lists only the questions asked
  // on it, with their replies, newest first, for writing the note.
  function interview(a) {
    const screen = here(), flags = screen === 'look', wanted = (q) => screen === 'talk' || (q.need === 'flag') === flags;
    const all = [C().OPENER, ...C().QUESTIONS], reply = (id) => (id === C().OPENER.id ? run.c.complaint : run.c.answers[id]);
    const on = mine(C().QUESTIONS).filter((q) => !q.wrong && wanted(q) && !a.asked.includes(q.id));
    const off = run.questions.filter((q) => q.wrong && !a.asked.includes(q.id));
    const shown = [...on.slice(0, off.length ? 2 : 3), ...off.slice(0, on.length ? 1 : 3)].map((q) => q.id);
    const next = flags || a.asked.includes(C().OPENER.id) ? run.questions.filter((q) => shown.includes(q.id)) : [C().OPENER];
    const said = [...a.asked].reverse().filter((id) => run.askedAt[id] === screen).map((id) => `<li><b>${esc(all.find((q) => q.id === id).label)}</b><p class="cp-reply">${esc(reply(id))}</p>${coach() && care().askNotes?.[id] ? `<p class="cp-note">${esc(care().askNotes[id])}</p>` : ''}</li>`).join('');
    return part('Questions', `<div class="cp-asks">${next.map((q) => chip('ask', q.id, q.label, false)).join('')}</div>`)
      + (said ? part('What the patient said', `<ul class="cp-said">${said}</ul>`, 'newest first') : '');
  }

  // A short exchange: what was done or asked, and what came of it. Newest first, like the questions.
  const said = (label, list) => (list.length ? part(label, `<ul class="cp-said">${list.map(([b, t]) => `<li><b>${esc(b)}</b><p class="cp-reply">${esc(t)}</p></li>`).join('')}</ul>`, list.length > 1 ? 'newest first' : '') : '');
  const onBelly = () => run.c.site === 'belly', lying = () => !!scene?.lying;

  // Belly check (a patient whose site is 'belly'): she lies back, then each area is tapped on her or in the panel.
  function bellyCheck(a) {
    const four = C().AREAS, name = (v) => four.find((x) => x.v === v).t, down = lying();
    const pads = `<div class="cp-areas">${four.map((x) => chip('belly', x.v, x.t, a.belly.includes(x.v))).join('')}</div>`;
    return part('Belly check', `<div class="cp-chips">${chip('posture', down ? 'sitting' : 'lying', down ? 'Let her sit up' : 'Ask her to lie back', false)}</div>${down ? pads : ''}`, down ? 'her right and left' : 'over her shirt')
      + (a.looked ? part('What you feel', note(run.c.feel)) : '') + said('When you press', [...a.belly].reverse().map((v) => [name(v), run.c.belly[v]]));
  }
  // A picture of the test, so the result is read off the test as well as said.
  const cassette = (positive) => `<svg class="cp-hcg" viewBox="0 0 150 46" aria-hidden="true"><rect x="1" y="1" width="148" height="44" rx="12" fill="#fff" stroke="currentColor" stroke-opacity=".35"/><rect x="50" y="13" width="58" height="20" rx="4" fill="#f4f1ea" stroke="currentColor" stroke-opacity=".35"/><circle cx="26" cy="23" r="8" fill="#ece7dc" stroke="currentColor" stroke-opacity=".35"/><path d="M66 15v16" stroke="#b03a4c" stroke-width="3"/>${positive ? '<path d="M90 15v16" stroke="#b03a4c" stroke-width="3"/>' : ''}<text x="66" y="42" font-size="8" text-anchor="middle" fill="currentColor">C</text><text x="90" y="42" font-size="8" text-anchor="middle" fill="currentColor">T</text></svg>`;

  const SECTION = {
    privacy: (a) => part('Privacy', `<div class="cp-chips cp-stack">${C().PRIVACY.map((x) => chip('privacy', x.v, x.t, a.privacy.includes(x.v))).join('')}</div>`)
      + said('What happens', [...a.privacy].reverse().map((v) => { const x = C().PRIVACY.find((q) => q.v === v); return [x.t, x.done || run.c.chaperone]; })),
    test: (a) => { const [tell, cup] = C().TESTS, result = C().HCG.find((x) => x.v === run.c.hcg).t;
      return part('Provider', `<div class="cp-chips">${chip('test', tell.v, tell.t, a.test.includes(tell.v))}</div>${a.test.includes(tell.v) ? `<p class="cp-reply">${esc(tell.done)}</p>` : ''}`)
        + part('Pregnancy test', a.test.includes(cup.v) ? `<p class="cp-reply">${esc(cup.done)}</p><div class="cp-result">${cassette(run.c.hcg === 'positive')}<b>Result: ${esc(result)}</b></div>` : '<div class="cp-slot">Drag the pregnancy test from the tray into her hand</div>', a.test.includes(cup.v) ? 'result is simulated' : ''); },
    // Instruction shows a green check for a finished step instead, so it does not repeat "Gloves are on".
    gloves: (a) => (coach() === a.gloves ? '' : part('Gloves', note(a.gloves ? 'Gloves are on.' : 'Your hands are bare.'))),
    ask: (a) => interview(a),
    // While she lies back the belly check comes first, so what she says as each area is pressed is in view.
    look: (a) => (lying() ? SECTION.examine(a) + interview(a) : interview(a) + SECTION.examine(a)),
    talk: (a) => interview(a), // Evaluation only
    examine: (a) => (onBelly() ? bellyCheck(a) : (mine(C().REMOVALS).length ? part('Take off', `<div class="cp-chips">${mine(C().REMOVALS).map((x) => chip('remove', x.id, x.label, a[x.id] === true)).join('')}</div>`) : '')
      + part(a.looked ? 'What you see' : 'Examine', a.looked ? `<p class="cp-note cp-seen">${esc(run.c.look)}</p>` : note(coach() ? care().tap : 'Tap the patient to examine an area.') + areaList())),
    vitals: (a) => part('Vital signs', coach() || a.taken.length ? vitalsList(a.taken) : note('No readings yet.'), 'readings are simulated'),
    // Instruction only, after the right pick: the protocol's summary, using the same wording the review uses.
    protocol: (a) => part('ADTMC protocol', select('protocol', run.protocols, a.protocol, 'ADTMC protocol') + (coach() && a.protocol === run.c.protocol
      ? `<div class="cp-summary">${C().CODES.summary.map((code) => `<p>${esc(pkg.coachText(code, run.c))}</p>`).join('')}</div>` : '')),
    // Instruction reveals this one part at a time (treatment, then how often, then advice) so the screen
    // never shows everything at once. Evaluation shows all three, so it does not teach the order.
    // The treatment slot reads like an empty field until something is given, then shows what was given.
    treat: (a) => {
      const pickedOne = !!a.treatment, needsSig = a.treatment !== 'refer', sigOk = !needsSig || !!a.sig;
      const showSig = !coach() || (pickedOne && needsSig), showAdvice = !coach() || (pickedOne && sigOk);
      // Evaluation lists everything given: a later pick, or holding treatment, does not take it back.
      const shown = a.given.length || a.treatment !== 'refer' ? (a.given.length ? a.given : [a.treatment]).map((v) => C().TREATMENTS.find((t) => t.v === v)?.t).join(', then ') : 'No medicine given';
      const any = pickedOne || a.given.length > 0; // an extra item can be given before the treatment itself
      const slot = `<div class="cp-slot${any ? ' on' : ''}">${any ? esc(shown) : 'Drag a treatment from the tray onto the patient'}</div>`;
      return part('Treatment', `${slot}<p class="cp-or">or</p><div class="cp-chips">${chip('treatment', 'refer', C().TREATMENTS.find((t) => t.v === 'refer').t, a.treatment === 'refer')}</div>`)
        + (showSig ? part(C().COPY.directions || 'How often', select('sig', C().SIGS, a.sig, C().COPY.directions || 'How often') + (C().COPY.directions && a.sig ? `<p class="cp-reply">${esc(C().SIGS.find((x) => x.v === a.sig).t)}</p>` : '')) : '')
        + (showAdvice ? part('Advice to give', `<div class="cp-rows">${rows('relief', mine(C().RELIEF), a.relief, true)}</div>`, coach() && !needsSig ? 'optional: tick any that help' : 'tick each one that helps') : '');
    },
    recheck: (a) => part('Vital signs', recheckList(a), coach() ? 'take them again' : '')
      + part('Ask the patient', `<div class="cp-chips cp-stack">${C().RECHECK_ASKS.map((q) => chip('recheckAsk', q.id, q.label, q.id === 'now' && a.symptoms)).join('')}</div>${run.say ? `<p class="cp-reply">${esc(run.say)}</p>` : ''}`)
      // A task whose source gives no recheck interval has no INTERVALS list, and is not asked for one.
      + (C().INTERVALS ? part('How often to recheck', select('interval', C().INTERVALS, a.interval, 'How often to recheck')
        + (coach() && a.interval && a.interval !== run.c.interval ? `<p class="cp-note cp-taught">${esc(pkg.ERRORS[C().CODES.intervalNote].coach)}</p>` : '')) : ''),
    disposition: (a) => part('Disposition', `<div class="cp-rows">${rows('disposition', C().DISPOSITIONS, a.disposition)}</div>`)
      + (a.disposition === 'rtd' ? part('Review before they leave', select('review', C().REVIEWS, a.review, 'Who reviews this patient with you')) + part('Follow-up: tell the patient', `<div class="cp-rows">${rows('returnIf', C().RETURN_IF, a.returnIf, true)}</div>`) + part('Activity', select('activity', C().ACTIVITY, a.activity, 'Activity')) : ''),
    note: () => entryHtml('SF 600', docFields(), '').replace('data-p="submit"', `data-cp="note"${coach() ? '' : ' hidden'}`),
  };

  const vitalsNote = () => [...run.c.vitalsNote, C().VITALS_NONE];
  // NOTE_EXTRA = a task's own note fields: { id, label, options(c), answer(c, a) }, shown after the vital signs.
  const extraFields = () => (C().NOTE_EXTRA || []).map((x) => ({ ...x, options: x.options(run.c) }));
  const docFields = () => (pkg.noteFields ? pkg.noteFields(run.c, run.a) : [
    { id: 'complaint', label: 'Chief complaint', type: 'select', required: true, options: C().COMPLAINTS },
    { id: 'findings', label: 'Findings', type: 'checks', required: true, options: mine(C().FINDINGS) },
    { id: 'vitals', label: 'First vital signs', type: 'select', required: true, options: vitalsNote() },
    ...extraFields().map((x) => ({ id: x.id, label: x.label, type: 'select', required: true, options: x.options })),
    { id: 'protocol', label: 'ADTMC protocol', type: 'select', required: true, options: C().PROTOCOLS },
    { id: 'treatment', label: 'Treatment', type: 'select', required: true, options: C().TREATMENTS },
    { id: 'disposition', label: 'Disposition', type: 'select', required: true, options: C().DISPOSITIONS },
  ]);
  function restoreNote() {
    Object.entries(run.a.doc).forEach(([k, v]) => panel.querySelectorAll(`[data-f="${k}"]`).forEach((el) => { if (el.type === 'checkbox') el.checked = v.includes(el.value); else el.value = v; }));
  }

  // The task's own screens come first; any it does not bring are the shared ones above. The kit is what they are built from.
  let own = {};
  const section = (id) => (own[id] || SECTION[id])(run.a);
  const kit = { esc, C, coach, at, part, note, chip, rows, select, said, recheckList, base: SECTION, R, left: (id) => pkg.remaining(id, run.c, run.a), get run() { return run; }, get scene() { return scene; } };

  // Evaluation: the action list, or one open action with a way back to the list. No titles of steps, no progress.
  function renderEval() {
    const view = run.view, menu = view === 'menu', key = view;
    const same = panel.querySelector('.cp-body')?.dataset.key === key, at0 = same ? panel.querySelector('.cp-body').scrollTop : 0;
    const actions = [...C().ACTIONS].sort((x, y) => x.label.localeCompare(y.label));
    const body = menu
      ? `<div class="cp-chips cp-stack">${actions.map((x) => `<button type="button" class="cp-chip" data-cp="open" data-view="${x.id}">${esc(x.label)}</button>`).join('')}</div>`
      : `<section data-step="${key}">${section(key)}</section>`;
    panel.innerHTML = `${header('evaluation')}
      <h2>${menu ? 'Choose an action' : esc(C().ACTIONS.find((x) => x.id === view).label)}</h2>
      <div class="cp-body" data-key="${key}">${whereTo()}${body}</div>${run.ok && !run.miss ? `<p class="cp-said-ok">${esc(run.ok)}</p>` : ''}${run.miss ? `<p class="cp-miss">${esc(run.miss)}</p>` : ''}${run.confirming ? '<p class="cp-leave" role="alert">End the encounter and score it? You can’t change it after.<span><button type="button" data-cp="stay">Keep going</button><button type="button" data-cp="go">End encounter</button></span></p>' : ''}${run.leaving ? '<p class="cp-leave" role="alert">End this run? Your progress in it will be lost.<span><button type="button" data-cp="stay">Keep going</button><button type="button" data-cp="leave">End run</button></span></p>' : ''}
      <footer>${menu ? '<span></span><button type="button" class="primary" data-cp="end">End encounter</button>' : '<button type="button" data-cp="menu">Back to actions</button><span></span>'}</footer>`;
    if (at('note')) restoreNote();
    panel.querySelector('.cp-body').scrollTop = at0; if (!same) top();
    panel.querySelector('.cp-now')?.scrollIntoView({ block: 'end' }); // a task's own screen that grows, such as a conversation
    panel.querySelector('.cp-miss, .cp-leave')?.scrollIntoView({ block: 'nearest' });
  }

  // Every pick redraws the panel, which drops the keyboard's place in it. For a learner using the keyboard, put it back on the
  // same control, or on the first one if that control is gone. Mouse and touch are left alone.
  let byKey = false;
  wrap.addEventListener('keydown', () => { byKey = true; }, true);
  wrap.addEventListener('pointerdown', () => { byKey = false; }, true);
  wrap.addEventListener('click', (e) => { if (e.detail === 0) byKey = true; }, true);
  function keepPlace() {
    const el = document.activeElement, d = el.dataset; if (!byKey || !wrap.contains(el)) return () => {};
    const is = (name, v) => `[data-${name}="${CSS.escape(v)}"]`, value = el.matches('input') ? `[value="${CSS.escape(el.value)}"]` : '';
    const same = d.tool ? [is('tool', d.tool)] : d.f ? [is('f', d.f) + value] : d.kind ? [is('kind', d.kind) + (d.v ? is('v', d.v) : value), is('kind', d.kind)] : d.cp ? [is('cp', d.cp) + (d.view ? is('view', d.view) : d.v ? is('v', d.v) : ''), is('cp', d.cp)] : [];
    return () => {
      if (wrap.contains(document.activeElement)) return;
      for (const s of [...same, '.cp-body button, .cp-body select, .cp-body input', 'footer .primary']) { const n = wrap.querySelector(s); if (n && !n.disabled) return n.focus({ preventScroll: true }); }
    };
  }
  function render() { if (run.filling) return; const back = keepPlace(); draw(); reach(); back(); tell(); }

  // Practice what you missed: a finished step's own screen again, read only. What was said, found and chosen stays; buttons and choices not
  // taken go. The screens are drawn the way the test draws them, without coaching, so nothing here hints at a step still to be done.
  function stepRecord(id) {
    const box = document.createElement('div'), say = run.say; run.record = id; if (id === 'recheck') run.say = pkg.nowText?.(run.c, run.a) || run.c.now;
    box.innerHTML = section(id); run.record = ''; run.say = say;
    const text = (el, t) => { const s = document.createElement('p'); s.className = 'cp-reply'; s.textContent = t; el.replaceWith(s); };
    box.querySelectorAll('select').forEach((el) => (el.value ? text(el, el.selectedOptions[0].textContent) : el.remove()));
    box.querySelectorAll('.cp-row, .cp-photo').forEach((el) => (el.classList.contains('on') ? text(el, el.textContent.trim()) : el.remove()));
    const chosen = [...box.querySelectorAll('.cp-chip.on')], spots = chosen.map((el) => el.textContent); // a choice that the replies already name is not listed twice
    chosen.forEach((el, i) => { el.textContent = ''; if (!box.textContent.includes(spots[i])) text(el, spots[i]); });
    box.querySelectorAll('button, .cp-or').forEach((el) => el.remove()); box.querySelectorAll('[aria-live], [role=status]').forEach((el) => { el.removeAttribute('aria-live'); el.removeAttribute('role'); });
    box.querySelectorAll('.cp-part').forEach((el) => { if (el.textContent.trim() === (el.querySelector('.cp-label')?.textContent.trim() || '')) el.remove(); });
    return box.innerHTML;
  }
  function soFar() {
    if (!run.plan) return '';
    const done = flow().slice(0, flow().findIndex((f) => f.id === cur().id)); if (!done.length) return '';
    return `<details class="cp-more cp-sofar"${run.reading ? ' open' : ''}><summary><span>What you know so far</span></summary><div>${done.map((f) => `<h3>${esc(f.title)}</h3>${stepRecord(f.id)}`).join('')}</div></details>`;
  }
  // Each practiced step says why it is here. A title that starts with an abbreviation keeps its capitals.
  const lastTime = () => (run.plan ? `<p class="cp-last"><b>On your test:</b> ${esc(run.plan.steps.find((s) => s.id === cur().id).codes.map((code) => errorTitle(pkg, code).replace(/^[A-Z](?=[a-z ])/, (x) => x.toLowerCase())).join('; '))}</p>` : '');
  function draw() {
    if (!coach()) { renderEval(); return renderScene(); }
    const key = cur().id, moved = panel.querySelector('.cp-body')?.dataset.key !== key; // on phones the whole panel scrolls
    const at0 = moved ? 0 : panel.querySelector('.cp-body').scrollTop; // a new step opens at its top
    const count = steps().length, step = run.step;
    const fix = run.fix ? `<div class="cp-fix"><strong>Incorrect.</strong> ${esc(run.fix.why)}<span>Correct: ${esc(run.fix.right)}</span></div>` : '';
    const last = step === count - 1, ready = coach() ? pkg.stepDone(cur().id, run.c, run.a) : true;
    panel.innerHTML = `${header(run.mode)}
      <ol class="cp-rail" aria-hidden="true">${Array.from({ length: count }, (_, i) => `<li class="${i < step ? 'd' : i === step ? 'c' : ''}"></li>`).join('')}</ol>
      <p class="cp-stepn">${esc(partName())} · Step ${step + 1} of ${count}</p><h2>${esc(cur().title)}</h2>${lastTime()}
      ${coach() && ready ? `<p class="cp-done"><span aria-hidden="true">✓</span> ${esc(doneText(cur().id))}</p>` : ''}
      ${coach() ? howTo(key, ready) : ''}
      <div class="cp-body" data-key="${key}">${whereTo()}${coach() ? why(key, ready) : ''}${soFar()}<section data-step="${key}">${section(key)}</section></div>${fix || (coach() ? stillToDo() : '')}${run.miss ? `<p class="cp-miss">${esc(run.miss)}</p>` : ''}${run.leaving ? '<p class="cp-leave" role="alert">End this run? Your progress in it will be lost.<span><button type="button" data-cp="stay">Keep going</button><button type="button" data-cp="leave">End run</button></span></p>' : ''}
      <footer>${coach() ? `<button type="button" data-cp="prev"${run.step ? '' : ' disabled'}>Previous step</button>` : '<span></span>'}<button type="button" class="primary" data-cp="next"${ready ? '' : ' disabled'}>${last ? 'Finish' : 'Next step'}</button></footer>`;
    if (at('note')) restoreNote();
    panel.querySelector('.cp-body').scrollTop = at0;
    if (moved) top();
    else panel.querySelector('.cp-now')?.scrollIntoView({ block: 'end' });
    panel.querySelector('.cp-fix, .cp-miss, .cp-leave, .cp-taught')?.scrollIntoView({ block: 'nearest' });
    renderScene();
  }

  // The patient, the note's wide layout and the tray: the same in both modes.
  function renderScene() {
    scene.gear(at('vitals') ? run.a.taken : at('recheck') ? run.a.retaken : at('test') && run.a.test?.includes('cup') ? ['cup'] : []);
    scene.treated(run.a.treatment, run.a.given); pkg.paint?.(scene, run.a, run.c, here());
    if (onBelly()) { scene.mark(run.a.belly); scene.curtain(!!run.a.privacy?.includes('curtain')); }
    const writing = at('note'); // the note opens as a wide form over the scene
    const wide = writing || !!C().WIDE?.includes(here()); // WIDE = a task's own screens that need the same room
    panel.classList.remove('res'); panel.classList.toggle('wide', wide); panel.classList.toggle('cols', wide && !!C().WIDE); panel.classList.toggle('more', writing && !!C().NOTE_EXTRA); tray.hidden = wide;
    // A placed vital-sign item is shown as in use (greyed, with a check) and does nothing until the next set of readings.
    tray.innerHTML = C().TOOLS.map((t) => { const on = placed(t.id);
      return `<button type="button" class="cp-tool${held === t.id ? ' held' : ''}${on ? ' placed' : ''}" data-tool="${t.id}"${on ? ` aria-disabled="true" title="${t.id === 'gloves' ? esc((C().COPY.gloves || 'Gloves are on.').slice(0, -1)) : `${esc(t.label)} ${t.self || t.test ? 'already used' : 'is on the patient'}`}"` : ''}>${ICONS[t.id]}<span>${esc(t.label)}</span></button>`; }).join('');
  }

  const logError = (code, detail) => run.log.push({ step: `P${pkg.ERRORS[code].measure.slice(1)}`, code, critical: pkg.ERRORS[code].critical, at: run.step, ...(detail ? { detail } : {}) }); // `at` (screen) is for the recap only; it is not stored

  // Every pick goes through here. Instruction rejects a wrong one and explains; Evaluation accepts it.
  function choose(kind, value, extra) {
    if (!run || run.done) return false;
    if (kind === 'posture') { run.fix = null; run.miss = ''; run.ok = ''; lie(value === 'lying'); render(); const top = panel.querySelector('.cp-top'); if (top) top.scrollIntoView({ block: 'start' }); else panel.querySelector('.cp-body').scrollTop = 0; return true; } // never judged or recorded
    const a = run.a, stop = pkg.blocked?.(kind, value, run.c, a, extra);
    run.fix = null; run.miss = ''; run.ok = '';
    if (stop) { run.miss = stop; render(); return true; } // cannot be done yet, or any more: said plainly, never recorded
    const wrong = pkg.judge(kind, value, run.c, a, extra);
    if (wrong) {
      // Wrong asks, removals and items are only ever noted. In Instruction every rejected pick is listed afterwards.
      if (coach() || (!pkg.ERRORS[wrong.code].critical && !wrong.graded)) logError(wrong.code); // graded = the end grading reports it
      if (coach()) { run.fix = wrong; render(); return false; }
    }
    const inList = (list, v) => { if (!list.includes(v)) list.push(v); };
    if (kind === 'ask') { inList(a.asked, value); run.askedAt[value] = here(); } // the reply shows under this screen's questions
    if (kind === 'recheckAsk') { const q = C().RECHECK_ASKS.find((x) => x.id === value); run.say = q.answer || pkg.nowText?.(run.c, a) || run.c.now; if (!q.wrong) a.symptoms = true; }
    if (kind === 'remove' && !wrong) { a[value] = true; scene.remove(value); if (value === run.c.expose.at(-1)) R.flyTo('site'); }
    if (kind === 'tool' && !wrong) useTool(value);
    // An item the task marks `extra` (TREATMENTS) is kept as given; it never becomes the treatment decision.
    const extraItem = kind === 'treatment' && !!C().TREATMENTS.find((t) => t.v === value).extra;
    if (['protocol', 'sig', 'interval', 'activity', 'disposition', 'review', 'treatment'].includes(kind) && !extraItem) a[kind] = value;
    if (kind === 'treatment' && value !== 'refer') inList(a.given, value);
    if (['relief', 'returnIf', ...(C().LISTS || [])].includes(kind)) a[kind] = extra ? [...new Set([...a[kind], value])] : a[kind].filter((v) => v !== value);
    a.vitals = C().VITAL_TOOLS.every((t) => a.taken.includes(t));
    a.rechecked = a.symptoms && C().VITAL_TOOLS.every((t) => a.retaken.includes(t));
    pkg.record?.(kind, value, a, run.c, extra); // a task's own kinds of pick
    pkg.settle?.(a, run.c); // a task's own facts that follow from these answers
    mark(); render(); return true;
  }

  // She lies back for the belly check only, and sits up again when the learner leaves it. The camera goes with her.
  function lie(down) { if (onBelly() && scene && scene.lying !== down) { scene.posture(down ? 'lying' : 'sitting'); R.flyTo(down ? 'site' : 'full'); } }

  // Stamps each milestone (pkg.milestones) with a running count the first time it is reached, for the order rules.
  function mark() {
    const o = run.a.order;
    Object.entries(pkg.milestones(run.a, run.c)).forEach(([k, done]) => { if (done && !o[k]) o[k] = ++run.seq; });
  }

  // Evaluation: an item used outside the screen where it counts records nothing. That is the computer's limit, not a
  // clinical error, so it is said plainly and never noted.
  const nothingYet = (what) => { run.miss = `Nothing recorded. Choose ${what} first.`; render(); return true; };

  // A vital-sign item already on the patient for this set of readings stays where it was put: it cannot be placed
  // again or moved to another arm or hand. The baseline (Take vital signs) and the recheck (Recheck) are separate sets.
  const readings = () => (at('vitals') ? run.a.taken : at('recheck') ? run.a.retaken : null);
  // Gloves, once on, stay on for the whole encounter and show as used on every screen.
  const placed = (id) => (id === 'gloves' ? run.a.gloves : C().TOOLS.find((x) => x.id === id)?.test ? run.a.test.includes(id) : !!C().TOOLS.find((x) => x.id === id)?.vital && !!readings()?.includes(id));

  function useTool(id) {
    const a = run.a, t = C().TOOLS.find((x) => x.id === id);
    // Evaluation has no gloves screen, so say plainly that they went on (a fact, not a hint).
    if (id === 'gloves') { a.gloves = true; run.say = ''; if (!coach()) run.ok = C().COPY.gloves || 'Gloves are on.'; }
    if (t.vital) { const list = readings(); if (list && !list.includes(id)) list.push(id); } // the reading shows in the panel's list
  }

  // A near miss counts: the closest part of the patient within 48 px of the release point, nearest ring first.
  // It only forgives the aim. A wrong body part or wrong item is still judged as wrong.
  function nearest(sx, sy, rings = [0, 16, 32, 48], want = () => true) {
    for (const r of rings) for (let k = 0; k < (r ? 12 : 1); k++) {
      const hit = scene.pick(sx + r * Math.cos((k * Math.PI) / 6), sy + r * Math.sin((k * Math.PI) / 6)); if (hit && want(hit)) return hit;
    }
    return null;
  }
  // Where a released item landed. An item with a `margin` (config TOOLS) also counts on its own part when released that
  // close beside it. A release on the area being treated stays there, except on her belly, which her hands rest against.
  function landed(t, sx, sy) {
    const hit = nearest(sx, sy);
    if (!t.margin || !hit || (hit.part === run.c.site && !onBelly()) || t.parts.includes(hit.part)) return hit;
    return nearest(sx, sy, [t.margin / 2, t.margin], (h) => t.parts.includes(h.part)) || hit;
  }

  // Gloves go on your own hands, so picking them in the tray puts them on; nothing is placed on the patient.
  // The watch works the same way: tapping it counts the breaths. Neither needs dragging onto the patient.
  function selectTool(id) {
    const t = C().TOOLS.find((x) => x.id === id);
    if (placed(id)) return;
    if (t.self) { held = null; return notNow(t) || choose('tool', id); }
    held = id; run.keyed = false; render();
  }

  // Vital-sign items count only at Take vital signs and Recheck, as treatment counts only at Treat. At any other step
  // either is just a wrong item: noted, never NO-GO. Returns true when the item was turned away.
  function notNow(t) {
    if (!t.vital || readings()) return false;
    if (!coach()) return nothingYet('Take vital signs or Recheck the patient');
    logError(C().CODES.wrongTool); run.fix = coach() ? { why: 'Not yet.', right: 'Vital signs are taken at the Take vital signs step and again at Recheck.' } : null; render(); return true;
  }

  // An item released over the patient. Medicines and the compress also record the treatment given.
  function drop(id, sx, sy) {
    if (run.done || placed(id)) return;
    const t = C().TOOLS.find((x) => x.id === id), hit = landed(t, sx, sy);
    run.miss = hit ? '' : `${t.label}: that missed the patient. Put it on the patient.`;
    if (hit) place(t, hit); else render();
  }
  function place(t, hit) {
    const id = t.id, c = run.c, parts = pkg.partsOf(t, c);
    if (t.site && hit.part === c.site && c.expose.includes(hit.item)) { if (coach()) run.fix = care().covered; else run.miss = care().covered.why; run.say = ''; render(); return; }
    if (notNow(t)) return;
    if (t.test) { // the pregnancy test counts only on its own screen
      if (!at('test')) {
        if (!coach()) return void nothingYet('Run a pregnancy test');
        logError(C().CODES.wrongTool); run.fix = { why: 'Not yet.', right: 'The pregnancy test has its own step.' }; return render();
      }
      if (parts.includes(hit.part)) { if (hit.side) scene.setSide(id, hit.side); return choose('test', id, true); }
    }
    if (!t.treat) { if (hit.side) scene.setSide(id, hit.side); return choose('tool', id, hit.part); }
    const kind = t.at ? t.at[here()] : at('treat') ? 'treatment' : ''; // where this item counts, and what kind of pick it is there
    if (!kind) {
      if (!coach()) return void nothingYet(t.at ? C().ACTIONS.filter((x) => t.at[x.id]).map((x) => x.label).join(' or ') : 'Give treatment');
      logError(C().CODES.wrongTool); run.fix = coach() ? { why: t.at ? 'This item is not used at this step.' : 'This is not the time to treat.', right: t.at ? `It is used at: ${flow().filter((f) => t.at[f.id]).map((f) => f.title).join('; ') || 'no step for this patient'}.` : 'Treatment is given at the Treat step.' } : null; return render();
    }
    if (t.at && onBelly() && parts.includes(c.site) && !lying()) { run.miss = C().COPY.lieFirst || LIE_FIRST; return render(); }
    if (kind === 'treatment' && hit.side && !run.a.given.includes(id)) scene.setSide(id, hit.side); // an IV stays in the arm it was started in
    if (parts.includes(hit.part)) { if (choose(kind, id, kind === 'treatment' ? undefined : true) && !coach()) render(); } else choose('tool', id, hit.part);
  }

  // Without a pointer: an item picked up with the keyboard asks where it goes. Every place in this task is offered, so choosing
  // one is judged exactly like letting go of the item there. Clothing or a dressing still covers what is under it.
  function places() {
    const list = new Map(); C().TOOLS.forEach((t) => (pkg.partsOf(t, run.c) || []).forEach((p) => list.has(p) || list.set(p, t.site ? run.c.siteName : t.where)));
    // The held item's own word for its first place: IV fluids go in "the arm", the cuff on "the upper arm". The order never changes.
    const t = C().TOOLS.find((x) => x.id === held), own = t && !t.site && t.where && pkg.partsOf(t, run.c)?.[0]; if (own) list.set(own, t.where);
    return [...list];
  }
  const whereTo = () => (held && run.keyed ? part(`Where does the ${toolName(held).toLowerCase().replace(/^bp/, 'BP')} go?`, `<div class="cp-chips">${places().map(([p, name]) => `<button type="button" class="cp-chip" data-cp="place" data-v="${p}">${esc(name[0].toUpperCase() + name.slice(1))}</button>`).join('')}</div>`, 'Esc puts it back') : '');
  // The same for looking closely, for anyone who cannot tap the model: every place in this task again, and a choice does what a tap there does.
  const areaList = () => `<div class="cp-chips cp-look">${run.areas ? places().map(([p, name]) => `<button type="button" class="cp-chip" data-cp="look" data-v="${p}">${esc(name[0].toUpperCase() + name.slice(1))}</button>`).join('') : '<button type="button" class="cp-chip" data-cp="areas">Choose an area from a list</button>'}</div>`;
  function lookAt(p) {
    const on = p === run.c.site && run.c.expose.find((x) => !run.a[x]), tap = C().TAPS?.[p], cover = C().TAP_REMOVES?.[p];
    if (on) return void choose('remove', on);
    if (tap) return void choose(...tap, true);
    if (p === run.c.site) return lookClosely();
    if (cover && !run.a[cover]) return void choose('remove', cover);
    run.fix = null; run.miss = 'Nothing to do there right now.'; render();
  }
  function pickUp(id) { if (placed(id)) return; selectTool(id); run.keyed = held === id; if (run.keyed) { render(); panel.querySelector('[data-cp="place"]').focus(); } }
  function putBack() { const id = held; held = null; render(); tray.querySelector(`[data-tool="${id}"]`)?.focus(); }
  function placeOn(p) { const t = C().TOOLS.find((x) => x.id === held); held = null; place(t, { part: p, side: 'l', item: p === run.c.site ? run.c.expose.find((x) => !run.a[x]) : undefined }); tray.querySelector(`[data-tool="${t.id}"]`)?.focus(); }

  // An item used on the belly during the exam (TOOLS[].at) needs the patient lying back, like the hands do: said wherever it is let go, since a seated patient's hands cover the belly.
  const LIE_FIRST = 'Ask her to lie back first.', TAP_AREA = 'Tap one of the four areas of her belly.';
  const uncovered = () => run.c.expose.every((x) => run.a[x]);
  // The camera for a screen: up close for the ones a task names (CONTENT.CLOSE), and for the exam once nothing covers the area.
  const view = () => (C().CLOSE ? C().CLOSE.includes(here()) : (at('look') || at('examine')) && uncovered() && !onBelly()) ? 'site' : 'full';
  function tapPatient(sx, sy) {
    if (!run || run.done) return;
    if (held) { const id = held; held = null; drop(id, sx, sy); render(); return; }
    const hit = scene.pick(sx, sy); if (!hit) return;
    const examining = at('look') || at('examine');
    if (onBelly()) { // a tap that is not on her belly, or before she lies back, is said plainly and never recorded
      if (!examining) return;
      if (!scene.lying) { run.miss = C().COPY.lieFirst || LIE_FIRST; return render(); }
      if (hit.area) return void pressBelly(hit.area);
      run.miss = C().COPY.tapArea || TAP_AREA; return render();
    }
    if (hit.item) return void (examining && choose('remove', hit.item));
    if (!examining) return;
    const tap = C().TAPS?.[hit.part]; if (tap) return void choose(...tap, true);
    if (hit.part === run.c.site && uncovered()) return lookClosely();
    const cover = C().TAP_REMOVES?.[hit.part]; if (cover) choose('remove', cover);
  }

  function lookClosely() { run.a.looked = true; run.fix = null; run.say = ''; mark(); R.flyTo('site'); render(); }
  function pressBelly(area) { scene.press(area, run.a.gloves); choose('belly', area, true); }

  function commitNote() {
    run.a.doc = collectEntry(panel, docFields());
    if (!coach()) return;
    const errs = pkg.stageErrors(pkg.STEPS.length - 1, run.c, run.a);
    run.a.noteOk = !errs.length;
    errs.forEach((e) => logError(e.code, e.detail));
    const c = run.c, name = (list, v) => list.find((o) => o.v === v)?.t || 'as done';
    run.fix = errs.length ? { why: errs[0].code === C().CODES.docMissing ? 'Some fields are empty.' : `These do not match the visit: ${errs[0].detail}.`,
      right: pkg.noteRight ? pkg.noteRight(c, run.a) : `${name(C().COMPLAINTS, c.noteComplaint)}; ${name(vitalsNote(), pkg.vitalsEntry(run.a))}; ${extraFields().map((x) => `${name(x.options, x.answer(c, run.a))}; `).join('')}${pkg.revealed(c, run.a).map((f) => name(C().FINDINGS, f)).join(', ')}; ${c.protocol}; ${name(C().TREATMENTS, c.treatment)}; ${name(C().DISPOSITIONS, c.disposition)}.` } : null;
    render();
  }

  // Instruction only.
  function next() {
    run.fix = null; held = null;
    if (!pkg.stepDone(cur().id, run.c, run.a)) return;
    if (run.step === steps().length - 1) return run.plan ? finishMissed() : finish();
    run.step++; run.areas = false; run.say = ''; run.movedAt = performance.now(); lie(false); if (run.plan) fill();
    R.flyTo(view()); render();
  }

  // Evaluation: open an action's screen, or go back to the list.
  function openView(id) {
    run.view = id; run.areas = false; run.say = ''; run.miss = ''; run.ok = ''; held = null; lie(false);
    R.flyTo(view()); render();
    panel.querySelector('.cp-body button, .cp-body select, .cp-body input')?.focus();
  }

  function finish() {
    run.done = true;
    if (!coach()) pkg.allErrors(run.c, run.a).forEach((e) => run.log.push(e)); // Evaluation grades the whole encounter at the end
    const errorLog = run.log.map(({ step, code, critical }) => ({ step, code, critical }));
    const evalRun = !coach(), v = measureVerdicts(pkg.MEASURES, errorLog, pkg.ERRORS), go = evalRun && runGo(v), time = elapsed();
    store.append('run.completed', { ict: pkg.id, mode: run.mode, go, time, errors: errorLog.length, overrides: 0, errorLog, measures: Object.fromEntries(v.map((m) => [m.id, m.verdict])), info: { case: run.c.id }, ...(evalRun ? { guidePausedSec: pausedRec(guideClock.total) } : {}) });
    // D22: one Evaluation GO checks off the ICT (no knowledge quiz).
    if (go) store.append('ict.completed', { ict: pkg.id, version: pkg.version });
    const missed = mistakes();
    // Evaluation keeps what failed a measure apart from what was only noted, so a GO never sits next to an unexplained miss.
    const failedList = missed.filter((e) => e.critical), notedList = missed.filter((e) => !e.critical);
    // Evaluation: what they did, in their order, beside the order the task calls for. Nothing here is graded or stored.
    const mineOrder = evalRun ? orderReview(C().ORDER, run.a.order, missed, C().ORDER_CODES) : [];
    const orderHtml = evalRun ? `${mineOrder.length ? `<ol class="cp-order">${mineOrder.map((x) => `<li class="${x.broke ? 'bad' : ''}">${esc(x.label)} <small>step ${x.step}${x.broke ? ', out of order' : ''}</small></li>`).join('')}</ol>` : '<p>No actions were recorded.</p>'}<p class="cp-correct"><b>Correct order.</b> ${esc(care().order)}</p><p class="small muted">Step numbers are the TE&amp;O performance steps: ${pkg.STEPS.map((s, i) => `${i + 1} ${esc(s.title)}`).join(', ')}.</p>` : '';
    tray.hidden = true; algoBtn.hidden = true; panel.classList.remove('wide', 'cols');
    if (evalRun) return showResult({ v, go, failedList, notedList, orderHtml });
    recap('', '<button type="button" data-cp="exit">Done</button><button type="button" class="primary" data-cp="again">Go again</button>');
  }
  // Practice what you missed: a practice record, with the steps done and the test they came from. No run and no GO or NO-GO is stored.
  function finishMissed() {
    run.done = true; store.append('practice.completed', { ict: pkg.id, steps: steps().map((f) => f.id), run: run.plan.run });
    tray.hidden = true; algoBtn.hidden = true; panel.classList.remove('wide', 'cols');
    recap(`<p class="cp-how">You practiced what you missed. Now test again, from start to finish.</p>`,
      '<button type="button" class="primary" data-cp="test">Test again</button><button type="button" data-cp="again">Practice again</button><button type="button" class="cp-quiet" data-cp="exit">Done</button>');
  }
  // Each mistake once, in the order it was first made.
  function mistakes() { const seen = new Set(); return run.log.filter((e) => !seen.has(e.code + (e.detail || '')) && seen.add(e.code + (e.detail || ''))); }
  // The end of a coached run: the steps that were done, and which needed a second try.
  function recap(lead, buttons) {
    const missed = mistakes();
    const items = (list) => `<ul>${list.map((e) => `<li><b>${esc(errorTitle(pkg, e.code))}</b>${e.detail ? ` (${esc(e.detail)})` : ''}<br><span class="small">${esc(pkg.coachText(e.code, run.c))}</span></li>`).join('')}</ul>`;
    panel.innerHTML = `${header('')}
      <div class="cp-body"><p class="cp-stepn">${esc(run.c.label)}</p><h2 tabindex="-1">Practice complete</h2>${lead}
      <ol class="cp-recap">${steps().map((f, i) => { const again = run.log.some((e) => e.at === i); return `<li class="${again ? 'again' : ''}"><span aria-hidden="true">${again ? '!' : '✓'}</span> ${esc(f.title)}${again ? ' <small>second try</small>' : ''}</li>`; }).join('')}</ol>
      <h3>What needed a second try</h3>${missed.length ? items(missed) : '<p>Nothing. Clean run.</p>'}
      <p class="small muted">VITAL supplements hands-on training. This is not a hands-on validation.</p></div>
      <footer${run.plan ? ' class="cp-end"' : ''}>${buttons}</footer>`;
    top(); reach(); panel.querySelector('h2').focus({ preventScroll: true });
  }

  // Evaluation results: what to fix comes first; everything else is one press away. Nothing is graded here.
  function showResult({ v, go, failedList, notedList, orderHtml }) {
    const right = v.filter((m) => m.verdict === 'GO'), wrong = v.filter((m) => m.verdict !== 'GO'), say = (n) => `${n} measure${n === 1 ? '' : 's'}`;
    const ico = (ok) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ok ? 'M2.5 8.5l3.7 3.7 7.3-8' : 'M3.5 3.5l9 9M12.5 3.5l-9 9'}"/></svg>`;
    const fixes = (list) => list.map((e) => `<li><b>${esc(errorTitle(pkg, e.code))}</b>${e.detail ? ` (${esc(e.detail)})` : ''}<p>${esc(pkg.coachText(e.code, run.c))}</p></li>`).join('');
    const more = (cls, title, body, open) => (body ? `<details class="cp-more ${cls}"${open ? ' open' : ''}><summary><span>${title}</span></summary><div>${body}</div></details>` : '');
    const titles = (list) => (list.length ? `<ul class="casemeasures">${list.map((m) => `<li>${esc(m.title)}</li>`).join('')}</ul>` : '');
    panel.classList.add('res');
    panel.innerHTML = `<div class="cp-body"><p class="cp-verdict"><b class="${go ? 'ok' : 'bad'}">${ico(go)}${go ? 'Practice GO' : 'Practice NO-GO'}</b> ${esc(run.c.label)}</p>
      <h2 tabindex="-1">${resultHead(v, failedList.length).map(esc).join('<br>')}</h2>
      ${failedList.length ? `<ol class="cp-fixes">${fixes(failedList)}</ol>` : ''}
      ${more('bad', `${ico(false)}${say(wrong.length)} you missed`, titles(wrong))}${more('ok', `${ico(true)}${say(right.length)} you got right`, titles(right))}${more('', `Noted, does not change your ${go ? 'GO' : 'NO-GO'}`, notedList.length ? `<ul class="cp-noted">${fixes(notedList)}</ul>` : '', go)}${more('', 'Every step, in order', orderHtml)}
      <p class="small muted cp-foot"><span id="cpPaused">${esc(pausedText(guideClock.total, mmss))}</span> VITAL supplements hands-on training. This is not a hands-on validation.</p></div>
      <footer>${go ? '<button type="button" class="primary" data-cp="exit">Done</button><button type="button" data-cp="again">Test again</button>' : `<button type="button" class="primary" data-cp="${plan() ? 'missed">Practice what you missed' : 'coach">Practice again'}</button><button type="button" data-cp="again">Test again</button><button type="button" class="cp-quiet" data-cp="exit">Done</button>`}</footer>`;
    top(); panel.querySelector('h2').focus({ preventScroll: true });
  }

  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cp]'); if (!b || !pkg) return;
    const act = b.dataset.cp;
    if (!run) { // welcome screen
      if (act === 'exit') bus.emit('runner:exit'); else if (act === 'begin') { if (b.dataset.mode === 'missed') start('instructional', offered.case, offered); else start(b.dataset.mode, panel.querySelector('#cpCase')?.value); } else if (act === 'retry') getPatient(b.dataset.mode);
      return;
    }
    if (act === 'guide') return openGuide();
    if (act === 'algo' && !run.done) return algo.open({ pages: book().pages, from: book().source, protocol: C().REFERENCE ? '' : run.a.protocol, words: C().REFERENCE });
    if (act === 'leave' || (act === 'exit' && run.done)) return bus.emit('runner:exit');
    if (act === 'exit' || act === 'stay') { run.leaving = act === 'exit'; run.confirming = false; render(); if (run.leaving) panel.querySelector('[data-cp="stay"]').focus(); return; }
    if (act === 'coach' && run.done) { newRoom(); return welcome('instructional'); }
    if (act === 'test' && run.done) { newRoom(); return welcome('evaluation'); }
    if (act === 'missed' || (act === 'again' && run.plan)) { const m = plan(); newRoom(); return m ? welcomeMissed(m) : welcome('instructional'); } // no plan: a newer test arrived from another device
    if (act === 'again') { newRoom(); return run.mode === 'evaluation' ? start('evaluation') : welcome('instructional'); }
    if (run.done) return;
    run.miss = ''; run.ok = '';
    if (act === 'next' && performance.now() - run.movedAt < NEXT_GUARD_MS) return; // a double-click lands on the next step's Next
    if (act === 'next' && coach()) return next();
    if (act === 'open' && !coach()) return openView(b.dataset.view);
    if (act === 'menu' && !coach()) return openView('menu');
    // Ending the encounter is final, so it asks first. It never says what is missing.
    if (act === 'end' && !coach()) { run.confirming = true; run.leaving = false; render(); return panel.querySelector('[data-cp="stay"]').focus(); }
    if (act === 'go' && !coach()) { run.confirming = false; return finish(); }
    if (act === 'prev' && coach()) { run.step--; run.fix = null; lie(false); R.flyTo(C().CLOSE ? view() : 'full'); return render(); }
    if (act === 'note') return commitNote();
    if (act === 'place') return held && placeOn(b.dataset.v);
    if (act === 'areas') { run.areas = true; render(); return panel.querySelector('[data-cp="look"]').focus(); }
    if (act === 'look') return lookAt(b.dataset.v);
    if (act === 'pick' && b.dataset.kind === 'belly') return pressBelly(b.dataset.v);
    // Kinds kept as a list (LISTS) are only ever added to here; an off-topic ask is worded for the screen it was asked on.
    if (act === 'pick') choose(b.dataset.kind, b.dataset.v, b.dataset.kind === 'ask' ? here() : C().LISTS?.includes(b.dataset.kind) || undefined);
  });
  // "What you know so far" stays open or shut while the panel redraws after each pick.
  panel.addEventListener('toggle', (e) => { if (run && e.target.matches('.cp-sofar')) run.reading = e.target.open; }, true);
  panel.addEventListener('change', (e) => {
    if (!run || run.done) return;
    const el = e.target;
    if (el.dataset.f) { run.a.doc = collectEntry(panel, docFields()); run.a.noteOk = false; mark(); return; }
    if (!el.dataset.kind) return;
    const ok = choose(el.dataset.kind, el.value, el.type === 'checkbox' ? el.checked : undefined);
    if (!ok) render(); // rejected: put the control back
  });

  // Arrow keys on a closed list pick each entry they pass, and every pick here is judged. So the arrows open the list, and Enter picks.
  panel.addEventListener('keydown', (e) => { const s = e.target; if (['ArrowDown', 'ArrowUp'].includes(e.key) && !e.altKey && s.matches('select[data-kind]') && s.showPicker) { e.preventDefault(); s.showPicker(); } });
  // The same for a list of options where one is picked: there the arrows only move from option to option, and Space or Enter picks.
  panel.addEventListener('keydown', (e) => {
    const at = e.target, by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!at.matches('input[type=radio][data-kind]')) return;
    if (e.key === 'Enter') { e.preventDefault(); at.click(); return; }
    if (!by) return; e.preventDefault(); const all = [...panel.querySelectorAll(`input[type=radio][name="${at.name}"]`)]; all[(all.indexOf(at) + by + all.length) % all.length].focus();
  });

  // Tray: drag an item onto the patient, or tap it and then tap the patient. With a keyboard, pick it up and choose where it goes.
  tray.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('[data-tool]'); if (!t || !run || run.done) return;
    e.preventDefault(); if (placed(t.dataset.tool)) return;
    drag = { id: t.dataset.tool, x: e.clientX, y: e.clientY, moved: false };
    ghost.innerHTML = ICONS[drag.id];
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved) { ghost.hidden = false; ghost.style.transform = `translate(${e.clientX - 24}px, ${e.clientY - 24}px)`; }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null; ghost.hidden = true;
    if (!pkg || !run || run.done) return;
    if (!d.moved) { if (held !== d.id) return selectTool(d.id); held = null; return render(); }
    held = null;
    if (document.elementFromPoint(e.clientX, e.clientY)?.id === 'gl') drop(d.id, e.clientX, e.clientY);
  });
  window.addEventListener('resize', () => { if (scene) R.reaim(); }); // the phone or tablet was turned: the view for the new shape (render.js has resized the canvas first)
  window.addEventListener('pointercancel', () => { drag = null; ghost.hidden = true; }); // the phone took the touch away (a call, a system gesture): the item goes back to the tray
  tray.addEventListener('keydown', (e) => { const t = e.target.closest('[data-tool]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickUp(t.dataset.tool); } });
  tray.addEventListener('click', (e) => { const t = e.target.closest('[data-tool]'); if (t && e.detail === 0 && run && !run.done) pickUp(t.dataset.tool); }); // a screen reader's press: no pointer, no key
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && run && !run.done && held && run.keyed) { e.preventDefault(); e.stopPropagation(); putBack(); } });
  // A tap on the model (not a drag to orbit).
  let down = null;
  $('#gl').addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  $('#gl').addEventListener('pointerup', (e) => { if (pkg && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) tapPatient(e.clientX, e.clientY); down = null; });

  return { open, close, get active() { return !!pkg; }, get pkg() { return pkg; }, get run() { return run; }, get scene() { return scene; } };
}
