// player.js — runs one practice lane, trauma or medical: loads the scene, keeps the run clock, hands the pointer to the action in use, passes
// every completed action to the lane's rules (its state.js) and saves the result. It decides nothing about right or wrong: the lane's state.js
// and score.js do. Training aid; supplements hands-on training.
//
// `def` is everything that belongs to one lane (trauma/player.js, medical/player.js):
//   IDS, SPEECH, words        names and words: content.js and the lane's own screen words
//   rules                     { newState, apply, P (physiology.js), finalize, ends (how a run can end by itself) }
//   lesson                    what the coach teaches: { STAGES, STEPS, FIXES, KIT, cite, sheet, summary, end }
//   files, stage, parts, props, sound        make the scene and its sounds
//   ACTIONS, actionsAt        what the medic can do, and what can be done at one place on him
//   first(me)                 how he is before Begin; arrive(L): the moment the run starts
//   effort(v), tint(me, v, k), hear(me, v), frame(me, dt, act), talk(me, who, text)     every frame, and when someone speaks
//   snap(me, api), undo(me, s)              what Show me must put back, besides where things are
//   uncover(me, action), cover(me)          make room for an action, and put it back after
//
// Time: the run clock is real time from Begin. It stands still only while the Simulation Guide is open (D4), and that time is recorded.
// Leaving the browser tab opens the guide, so a hidden tab never runs the clock.
// Nothing about him is shown that the medic did not check, and nothing here says whether a step was right: that is for the review.
//
// Two ways to run it (D41). Evaluation is all of the above. Instruction hands the same scene, actions and rules to the coach (coach.js):
// no clock on the screen, no score, no GO or NO-GO, and nothing saved but how far the medic got (lane.coached).
import { THREE } from '../engine/render.js';
import { newUuid, mmss } from '../engine/util.js';
import { createPauseClock } from '../engine/guide.js';
import { createScreen } from './screen.js';
import { createCoach } from './coach.js';

const STOPPED = Symbol('put down'), TAP_SEC = 0.45, MAX_STEP = 0.05; // the picture moves on at most this much a frame; the run clock always keeps real time
const SETTLE_MS = 4000, REST_MS = 45; // behind the start page the picture is drawn in full until its sharpness has settled, then about 20 times a second
const PIXELS = [1.25, 1, 0.85, 0.7, 0.55], SLOW_MS = 40, FAST_MS = 19; // picture sharpness steps down on a slow computer; nothing else changes

export function createLane(def, { store, sound = () => true, reduced = () => false, dpr = () => window.devicePixelRatio || 1, review, lost = () => {} }) {
  const { IDS, SPEECH, ACTIONS } = def, { newState, apply, P, finalize } = def.rules, { STAGES } = def.lesson; let L = null, raf = 0;

  // go: { mode: 'teach' or 'test', stage } starts at once when the scene is ready (Start again, Start here); without it the start page waits.
  function open(go = null) {
    if (L) return;
    const me = L = { mode: null, go, state: newState(), t: 0, running: false, paused: false, over: false, session: null, notes: [], flags: {}, seals: {}, waits: new Set(), act: null, pick: null };
    me.screen = createScreen({
      begin, teach, radio: (mode) => { me.sound.start(); me.screen.radio(mode); }, squelch: () => me.sound.radio(), place: (p) => me.stage.onScreen(p), coach: coachKey, reached, leave: () => { location.hash = '#lanes'; }, guide: openGuide, closeGuide, retry: load, use, put: () => put(), chip: (id) => { me.act?.chip?.(id); refresh(); }, spot: runSpot, sheet: (d) => me.act?.form?.(d),
      sound: () => { me.sound.set(!me.sound.enabled); return me.sound.enabled; }, down: pointer('down'), move: pointer('move'), up: pointer('up'), key,
    }, def.words, def.lesson);
    me.sound = def.sound({ on: sound() }); me.screen.sound(me.sound.enabled); me.guide = createPauseClock();
    document.body.classList.add('in-ict', 'in-lane'); document.addEventListener('visibilitychange', hidden); window.addEventListener('resize', fit); me.screen.canvas.addEventListener('webglcontextlost', gone); if (go) me.screen.again(); load();
  }
  function load() {
    const me = L; me.screen.brief('loading');
    def.files().then((files) => new Promise((go) => setTimeout(() => go(files), 30))).then(async (files) => {
      if (L !== me) return; const stage = await def.stage(me.screen.canvas, files, { calm: reduced(), told: (k) => { if (L !== me) throw STOPPED; me.screen.loading(k); } }); if (L !== me) { stage.dispose(); return; }
      me.stage = stage; me.him = me.stage.him; me.med = me.stage.med; me.parts = me.stage.parts = def.parts(me.him); me.props = def.props(me.stage); me.med.gloves(true); await me.stage.warm(me.props.everything()); if (L !== me) return; me.screen.kit(me.stage.pictures(me.props.kit())); me.med.gloves(false); await me.stage.warm(); if (L !== me) return; def.first(me);
      me.sharp = 1; fit(); me.stage.step(0); me.stage.step(0.02); last = me.ready = performance.now(); raf = requestAnimationFrame(frame); me.screen.brief('ready'); if (me.go?.mode === 'teach') teach(me.go.stage); else if (me.go?.mode === 'test') { me.sound.start(); me.screen.radio('test'); }
    }).catch((e) => { if (L !== me) return; console.warn(`[${IDS.kind} lane] did not load:`, e?.message || e); me.screen.brief('failed'); });
  }
  function fit() { if (!L?.stage) return; const c = L.screen.canvas; L.stage.size(c.clientWidth || innerWidth, c.clientHeight || innerHeight, Math.min(PIXELS[L.sharp], dpr())); }

  // Evaluation: the clock starts here, when the medic presses Begin.
  function begin() {
    if (!L?.stage || L.running) return;
    L.mode = 'test'; L.session = newUuid(); L.running = true; L.guide.reset(); L.sound.start();
    store.append('lane.started', { session: L.session, lane: IDS.lane, kind: IDS.kind, v: IDS.v, title: IDS.title, order: [IDS.run], limit: null, randomize: false, seed: null, source: 'self' });
    L.screen.begun('test'); def.arrive(api()); refresh(true);
  }
  // Instruction, from any stage already reached.
  function teach(stage = 1) {
    if (!L?.stage || L.running) return; const first = Math.min(Math.max(1, Math.round(+stage) || 1), Math.min(STAGES.length, reached() + 1)), me = L;
    me.mode = 'teach'; me.session = newUuid(); me.running = true; me.guide.reset(); me.sound.start(); me.screen.begun('teach'); me.rush = first > 1; def.arrive(api()); me.rush = false; act({ type: 'coach', still: true });
    me.coach = createCoach(me, {
      use, put, ready, wait: (sec) => wait(sec), quiet, stopped: (e) => e === STOPPED, rush, snap, undo, box, reached, touching: () => grab === 'act',
      skip: (sec) => { act({ type: 'coach', still: false }); me.t += sec; act({ type: 'coach', still: true }); }, // the film cuts ahead: his own physiology runs for that long
      saved: (n, finished) => store.append('lane.coached', { session: me.session, lane: IDS.lane, kind: IDS.kind, v: IDS.v, stage: n, finished }),
    }, me.screen.coach, { ...def.lesson, P }); quiet(me.coach.start(first));
  }
  // The furthest stage finished in Instruction, on any device.
  function reached() { return store.view.reduce((n, e) => (e.type === 'lane.coached' && e.lane === IDS.lane && Number.isInteger(e.stage) ? Math.max(n, e.stage) : n), 0); }
  // A press on the coach's card, bar or closing screen.
  function coachKey(name, value) {
    if (!L) return; const c = L.coach;
    if (name === 'again') { const go = { mode: value === 'test' ? 'test' : 'teach', stage: +value || 1 }; close(); open(go); return; }
    if (!c || L.paused) return; if (name === 'show') quiet(c.show()); else if (name === 'stop') c.stopShow(); else if (name === 'buttons') c.buttons(); else if (name === 'go') c.go(); else if (name === 'chip') c.chip(value); else if (name === 'spot') runLabel(value); else c.press(name, value);
  }
  // Left before handoff: saved as left early, with no GO or NO-GO. silent = not saved (nobody is signed in any more).
  function close(silent) {
    if (!L) return; const me = L;
    if (me.running && !me.over && me.mode === 'test' && !silent) store.append('lane.abandoned', { session: me.session, at: 0 });
    cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('resize', fit); me.coach?.close(); stopWaits(true); me.act = null; me.sound.close(); me.stage?.dispose(); me.screen.close(); document.body.classList.remove('in-ict', 'in-lane'); L = null;
  }
  // The graphics chip reset, so the picture is gone. The clock must not run on behind a dead picture: the lane closes, Evaluation is saved as left early, and
  // lost() says so. (Closing a lane gives its picture up too; by then it is no longer the open one. A run already handed off keeps its result.)
  function gone(e) { if (!L || L.over || L.screen.canvas !== e.target) return; close(); location.hash = '#lanes'; lost(); }
  function finish() {
    if (L.mode === 'teach') return; // the coach closes Instruction: nothing is scored
    const r = finalize(L.state), id = L.session; L.over = true; store.append('lane.completed', { session: id, ...r.record }); review.keep(id, r);
    L.sound.pause(true); L.screen.ending(() => { location.hash = `#lanes-${id}`; }, L.state.ended);
  }

  // ---------- time ----------
  let last = 0, slow = 0, seen = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame); if (L?.stage?.behind() || L?.rush) return; // the time is not lost: the next picture counts it
    const resting = L?.stage && !L.running && now - L.ready > SETTLE_MS; if (resting && now - last < REST_MS) return;
    const real = Math.max(0, (now - last) / 1000); last = now; if (!L?.stage || L.paused) return;
    tick(Math.min(real, MAX_STEP), real); if (resting) return;
    slow += (real * 1000 - slow) * 0.05; if (++seen > 90) { const to = slow > SLOW_MS && L.sharp < PIXELS.length - 1 ? L.sharp + 1 : slow < FAST_MS && L.sharp > 0 ? L.sharp - 1 : L.sharp; if (to !== L.sharp) { L.sharp = to; fit(); } seen = 0; }
  }
  function tick(dt, real) {
    if (L.running && !L.over) { L.t += real; L.screen.clock(mmss(L.t)); }
    const v = P.vitalsAt(L.state.log, L.t), s = P.simulate(L.state.log, L.t), effort = L.effort = def.effort(v); def.tint(L, v, 1 - Math.exp(-dt * 0.8));
    L.breath = s.breath % 1; L.pulse = s.pulse; L.stage.setLife({ rate: v.rr, effort, phase: L.running ? s.breath : undefined }); L.parts.fresh();
    if (grab === 'wait' && !L.stage.moving()) { grab = L.act?.down?.(at(...held)) ? 'act' : { x: held[0], y: held[1] }; L.screen.gripping(grab === 'act' ? 'act' : 'look'); }
    L.stage.setCovered(...L.screen.covered()); for (const w of [...L.waits]) if (L.t >= w.until) { L.waits.delete(w); w.ok(); }
    (L.demo || L.act)?.frame?.(dt, v, real); for (const f of L.after || []) f(dt, v); if (!L) return; if (!L.rush) L.coach?.frame(dt); L.stage.step(dt); L.parts.fresh();
    if (L.rush) return; def.frame?.(L, dt, act); if (!L || L.over) return; L.sound.frame(L.t, { breath: L.breath, rate: v.rr, effort, steth: L.steth || null, ...def.hear(L, v) });
  }
  // Wait some run time inside an action. Ends quietly if the medic puts the thing down first.
  // own: the wait belongs to the action in hand (its turn) or to Show me; the coach's own waits have none, and only closing the lane ends them.
  const wait = (sec, turn) => new Promise((ok, no) => (!L || (turn != null && turn !== L.turn) ? no(STOPPED) : L.waits.add({ until: L.t + sec, ok, no, own: turn })));
  const stopWaits = (all) => { for (const w of [...L.waits]) if (all || (w.own != null && typeof w.own !== 'object')) { L.waits.delete(w); w.no(STOPPED); } };
  const quiet = (p) => Promise.resolve(p).catch((e) => { if (e !== STOPPED) throw e; });

  // ---------- Simulation Guide ----------
  function openGuide() { if (!L?.running || L.over || L.paused) return; L.paused = true; L.guide.open(); L.sound.pause(true); L.screen.guide(true); }
  function closeGuide() { if (!L?.paused) return; const sec = L.guide.close(); L.paused = false; last = performance.now(); L.sound.pause(false); L.screen.guide(false); if (sec >= 0.05 && L.mode === 'test') act({ type: 'guide', sec: Math.round(sec * 10) / 10 }); }
  const hidden = () => { if (document.hidden) openGuide(); };

  // ---------- actions ----------
  // One completed action, passed to the rules. Returns what the check found.
  function act(action) {
    const r = apply(L.state, action, L.t); L.state = r.state; const f = r.findings[0] || null;
    if (f?.speech && f.speech !== L.lastSpeech) L.lastSpeech = f.speech;
    if (def.rules.ends.includes(L.state.ended)) finish();
    return { ...(L.state.log.at(-1)?.result || {}), finding: f };
  }
  // What an action module can use. `tell` is a caption; `note` is also kept in the medic's own notes, with the time.
  // kept: what an action had done so far, when it is picked up again. box: Show me, where everything written goes to a copy.
  const api = (turn = null, { kept = null, box: B = null } = {}) => { const me = L, hush = !!B || !!L.rush; return {
    get t() { return L.t; }, get log() { return (B || L).state.log; }, kept, get goal() { return L.coach?.goal || null; }, check: L.coach && !hush ? L.coach.check : null, get stage() { return L.stage; }, get him() { return L.him; }, get med() { return L.med; }, get parts() { return L.parts; }, get props() { return L.props; }, get flags() { return (B || L).flags; }, get seals() { return (B || L).seals; }, get sound() { return me.rush ? SILENT : L.sound; }, get breath() { return L.breath; }, get pulse() { return L.pulse; }, get effort() { return L.effort; }, get notes() { return L.notes; },
    vitals: () => P.vitalsAt(L.state.log, L.t), oxNow: () => P.oximeter(L.state.log, L.t, L.state.log.filter((e) => e.type === 'oxOn').at(-1)?.t ?? null), basis: (x, y, z) => new THREE.Matrix4().makeBasis(x, y, z), act: B ? B.act : act, wait: B ? B.wait : (sec) => wait(sec, turn), tell: (who, text) => { if (hush || L !== me) return; L.screen.say(who, text); def.talk?.(L, who, text); }, reduced: reduced() || !!L.rush,
    note(text) { if (B) return; L.notes.push({ t: L.t, text }); if (!hush) L.screen.say('find', text); L.screen.notes(L.notes.map((n) => [mmss(n.t), n.text])); },
    speaks(f) { if (f?.says && !hush) L.screen.say('him', f.says); },
    steth: (v) => { L.steth = v; }, sheet: (html, opts) => { if (!hush) L.screen.sheet(html, opts); }, closeSheet: () => L.screen.sheet(null), refresh: B ? () => {} : refresh, done: () => { if (B) B.finished = true; else if (turn === L?.turn) put(); }, always: (f) => { (L.after ||= []).push(f); B?.always.push(f); return () => { L.after = L.after.filter((x) => x !== f); }; },
    view: (v, sec) => L.stage.goView(v, sec), over: () => L !== me || L.over,
  }; };
  const SILENT = new Proxy({}, { get: () => () => {} }); // no sound while earlier steps are played at once

  // Plays `work` at once, without drawing or waiting: earlier steps, when Instruction starts at a later stage. Same clock, same rules, same movements.
  async function rush(work) {
    const me = L, pipe = new MessageChannel(), breath = () => new Promise((ok) => { pipe.port1.onmessage = ok; pipe.port2.postMessage(0); }); let over = false, error = null; me.rush = true; me.stage.hurry(true);
    work((sec) => wait(sec)).catch((e) => { error = e; }).finally(() => { over = true; });
    while (!over) { const next = Math.min(...[...me.waits].map((w) => w.until)), dt = Number.isFinite(next) ? Math.min(0.5, Math.max(0.01, next - me.t + 0.002)) : 0.1; tick(dt, dt); await breath(); if (L !== me) return; }
    me.rush = false; me.stage.hurry(false); last = performance.now(); if (error) throw error;
  }
  // Show me: a copy of everything an action can write to. Its results come from the same rules (state.js), on a copy of the run.
  function box(kept) {
    const me = L, B = { state: me.state, flags: { ...me.flags }, seals: { ...me.seals }, always: [], finished: false, over: false };
    B.act = (action) => { const r = apply(B.state, action, me.t); B.state = r.state; return { ...(B.state.log.at(-1)?.result || {}), finding: r.findings[0] || null }; };
    B.wait = (sec) => (B.over ? Promise.reject(STOPPED) : wait(sec)).then(() => { if (B.over) throw STOPPED; }); B.end = () => { B.over = true; for (const f of B.always) me.after = me.after.filter((x) => x !== f); B.always = []; };
    B.api = api(null, { kept, box: B }); return B;
  }
  // The scene before Show me, and putting it all back after.
  function snap() {
    const me = L, home = new Map(); me.stage.scene.traverse((o) => home.set(o, [o.parent, o.visible, o.position.clone(), o.quaternion.clone()]));
    return { home, at: me.him.spot.position.clone(), view: me.stage.view(), own: def.snap(me, api()) };
  }
  function undo(s) {
    const me = L, extra = []; clearHands(); me.med.away('l'); me.med.away('r'); me.steth = null; me.stage.scene.traverse((o) => { if (!s.home.has(o) && s.home.has(o.parent)) extra.push(o); }); for (const o of extra) { o.removeFromParent(); me.props.forget(o); }
    for (const [o, [parent, visible, p, q]] of s.home) { if (o.parent !== parent) { parent?.add(o); o.position.copy(p); o.quaternion.copy(q); } if (!o.isBone) o.visible = visible; }
    me.him.spot.position.copy(s.at); me.med.gloves(!!me.flags.gloves); def.undo(me, s.own); def.cover(me); me.stage.setView(s.view);
  }
  // What covers him is folded back for the work; the view goes to it.
  function ready(action, a) { def.uncover(L, action); if (a.view) quiet(L.stage.goView(a.view)); }
  function use(id, kept = null) {
    if (!L?.running || L.paused || L.over) return; const action = ACTIONS.find((a) => a.id === id); if (!action || !action.when(L.flags)) return;
    put(true); L.pick = id; const a = api(L.turn = (L.turn || 0) + 1, { kept }); L.act = action.make(a) || null; if (!L.act) { L.pick = null; refresh(); return; }
    L.act.def = action; ready(action, L.act); refresh(true);
    if (L.act.start) quiet(L.act.start());
  }
  function put(silent) { if (!L) return; L.turn = (L.turn || 0) + 1; stopWaits(); const a = L.act; if (a) L.kept = a.keep?.() || null; L.act = null; L.pick = null; L.steth = null; if (a) { a.stop?.(); def.cover(L); L.med.away('l'); L.med.away('r'); clearHands(); } L.screen.sheet(null); if (!silent) refresh(true); }
  function clearHands() { for (const s of ['l', 'r']) { const o = L.med.drop(s); if (o && !o.userData.stays) o.parent?.remove(o); } L.props.stethTube(null); }
  function runSpot(i) { const s = L?.act?.spots?.()[i]; if (!s || L.busy) return; const me = L; L.busy = true; refresh(); quiet(s.run()).finally(() => { if (L === me) { L.busy = false; if (me.act) refresh(); } }); }
  const runLabel = (label) => runSpot((L?.act?.spots?.() || []).findIndex((s) => s.label === label));
  function refresh(focus = false) {
    if (!L?.running || L.over || L.rush) return; if (L.mode === 'teach') { L.coach?.refresh(); return; } const a = L.act;
    if (a) L.screen.strip({ title: a.def.label, how: typeof a.how === 'function' ? a.how() : a.how, chips: a.chips?.() || [], spots: a.spots?.() || [], busy: !!L.busy, end: a.end || 'Put away' }, focus);
    else L.screen.dock(ACTIONS.filter((x) => x.when(L.flags)).map(({ id, tab, label }) => ({ id, tab, label })), focus);
  }

  // ---------- pointer: to the action in use, otherwise it turns the head ----------
  let grab = null, grabbed = null, held = null; // 'wait': pressed while the view is still moving; the press counts when it arrives
  function pointer(kind) {
    return (e) => {
      if (!L?.stage || !L.running || L.paused || L.over || L.busy || L.rush || L.demo) return; const p = at(e.clientX, e.clientY);
      if (kind === 'down') { if (L.act && L.stage.moving()) { grab = 'wait'; held = [p.x, p.y]; return; } const took = L.act?.down?.(p); grab = took ? 'act' : { x: p.x, y: p.y, x0: p.x, y0: p.y, t: L.t }; L.screen.gripping(took ? 'act' : 'look'); return; }
      if (!grab) { if (kind === 'move') L.act?.hover?.(p); return; }
      if (grab === 'wait') { if (kind === 'move') held = [p.x, p.y]; else grab = null; return; }
      if (kind === 'move') { if (grab === 'act') { // fast drags are followed step by step, so a quick hand misses nothing
        const q = grabbed || p, n = Math.min(24, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 14)); for (let i = 1; i < n; i++) L.act?.move?.(at(q.x + (p.x - q.x) * i / n, q.y + (p.y - q.y) * i / n)); L.act?.move?.(p); grabbed = { x: p.x, y: p.y }; } else { const k = 0.0032; L.stage.turnHead((p.x - grab.x) * k, (p.y - grab.y) * k); grab.x = p.x; grab.y = p.y; } return; }
      if (grab === 'act') L.act?.up?.(p); else if (L.mode === 'test' && !L.act && grab.x0 != null && Math.hypot(p.x - grab.x0, p.y - grab.y0) < 7 && L.t - grab.t < TAP_SEC) { const h = p.hit(); if (h) { const b = L.stage.canvasBox(); L.screen.near({ ...def.actionsAt(h, L.flags), x: p.x - b.left, y: p.y - b.top }); } } // a short press on him: what can be done there
      grab = null; grabbed = null; L.screen.gripping(null);
    };
  }
  // A spot on the screen: where it falls on him (hit: any part of him; skin: his bare skin) or on a flat surface (on).
  const at = (x, y) => { const ray = () => L.stage.sight(x, y).clone(); return { x, y, get ray() { return ray(); }, hit: () => L.parts.hit(ray()), skin: () => { const r = ray(); return L.him.hit(r.origin, r.direction); }, on: (point, normal) => { const r = ray(), d = r.direction.dot(normal); return Math.abs(d) < 1e-4 ? null : r.origin.clone().addScaledVector(r.direction, point.clone().sub(r.origin).dot(normal) / d); } }; };
  function key(e) {
    if (!L?.running || L.over) return false;
    if (e.key === 'Escape') { if (L.paused) closeGuide(); else if (L.demo) L.coach.stopShow(); else if (L.act && L.mode === 'test') put(); else return false; return true; }
    const turn = { ArrowLeft: [0.06, 0], ArrowRight: [-0.06, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (turn && !L.paused) { L.stage.turnHead(...turn); return true; }
    return false;
  }
  return { open, close, get active() { return !!L; }, get lane() { return L; }, use, put, SPEECH };
}
