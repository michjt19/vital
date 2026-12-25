// coach.js — trauma lane 1, Instruction: walks the medic through coach-steps.js, one step at a time. Training aid; supplements hands-on training.
// It holds no rules of its own. Whether a step is done is read from the lane's run log (state.js); what counts as a mistake is in FIXES.
// It never changes him while the medic reads: his clocks stand still (physiology.js, `coach`) except when the film cuts ahead.
//
// Everything a step needs is played through the same button movements the medic can press, so one description drives three things:
//   Show me      plays the movement once in a copy of the lane, then puts everything back
//   later stage  a run that starts at a later stage plays the earlier steps at once, behind a dark screen
//   the test     tests/trauma_coach_ui.py plays the whole lane
import { STAGES, STEPS, FIXES, CARD, CARD_EXTRA } from './coach-steps.js';
import * as P from './physiology.js';

const LOST_SEC = 0.6, TITLE_SEC = 2.8, CUT_SEC = 3.0, SETTLE_SEC = 0.55; // [SIM] pacing of the screen only

export function createCoach(L, H, view) {
  let at = 0, k = 0, from = 0, stage = 0, phase = 'off', part = null, fix = null, told = null, lost = 0, waiting = [], pressed = {}, buttons = false, stopShow = null, furthest = 0, gone = false;
  const answers = {};
  const since = (type, test = () => true) => L.state.log.slice(from).filter((e) => e.type === type && test(e));
  const S = { L, all: since, has: (type, test) => since(type, test).length > 0, n: (type, test) => since(type, test).length, last: (type, test) => since(type, test).at(-1) };

  // ---------- waiting for something ----------
  const until = (test) => new Promise((ok) => { if (test()) ok(); else waiting.push({ test, ok }); });
  const press = (name) => new Promise((ok) => { pressed[name] = ok; }); // the medic pressed something on the card
  const hit = (name, value) => { const f = pressed[name]; if (!f) return false; delete pressed[name]; f(value); return true; };
  const sooner = async (sec, name) => { await Promise.race([H.wait(sec), press(name)]); delete pressed[name]; };

  // ---------- one part of a step ----------
  const wanted = (p, label) => !p.pick || p.pick.some((x) => label.startsWith(x));
  const useOf = (st, n) => { for (let j = n; j >= 0; j--) if (st.parts[j].use) return st.parts[j].use; return null; };
  const fill = (form) => Object.fromEntries(Object.entries(form).map(([f, v]) => [f, typeof v === 'string' && v[0] === ':' ? answers[v.slice(1)] : v]));
  function give(a, p) { for (const c of p.set || []) a.chip?.(c); if (p.form) a.form?.(fill(p.form)); }
  const isDone = (p) => !!p.done(S);
  function take(st, p, kept) { H.use(useOf(st, k), kept); if (L.act) give(L.act, p); lost = 0; }

  // Plays a part with its own button movements. `done` ends it early; `patient` keeps waiting for things that finish by themselves.
  async function play(a, p, { limit = Infinity, done = () => false, wait, patient = false }) {
    const ran = new Set(); let idle = 0, n = 0;
    if (p.go) { a.chip(p.go[0]); while (!done()) { await wait(0.25); a.form?.({ n: String([...S.all('countBreaths'), ...S.all('countPulse')].sort((x, y) => x.t - y.t).at(-1)?.result.counted ?? '') }); } return; }
    if (p.sheet) { a.form(rightCard()); return; }
    for (const id of p.only || []) { for (let j = 0; j < 40 && !(a.chips?.() || []).some((c) => c.id === id && !c.off); j++) await wait(0.1); a.chip?.(id); await wait(0.9); }
    if (p.hold) await wait(p.hold + 0.5); // held still first
    while (n < limit && !done()) {
      const free = (a.spots?.() || []).filter((s) => wanted(p, s.label) && !a.done?.has?.(s.id) && (p.repeat || !ran.has(s.label)));
      const s = p.pick ? p.pick.map((x) => free.find((q) => q.label.startsWith(x))).find(Boolean) : free[0];
      if (!s) { if (++idle > (patient ? 900 : 9)) { if (patient) throw new Error(`coach: ${STEPS[at].id}, part ${k + 1} does not finish by its buttons`); return; } await wait(0.1); continue; }
      for (let j = 0; j < 80 && (L.stage.moving() || L.him.moving()); j++) await wait(0.05); // not while he or the view still moves
      idle = 0; ran.add(s.label); n++; await s.run(); await wait(0.12);
    }
  }
  const rightCard = () => ({ rr: L.state.log.filter((e) => e.type === 'countBreaths').map((_, i) => String(i)), done: ['seal1', 'seal2', 'needle', 'dressing', 'lock'], meds: ['txa', 'ketamine', 'acetaminophen', 'meloxicam', 'suzetrigine', 'cefadroxil'] });

  // ---------- the lane, step by step ----------
  async function run(first) {
    try {
      if (first > 1) await setUp(first); else view.setting(null);
      for (at = STEPS.findIndex((s) => s.stage >= first); at < STEPS.length; at++) {
        const st = STEPS[at]; k = 0; part = null;
        if (st.stage !== stage) { stage = st.stage; await title(stage); }
        if (st.cut) await cut(st.cut);
        from = L.state.log.length; await step(st);
        if (STEPS[at + 1]?.stage !== stage) { furthest = Math.max(furthest, stage); H.saved(stage, stage === STAGES.length); }
      }
      phase = 'end'; view.mark(null); view.card(null); view.bar(null); await H.wait(1.6); view.end({ stages: STAGES, rows: summary(), first });
    } catch (e) { if (!H.stopped(e)) throw e; }
  }
  async function step(st) {
    if (st.look) H.quiet(L.stage.goView(st.look));
    if (st.ask) answers[st.id] = await ask(st);
    for (k = 0; k < st.parts.length; k++) await doPart(st, st.parts[k]);
    part = null; k = 0; if (L.act) H.put(true); view.mark(null);
    if (!st.flow) await right(st);
  }
  async function doPart(st, p) {
    part = p; fix = null; lost = 0; if (p.kit) await tray(st, p.kit);
    if (p.use) { if (L.act) H.put(true); take(st, p); } else if (!L.act) take(st, p, L.kept); else give(L.act, p);
    phase = 'do'; draw(true); await until(() => !L.demo && isDone(p));
    phase = 'settle'; fix = null; view.mark(null); draw();
    const next = st.parts[k + 1]; await H.wait(SETTLE_SEC); if (L.act && (!next || next.use)) H.put(true);
  }

  // ---------- what the card asks and tells ----------
  const head = () => { const st = STEPS[at], mine = STEPS.filter((s) => s.stage === st.stage); return { id: st.id, stage: st.stage, stageName: STAGES[st.stage - 1], n: mine.indexOf(st) + 1, of: mine.length }; };
  // The right answer is never always in the same place: the order comes from the step's own name.
  const mixed = (list, seed) => { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; const a = [...list]; for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  async function ask(st) {
    phase = 'ask'; const wrong = {}; view.mark(null);
    for (;;) {
      view.card({ ...head(), kind: 'ask', title: st.ask.q, choices: st.ask.a.map(([id, label]) => ({ id, label, wrong: wrong[id] })) }, !Object.keys(wrong).length);
      const id = await press('answer'), a = st.ask.a.find((x) => x[0] === id); if (!a) continue;
      if (a[2] === true) { view.card({ ...head(), kind: 'ask', title: st.ask.q, choices: st.ask.a.map(([c, label]) => ({ id: c, label, wrong: wrong[c], right: c === id })) }); if (st.parts.length) await H.wait(0.7); return id; }
      wrong[id] = a[2];
    }
  }
  async function tray(st, kit) {
    phase = 'tray'; const wrong = {}, items = mixed([kit.need, ...kit.by], st.id + k); view.mark(null);
    for (;;) { view.card({ ...head(), kind: 'tray', title: kit.q, items: items.map((id) => ({ id, wrong: !!wrong[id] })), last: Object.keys(wrong).at(-1) }, !Object.keys(wrong).length); const id = await press('kit'); if (id === kit.need) return; if (items.includes(id)) { delete wrong[id]; wrong[id] = true; } }
  }
  async function right(st) {
    phase = 'right'; const picked = st.ask?.a.find((a) => a[0] === answers[st.id])?.[1], text = typeof st.right === 'function' ? st.right(S) : st.right || `Right. ${picked}${/[.!?]$/.test(picked) ? '' : '.'}`;
    view.card({ ...head(), kind: 'right', title: text, why: st.why, src: st.src }, true); await press('next');
  }
  function draw(focus) {
    if (phase !== 'do' && phase !== 'settle' && phase !== 'demo') return; const st = STEPS[at], p = part, a = L.act;
    const chips = p.only ? (a?.chips?.() || []).filter((c) => p.only.includes(c.id)).map((c) => ({ id: c.id, label: c.label, off: c.off || S.has('ask', (e) => e.topic === c.id) })) : [];
    const spots = (a?.spots?.() || []).filter((s) => wanted(p, s.label) && !a.done?.has?.(s.id)).map((s) => s.label), how = p.say || (p.before && a?.chips?.().length ? p.before : null) || (typeof a?.how === 'function' ? a.how() : a?.how);
    told = how || told; const counting = p.go && a && !a.chips?.().length;
    view.card({ ...head(), kind: 'do', title: st.title, how: how || told, chips, go: p.go && !counting && a ? p.go : null, fix, count: a?.count?.((label) => wanted(p, label)) || null, show: !p.go && p.demo !== 0 && phase === 'do' && spots.length > 0, spots: phase === 'do' ? spots : [], buttons, busy: !!L.busy || phase !== 'do', showing: phase === 'demo' }, focus);
  }

  // ---------- film ----------
  async function title(n) { phase = 'title'; view.mark(null); view.card(null); view.bar({ stages: STAGES, now: n, furthest: Math.max(furthest, H.reached()) }); view.title({ n, of: STAGES.length, name: STAGES[n - 1] }); await sooner(TITLE_SEC, 'skip'); view.title(null); await H.wait(0.35); }
  async function cut({ sec, text }) {
    phase = 'title'; view.mark(null); view.card(null); view.dark(text); await H.wait(0.9); H.skip(sec); await sooner(CUT_SEC - 0.9, 'skip'); view.dark(null); await H.wait(0.7);
  }

  // ---------- Show me ----------
  async function show() {
    if (phase !== 'do' || !L.act || L.busy) return; const st = STEPS[at], p = part, def = L.act.def, kept = L.act.keep?.() || null;
    phase = 'demo'; view.mark(null); H.put(true); const before = H.snap(), box = H.box(kept); let a = null, broke = null; stopShow = box.end; view.watch(true); draw();
    try {
      a = L.demo = def.make(box.api); a.def = def; H.ready(def, a); if (a.start) H.quiet(a.start()); give(a, p); await box.wait(1.0);
      await play(a, p, { limit: p.demo ?? Infinity, done: () => box.finished, wait: box.wait }); await box.wait(0.7);
    } catch (e) { if (!H.stopped(e)) broke = e; } // a fault in the demonstration still puts everything back first, then is reported
    if (gone) return; stopShow = null; view.dip(true); await H.wait(0.28); box.end(); L.demo = null; a?.stop?.(); H.undo(before, def);
    phase = 'do'; take(st, p, kept); view.watch(false); draw(true); await H.wait(0.2); view.dip(false); if (broke) throw broke;
  }

  // ---------- starting at a later stage: the steps before it are played at once, unseen ----------
  async function setUp(first) {
    const last = STEPS.findIndex((s) => s.stage >= first); view.setting(0);
    await H.rush(async (wait) => {
      for (at = 0; at < last; at++) {
        const st = STEPS[at]; if (st.cut) H.skip(st.cut.sec); from = L.state.log.length; if (st.ask) answers[st.id] = st.ask.a.find((x) => x[2] === true)[0];
        for (k = 0; k < st.parts.length; k++) {
          const p = st.parts[k]; part = p; if (p.use) { if (L.act) H.put(true); take(st, p); } else give(L.act, p);
          const act = L.act; if (act && !isDone(p)) await play(act, p, { done: () => isDone(p), wait, patient: true }).catch((e) => { if (gone || !H.stopped(e)) throw e; }); // an action that ends itself stops its own last wait
          for (let j = 0; !isDone(p); j++) { if (j > 900) throw new Error(`coach: ${st.id}, part ${k + 1} does not finish`); await wait(0.1); }
          await wait(0.2); if (L.act && (!st.parts[k + 1] || st.parts[k + 1].use)) H.put(true);
        }
        view.setting((at + 1) / last);
      }
    });
    part = null; k = 0; stage = 0; furthest = first - 1; view.setting(null);
  }

  // What was done, for the closing screen: only what the run log holds.
  function summary() {
    const log = L.state.log, n = (type, test = () => true) => log.filter((e) => e.type === type && test(e)), rr = n('countBreaths').map((e) => e.result.value), ox = n('oxRead').map((e) => e.result.value).filter((v) => v != null), meds = n('med').length;
    return ['Returned fire, set security, looked for heavy bleeding, and got him to cover.', 'Swept him for blood, checked for shock and checked his airway.', `Found and sealed ${n('seal').length} chest wounds, and checked that each seal works.`,
      'Felt both wrists, put in a saline lock and gave TXA.', 'Gave the leader lines 3, 4 and 5.', `Caught the tension: breathing went from ${rr[0]} to ${Math.max(...rr)} a minute and SpO2 fell to ${Math.min(...ox)}%. Let the air out with a needle.`,
      `Gave him pain medicine and an antibiotic, ${meds - 1} medicines in all.`, 'Examined him from head to toe, front and back, and dressed the cut on his forearm.', 'Warmed him, wrapped him, strapped him in, filled in the card and handed him over.'];
  }

  // ---------- called by the player ----------
  function frame(dt) {
    for (const w of [...waiting]) if (w.test()) { waiting = waiting.filter((x) => x !== w); w.ok(); }
    if (phase !== 'do' || !part) return; const a = L.act;
    if (!a) { lost += dt; if (lost > LOST_SEC && !isDone(part)) { take(STEPS[at], part, L.kept); draw(); } return; }
    const still = !L.stage.moving() && !L.him.moving() && !L.busy; view.mark(still ? a.mark?.((label) => wanted(part, label)) || null : null, { touching: H.touching(), filled: a.filled?.() || 0, breath: L.breath });
    const c = a.count?.((label) => wanted(part, label)); if (c) view.count(c);
  }
  // Called before an action takes effect. A mistake stops it there, says why, and the medic tries again. Nothing is counted against them.
  function check(a) {
    let found = null;
    if (a.type === 'card') { const missing = CARD.filter(([, ok]) => !ok(a)).map(([name]) => name), extra = a.other.filter((x) => CARD_EXTRA.includes(x)); if (missing.length) found = [`Not on the card yet: ${missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0]}.`, 'DA 7742 11c']; else if (extra.length) found = ['The card lists something you did not do. Untick it.', 'TCCC §19']; }
    else { const f = (FIXES[a.type] || []).find(([test]) => test(a, P, L.goal)); if (f) found = [f[1], f[2]]; }
    if (!found) { fix = null; return false; } fix = { text: found[0], src: found[1] }; if (a.type === 'card') view.sheetFix(fix); draw(); return true;
  }
  return {
    start: (first = 1) => run(first), frame, check, refresh: () => draw(), show, stopShow: () => stopShow?.(), S,
    get goal() { return STEPS[at]?.wound || null; }, get phase() { return phase; }, get step() { return STEPS[at]; }, get part() { return k; }, get stage() { return stage; },
    press: (name, value) => hit(name, value), buttons: () => { buttons = !buttons; draw(); }, go: () => { L.act?.chip?.(part?.go?.[0]); draw(); }, chip: (id) => { L.act?.chip?.(id); draw(); },
    // for the test: does this step's part with its own buttons, in the open
    play: () => play(L.act, part, { done: () => phase !== 'do' || isDone(part), wait: H.wait, patient: true }),
    close() { gone = true; waiting = []; pressed = {}; stopShow?.(); },
  };
}
