// player.js — runs one trauma lane: loads the scene, keeps the run clock, hands the pointer to the action in use, passes every
// completed action to the rules (state.js) and saves the result. It decides nothing about right or wrong: state.js and score.js do.
// Training aid; supplements hands-on training.
//
// Time: the run clock is real time from Begin. It stands still only while the Simulation Guide is open (D4), and that time is recorded.
// Leaving the browser tab opens the guide, so a hidden tab never runs the clock.
// Nothing about him is shown that the medic did not check, and nothing here says whether a step was right: that is for the review.
import { THREE } from '../engine/render.js';
import { newUuid, mmss } from '../engine/util.js';
import { createPauseClock } from '../engine/guide.js';
import { IDS, SPEECH } from './content.js';
import { newState, apply } from './state.js';
import * as P from './physiology.js';
import { finalize } from './score.js';
import { loadLane } from './scene/assets.js';
import { createStage } from './scene/stage.js';
import { makeParts } from './scene/parts.js';
import { makeProps } from './scene/props.js';
import { TONE } from './scene/soldier.js';
import { createSound } from './audio.js';
import { createScreen } from './screen.js';
import { ACTIONS } from './actions/index.js';
import { arrive } from './actions/scene-safety.js';

const STOPPED = Symbol('put down'), MAX_STEP = 0.05; // the picture moves on at most this much a frame; the run clock always keeps real time
const PIXELS = [1.25, 1, 0.85, 0.7, 0.55], SLOW_MS = 40, FAST_MS = 19; // picture sharpness steps down on a slow computer; nothing else changes

export function createTraumaLane({ store, sound = () => true, reduced = () => false, dpr = () => window.devicePixelRatio || 1, review }) {
  let L = null, raf = 0;

  function open() {
    if (L) return;
    const me = L = { state: newState(), t: 0, running: false, paused: false, over: false, session: null, notes: [], flags: {}, seals: {}, waits: new Set(), act: null, pick: null };
    me.screen = createScreen({
      begin, leave: () => { location.hash = '#lanes'; }, guide: openGuide, closeGuide, retry: load, use, put: () => put(), chip: (id) => { me.act?.chip?.(id); refresh(); }, spot: runSpot, sheet: (d) => me.act?.form?.(d),
      sound: () => { me.sound.set(!me.sound.enabled); return me.sound.enabled; }, down: pointer('down'), move: pointer('move'), up: pointer('up'), key,
    });
    me.sound = createSound({ on: sound() }); me.screen.sound(me.sound.enabled); me.guide = createPauseClock();
    document.body.classList.add('in-ict', 'in-lane'); document.addEventListener('visibilitychange', hidden); window.addEventListener('resize', fit); load();
  }
  function load() {
    const me = L; me.screen.brief('loading');
    loadLane().then((files) => new Promise((go) => setTimeout(() => go(files), 30))).then(async (files) => {
      if (L !== me) return; const stage = await createStage(me.screen.canvas, files, { calm: reduced(), told: (k) => { if (L !== me) throw STOPPED; me.screen.loading(k); } }); if (L !== me) { stage.dispose(); return; }
      me.stage = stage; me.him = me.stage.him; me.med = me.stage.med; me.parts = me.stage.parts = makeParts(me.him); me.props = makeProps(me.stage); me.him.go('down', 0); me.stage.setLife({ rate: 20, effort: 0.3 });
      me.sharp = 1; fit(); me.stage.step(0); me.stage.step(0.02); last = performance.now(); raf = requestAnimationFrame(frame); me.screen.brief('ready');
    }).catch((e) => { if (L !== me) return; console.warn('[trauma lane] did not load:', e?.message || e); me.screen.brief('failed'); });
  }
  function fit() { if (!L?.stage) return; const c = L.screen.canvas; L.stage.size(c.clientWidth || innerWidth, c.clientHeight || innerHeight, Math.min(PIXELS[L.sharp], dpr())); }

  function begin() {
    if (!L?.stage || L.running) return;
    L.session = newUuid(); L.running = true; L.guide.reset(); L.sound.start();
    store.append('lane.started', { session: L.session, lane: IDS.lane, kind: IDS.kind, v: IDS.v, title: IDS.title, order: [IDS.run], limit: null, randomize: false, seed: null, source: 'self' });
    L.screen.begun(); arrive(api()); refresh(true);
  }
  // Left before handoff: saved as left early, with no GO or NO-GO.
  function close() {
    if (!L) return; const me = L;
    if (me.running && !me.over) store.append('lane.abandoned', { session: me.session, at: 0 });
    cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('resize', fit); stopWaits(); me.act = null; me.sound.close(); me.stage?.dispose(); me.screen.close(); document.body.classList.remove('in-ict', 'in-lane'); L = null;
  }
  function finish() {
    const r = finalize(L.state), id = L.session; L.over = true; store.append('lane.completed', { session: id, ...r.record }); review.keep(id, r);
    L.sound.pause(true); L.screen.ending(() => { location.hash = `#lanes-${id}`; });
  }

  // ---------- time ----------
  let last = 0, slow = 0, seen = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame); const real = Math.max(0, (now - last) / 1000); last = now; if (!L?.stage || L.paused) return;
    const dt = Math.min(real, MAX_STEP);
    if (L.running && !L.over) { L.t += real; L.screen.clock(mmss(L.t)); }
    const v = P.vitalsAt(L.state.log, L.t), s = P.simulate(L.state.log, L.t), effort = L.effort = Math.min(1, Math.max(0, (v.rr - 18) / 16)), k = 1 - Math.exp(-dt * 0.8);
    TONE.value.x += ((v.confused ? 0.9 : 0) - TONE.value.x) * k; TONE.value.y += (Math.min(1, Math.max(0, (93 - v.spo2) / 12)) - TONE.value.y) * k;
    L.breath = s.breath % 1; L.pulse = s.pulse; L.stage.setLife({ rate: v.rr, effort, phase: L.running ? s.breath : undefined }); L.parts.fresh();
    if (grab === 'wait' && !L.stage.moving()) { grab = L.act?.down?.(at(...held)) ? 'act' : { x: held[0], y: held[1] }; L.screen.gripping(grab === 'act' ? 'act' : 'look'); }
    L.stage.setCovered(L.screen.covered()); for (const w of [...L.waits]) if (L.t >= w.until) { L.waits.delete(w); w.ok(); }
    L.act?.frame?.(dt, v); for (const f of L.after || []) f(dt, v); L.stage.step(dt); L.parts.fresh();
    const near = L.stage.view() === 'cover' ? 0 : 1; L.sound.frame(L.t, { breath: L.breath, rate: v.rr, effort, near, steth: L.steth || null });
    slow += (real * 1000 - slow) * 0.05; if (++seen > 90) { const to = slow > SLOW_MS && L.sharp < PIXELS.length - 1 ? L.sharp + 1 : slow < FAST_MS && L.sharp > 0 ? L.sharp - 1 : L.sharp; if (to !== L.sharp) { L.sharp = to; fit(); } seen = 0; }
  }
  // Wait some run time inside an action. Ends quietly if the medic puts the thing down first.
  const wait = (sec, turn) => new Promise((ok, no) => (turn != null && turn !== L?.turn ? no(STOPPED) : L.waits.add({ until: L.t + sec, ok, no })));
  const stopWaits = () => { for (const w of L.waits) w.no(STOPPED); L.waits.clear(); };
  const quiet = (p) => Promise.resolve(p).catch((e) => { if (e !== STOPPED) throw e; });

  // ---------- Simulation Guide ----------
  function openGuide() { if (!L?.running || L.over || L.paused) return; L.paused = true; L.guide.open(); L.sound.pause(true); L.screen.guide(true); }
  function closeGuide() { if (!L?.paused) return; const sec = L.guide.close(); L.paused = false; last = performance.now(); L.sound.pause(false); L.screen.guide(false); if (sec >= 0.05) act({ type: 'guide', sec: Math.round(sec * 10) / 10 }); }
  const hidden = () => { if (document.hidden) openGuide(); };

  // ---------- actions ----------
  // One completed action, passed to the rules. Returns what the check found.
  function act(action) {
    const r = apply(L.state, action, L.t); L.state = r.state; const f = r.findings[0] || null;
    if (f?.speech && f.speech !== L.lastSpeech) L.lastSpeech = f.speech;
    if (L.state.ended === 'handoff') finish();
    return { ...(L.state.log.at(-1)?.result || {}), finding: f };
  }
  // What an action module can use. `tell` is a caption; `note` is also kept in the medic's own notes, with the time.
  const api = (turn = null) => ({
    get t() { return L.t; }, get log() { return L.state.log; }, get stage() { return L.stage; }, get him() { return L.him; }, get med() { return L.med; }, get parts() { return L.parts; }, get props() { return L.props; }, get flags() { return L.flags; }, get seals() { return L.seals; }, get sound() { return L.sound; }, get breath() { return L.breath; }, get pulse() { return L.pulse; }, get effort() { return L.effort; }, get notes() { return L.notes; },
    vitals: () => P.vitalsAt(L.state.log, L.t), oxNow: () => P.oximeter(L.state.log, L.t, L.state.log.filter((e) => e.type === 'oxOn').at(-1)?.t ?? null), basis: (x, y, z) => new THREE.Matrix4().makeBasis(x, y, z), act, wait: (sec) => wait(sec, turn), tell: (who, text) => { L.screen.say(who, text); if (who === 'leader') L.stage.squad?.talk('leader', 0.6 + text.length * 0.05); }, reduced: reduced(),
    note(text) { L.notes.push({ t: L.t, text }); L.screen.say('find', text); L.screen.notes(L.notes.map((n) => [mmss(n.t), n.text])); },
    speaks(f) { if (f?.says) L.screen.say('him', f.says); },
    steth: (v) => { L.steth = v; }, sheet: (html, opts) => L.screen.sheet(html, opts), closeSheet: () => L.screen.sheet(null), refresh, done: () => { if (turn === L?.turn) put(); }, always: (f) => { (L.after ||= []).push(f); return () => { L.after = L.after.filter((x) => x !== f); }; },
    view: (v, sec) => L.stage.goView(v, sec), over: () => L.over,
  });
  function use(id) {
    if (!L?.running || L.paused || L.over) return; const def = ACTIONS.find((a) => a.id === id); if (!def || !def.when(L.flags)) return;
    put(true); L.pick = id; const a = api(L.turn = (L.turn || 0) + 1); L.act = def.make(a) || null; if (!L.act) { L.pick = null; refresh(); return; }
    L.act.def = def; if (def.bare) L.flags.wrapped?.open(def.bare === 'all' ? 2 : 1); /* the blanket is folded back to his thighs, or all the way, for the work */ if (def.chest) chestOpen(true); if (L.act.view) quiet(L.stage.goView(L.act.view)); refresh(true);
    if (L.act.start) quiet(L.act.start());
  }
  function put(silent) { if (!L) return; L.turn = (L.turn || 0) + 1; stopWaits(); const a = L.act; L.act = null; L.pick = null; L.steth = null; if (a) { a.stop?.(); L.flags.wrapped?.open(0); chestOpen(false); L.med.away('l'); L.med.away('r'); clearHands(); } L.screen.sheet(null); if (!silent) refresh(true); }
  // Once a heat pad lies over his closed shirt, both are folded back for work on his chest and put back after.
  function chestOpen(yes) { const h = L.flags.heatMesh; if (!h || !L.flags.heatOverShirt) return; h.visible = !yes; L.him.cloth.front = yes ? 1 : 0; }
  function clearHands() { for (const s of ['l', 'r']) { const o = L.med.drop(s); if (o && !o.userData.stays) o.parent?.remove(o); } L.props.stethTube(null); }
  function runSpot(i) { const s = L?.act?.spots?.()[i]; if (!s || L.busy) return; const me = L; L.busy = true; refresh(); quiet(s.run()).finally(() => { if (L === me) { L.busy = false; if (me.act) refresh(); } }); }
  function refresh(focus = false) {
    if (!L?.running || L.over) return; const a = L.act;
    if (a) L.screen.strip({ title: a.def.label, how: typeof a.how === 'function' ? a.how() : a.how, chips: a.chips?.() || [], spots: a.spots?.() || [], busy: !!L.busy, end: a.end || 'Put away' }, focus);
    else L.screen.dock(ACTIONS.filter((x) => x.when(L.flags)).map(({ id, tab, label }) => ({ id, tab, label })), focus);
  }

  // ---------- pointer: to the action in use, otherwise it turns the head ----------
  let grab = null, grabbed = null, held = null; // 'wait': pressed while the view is still moving; the press counts when it arrives
  function pointer(kind) {
    return (e) => {
      if (!L?.stage || !L.running || L.paused || L.over || L.busy) return; const p = at(e.clientX, e.clientY);
      if (kind === 'down') { if (L.act && L.stage.moving()) { grab = 'wait'; held = [p.x, p.y]; return; } const took = L.act?.down?.(p); grab = took ? 'act' : { x: p.x, y: p.y }; L.screen.gripping(took ? 'act' : 'look'); return; }
      if (!grab) { if (kind === 'move') L.act?.hover?.(p); return; }
      if (grab === 'wait') { if (kind === 'move') held = [p.x, p.y]; else grab = null; return; }
      if (kind === 'move') { if (grab === 'act') { // fast drags are followed step by step, so a quick hand misses nothing
        const q = grabbed || p, n = Math.min(24, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 14)); for (let i = 1; i < n; i++) L.act?.move?.(at(q.x + (p.x - q.x) * i / n, q.y + (p.y - q.y) * i / n)); L.act?.move?.(p); grabbed = { x: p.x, y: p.y }; } else { const k = 0.0032; L.stage.turnHead((p.x - grab.x) * k, (p.y - grab.y) * k); grab.x = p.x; grab.y = p.y; } return; }
      if (grab === 'act') L.act?.up?.(p); grab = null; grabbed = null; L.screen.gripping(null);
    };
  }
  // A spot on the screen: where it falls on him (hit: any part of him; skin: his bare skin) or on a flat surface (on).
  const at = (x, y) => { const ray = () => L.stage.sight(x, y).clone(); return { x, y, get ray() { return ray(); }, hit: () => L.parts.hit(ray()), skin: () => { const r = ray(); return L.him.hit(r.origin, r.direction); }, on: (point, normal) => { const r = ray(), d = r.direction.dot(normal); return Math.abs(d) < 1e-4 ? null : r.origin.clone().addScaledVector(r.direction, point.clone().sub(r.origin).dot(normal) / d); } }; };
  function key(e) {
    if (!L?.running || L.over) return false;
    if (e.key === 'Escape') { if (L.paused) closeGuide(); else if (L.act) put(); else return false; return true; }
    const turn = { ArrowLeft: [0.06, 0], ArrowRight: [-0.06, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (turn && !L.paused) { L.stage.turnHead(...turn); return true; }
    return false;
  }
  return { open, close, get active() { return !!L; }, get lane() { return L; }, use, put, SPEECH };
}
