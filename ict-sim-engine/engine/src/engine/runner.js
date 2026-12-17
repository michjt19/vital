// runner.js — the ICT runtime. One deterministic engine; packages supply data, scene, gestures and models.
// State is mutated ONLY here and in package STEPS[].apply / regressState / tick / gesture handlers.
import { $, $$, esc, clamp, TAU, mmss, mulberry32, shuffle, fmtDate } from './util.js';
import { disposeTree } from './render.js';
import { toolImg } from './thumbs.js';
import { kindOf, taskNumberLabel, shownStatus } from './registry.js';
import { controlsHtml, createPauseClock, pausedRec, pausedText } from './guide.js';
import { overLimit, measureVerdicts, runGo, stepTitle, errorTitle, evalRunLabel, MEASURE_GO, MEASURE_NA } from './scoring.js';

// Step model (all optional; a package that uses none of them runs exactly as a linear STEPS list):
//   pkg.plan(S) → step ids for this run (branches: e.g. the chosen IO site). Recomputed after every completion.
//   step.group  → consecutive plan steps with the same group are active together, in any order (open-order items).
//                 The group ends when every member is done, when a member with `closes: true` is done, or when the
//                 learner performs the next step's action (skip-forward, below).
//   step.optional → may be left undone with no error. step.skipCode → may be left undone; leaving it logs that error.
//                 Any other member (or a single step without skipCode/optional) must be done before moving on.
//   Skip-forward: when every remaining item is optional/skippable and the learner uses a tool, action or handle of the
//                 NEXT plan step, the unfinished items are closed (their skipCode logged) and the input goes to that step.
//                 In coaching (instructional) mode a critical skipCode blocks instead (coach shown, retry allowed).
//   step.actions  → [{ id, label }] (or fn(S) → list): buttons on the step card; validator st.onAction(id, S, T, A).
//   pkg.freeActions(S) → [{ id, label }] buttons always shown (e.g. "Speak to the casualty"); handled by pkg.assess.
//   pkg.assess(api, input) → reveal-on-assessment finding { id, text, marks? } or null (D11). Consulted before step
//                 validators. `marks` completes that step if it is active. Findings are kept on S.findings and shown.
//   step.timerStart / step.timerStop → id of a scored task timer in pkg.TIMERS (D17 L4: never displayed during the run).
// Result types a validator may return (closed set): {ok,set,misses}|{progress,set,msg}|{error,detail}|{panel,set}|
//   {regress}|{coach,neutral}|null. `misses: [{ code, step?, detail? }]` logs errors and still completes the step;
//   in coaching mode a critical miss blocks completion instead (coach shown, retry allowed).
// Evaluation scoring (D17 L2): with MODES.evaluation.continueAfterCritical a critical error fixes the result as NO-GO and
// the run continues to the end; per-measure verdicts come from scoring.js. Without it (Additional skills) a critical
// error ends the run immediately, as before.
export function createRunner({ R, store, bus }) {
  let pkg = null, scene = null, S = null, quiz = null, practicedFor = null;
  // Practice lane (design 2026-12-12 §3): { session, title, pos, n } while this package runs as one task of a lane; else null.
  let laneCtx = null;
  const sIdx = (id) => pkg.STEPS.findIndex((s) => s.id === id);
  const byId = (id) => pkg.STEPS[sIdx(id)];
  // Tolerances are copied per run (S.tol): instructor overrides change only the current run, never the package (VITAL-02).
  const M = () => pkg.MODES[S.mode], T = () => S.tol, step = () => pkg.STEPS[S.stepIdx];
  const prog = () => store.progress(pkg.id);
  const runLog = [];
  const log = (type, data = {}) => runLog.push({ t: S ? +S.simTime.toFixed(2) : 0, step: S && !S.finished ? step()?.id : null, type, ...data });
  const continues = () => !!(S && S.mode === 'evaluation' && M().continueAfterCritical);
  const planIds = () => (pkg.plan ? pkg.plan(S) : pkg.STEPS.map((s) => s.id));
  const actionsOf = (st) => (typeof st?.actions === 'function' ? st.actions(S) : st?.actions) || [];
  const handlesOf = (st) => { if (!st?.handle) return []; const h = Array.isArray(st.handle) ? st.handle : [st.handle]; return h.filter((n) => !st.handleEnabled || st.handleEnabled(S, n)); };

  // API surface handed to package code
  const api = {
    get S() { return S; }, get M() { return M(); }, get T() { return T(); }, get A() { return pkg.A; }, get step() { return step(); },
    get scene() { return scene; }, R, log, feedback: (k, t) => feedback(k, t), error: (code, detail) => registerError(code, step(), detail),
    timerStart: (id) => timerStart(id), timerStop: (id) => timerStop(id), finding: (f) => addFinding(f),
  };

  // ---------- open / close ----------
  let preferMode = null;
  // Run token: every deferred screen change is bound to the run that scheduled it. close()/open()/startSim() bump it,
  // so a NO-GO or debrief timer from an abandoned run can never fire into a new run (or into a closed runner).
  let runTok = 0;
  const later = (fn, ms) => { const tok = runTok; setTimeout(() => { if (tok === runTok && pkg && S) fn(); }, ms); };
  function open(p, opts = {}) {
    close(true); runTok++; preferMode = opts.mode || null; laneCtx = opts.lane || null;
    pkg = p; S = null; quiz = null; practicedFor = null; runLog.length = 0;
    scene = pkg.createScene(R, api); R.setPresets(scene.presets); R.flyTo('full', null, true);
    R.controls.autoRotate = true; R.controls.autoRotateSpeed = 0.45; R.setActive(true);
    document.body.classList.add('in-ict');
    store.append('ict.opened', { ict: pkg.id });
    renderIntro(); show('s-intro');
  }
  function close(silent) {
    runTok++; $('#banner').hidden = true; if (!pkg) return;
    if (S && S.running && !silent) store.append('run.abandoned', { ict: pkg.id, mode: S.mode, time: S.simTime, step: step()?.id });
    stopAudio(); scene?.dispose?.(); if (scene?.root) { R.scene.remove(scene.root); disposeTree(scene.root); }
    closeGuide(false);
    scene = null; pkg = null; S = null; laneCtx = null; R.setActive(false); R.setViewShift(0); document.body.classList.remove('in-ict'); show('none');
    toggleDebug(false);
  }
  const SCREENS = ['s-intro', 's-debrief', 's-quiz', 's-results', 's-remed', 's-done'];
  const SIM_UI = ['#hud', '#tray', '#inst', '#zones', '#prog'];
  function show(id) {
    SCREENS.forEach((s) => ($('#' + s).hidden = s !== id));
    SIM_UI.forEach((q) => ($(q).hidden = id !== null));
    $('#gl').hidden = id === 'none'; $('#ov').hidden = id === 'none';
    if (id !== null) { $('#panel').hidden = true; $('#holdUI').hidden = true; stopAudio(); }
    R.controls.autoRotate = id === 's-intro';
    if (pkg) R.setActive(id === null || id === 's-intro'); // full-screen screens cover the 3D: pause GPU work
    if (id && id !== 'none') { const el = $('#' + id); el.scrollTop = 0; const h = el.querySelector('h1,h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
    requestAnimationFrame(updateShift);
  }
  function updateShift() {
    if (!pkg) return; const h = window.innerHeight;
    if (!$('#hud').hidden) { const card = !$('#panel').hidden ? $('#panel') : $('#inst'); R.setViewShift(Math.max(0, (h - card.getBoundingClientRect().top - 56) / 2) * 0.85); }
    else if (!$('#s-intro').hidden && window.innerWidth <= 760) R.setViewShift(h * 0.3); else R.setViewShift(0);
  }
  window.addEventListener('resize', () => requestAnimationFrame(updateShift));
  let toastTimer = 0;
  let lastAct = { x: 0, y: 0, t: -1e9 };
  window.addEventListener('pointerup', (e) => { lastAct = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  function feedback(kind, text) { if (!text) return; const t = $('#toast'); t.className = 'toast ' + kind; t.textContent = text; t.hidden = false;
    const near = performance.now() - lastAct.t < 1500 && !$('#hud').hidden;
    t.classList.toggle('anchored', near);
    if (near) { const w = Math.min(360, window.innerWidth - 24); t.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, lastAct.x - w / 2))}px`; t.style.top = `${Math.max(64, Math.min(window.innerHeight - 200, lastAct.y - 84))}px`; t.style.width = `${w}px`; }
    else { t.style.left = t.style.top = t.style.width = ''; } clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), kind === 'error' ? 3600 : 2600); }

  // ---------- engine ----------
  // opts.pre: Phase 3.2 pre-run confidence (1–5). undefined = question not shown (field omitted); null = shown, not answered.
  // opts.seed / opts.setup: a fixed seed and package set-up (e.g. a variant) for reproducible runs; logged on sim_start.
  function startSim(mode, targets, opts = {}) {
    runTok++; $('#banner').hidden = true;
    const seed = Number.isFinite(opts.seed) ? opts.seed >>> 0 : Date.now() >>> 0;
    S = { mode, stepIdx: 0, stepId: null, running: true, simTime: 0, errors: {}, totalErrors: 0, errorLog: [], completed: {}, passed: {}, closed: {}, findings: [], timers: {}, failed: null, finished: false, overrides: 0, hintUsed: {}, practice: null, seed, setup: opts.setup || null, tol: { ...pkg.MODES[mode].tol } };
    Object.assign(S, pkg.newState(S.seed, S.setup));
    closeGuide(false); guideClock.reset(); // Simulation Guide time is counted per run
    scene.reset?.(S);
    if (targets && targets.length) { S.practice = { targets, cur: 0 }; fastForward(targets[0]); }
    else S.stepIdx = sIdx(planIds()[0]);
    S.confPre = mode === 'evaluation' && !S.practice ? opts.pre : undefined; S.runUuid = null; S.confPost = undefined;
    log('sim_start', { mode, practice: targets || null, seed: S.seed, ...(S.setup ? { setup: S.setup } : {}), ...(pkg.runInfo ? { info: pkg.runInfo(S) } : {}) });
    store.append('run.started', { ict: pkg.id, mode, practice: !!S.practice });
    show(null); renderZones(); renderDebugTol(); enterStep();
  }
  // Practice (remedial) runs start at a target step: walk the run's plan, applying each earlier step's default outcome.
  // pkg.practiceSetup(S, id) may set state first so the plan contains the target (e.g. the site of a site-specific step).
  function fastForward(idx) {
    Object.assign(S, pkg.newState(S.seed, S.setup)); S.completed = {}; S.passed = {}; S.closed = {};
    const target = pkg.STEPS[idx].id; pkg.practiceSetup?.(S, target);
    for (let guard = 0; guard < pkg.STEPS.length + 5; guard++) {
      const ids = planIds(), id = ids.find((x) => !S.passed[x]);
      if (!id || id === target) break;
      byId(id).apply(S, pkg.A, null); S.passed[id] = true;
    }
    S.stepIdx = idx; log('fast_forward', { to: target });
  }
  function enterStep() {
    const st = step(); S.stepId = st.id;
    R.flyTo(st.camera, S);
    $('#panel').hidden = true; $('#inst').hidden = false;
    const hold = st.hold && pkg.holds[st.hold]; $('#holdUI').hidden = !hold; if (hold) $('#holdBtn').innerHTML = hold.label;
    renderTray(); renderInstruction(); updateHUD(); requestAnimationFrame(updateShift);
  }
  // detail: optional values for the AAR line (e.g. measured angle). The critical flag is stored with the entry so the AAR
  // of a stored run reads the flag the error was logged with, never the current ERRORS table.
  function registerError(code, st, detail) {
    const e = pkg.ERRORS[code]; if (!e) { console.error('Unknown error code', code); return; }
    S.errors[st.id] = (S.errors[st.id] || 0) + 1; S.totalErrors++; S.errorLog.push({ t: S.simTime, step: st.id, code, critical: e.critical, ...(e.nogo ? { nogo: true } : {}), ...(detail ? { detail } : {}) });
    log('error', { code, critical: e.critical, ...(detail ? { detail } : {}) });
    if (!M().silentErrors) feedback('error', M().coaching ? `${e.title} — ${e.coach}` : `✕ ${e.title}`); // silentErrors: recorded now, shown only in the AAR
    updateHUD();
    if ((e.critical || e.nogo) && S.mode === 'evaluation' && !S.failed && continues()) { S.failed = { code, step: st.id }; log('result_fixed', { go: false, code }); }
    else if (e.critical && M().criticalFail && !continues()) fail(code, st);
  }
  // Step + error code (+ the critical flag it was logged with) of every error in the run (lane after-action review).
  // Older records lack `critical`; readers must not substitute the current table.
  const errorLogRec = () => S.errorLog.map(({ step, code, critical, nogo }) => ({ step, code, critical, ...(nogo ? { nogo } : {}) }));

  // ---------- scored task timers (D17 L4: not shown during the run, reported in the AAR) ----------
  // Active time = sim time between start and stop; the sim clock does not advance while the Simulation Guide is open, so
  // guide pauses are excluded. Paused time inside the window is measured separately for the AAR.
  function timerStart(id) {
    const def = pkg.TIMERS?.[id]; if (!def || S.timers[id]) return;
    S.timers[id] = { t0: S.simTime, t1: null, p0: guideClock.total, paused: 0, over: false }; log('timer_start', { timer: id });
  }
  function timerStop(id) {
    const tm = S.timers[id]; if (!tm || tm.t1 != null) return;
    tm.t1 = S.simTime; tm.paused = pausedRec(guideClock.total - tm.p0);
    const active = tm.t1 - tm.t0; log('timer_stop', { timer: id, active: +active.toFixed(2), paused: tm.paused });
    if (!tm.over && overLimit(active, pkg.TIMERS[id].limitSec)) timerOver(id);
  }
  function timerOver(id) {
    const tm = S.timers[id]; tm.over = true; log('timer_over', { timer: id });
    if (S.mode === 'evaluation') registerError(pkg.TIMERS[id].code, step(), { timer: id }); // instructional: information only (AAR)
  }
  function timersTick() { for (const id in S.timers) { const tm = S.timers[id]; if (tm.t1 == null && !tm.over && overLimit(S.simTime - tm.t0, pkg.TIMERS[id].limitSec)) timerOver(id); } }
  const timerRec = () => { const out = {}; for (const id in S.timers) { const tm = S.timers[id], end = tm.t1 ?? S.simTime; out[id] = { active: +(end - tm.t0).toFixed(1), paused: tm.t1 != null ? tm.paused : pausedRec(guideClock.total - tm.p0), limit: pkg.TIMERS[id].limitSec, over: tm.over, done: tm.t1 != null }; } return out; };

  // ---------- findings (reveal-on-assessment, D11) ----------
  function addFinding(f) {
    S.findings.push({ t: S.simTime, id: f.id, text: f.text }); log('finding', { id: f.id });
    feedback('neutral', f.text); renderInstruction();
  }
  function tryAssess(input) {
    const f = pkg.assess?.(api, input); if (!f) return false;
    addFinding(f);
    if (f.marks) { const ms = activeSteps().find((s) => s.id === f.marks); if (ms) { inputTo(ms); if (!S.completed[ms.id]) complete(ms, { ok: true }); } }
    return true;
  }

  // ---------- active steps, groups, skip-forward ----------
  // Steps the learner can act on now: the current step, or every unfinished member of its open-order group.
  function activeSteps() {
    const st = step(); if (!st) return [];
    if (!st.group || S.practice) return [st];
    const ids = planIds(), i = ids.indexOf(st.id), out = [];
    for (let k = i; k >= 0 && k < ids.length; k++) { const s = byId(ids[k]); if (s.group !== st.group) break; if (!S.completed[s.id]) out.push(s); }
    return out.length ? out : [st];
  }
  // The plan step after the current step / group, or null.
  function nextPlanStep() {
    const ids = planIds(), st = step(); let i = ids.indexOf(st.id);
    if (st.group) while (i + 1 < ids.length && byId(ids[i + 1]).group === st.group) i++;
    const id = ids.slice(i + 1).find((x) => !S.passed[x]); return id ? byId(id) : null;
  }
  // Skip-forward is possible when nothing still active is required (every item is optional or has a skipCode).
  const canLeave = () => !S.practice && activeSteps().every((s) => s.optional || s.skipCode || S.completed[s.id]);
  const accepts = (st, input) => (input.kind === 'tool' ? !!st.tools?.includes(input.tool) : input.kind === 'action' ? actionsOf(st).some((a) => a.id === input.id) : handlesOf(st).includes(input.name));
  // Leave the current step/group for the next plan step. Returns the next step, or null if blocked (coaching + critical).
  function leave(why, over = []) {
    const open = [...activeSteps(), ...over].filter((s) => !S.completed[s.id]);
    let nxt = nextPlanStep();
    if (over.length) { const ids = planIds(), id = ids.slice(ids.indexOf(over[over.length - 1].id) + 1).find((x) => !S.passed[x]); nxt = id ? byId(id) : null; }
    const codes = open.filter((s) => s.skipCode && !(s.skipIf && !s.skipIf(S)));
    const reg = (s) => registerError(s.skipCode, s, s.skipDetail?.(S));
    if (M().coaching && codes.some((s) => pkg.ERRORS[s.skipCode]?.critical)) { codes.forEach(reg); return null; }
    codes.forEach(reg);
    open.forEach((s) => { S.passed[s.id] = true; }); const st = step(); if (st.group) S.closed[st.group] = true;
    log('skip_forward', { from: open.map((s) => s.id), to: nxt?.id || null, why });
    if (!nxt) { finishSim(); return null; }
    S.stepIdx = sIdx(nxt.id); enterStep(); return nxt;
  }
  function trySkip(input) {
    if (!S.running || !canLeave()) return null; const nxt = nextPlanStep();
    if (!nxt) return null;
    const over = []; let t = nxt;
    // pkg.skipChain: the input may belong to a later step when every plan step in between may be left undone.
    if (pkg.skipChain) { const ids = planIds(); while (t && !accepts(t, input) && (t.optional || t.skipCode)) { over.push(t); const id = ids[ids.indexOf(t.id) + 1]; t = id ? byId(id) : null; } }
    if (!t || !accepts(t, input)) return null;
    return leave(input.kind + ':' + (input.tool || input.id || input.name), over);
  }
  // First input routed to a step that starts a scored timer starts it (any result, including an error).
  // timerStart / timerStop: a timer id, a list of ids, or fn(S) → list (timers that run only for some variants).
  const timerIds = (v) => [].concat((typeof v === 'function' ? v(S) : v) || []);
  const inputTo = (st) => { timerIds(st?.timerStart).forEach(timerStart); };
  const confRec = () => (S.confPre === undefined ? {} : { confidence_pre: S.confPre });
  const laneRec = () => (laneCtx ? { lane: laneCtx.session } : {});
  // Graded runs (evaluation mode, which includes every lane task) record the Simulation Guide paused time (D4).
  // Optional, append-only field: older run.completed records lack it and read as 0.
  const guideRec = () => (S.mode === 'evaluation' ? { guidePausedSec: pausedRec(guideClock.total) } : {});
  function fail(code, st) {
    S.failed = { code, step: st.id }; S.running = false; S.finished = true; S.holding = null; stopAudio(); log('critical_fail', { code });
    if (!S.practice) S.runUuid = store.append('run.completed', { ict: pkg.id, mode: S.mode, go: false, time: S.simTime, errors: S.totalErrors, reason: code, errorLog: errorLogRec(), ...confRec(), ...laneRec(), ...guideRec() }).uuid;
    const b = $('#banner'); b.innerHTML = `<b>NO-GO</b><span>${esc(pkg.ERRORS[code].title)}</span>`; b.hidden = false;
    later(() => { b.hidden = true; renderDebrief(); show('s-debrief'); }, 1900);
  }
  function handleResult(res, st) {
    if (res && res.ok && (res.snapCm != null || res.snapDeg != null)) log('snapped', { step: st.id, ...(res.snapCm != null ? { offCm: +res.snapCm.toFixed(1) } : {}), ...(res.snapDeg != null ? { offDeg: +res.snapDeg.toFixed(1) } : {}) }); // accepted in the general area; seated exactly
    if (!res || !S.running) return;
    inputTo(st);
    if (res.finding && (res.ok || res.progress || res.panel)) addFinding(res.finding);
    if (res.error) return registerError(res.error, st, res.detail);
    if (res.progress) { Object.assign(S, res.set); log('progress', { set: Object.keys(res.set || {}) }); feedback('ok', res.msg); renderTray(); renderInstruction(); return; }
    if (res.panel) { if (res.set) Object.assign(S, res.set); return openPanel(res.panel, res.ctx, st); }
    if (res.regress) return regress(res, st);
    if (res.ok) {
      const ms = res.misses || [];
      ms.forEach((m) => registerError(m.code, m.step ? byId(m.step) || st : st, m.detail));
      if (!S.running) return; // a skill package's immediate NO-GO
      if (M().coaching && ms.some((m) => pkg.ERRORS[m.code]?.critical)) { closePanel(); return; } // instructional: retry
      return complete(st, res);
    }
    feedback(M().coaching ? 'coach' : 'neutral', M().coaching ? (res.coach || res.neutral) : (res.neutral || res.coach));
  }
  function complete(st, res) {
    if (res && res.set) Object.assign(S, res.set);
    st.apply(S, pkg.A, res);
    S.completed[st.id] = { t: S.simTime }; S.passed[st.id] = true; log('step_complete', { step: st.id, override: res === null });
    timerIds(st.timerStop).forEach(timerStop);
    feedback('ok', `✓ ${st.title}`);
    if (S.practice) {
      if (st.id !== pkg.STEPS[S.practice.targets[S.practice.cur]].id) { renderTray(); renderInstruction(); return; } // another member of a practised group
      S.practice.cur++; if (S.practice.cur < S.practice.targets.length) { fastForward(S.practice.targets[S.practice.cur]); enterStep(); } else finishPractice(); return;
    }
    advance(st);
  }
  // Next step after a completion: stay in an open group until it ends, else the first plan step not yet passed.
  function advance(st) {
    if (st.group && !S.closed[st.group]) {
      const rest = activeSteps().filter((s) => !S.completed[s.id]);
      if (!st.closes && rest.length) { S.stepIdx = sIdx(rest[0].id); enterStep(); return; }
      S.closed[st.group] = true; rest.forEach((s) => { S.passed[s.id] = true; });
    }
    const ids = planIds(); let i = ids.indexOf(st.id); if (st.group) while (i + 1 < ids.length && byId(ids[i + 1]).group === st.group) i++;
    const nid = ids.slice(i + 1).find((x) => !S.passed[x]);
    if (!nid) { finishSim(); return; }
    S.stepIdx = sIdx(nid); enterStep();
  }
  // Go back to an earlier step (e.g. change the chosen site before insertion): every plan step from the target onward is
  // reopened; the package's regressState() resets the matching state.
  function regress(res, st) {
    st.regressState?.(S, res.regress); log('regress', { to: res.regress }); closePanel();
    const ids = planIds(), i = ids.indexOf(res.regress);
    if (i >= 0) ids.slice(i).forEach((id) => { delete S.completed[id]; delete S.passed[id]; const g = byId(id).group; if (g) delete S.closed[g]; });
    S.stepIdx = sIdx(res.regress);
    feedback(M().coaching ? 'coach' : 'neutral', M().coaching ? res.coach : res.neutral); enterStep();
  }
  // Measure verdicts for this run (ICT packages with MEASURES); null for packages without measures.
  const verdicts = () => (pkg.MEASURES ? measureVerdicts(pkg.MEASURES, S.errorLog, pkg.ERRORS, pkg.measureStatus?.(S) || {}) : null);
  function finishSim() {
    if (pkg.kind === 'orientation') { S.finished = true; S.running = false; S.stepIdx = pkg.STEPS.length - 1; store.append('orientation.completed', { ict: pkg.id, time: S.simTime }); log('orientation_complete'); $('#inst').hidden = true;
      later(() => { renderOrientDone(); show('s-done'); }, 900); return; }
    S.finished = true; S.running = false; S.holding = null;
    for (const id in S.timers) if (S.timers[id].t1 == null) log('timer_unfinished', { timer: id });
    const v = verdicts(), decisionOnly = !!pkg.decisionOnly?.(S);
    const go = v ? S.mode === 'evaluation' && !S.failed && runGo(v, { overrides: S.overrides, decisionOnly }) : S.mode === 'evaluation' && !S.failed && S.overrides === 0;
    // Additive optional fields (append-only record format): measures, timers, result, run info. Older records lack them.
    const extra = { ...(v ? { measures: Object.fromEntries(v.map((m) => [m.id, m.verdict])) } : {}), ...(Object.keys(S.timers).length ? { timers: timerRec() } : {}),
      ...(decisionOnly ? { result: 'decision-only' } : {}), ...(pkg.runInfo ? { info: pkg.runInfo(S) } : {}), ...(S.failed && continues() ? { reason: S.failed.code } : {}) };
    S.runUuid = store.append('run.completed', { ict: pkg.id, mode: S.mode, go, time: S.simTime, errors: S.totalErrors, overrides: S.overrides, errorLog: errorLogRec(), ...extra, ...confRec(), ...laneRec(), ...guideRec() }).uuid;
    S.verdicts = v; S.decisionOnly = decisionOnly; S.go = go;
    log('sim_complete', { go, ...(decisionOnly ? { result: 'decision-only' } : {}) }); updateHUD(); $('#inst').hidden = true; closePanel();
    later(() => { renderDebrief(); show('s-debrief'); }, 1300);
  }
  function finishPractice() {
    S.finished = true; S.running = false; practicedFor = quiz?.seed ?? 'any'; log('practice_complete');
    store.append('practice.completed', { ict: pkg.id, steps: S.practice.targets.map((i) => pkg.STEPS[i].id) });
    later(() => { renderRemed(); show('s-remed'); }, 900);
  }

  R.setFixed((dt) => {
    if (!pkg || !scene) return;
    if (guideOpen) return; // PAUSE (Simulation Guide open, guide.js): no sim clock, no pkg.tick physiology/bleeding/holds, no scene.step
    if (S && S.running) { S.simTime += dt; pkg.tick?.(api, dt); if (S.running) timersTick(); cameraGoal(); }
    scene.step?.(dt, api);
  });

  // Camera-goal steps (orientation): the learner must actually orbit / zoom the view. Measured only while the
  // camera is under learner control (not during scripted fly-to tweens). Result types are the same closed set.
  let cam = null;
  function cameraGoal() {
    const st = step(); if (!st?.onCamera || R.tweening) return;
    const t = R.controls.target, p = R.camera.position, az = Math.atan2(p.x - t.x, p.z - t.z), dist = p.distanceTo(t);
    if (!cam || cam.step !== st.id) { cam = { step: st.id, az, dist0: dist, turned: 0 }; return; }
    let d = az - cam.az; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; cam.turned += Math.abs(d); cam.az = az;
    const r = st.onCamera({ turnedDeg: cam.turned * 180 / Math.PI, dist, dist0: cam.dist0, zoom: cam.dist0 / dist }, S, T(), pkg.A);
    if (r) { cam = null; handleResult(r, st); }
  }

  // ---------- HUD / instruction / tray / zones ----------
  function updateHUD() {
    if (!S) return; const st = step(), ids = planIds(), done = ids.filter((id) => S.completed[id]).length, cur = Math.max(0, ids.indexOf(st.id));
    $('#hStep').textContent = S.practice ? `Practice ${S.practice.cur + 1} of ${S.practice.targets.length}` : `Step ${cur + 1} of ${ids.length}`;
    $('#hSeg').innerHTML = ids.map((id, i) => `<i class="${S.completed[id] ? 'd' : i === cur ? 'c' : ''}"></i>`).join('');
    $('#hTitle').textContent = st.group && !S.practice ? (pkg.GROUP_TITLES?.[st.group] || st.title) : st.title; $('#hMode').textContent = M().label.toUpperCase(); $('#hMode').className = 'chip ' + S.mode;
    $('#hErr').textContent = M().silentErrors && S.running ? '—' : S.totalErrors; $('#prog').style.width = `${(done / Math.max(1, ids.length)) * 100}%`;
    $('#hTask').textContent = taskNumberLabel(pkg); // ICT number; "Additional skill" / "Orientation" for other kinds (D4)
  }
  let hudTick = 0;
  function updateLive(dt) {
    if (!S || $('#hud').hidden) return;
    $('#hTime').textContent = mmss(S.simTime); $('#hTimeBox').hidden = !M().showTimer; // instructional = no time pressure: timer not shown
    if ((hudTick += dt) > 0.1) { hudTick = 0; $('#hExtra').innerHTML = pkg.hud ? pkg.hud(api) : ''; }
    const st = step();
    if (st.hold && !$('#holdUI').hidden) {
      const m = pkg.holds[st.hold].meter(api);
      $('#load i').style.width = `${Math.round(m.load * 100)}%`; $('#load').className = 'load' + (m.load > 0.5 ? ' hi' : ''); $('#loadTxt').textContent = m.text;
      setAudio(S.holding ? m.load : 0, m.pitch);
    }
  }
  // Action buttons on the step card (data-sa): actions of the active steps, the next step's actions when skip-forward is
  // possible, the package's always-available actions, and "End run" when the last step may be left undone.
  function cardActions() {
    if (!S || !S.running) return [];
    const seen = new Set(), out = [], add = (a) => { if (!seen.has(a.id)) { seen.add(a.id); out.push(a); } };
    activeSteps().forEach((s) => actionsOf(s).forEach(add));
    if (canLeave()) { const n = nextPlanStep(); if (n) actionsOf(n).forEach(add); else add({ id: '__end', label: 'End run' }); }
    (pkg.freeActions?.(S) || []).forEach(add);
    return out;
  }
  function renderInstruction() {
    if (!S) return; const st = step(), act = activeSteps(), grouped = !!st.group && !S.practice;
    const hints = M().hints ? `<div class="hints">${st.remediation.hints.map((h, i) => `<button class="hint" data-h="${i}">Hint ${i + 1}</button>`).join('')}</div>` : '';
    const extra = pkg.instructionExtra ? pkg.instructionExtra(api) : '';
    const acts = cardActions(), actHtml = acts.length ? `<div class="row sacts">${acts.map((a) => `<button type="button" data-sa="${esc(a.id)}">${esc(a.label)}</button>`).join('')}</div>` : '';
    const fl = S.findings.slice(-3), finds = fl.length ? `<ul class="sfind">${fl.map((f) => `<li>${esc(f.text)}</li>`).join('')}</ul>` : '';
    const title = grouped ? (pkg.GROUP_TITLES?.[st.group] || st.title) : st.title;
    const nx = M().coaching && S.running && canLeave() ? nextPlanStep() : null, nextHtml = nx ? `<p class="kbd">When ready: ${esc(nx.instruction)}</p>` : '';
    const text = grouped ? pkg.GROUP_TEXT?.[st.group] || act.map((s) => s.instruction).join(' ') : st.instruction;
    $('#inst').innerHTML = `<p class="ititle">${esc(title)}</p><p class="itext">${esc(text)}</p>${extra}${finds}${nextHtml}${actHtml}${hints}<p class="iref">Ref: ${esc(grouped ? act.map((s) => s.ref).join(' · ') : st.ref)} · <button type="button" class="linkbtn" data-issue>Report an issue</button></p>`;
  }
  $('#inst').addEventListener('click', (e) => { const b = e.target.closest('.hint'); if (!b || !S) return; const st = step(); S.hintUsed[st.id] = true; log('hint', { i: +b.dataset.h }); b.outerHTML = `<span class="hintTxt">${esc(st.remediation.hints[+b.dataset.h])}</span>`; });
  $('#inst').addEventListener('click', (e) => { const b = e.target.closest('[data-sa]'); if (!b || !S || !S.running) return; onAction(b.dataset.sa); });
  function onAction(id) {
    log('action', { id });
    if (id === '__end') { if (canLeave() && !nextPlanStep()) leave('end'); return; }
    if (tryAssess({ kind: 'action', id })) return;
    const st = activeSteps().find((s) => actionsOf(s).some((a) => a.id === id));
    if (st) return handleResult(st.onAction(id, S, T(), pkg.A), st);
    const nxt = trySkip({ kind: 'action', id }); if (nxt) return handleResult(nxt.onAction(id, S, T(), pkg.A), nxt);
  }
  const ZONE_ICONS = {
    hands: ['Your hands', '<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>'],
    eyes: ['Your eyes', '<path d="M3 24s8-12 21-12 21 12 21 12-8 12-21 12S3 24 3 24z" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="currentColor"/>'],
    record: ['Patient record', '<rect x="10" y="6" width="28" height="36" rx="2" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M16 16h16M16 23h16M16 30h10" stroke="currentColor" stroke-width="2.5"/>'],
  };
  function renderZones() { $('#zones').innerHTML = (pkg.zones || []).map((z) => `<div class="zone" data-zone="${z}" aria-label="Drop zone: ${ZONE_ICONS[z][0]}"><svg viewBox="0 0 48 48" aria-hidden="true">${ZONE_ICONS[z][1]}</svg><span>${ZONE_ICONS[z][0]}</span></div>`).join(''); }
  function renderTray() {
    const act = activeSteps(), cueT = new Set(act.flatMap((s) => s.tools || [])), cueZ = new Set(act.flatMap((s) => s.zoneCue || []));
    // Kit shown = not yet consumed, and distractors only when the mode explicitly allows them (cognitive-load rule).
    $('#tray').innerHTML = pkg.TOOLS.filter((t) => !(t.consumable && S[t.consumable]) && (!t.when || t.when(S)) && (!t.distractor || M().showDistractors)).map((t) =>
      `<button class="tool${M().hints && cueT.has(t.id) && (!t.distractor) ? ' cue' : ''}" data-tool="${t.id}" aria-label="Drag ${esc(t.label)}">${toolImg(R, pkg, t)}<span>${esc(t.label)}</span></button>`).join('');
    $$('#zones .zone').forEach((z) => { const k = z.dataset.zone, on = pkg.zoneDone?.(S, k); z.classList.toggle('on', !!on); z.classList.toggle('cue', !!(M().hints && !on && cueZ.has(k))); });
  }

  // ---------- tool drag (HTML → 3D) ----------
  $('#tray').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.tool'); if (!b || !S || !S.running) return; e.preventDefault();
    const id = b.dataset.tool, tool = pkg.TOOLS.find((t) => t.id === id); b.setPointerCapture(e.pointerId);
    const lift = e.pointerType === 'mouse' ? 0 : -72; // the item is drawn exactly at its drop point; on touch it rides above the finger
    const g = document.createElement('div'); g.className = 'ghost' + (lift ? ' lifted' : ''); g.innerHTML = `<div class="gi">${toolImg(R, pkg, tool)}</div><div class="reticle"></div>`; document.body.appendChild(g);
    const move = (ev) => {
      const x = ev.clientX, y = ev.clientY + lift; g.style.transform = `translate(${x}px,${y}px)`;
      const over = document.elementFromPoint(x, y), z = over?.closest('.zone');
      $$('#zones .zone').forEach((x) => x.classList.toggle('hover', x === z));
      const pv = pkg.preview?.(api, id, x, y, over === R.canvas); const ro = $('#readout');
      if (pv && pv.text) { ro.hidden = false; ro.textContent = pv.text; ro.style.transform = `translate(${x + 44}px,${y - 18}px)`; } else ro.hidden = true;
    };
    const end = (ev, cancelled) => {
      b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', cancel);
      g.remove(); $('#readout').hidden = true; pkg.preview?.(api, null); $$('#zones .zone').forEach((x) => x.classList.remove('hover'));
      if (cancelled || !S?.running) return;
      const sx = ev.clientX, sy = ev.clientY + lift, over = document.elementFromPoint(sx, sy), z = over?.closest('.zone');
      let info = { target: 'none' };
      if (z) info = { target: z.dataset.zone }; else if (over === R.canvas) info = scene.resolveDrop(api, sx, sy);
      // px(p): screen distance from the drop point to a world point — lets validators accept "close on screen" at any zoom.
      onDrop(id, { ...info, sx, sy, px: (p) => (p ? R.screenDist(p, sx, sy) : Infinity) });
    };
    const up = (ev) => end(ev, false), cancel = (ev) => end(ev, true);
    b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', cancel); move(e);
  });
  // Order: reveal-on-assessment (pkg.assess) → active step(s) that use the tool → skip-forward to the next step → wrong tool.
  function onDrop(tool, info) {
    const st = step();
    log('drop', { tool, target: info.target, part: info.part, near: info.near });
    if (tryAssess({ kind: 'tool', tool, info })) return;
    const users = activeSteps().filter((s) => s.tools?.includes(tool));
    for (const s of users) { const res = s.onDrop(info, S, T(), pkg.A, tool); if (res) return handleResult(res, s); }
    const nxt = info.target !== 'none' || info.near ? trySkip({ kind: 'tool', tool }) : null; // a drop back on the tray never skips
    if (nxt) { const res = nxt.onDrop(info, S, T(), pkg.A, tool); return res ? handleResult(res, nxt) : feedback('neutral', 'No valid target there.'); }
    if (users.length) return feedback('neutral', 'No valid target there.');
    if (info.target === 'none' && !info.near) return feedback('neutral', 'Returned to kit.');
    return registerError(st.wrongTool?.[tool] || 'WRONG_TOOL', st);
  }

  // ---------- canvas input: handles + taps ----------
  const gl = R.canvas; let drag = null, tapCand = null;
  // A step may offer one handle or several (step.handle string or array; step.handleEnabled(S, name) filters them).
  function activeHandle() { const n = handlesOf(step()); return n.length ? n[0] : null; }
  function pickAny(names, sx, sy) { let best = null; for (const n of names) { const h = pickHandle(n, sx, sy); if (h && (!best || h.d < best.d)) best = h; } return best; }
  function pickHandle(name, sx, sy) {
    const H = scene.handles(S), w = H[name]; if (!w) return null;
    // Forgiving grab: radius = max(hitPx, snapPx) around each grab point, and a 2-point handle (e.g. a rod)
    // can also be grabbed anywhere along the segment between its ends. Nearest candidate wins.
    const pts = Array.isArray(w[0]) ? w : [w], rad = Math.max(T().hitPx, T().snapPx || 0), [lx, ly] = R.toLocal(sx, sy);
    let best = null;
    for (let i = 0; i < pts.length; i++) { const d = R.screenDist(pts[i], sx, sy); if (d <= rad && (!best || d < best.d)) best = { d, i }; }
    if (pts.length === 2) {
      const a = R.project(pts[0]), b = R.project(pts[1]), vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
      const t = clamp(((lx - a.x) * vx + (ly - a.y) * vy) / L2, 0, 1), d = Math.hypot(a.x + vx * t - lx, a.y + vy * t - ly);
      if (d <= T().hitPx && (!best || d < best.d)) best = { d, i: t < 0.5 ? 0 : 1 };
    }
    return best ? { name, index: best.i, world: pts[best.i], H, d: best.d } : null;
  }
  gl.addEventListener('pointerdown', (e) => {
    if (!S || !S.running) return; const names = handlesOf(step());
    let h = names.length ? pickAny(names, e.clientX, e.clientY) : null;
    // Skip-forward by handle: grabbing a handle of the next plan step when the current step may be left undone.
    if (!h && canLeave()) { const n = nextPlanStep(), nh = handlesOf(n); const h2 = nh.length ? pickAny(nh, e.clientX, e.clientY) : null; if (h2 && leave('handle:' + h2.name)) h = pickAny(handlesOf(step()), e.clientX, e.clientY); }
    if (h) { e.preventDefault(); e.stopImmediatePropagation(); R.controls.enabled = false; gl.setPointerCapture(e.pointerId); drag = { id: e.pointerId, h, ctx: pkg.gestures[h.name].begin(api, e, h) }; log('handle_start', { handle: h.name }); inputTo(step()); return; }
    tapCand = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  }, { capture: true });
  gl.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) pkg.gestures[drag.h.name].move(api, e, drag.ctx); });
  gl.addEventListener('pointerup', (e) => {
    if (drag && e.pointerId === drag.id) { const d = drag; drag = null; R.controls.enabled = true; const ev = pkg.gestures[d.h.name].end(api, e, d.ctx) || {}; ev.handle = d.h.name; log('handle_end', { handle: d.h.name, ...(ev.logData || {}) }); const st = step(); if (st.onHandleEnd && S?.running) handleResult(st.onHandleEnd(ev, S, T(), pkg.A), st); return; }
    if (tapCand && e.pointerId === tapCand.id && Math.hypot(e.clientX - tapCand.x, e.clientY - tapCand.y) < 8 && performance.now() - tapCand.t < 600) onTap(e);
    tapCand = null;
  });
  gl.addEventListener('pointercancel', () => { if (drag) { drag = null; R.controls.enabled = true; } tapCand = null; });
  function onTap(e) {
    if (!S) return; const hit0 = scene.tapHit ? scene.tapHit(api, e.clientX, e.clientY) : null, tx = e.clientX, ty = e.clientY, hit = { ...(hit0 || {}), sx: tx, sy: ty, px: (p) => (p ? R.screenDist(p, tx, ty) : Infinity) };
    if (app.debug && hit0) $('#dbgCal').textContent = pkg.calibrate ? pkg.calibrate(api, hit) : JSON.stringify(hit.point);
    const st = activeSteps().find((s) => s.onTap); if (!st || !S.running) return;
    log('tap', { point: hit.point ? hit.point.map((v) => +v.toFixed(4)) : null }); handleResult(st.onTap(hit, S, T(), pkg.A), st);
  }

  // ---------- holds ----------
  function holdStart(e) { if (!S || !S.running) return; const st = step(); if (!st.hold || S.holding) return; e?.preventDefault(); S.holding = st.hold; pkg.holds[st.hold].start?.(api); if (pkg.holds[st.hold].sound !== false) startAudio(); log('hold_start', { hold: st.hold }); }
  function holdEnd() { if (!S || !S.holding) return; const name = S.holding; S.holding = null; pkg.holds[name].end?.(api); setAudio(0); log('hold_end', { hold: name }); const st = step(); if (S.running && st.onHoldEnd) handleResult(st.onHoldEnd({}, S, T(), pkg.A), st); }
  const hb = $('#holdBtn');
  hb.addEventListener('pointerdown', (e) => { hb.setPointerCapture(e.pointerId); holdStart(e); });
  hb.addEventListener('pointerup', holdEnd); hb.addEventListener('pointercancel', holdEnd); hb.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (!pkg || e.target.matches?.('input,textarea,select')) return;
    if (guideOpen) return; // paused: simulator shortcuts are off until the Simulation Guide closes
    if (e.key === 'd' || e.key === 'D') return toggleDebug();
    if (!S || !S.running || $('#hud').hidden) return;
    if (e.key === ' ' && step().hold) { e.preventDefault(); if (!e.repeat) holdStart(); return; }
    if (e.key === 'r' || e.key === 'R') return R.flyTo(step().camera, S);
    // Keyboard release = the same gesture end() a pointer release runs, so validation is identical for both inputs.
    if (pkg.onKey?.(api, e)) { const st = step(); if (e.key === 'Enter' && st.onHandleEnd) { const ev = (st.handle && pkg.gestures?.[st.handle]?.end?.(api, e, {})) || {}; handleResult(st.onHandleEnd(ev, S, T(), pkg.A), st); } }
  });
  window.addEventListener('keyup', (e) => { if (e.key === ' ' && S?.holding) holdEnd(); });
  $('#recenter').addEventListener('click', () => S && R.flyTo(step().camera, S));

  // Motor/feedback tone (WebAudio; silent where blocked)
  const app = { sound: true, debug: false };
  let ac = null, osc = null, gain = null;
  function startAudio() { if (!app.sound) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); osc = ac.createOscillator(); osc.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; gain = ac.createGain(); gain.gain.value = 0; osc.connect(f).connect(gain).connect(ac.destination); osc.start(); } ac.resume(); } catch { ac = null; } }
  function setAudio(load, pitch) { if (!ac || !gain) return; const t = ac.currentTime; gain.gain.setTargetAtTime(load > 0 && app.sound ? 0.06 : 0, t, 0.02); osc.frequency.setTargetAtTime(pitch || (load > 0.5 ? 120 + 30 * load : 260), t, 0.03); }
  function stopAudio() { setAudio(0); }
  $('#soundBtn').addEventListener('click', () => { app.sound = !app.sound; $('#soundBtn').setAttribute('aria-pressed', app.sound); $('#soundBtn span').textContent = app.sound ? 'Sound' : 'Muted'; if (!app.sound) stopAudio(); });

  // ---------- panels (decisions, forms, findings) ----------
  // A panel belongs to the step that opened it (in an open-order group that may not be the first active step).
  let panelDef = null, panelSt = null;
  function openPanel(name, ctx, st) {
    panelDef = pkg.panels[name]; panelSt = st || step(); const P = $('#panel'); P.hidden = false; $('#inst').hidden = true; log('panel', { name });
    P.innerHTML = panelDef.render(api, ctx); panelDef.onOpen?.(api, P, ctx); requestAnimationFrame(updateShift);
  }
  function closePanel() { if (panelDef) panelDef.onClose?.(api); panelDef = null; panelSt = null; $('#panel').hidden = true; if (S && !S.finished) { $('#inst').hidden = false; renderInstruction(); } }
  $('#panel').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-p]'); if (!b || !S || !S.running || !panelDef) return; const st = panelSt || step(), a = b.dataset.p;
    if (a === 'cancel') { log('panel_cancel'); closePanel(); return; }
    let res;
    if (a === 'submit') { const f = panelDef.collect($('#panel'), api); log('form', f); res = st.onForm(f, S, T(), pkg.A); }
    else { log('decision', { choice: a }); res = st.onDecision(a, S, T(), pkg.A); }
    if (res && (res.ok || res.regress)) closePanel();
    handleResult(res, st);
  });

  // ---------- overlay ----------
  const ov = $('#ov'), og = ov.getContext('2d');
  function drawOverlay(time) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = ov.clientWidth, h = ov.clientHeight;
    if (ov.width !== Math.round(w * dpr) || ov.height !== Math.round(h * dpr)) { ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr); }
    og.setTransform(dpr, 0, 0, dpr, 0, 0); og.clearRect(0, 0, w, h);
    if (!S || !S.running || $('#hud').hidden) return;
    const st = step(), tol = T(), H = scene.handles(S);
    const ring = ([v, r, col, label, dashed]) => { if (!v) return; const p = R.project(v); if (p.behind) return; og.beginPath(); og.setLineDash(dashed ? [5, 5] : []); og.lineWidth = 2.5; og.strokeStyle = col; og.arc(p.x, p.y, r, 0, TAU); og.stroke(); og.setLineDash([]); if (label) { og.font = '600 12px "IBM Plex Mono", monospace'; og.fillStyle = col; og.fillText(label, p.x + r + 4, p.y + 4); } };
    const pulse = 0.82 + 0.18 * Math.sin(time * 5);
    if (M().showTargets) { const name = activeHandle(); if (name && H[name]) (Array.isArray(H[name][0]) ? H[name] : [H[name]]).forEach((pt) => ring([pt, tol.hitPx * 0.8 * pulse, '#f2c14e'])); (scene.targets?.(api, st, H, pulse) || []).forEach(ring); }
    if (app.debug && $('#dbgHot').checked) { Object.entries(H).filter(([k]) => !scene.HANDLE_KEYS || scene.HANDLE_KEYS.includes(k)).forEach(([k, v]) => { if (!Array.isArray(v) || typeof v[0] === 'string') return; (Array.isArray(v[0]) ? v : [v]).forEach((pt, i) => ring([pt, tol.hitPx, '#3fd0ff', `${k}${Array.isArray(v[0]) ? i : ''}`, true])); }); (scene.debugTargets?.(api) || []).forEach(ring); }
  }
  let clock = 0, dbgTick = 0;
  R.setFrame((dt) => {
    if (!pkg || !scene) return; if (!guideOpen) clock += dt; // scene animation clock also stops while paused
    scene.sync(api, clock); updateLive(dt); drawOverlay(clock);
    if (app.debug && (dbgTick += dt) > 0.2) { dbgTick = 0; $('#dbgState').textContent = S ? JSON.stringify({ step: step()?.id, ...(pkg.debugState?.(api) || {}), overrides: S.overrides }, null, 1) : 'No active run.'; }
  });

  // ---------- instructor / debug ----------
  function toggleDebug(force) { app.debug = force ?? !app.debug; $('#dbg').hidden = !app.debug; scene?.setDebug?.(app.debug && $('#dbgHot').checked); $('#dbgBtn').setAttribute('aria-pressed', app.debug); if (pkg) log('debug', { on: app.debug }); if (app.debug) renderDebugTol(); }
  $('#dbgBtn').addEventListener('click', () => toggleDebug()); $('#dbgClose').addEventListener('click', () => toggleDebug(false));
  $('#dbgHot').addEventListener('change', () => scene?.setDebug?.(app.debug && $('#dbgHot').checked));
  // Editable only during an active run; edits apply to that run's copy, are logged, and make the run ineligible for GO.
  function renderDebugTol() { if (!pkg) return; const live = !!(S && S.running), m = pkg.MODES[S ? S.mode : 'evaluation'], tol = S ? S.tol : m.tol; $('#dbgTol').innerHTML = `<p class="small">Tolerances · ${esc(m.label)} ${live ? '(this run only, logged — run not eligible for GO)' : '(start a run to override)'}</p>` + Object.entries(tol).map(([k, v]) => `<label>${esc(k)}<input type="number" step="any" data-k="${esc(k)}" value="${esc(v)}"${live ? '' : ' disabled'}></label>`).join(''); }
  $('#dbgTol').addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k || !pkg || !S || !S.running || !(k in S.tol)) { renderDebugTol(); return; } const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return; log('override_tolerance', { key: k, from: S.tol[k], to: v }); S.tol[k] = v; S.overrides++; });
  $('#dbgSkip').addEventListener('click', () => { if (!S || !S.running) return; S.overrides++; S.holding = null; log('override_skip'); closePanel(); complete(step(), null); });

  // ---------- Simulation Guide (D4; pause rules in guide.js) ----------
  // guideOpen is the single pause flag read by the fixed-step and frame loops and the keyboard handler above.
  let guideOpen = false;
  const guideClock = createPauseClock();
  function openGuide() {
    if (!pkg || guideOpen) return;
    if (S?.holding) { feedback('neutral', 'Finish the hold first.'); return; } // never mid-hold: releasing is graded, so the guide waits for the release (visible, not silent)
    guideOpen = true; stopAudio();
    const counting = !!(S && S.running); if (counting) guideClock.open();
    const graded = counting && S.mode === 'evaluation';
    $('#sgKicker').textContent = counting ? 'Run paused' : 'Simulation Guide';
    $('#sgNote').textContent = counting ? `The run is paused: the clock, timers and the casualty are stopped until you close this guide.${graded ? ' Time with the guide open is shown in your after-action review.' : ''}` : 'Controls used in every simulation.';
    $('#sgList').innerHTML = controlsHtml(esc);
    $('#sgTask').innerHTML = pkg.TASK.controls?.length ? `<h3>This ${kindOf(pkg) === 'skill' ? 'skill' : kindOf(pkg) === 'orientation' ? 'orientation' : 'task'}</h3><ul>${pkg.TASK.controls.map((c) => `<li>${c}</li>`).join('')}</ul>` : ''; // package-authored HTML, same as the intro
    if (S) log('guide_open', { paused: counting });
    $('#simGuideDlg').hidden = false; $('#sgClose').focus();
  }
  function closeGuide(refocus = true) {
    if (!guideOpen) return;
    const d = guideClock.isOpen ? guideClock.close() : 0; guideOpen = false;
    $('#simGuideDlg').hidden = true;
    if (S) log('guide_close', { pausedSec: pausedRec(d), totalPausedSec: pausedRec(guideClock.total) });
    if (refocus) { const b = $('#simGuideBtn'); if (b && !$('#hud').hidden) b.focus(); }
  }
  $('#simGuideBtn').addEventListener('click', openGuide);
  $('#sgClose').addEventListener('click', () => closeGuide());
  $('#simGuideDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeGuide(); } });

  // ---------- exit ----------
  $('#hExit').addEventListener('click', () => { $('#exitDlg').hidden = false; $('#exitStay').focus(); });
  $('#exitStay').addEventListener('click', () => ($('#exitDlg').hidden = true));
  $('#exitLeave').addEventListener('click', () => { $('#exitDlg').hidden = true; bus.emit('runner:exit'); });

  // ---------- intro ----------
  const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');
  function renderIntro() {
    const t = pkg.TASK, p = prog();
    if (pkg.kind === 'orientation') {
      $('#introBody').innerHTML = `<p class="kicker">Orientation · about 3 minutes</p><h1>${esc(t.title)}</h1><p class="lead">${esc(t.summary)}</p>
        <h3>You will practice</h3><ol class="steps">${pkg.STEPS.map((st) => `<li><b>${esc(st.control)}</b><span>${esc(st.title)}</span></li>`).join('')}</ol>
        <h3>Controls</h3><ul>${t.controls.map((c) => `<li>${c}</li>`).join('')}</ul>
        <div class="ifoot"><div class="row"><button class="primary" id="iStart">Start orientation</button><button data-a="back">Skip orientation</button></div>
        <p class="note">Guided — nothing here is graded or recorded as a GO/NO-GO. Offered once; in every run the Simulation Guide button lists these controls.</p><input type="radio" name="mode" value="instructional" checked hidden></div>`;
      return;
    }
    if (laneCtx) preferMode = 'evaluation';
    const laneStrip = laneCtx ? `<div class="lanestrip" role="note"><b>Practice lane · task ${laneCtx.pos + 1} of ${laneCtx.n}</b><span>${esc(laneCtx.title)} — evaluation mode, one attempt per task. Not an official Medic Table.</span></div>` : '';
    const modes = laneCtx ? ['evaluation'] : ['evaluation', 'instructional'];
    const skill = kindOf(pkg) === 'skill', st = shownStatus(pkg, p.status); // Additional skills: no "Sustain by" / due status (D4 addendum)
    const rec = p.touched ? `<div class="recstrip"><span class="st st-${st}">${statusLabel(st)}</span><span>Eval runs <b>${p.evalRuns}</b> · GO <b>${p.evalGo}</b></span><span>Tests passed <b>${p.testsPassed}/${p.tests}</b></span>${p.completedAt && !skill ? `<span>Sustain by <b>${fmtDate(p.dueAt)}</b></span>` : ''}</div>` : '';
    $('#introBody').innerHTML = `
      ${laneStrip}<p class="kicker">${esc((t.mos || []).join(' · '))} · ${esc(taskNumberLabel(pkg))}</p><h1>${esc(t.title)}</h1>
      <p class="badges">${t.verified ? '<span class="badge ok">SME verified</span>' : '<span class="badge warn">Concept · pending SME verification</span>'}</p>
      <div class="glance"><div><small>Steps</small><b>${pkg.STEPS.length}</b></div><div><small>Kit</small><b>${pkg.TOOLS.length} items</b></div><div><small>Knowledge check</small><b>${pkg.QUIZ.perAttempt} Q · ${pkg.QUIZ.passPct}%</b></div><div><small>Bank</small><b>${pkg.QUESTION_BANK.length} items</b></div></div>
      ${rec}
      <div class="warnbox"><h3>Cautions</h3><ul>${li(t.cautions)}</ul></div>
      <div class="grid2"><div><h3>Conditions</h3><p>${esc(t.conditions)}</p></div><div><h3>Standards</h3><p>${esc(t.standards)}</p></div></div>
      <h3>Learning objectives</h3><ul>${li(pkg.OBJECTIVES.map((o) => o.text))}</ul>
      <h3>Controls</h3><ul>${t.controls.map((c) => `<li>${c}</li>`).join('')}</ul>
      <div class="grid2"><div><h3>In scope</h3><ul>${li(t.scopeIn)}</ul></div><div><h3>Out of scope</h3><ul>${li(t.scopeOut)}</ul></div></div>
      <h3>References</h3><ul class="small">${li(t.refs)}</ul>
      <div class="ifoot"><fieldset class="modepick"><legend>Mode</legend>${modes.map((id) => { const m = pkg.MODES[id]; return `<label><input type="radio" name="mode" value="${id}"${id === (preferMode || 'evaluation') ? ' checked' : ''}><span><b>${esc(m.label)}</b><small>${id === 'evaluation' ? 'GO / NO-GO · default' : 'Coached · not scored'}</small></span></label>`; }).join('')}</fieldset>
      <p class="mblurb" id="mBlurb"></p>
      ${laneCtx ? '' : (pkg.setupOptions || []).map((o) => `<label class="fld">${esc(o.label)}<select data-f="${esc(o.key)}" data-setup>${o.options.map((x) => `<option value="${esc(x.v)}">${esc(x.t)}</option>`).join('')}</select></label>`).join('')}
      ${laneCtx ? '' : confRow('confPre', 'Before you start: how confident are you performing this task right now?')}
      <div class="row"><button class="primary" id="iStart">Begin</button><button data-a="back">${laneCtx ? 'Leave lane' : 'Back'}</button></div>
      <p class="note">Training aid only — supplements hands-on training. Real care follows current guidelines and unit SOP.</p></div>`;
    const sync = () => { const id = $('input[name=mode]:checked').value; $('#mBlurb').textContent = pkg.MODES[id].blurb; if ($('#confPre')) $('#confPre').hidden = id !== 'evaluation'; $('#iStart').textContent = id === 'evaluation' ? 'Begin evaluation' : 'Begin practice'; };
    $$('input[name=mode]').forEach((r) => r.addEventListener('change', sync)); sync();
  }
  // Choices a package offers before the run (pkg.setupOptions, e.g. the wound type). An empty value = seeded.
  const setupPick = () => { const out = {}; $$('#s-intro [data-setup]').forEach((el) => { if (el.value) out[el.dataset.f] = el.value; }); return Object.keys(out).length ? { setup: out } : {}; };
  $('#s-intro').addEventListener('click', (e) => {
    const c = e.target.closest('#confPre [data-conf]'); if (c) { pickConf('#confPre', c); return; }
    if (e.target.closest('#iStart')) { const mode = $('input[name=mode]:checked').value; startAudio(); setAudio(0); startSim(mode, null, { ...(mode === 'evaluation' && !laneCtx ? { pre: confVal('#confPre') } : {}), ...setupPick() }); } // lanes never ask (field omitted = not asked)
    if (e.target.closest('[data-a=back]')) bus.emit('runner:exit');
  });

  function renderOrientDone() {
    $('#doneBody').innerHTML = `<p class="kicker">Orientation complete</p><h1>You're ready to train.</h1>
      <p class="lead">You used every control the simulator grades: orbit and zoom, drop zones, tapping the casualty, dragging kit onto the body, holding, pulling and rotating handles.</p>
      <ul class="checks">${pkg.STEPS.map((st) => `<li class="ok"><span>✓</span>${esc(st.title)} <small>${esc(st.control || '')}</small></li>`).join('')}</ul>
      <div class="callout"><b>Next:</b> run your first ICT in <b>Instructional</b> mode (hints on, no failure), then take it in <b>Evaluation</b> mode for GO / NO-GO.</div>
      <p class="small">Need a reminder later? Every run has a <b>Simulation Guide</b> button that lists these controls and pauses the clock.</p>
      <div class="row"><button class="primary" data-d="cat">Open the task catalog</button><button data-d="dash">Home</button></div>`;
  }

  // ---------- debrief ----------
  // Phase 3.2 confidence question: optional, never blocks; answering is one tap (1 = not at all, 5 = very confident).
  const confRow = (id, q) => `<div class="confq" id="${id}" role="group" aria-label="${esc(q)}"><p>${esc(q)} <small>Optional · 1 = not at all, 5 = very</small></p><div class="seg">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-conf="${n}" aria-pressed="false">${n}</button>`).join('')}</div></div>`;
  const pickConf = (sel, b) => document.querySelectorAll(sel + ' [data-conf]').forEach((x) => x.setAttribute('aria-pressed', String(x === b && x.getAttribute('aria-pressed') !== 'true')));
  const confVal = (sel) => { const b = document.querySelector(sel + ' [data-conf][aria-pressed="true"]'); return b ? +b.dataset.conf : null; };
  function renderDebrief() {
    const ev = S.mode === 'evaluation', v = S.verdicts || null, dOnly = !!S.decisionOnly;
    const go = ev && S.finished && (S.go != null ? S.go : !S.failed && S.overrides === 0), p = prog();
    const head = !ev ? `<div class="verdict inst">INSTRUCTIONAL RUN COMPLETE</div>${v ? '<p class="small">Practice, not scored.</p>' : ''}`
      : dOnly && !S.failed ? '<div class="verdict inst">DECISION-ONLY PRACTICE RESULT</div><p class="small">Correct decision recorded. The procedure measures are not applicable this run. Not an ICT sign-off.</p>'
      : `<div class="verdict ${go ? 'go' : 'nogo'}">${go ? 'GO' : 'NO-GO'}</div>`;
    const evLabel = ev && v ? `<p class="small" id="evalRunLabel">${esc(evalRunLabel(p.evalRuns))} · VITAL Evaluation run — training aid practice result.</p>` : '';
    const reason = S.failed ? `<p class="reason"><b>${esc(errorTitle(pkg, S.failed.code))}</b> (${esc(stepTitle(pkg, S.failed.step))}). ${esc(pkg.aarText?.(S.errorLog.find((e) => e.code === S.failed.code) || { code: S.failed.code }, S) || pkg.ERRORS[S.failed.code]?.coach || '')}</p>` : '';
    const ovr = S.overrides ? `<p class="reason">Instructor overrides used (${S.overrides}) — run not eligible for GO.</p>` : '';
    const ids = planIds(), inPlan = new Set(ids);
    const rows = ids.map((id, i) => { const st = byId(id), c = S.completed[id], n = S.errors[id] || 0; return `<tr><td>${i + 1}</td><td>${esc(st.title)}</td><td class="${c ? 'ok' : st.optional ? '' : 'bad'}">${c ? '✓ Done' : st.optional ? '– Not done' : '✕ Not done'}</td><td class="num">${n}</td></tr>`; }).join('');
    const errs = S.errorLog.length ? S.errorLog.map((e) => { const aar = (e.critical || e.nogo) && pkg.aarText ? pkg.aarText(e, S) : ''; return `<li><span class="mono">${mmss(e.t)}</span> ${esc(stepTitle(pkg, e.step))} — ${esc(errorTitle(pkg, e.code))}${e.critical ? ' <b>(critical)</b>' : e.nogo ? ' <b>(NO-GO item)</b>' : ''}${aar ? `<br><small>${esc(aar)}</small>` : ''}</li>`; }).join('') : '<li>No errors logged.</li>';
    const objs = pkg.OBJECTIVES.map((o) => { const st = o.steps.filter((id) => inPlan.has(id)); if (!st.length) return `<li><span>–</span>${esc(o.text)} <small>(not part of this run)</small></li>`; const done = st.every((id) => S.completed[id] || byId(id).optional); const n = st.reduce((a, id) => a + (S.errors[id] || 0), 0); return `<li class="${!done ? 'bad' : n ? 'warn' : 'ok'}"><span>${!done ? '✕' : n ? '⚠' : '✓'}</span>${esc(o.text)}${n ? ` <small>(${n} error${n > 1 ? 's' : ''})</small>` : ''}</li>`; }).join('');
    const meas = v ? `<h3>Measures</h3><div class="scroll"><table id="measureTable"><thead><tr><th>Measure</th><th>Result</th></tr></thead><tbody>${v.map((m) => `<tr><td>${esc(m.title)}</td><td class="${m.verdict === MEASURE_GO ? 'ok' : m.verdict === MEASURE_NA ? '' : 'bad'}">${ev ? esc(m.verdict) + (m.note ? ` <small>(${esc(m.note)})</small>` : '') : 'Practice'}</td></tr>`).join('')}</tbody></table></div>` : '';
    const tms = Object.keys(S.timers).length ? `<ul class="small" id="timerLines">${Object.entries(timerRec()).map(([id, r]) => `<li>${esc(pkg.TIMERS[id].label)} ${mmss(r.active)} active (limit ${mmss(r.limit)}${r.done ? '' : '; not completed'})${r.over ? ' — over the limit' : ''} · Simulation Guide paused ${mmss(r.paused)}, not counted · total ${mmss(r.active + r.paused)}${ev ? '' : ' (information only)'}</li>`).join('')}</ul>` : '';
    const notes = pkg.aarNotes ? pkg.aarNotes(api) : '';
    let btns;
    if (laneCtx) btns = `<button class="primary" data-a="lanenext">${laneCtx.pos + 1 < laneCtx.n ? `Next task (${laneCtx.pos + 2} of ${laneCtx.n}) →` : 'Finish lane →'}</button><button data-a="back">Leave lane</button>`;
    else if (ev && go) btns = p.testPassPending ? '<button class="primary" data-a="done">Complete task →</button>' : '<button class="primary" data-a="quiz">Knowledge check →</button>';
    else if (ev) btns = '<button class="primary" data-a="eval">Retry evaluation</button><button data-a="inst">Practice (instructional)</button>';
    else btns = '<button class="primary" data-a="eval">Start evaluation</button><button data-a="quiz">Knowledge check</button>';
    const extra = (pkg.debriefStats?.(api) || []).map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('');
    const post = ev && S.runUuid && !laneCtx ? (S.confPost !== undefined ? '<p class="small ok" id="confPost">Confidence recorded — thank you.</p>' : confRow('confPost', 'How confident do you feel now?')) : '';
    $('#debriefBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · AFTER-ACTION REVIEW</p><h1>${esc(pkg.TASK.short)}</h1>${head}${evLabel}${reason}${ovr}${post}
    <div class="stats"><div><small>Time on task</small><b>${mmss(S.simTime)}</b></div><div><small>Errors</small><b>${S.totalErrors}</b></div>${extra}</div>
    ${ev ? `<p class="note" id="guidePaused">${esc(pausedText(guideClock.total, mmss))}. Time on task does not include it.</p>` : ''}
    ${meas}${tms}${notes}
    <h3>Steps</h3><div class="scroll"><table><thead><tr><th>#</th><th>Step</th><th>Status</th><th class="num">Errors</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h3>Error log</h3><ul class="elog">${errs}</ul><h3>Objectives</h3><ul class="checks">${objs}</ul>
    <h3>What you just practiced</h3><p>${esc(pkg.TASK.summary)}</p>
    <h3>Key safety points</h3><ul>${li(pkg.TASK.safety)}</ul>
    ${pkg.TASK.modelNote ? `<p class="note">${esc(pkg.TASK.modelNote)}</p>` : ''}
    <div class="row">${btns}<button data-a="aar">Copy AAR (JSON)</button><button data-a="back">Back to catalog</button></div>`;
  }
  // Post-run confidence: one tap records it against this run (separate event: run.completed is already written).
  $('#s-debrief').addEventListener('click', (e) => { const c = e.target.closest('#confPost [data-conf]'); if (c && S?.runUuid && S.confPost === undefined) { S.confPost = +c.dataset.conf; store.append('run.confidence', { ict: pkg.id, run: S.runUuid, confidence_post: S.confPost }); $('#confPost').outerHTML = '<p class="small ok" id="confPost">Confidence recorded — thank you.</p>'; } });
  $('#s-debrief').addEventListener('click', (e) => { const a = e.target.closest('button[data-a]')?.dataset.a; if (!a) return; if (a === 'quiz') startQuiz(); if (a === 'eval') startSim('evaluation'); if (a === 'inst') startSim('instructional'); if (a === 'done') renderDone(); if (a === 'back') bus.emit('runner:exit'); if (a === 'lanenext' && laneCtx) bus.emit('lane:next', { session: laneCtx.session }); if (a === 'aar') copyAAR(e.target); });

  // ---------- knowledge check ----------
  function startQuiz() {
    const seed = (Date.now() ^ 0x5bd1e995) >>> 0, r = mulberry32(seed);
    const items = shuffle(pkg.QUESTION_BANK.slice(), r).slice(0, pkg.QUIZ.perAttempt).map((q) => ({ q, order: q.tf ? [0, 1] : shuffle([...q.c.keys()], r), sel: null }));
    quiz = { seed, items, cur: 0 }; log('quiz_start', { seed, ids: items.map((i) => i.q.id) }); renderQuiz(); show('s-quiz');
  }
  function renderQuiz() {
    const it = quiz.items[quiz.cur], n = quiz.items.length, last = quiz.cur === n - 1, all = quiz.items.every((i) => i.sel != null);
    $('#quizBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · KNOWLEDGE CHECK</p><div class="qprog"><span>Question ${quiz.cur + 1} of ${n}</span><span>${quiz.items.filter((i) => i.sel != null).length} answered</span></div><div class="bar"><i style="width:${((quiz.cur + 1) / n) * 100}%"></i></div>
    <h2 id="qh">${esc(it.q.q)}</h2><div class="choices" role="radiogroup" aria-labelledby="qh">${it.order.map((ci, k) => `<button role="radio" aria-checked="${it.sel === ci}" class="choice${it.sel === ci ? ' sel' : ''}" data-c="${ci}"><kbd class="ck">${'ABCD'[k]}</kbd><span>${esc(it.q.c[ci])}</span></button>`).join('')}</div>
    <div class="row"><button data-q="back"${quiz.cur === 0 ? ' disabled' : ''}>← Back</button>${last ? `<button class="primary" data-q="submit"${all ? '' : ' disabled'}>Submit test</button>` : `<button class="primary" data-q="next"${it.sel == null ? ' disabled' : ''}>Next →</button>`}</div>
    <p class="small"><button type="button" class="linkbtn" data-issue>Report an issue with this question</button></p>
    <p class="note">${pkg.QUIZ.passPct}% required to pass. No feedback until you submit.<span class="keys"> Keys: A–D to answer, Enter for next, ← to go back.</span></p>`;
  }
  // Phase 3.4: the step panel and each question can be reported; main.js owns the dialog and the outbox.
  $('#inst').addEventListener('click', (e) => { if (e.target.closest('[data-issue]') && pkg && S) bus.emit('issue:open', { ict: pkg.id, step: step()?.id }); });
  $('#s-quiz').addEventListener('click', (e) => { if (e.target.closest('[data-issue]') && pkg && quiz) bus.emit('issue:open', { ict: pkg.id, question: quiz.items[quiz.cur].q.id }); });
  $('#s-quiz').addEventListener('click', (e) => { if (!quiz) return; const c = e.target.closest('[data-c]'); if (c) { quiz.items[quiz.cur].sel = +c.dataset.c; renderQuiz(); return; } const a = e.target.closest('[data-q]')?.dataset.q; if (a === 'next') quiz.cur++; if (a === 'back') quiz.cur--; if (a) { if (a === 'submit') return submitQuiz(); renderQuiz(); } });
  window.addEventListener('keydown', (e) => {
    if (!quiz || $('#s-quiz').hidden || e.target.closest('input,select,textarea')) return;
    const it = quiz.items[quiz.cur], k = e.key.toLowerCase(), idx = '1234abcd'.indexOf(k) % 4;
    if (idx >= 0 && '1234abcd'.includes(k) && idx < it.order.length) { it.sel = it.order[idx]; renderQuiz(); e.preventDefault(); return; }
    const btn = (q) => $(`#quizBody [data-q=${q}]`);
    if ((e.key === 'Enter' || e.key === 'ArrowRight') && (btn('next') || btn('submit')) && !(btn('next') || btn('submit')).disabled) { (btn('next') || btn('submit')).click(); e.preventDefault(); }
    if (e.key === 'ArrowLeft' && btn('back') && !btn('back').disabled) { btn('back').click(); e.preventDefault(); }
  });
  let lastTest = null, missed = [];
  function submitQuiz() {
    const items = quiz.items, correct = items.filter((i) => i.sel === i.q.a).length, pass = (correct / items.length) * 100 >= pkg.QUIZ.passPct;
    lastTest = { correct, total: items.length, pass };
    missed = [...new Set(items.filter((i) => i.sel !== i.q.a).map((i) => i.q.step))].sort((a, b) => sIdx(a) - sIdx(b));
    if (!pass) practicedFor = null;
    log('quiz_submit', { correct, pass }); store.append('test.submitted', { ict: pkg.id, correct, total: items.length, pass, seed: quiz.seed, missedSteps: missed });
    renderResults(); show('s-results');
  }
  function renderResults() {
    const { correct, total, pass } = lastTest, p = prog();
    const list = quiz.items.map((it, n) => { const ok = it.sel === it.q.a, st = pkg.STEPS[sIdx(it.q.step)]; return `<li class="${ok ? 'ok' : 'bad'}"><p class="qq"><span>${ok ? '✓' : '✕'}</span> ${n + 1}. ${esc(it.q.q)}</p><p>Your answer: <b>${esc(it.q.c[it.sel])}</b></p>${ok ? '' : `<p>Correct: <b>${esc(it.q.c[it.q.a])}</b></p><p class="why">${esc(it.q.why)}</p>`}<p class="small">Linked to Step ${sIdx(it.q.step) + 1}: ${esc(st.title)}</p></li>`; }).join('');
    const btn = pass ? (p.simGoPending ? '<button class="primary" data-r="done">Complete task →</button>' : '<p class="reason">Knowledge check passed. A GO also requires a clean Evaluation run.</p><button class="primary" data-r="eval">Start evaluation →</button>') : '<button class="primary" data-r="remed">Remedial training →</button>';
    $('#resultsBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · RESULTS</p><h1>Knowledge check</h1><div class="verdict ${pass ? 'go' : 'nogo'}">${pass ? 'PASS' : 'FAIL'}</div><p class="score">${correct} / ${total} correct · ${pkg.QUIZ.passPct}% required</p><ol class="review">${list}</ol><div class="row">${btn}</div>`;
  }
  $('#s-results').addEventListener('click', (e) => { const a = e.target.closest('[data-r]')?.dataset.r; if (a === 'done') renderDone(); if (a === 'eval') startSim('evaluation'); if (a === 'remed') { renderRemed(); show('s-remed'); } });
  function renderRemed() {
    const ok = practicedFor != null;
    const cards = missed.map((id) => { const st = pkg.STEPS[sIdx(id)]; return `<li class="rcard"><p class="small">Step ${sIdx(id) + 1}</p><h3>${esc(st.remediation.title)}</h3><p>${esc(st.remediation.desc)}</p><div class="hints">${st.remediation.hints.map((h, i) => `<button class="hint" data-h="${esc(h)}">Hint ${i + 1}</button>`).join('')}</div></li>`; }).join('');
    $('#remedBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · REMEDIAL TRAINING</p><h1>Targeted practice</h1><p>Your missed questions map to ${missed.length} step${missed.length > 1 ? 's' : ''}. Practice only those steps in guided 3D, then retake a fresh randomized test.</p><ul class="rlist">${cards}</ul>
    <div class="row"><button class="${ok ? '' : 'primary'}" data-m="practice">${ok ? 'Practice again' : 'Practice these steps (guided 3D)'}</button><button class="${ok ? 'primary' : ''}" data-m="retake"${ok ? '' : ' disabled'}>Retake test (new set)</button></div>${ok ? '' : '<p class="note">Retake unlocks after targeted practice.</p>'}`;
  }
  $('#s-remed').addEventListener('click', (e) => { const h = e.target.closest('.hint'); if (h) { h.outerHTML = `<span class="hintTxt">${esc(h.dataset.h)}</span>`; return; } const a = e.target.closest('[data-m]')?.dataset.m; if (a === 'practice') startSim('instructional', missed.map(sIdx)); if (a === 'retake') startQuiz(); });

  // ---------- completion ----------
  function renderDone() {
    const p0 = prog();
    if (!p0.eligible) { // never a silent dead end: say what is missing and offer the next action
      const need = [!p0.simGoPending && 'a GO in Evaluation mode', !p0.testPassPending && 'a passed knowledge check'].filter(Boolean).join(' and ');
      log('completion_blocked', { simGo: p0.simGoPending, test: p0.testPassPending });
      $('#doneBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · Completion</p><h1>Not yet complete</h1><p class="lead">Task completion needs ${need} since your last completion.</p>
        <div class="row">${!p0.simGoPending ? '<button class="primary" data-d="eval">Start evaluation</button>' : '<button class="primary" data-d="quiz">Knowledge check</button>'}<button data-d="dash">Return to dashboard</button></div>`;
      show('s-done'); return;
    }
    store.append('ict.completed', { ict: pkg.id, version: pkg.version });
    const p = prog(), ev = p0.lastEval;
    // Additional skill (Non-ICT, D4 addendum): a practice record only — no sustainment date, no trainer sign-off, no ICT credit wording.
    const skill = kindOf(pkg) === 'skill';
    $('#doneBody').innerHTML = `<p class="kicker">${esc(taskNumberLabel(pkg))} · COMPLETION</p><h1>${esc(pkg.TASK.short)}</h1><div class="verdict go big">${skill ? 'SKILL PRACTICE COMPLETE · GO' : 'TASK COMPLETE · GO'}</div>
    <div class="stats"><div><small>Evaluation time</small><b>${ev ? mmss(ev.time) : '—'}</b></div><div><small>Errors</small><b>${ev ? ev.errors : '—'}</b></div><div><small>Knowledge check</small><b>${lastTest ? `${lastTest.correct}/${lastTest.total}` : 'PASS'}</b></div>${skill ? '' : `<div><small>Sustain by</small><b>${fmtDate(p.dueAt)}</b></div>`}</div>
    <h3>Record</h3><p>Saved to your training record and synced to your VITAL account${store.persistent ? '' : ' (this browser blocks storage — export before closing)'}. Export it from Records as xAPI statements.</p>
    ${skill ? '<div class="callout info"><b>Supplements hands-on training; practise with a qualified trainer.</b></div>' : '<div class="callout info"><b>Hands-on validation still required.</b> Print the completion record and have a qualified trainer observe and sign the hands-on performance.</div>'}
    <div class="row"><button class="primary" data-d="print">${skill ? 'Print practice record' : 'Print completion record'}</button><button data-d="dash">Return to dashboard</button><button data-d="aar">Copy AAR (JSON)</button></div>`;
    printData = { ev, test: lastTest, dueAt: p.dueAt };
    show('s-done');
  }
  $('#s-done').addEventListener('click', (e) => { const a = e.target.closest('[data-d]')?.dataset.d; if (a === 'aar') copyAAR(e.target); if (a === 'print') printRecord(); if (a === 'dash') bus.emit('runner:exit', { to: 'dashboard' }); if (a === 'cat') bus.emit('runner:exit', { to: 'catalog' }); if (a === 'eval') startSim('evaluation'); if (a === 'quiz') startQuiz(); });
  let printData = null;
  function printRecord() {
    const t = pkg.TASK, L = store.learner, d = printData || {}, now = new Date();
    const skill = kindOf(pkg) === 'skill'; // Additional skill (Non-ICT, D4 addendum): practice record — no number, no sustainment, no trainer block
    const head = `<table><tr><th>${skill ? 'Skill' : 'Task'}</th><td>${esc(t.title)}</td></tr><tr><th>${skill ? 'Type' : 'Task number'}</th><td>${skill ? 'Additional skill (Non-ICT) — no ICT task number' : esc(t.number)}${t.verified ? '' : ' (pending SME verification)'}</td></tr>
      <tr><th>Soldier</th><td>${esc(L.name || '________________________')}</td></tr><tr><th>Unit</th><td>${esc(L.unit || '________________________')}</td></tr><tr><th>Learner ID</th><td>${esc(L.id)}</td></tr>
      <tr><th>Simulation (evaluation)</th><td>GO · ${d.ev ? mmss(d.ev.time) : '—'} · ${d.ev ? d.ev.errors : '—'} errors</td></tr><tr><th>Knowledge check</th><td>${d.test ? `${d.test.correct}/${d.test.total}` : 'PASS'} (100% required)</td></tr>
      <tr><th>Completed</th><td>${fmtDate(now.getTime())}</td></tr>${skill ? '' : `<tr><th>Sustain by</th><td>${d.dueAt ? fmtDate(d.dueAt) : '—'}</td></tr>`}<tr><th>Package</th><td>${esc(pkg.id)}@${esc(pkg.version)}</td></tr></table>`;
    $('#printRec').innerHTML = skill
      ? `<h1>Additional Skill Practice Record</h1><p class="pr-sub">VITAL · training aid — supplements hands-on training</p>${head}
      <p class="pr-note">Additional skill (Non-ICT) practice record — training aid. Not an ICT, not Table credit, not an official training record. Simulator and knowledge-check results only.</p>`
      : `<h1>ICT Completion Record</h1><p class="pr-sub">VITAL · training aid — supplements hands-on training</p>${head}
      <h2>Hands-on validation (trainer)</h2><p>Performed the task to standard on a trainer/manikin under observation:  ☐ GO   ☐ NO-GO</p>
      <div class="sig"><div>Trainer name / rank</div><div>Signature</div><div>Date</div></div>
      <p class="pr-note">This record documents simulator and knowledge-check completion only. Credit for the ICT requires hands-on validation by a qualified trainer IAW unit SOP. Real patient care follows current clinical guidelines and unit SOP.</p>`;
    log('print_record'); window.print();
  }
  async function copyAAR(btn) {
    const aar = { engine: 'VITAL', package: `${pkg.id}@${pkg.version}`, kind: kindOf(pkg), task: kindOf(pkg) === 'ict' ? pkg.TASK.number : null, learner: store.learner.id, generated: new Date().toISOString(), events: runLog };
    try { await navigator.clipboard.writeText(JSON.stringify(aar, null, 1)); btn.textContent = 'Copied ✓'; }
    catch { btn.textContent = 'Clipboard blocked — text shown below'; const row = btn.closest('.row'); if (!row.nextElementSibling?.matches('pre.code')) { const pre = document.createElement('pre'); pre.className = 'code'; pre.tabIndex = 0; pre.textContent = JSON.stringify(aar, null, 1); row.after(pre); } }
  }
  function statusLabel(s) { return { 'not-started': 'Not started', 'in-progress': 'In progress', complete: 'Complete · GO', due: 'Sustainment due', overdue: 'Overdue' }[s] || s; }

  return { open, close, get active() { return !!pkg; }, get lane() { return laneCtx; }, get pkg() { return pkg; }, get S() { return S; }, get scene() { return scene; }, startSim, statusLabel, setPrefs(p) { Object.assign(app, p); if ('sound' in p) $('#soundBtn')?.setAttribute('aria-pressed', !!p.sound); } };
}
