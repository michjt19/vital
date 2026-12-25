// screen.js — trauma lane: everything on the screen that is not the 3D scene. The briefing, the clock, captions, the row of things the
// medic can do, forms, notes and the Simulation Guide. Markup and wiring only; words of the scenario come from here and content.js.
import { esc } from '../engine/util.js';
import { controlsHtml } from '../engine/guide.js';
import { createCoachView } from './coach-view.js';
import { STAGES } from './coach-steps.js';
import { PHASES } from './content.js';

export const TABS = [['hands', 'Hands'], ['kit', 'Aid bag'], ['meds', 'Medicine'], ['talk', 'Talk'], ['move', 'Move'], ['card', 'Card']];
const WHO = { him: 'Casualty', me: 'You', leader: 'Platoon leader', team: 'Security', find: '' };
// The Simulation Guide list for this lane (D4: the guide explains the controls, never the medicine).
export const LANE_CONTROLS = [
  ['Choose', 'Press any part of him to see what you can do there, or open one of the menus at the bottom.'],
  ['Use your hands', 'Press and drag on the casualty. Your hand follows. Some steps need you to press and hold.'],
  ['Reach under', 'Drag low along his near side to slide your hand under his back.'],
  ['Buttons', 'Use buttons lists each hand movement as a button, for a keyboard or a small screen.'],
  ['Look around', 'Drag on empty space, or press', ['←'], ['→'], ['↑'], ['↓']],
  ['Put away', 'The button on the strip, or press', ['Esc']],
  ['My notes', 'Everything you have found so far, with the time you found it.'],
  ['Exit', 'The Exit button (top left). A run you leave is saved as left early, with no result.'],
];

export function createScreen(on) {
  const el = document.createElement('section'); el.id = 'lane'; el.setAttribute('aria-label', 'Trauma lane');
  el.innerHTML = `<canvas id="tlView" aria-label="The trench and the casualty, seen through your eyes"></canvas><div class="tl-edge" aria-hidden="true"></div><div class="tl-grain" aria-hidden="true"></div>
  <header class="tl-top"><button type="button" class="tl-b" data-tl="exit">Exit</button><span class="tl-clock" id="tlClock" role="timer" aria-label="Run time" hidden>00:00</span><span class="tl-gap"></span>
    <button type="button" class="tl-b" data-tl="notes" aria-expanded="false" hidden>My notes</button><button type="button" class="tl-b" data-tl="sound" aria-pressed="true">Sound on</button><button type="button" class="tl-b" data-tl="guide" hidden><span><span class="tl-wide">Simulation </span>Guide</span></button></header>
  <div class="tl-near" id="tlNear" role="group" aria-label="What you can do here" hidden></div>
  <div class="tl-notes" id="tlNotes" role="region" aria-label="My notes" tabindex="0" hidden></div>
  <div class="tl-said" id="tlSaid" aria-live="polite"></div>
  <div class="tl-foot"><div class="tl-sheet" id="tlSheet" role="group" aria-label="Form" hidden></div><div class="tl-dock" id="tlDock" hidden></div></div>
  <div class="tl-brief" id="tlBrief"></div>
  <div class="tl-radio" id="tlRadio" role="region" aria-label="Radio call" hidden></div>
  <div class="tl-guide" id="tlGuide" role="dialog" aria-modal="true" aria-labelledby="tlGuideT" hidden><div class="tl-card"><p class="kicker">Run paused</p><h2 id="tlGuideT">Simulation Guide</h2><p>The clock is stopped until you close this. Time with the guide open is shown in your review.</p><dl class="tl-keys">${controlsHtml(esc, LANE_CONTROLS)}</dl><div class="tl-row"><button type="button" class="primary" data-tl="resume">Back to the casualty</button></div></div></div>
  <div class="tl-end" id="tlEnd" hidden><p>Hours later, after dark, the litter team is here. You hand him over.</p></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), canvas = $('#tlView'), dock = $('#tlDock'), said = $('#tlSaid'), sheet = $('#tlSheet'), notes = $('#tlNotes'), brief = $('#tlBrief'), guide = $('#tlGuide'), radio = $('#tlRadio'), near = $('#tlNear');
  { const cv = document.createElement('canvas'); cv.width = cv.height = 160; const g = cv.getContext('2d'), px = g.createImageData(160, 160); let s = 3; for (let i = 0; i < px.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = (s / 2147483647) * 255; px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 255; } g.putImageData(px, 0, 0); $('.tl-grain').style.backgroundImage = `url(${cv.toDataURL()})`; } // film grain
  const coach = createCoachView(el, (name, value) => on.coach(name, value), (p) => on.place(p));
  let tab = null, buttons = false, noteList = [], items = [], shown = null, back = null, mark = null; // mark: the button the keyboard was on, kept while the row is redrawn or its buttons are off

  // ---------- before the run ----------
  // The start page, like an ICT's: the scenario, what is practiced, and the two ways to run it. The trench is behind it.
  function briefing(state) {
    const first = !brief.firstChild, got = on.reached(); if (state === 'failed') { el.classList.remove('again'); coach.setting(null); brief.hidden = false; }
    if (first) brief.innerHTML = `<div class="tl-start"><header><p class="kicker">Trauma lane 1</p><h1 tabindex="-1">Trench assault</h1>
      <p>Late winter, late afternoon. Your platoon holds a trench line. Enemy drones are overhead, so nobody moves in the open. A Soldier has just been hit around the next corner, and you are the medic.</p></header>
      <div class="tl-modes"><section aria-labelledby="tlTeachT"><h2 id="tlTeachT">Instruction</h2><p>A coach walks you through every step, shows you the movement, and tells you why it matters. No clock, no score.</p><div class="tl-at"></div><button type="button" class="primary" data-tl="teach" disabled>Start Instruction</button></section>
        <section aria-labelledby="tlTestT"><h2 id="tlTestT">Evaluation</h2><p>The same casualty with the clock on and nobody to tell you what comes next. You get a practice GO or NO-GO, with every missed step explained.</p><button type="button" class="tl-b" data-tl="test" disabled>Start Evaluation</button></section></div>
      <div class="tl-load" role="status"><span></span><i><b></b></i></div><p class="tl-msg" role="alert"></p><button type="button" class="tl-b" data-tl="retry" hidden>Try again</button>
      <h2 class="tl-prac">What you practice</h2><ol class="tl-phases">${PHASES.map(([n, what]) => `<li><b>${esc(n)}</b><span>${esc(what)}</span></li>`).join('')}</ol>
      <footer><p>Gunfire and explosions: turn the sound off at the top right. Muzzle flashes at the start: turn on Reduce motion in Settings first to remove them.</p><p>Training aid. Supplements hands-on training. Not a Table result.</p><button type="button" class="tl-link" data-tl="exit">Back to Practice lanes</button></footer></div>`;
    const pick = brief.querySelector('.tl-at'); if (got && pick.dataset.got !== String(got)) { pick.dataset.got = got; pick.innerHTML = `<label for="tlFrom">Start at</label><select id="tlFrom">${STAGES.map((n, i) => (i <= got ? `<option value="${i + 1}"${i === got ? ' selected' : ''}>${i + 1}. ${esc(n)}</option>` : '')).join('')}</select>`; } // the stages already reached, on any device
    const ready = state === 'ready'; for (const k of ['teach', 'test']) brief.querySelector(`[data-tl="${k}"]`).disabled = !ready; brief.querySelector('.tl-load').hidden = state !== 'loading'; brief.querySelector('[data-tl="retry"]').hidden = state !== 'failed';
    brief.querySelector('.tl-msg').textContent = state === 'failed' ? 'The lane did not load. Check your connection, then try again.' : ''; if (first) { loading(0); brief.querySelector('h1').focus(); } else if (state === 'failed') brief.querySelector('[data-tl="retry"]').focus(); else if (ready) brief.querySelector('[data-tl="teach"]').focus({ preventScroll: true });
  }
  const loading = (k) => { if (el.classList.contains('again')) { coach.setting(k * 0.7, true); return; } const l = brief.querySelector('.tl-load'); if (!l) return; l.querySelector('span').textContent = `Getting the trench ready, ${Math.round(k * 100)}%`; l.querySelector('b').style.transform = `scaleX(${k})`; };
  // The radio call on a dark screen. Evaluation waits for Begin, because that is when its clock starts; Instruction goes on by itself.
  const CALL = ['One down around the next corner, hit less than a minute ago.', "Enemy still in the trench. He's awake and yelling.", 'No aircraft. Ground evacuation after dark, four hours at the earliest.'], LINE_MS = 2300; let calls = [];
  function call(mode, stage) {
    coach.setting(null); brief.hidden = true; radio.hidden = false; const go = mode === 'test' ? '<button type="button" class="tl-b" data-tl="begin">Begin</button><small>The clock starts when you press Begin.</small>' : '<button type="button" class="tl-b" data-tl="go">Skip</button>';
    radio.innerHTML = `<div><p class="tl-from"><span class="tl-wave" aria-hidden="true">${'<i></i>'.repeat(14)}</span>Platoon leader, on the radio</p><blockquote>${CALL.map((c) => `<p>${esc(c)}</p>`).join('')}</blockquote><div class="tl-row">${go}</div></div>`; radio.dataset.stage = stage || 1; radio.querySelector('button').focus({ preventScroll: true });
    const lines = [...radio.querySelectorAll('blockquote p')]; calls = lines.map((p, i) => setTimeout(() => { p.classList.add('on'); on.squelch(); }, 500 + i * LINE_MS)); if (mode === 'teach') calls.push(setTimeout(() => on.teach(stage), 500 + lines.length * LINE_MS + 900));
  }
  function begun(mode) { calls.forEach(clearTimeout); brief.hidden = radio.hidden = true; el.classList.add('live', mode === 'teach' ? 'coached' : 'tested'); for (const k of ['notes', 'guide']) $(`[data-tl="${k}"]`).hidden = false; if (mode === 'teach') coach.show(); else { $('#tlClock').hidden = false; dock.hidden = false; } }

  // ---------- what the medic can do ----------
  // Six small menus. Nothing covers the picture until one is opened; pressing it again closes it.
  function drawDock(list, focus) {
    items = list; drawNear(null); const tabs = TABS.filter(([k]) => list.some((x) => x.tab === k)); if (tab && !tabs.some(([k]) => k === tab)) tab = null;
    const at = document.activeElement, inside = dock.contains(at), home = () => { if (focus || inside || at === document.body) (dock.querySelector(`[data-use="${back}"]`) || dock.querySelector(`[data-tab="${tab || tabs[0][0]}"]`))?.focus({ preventScroll: true }); }; mark = null;
    const key = JSON.stringify([tab, list]); if (key === shown) { if (!inside) home(); return; } shown = key; dock.className = `tl-dock${tab ? ' open' : ''}`;
    dock.innerHTML = `${tab ? `<div class="tl-items" id="tlItems" role="group" aria-label="${esc(TABS.find(([k]) => k === tab)[1])}">${list.filter((x) => x.tab === tab).map((x) => `<button type="button" class="tl-i" data-use="${x.id}">${esc(x.label)}</button>`).join('')}</div>` : ''}<div class="tl-tabs" role="group" aria-label="What to use">${tabs.map(([k, t]) => `<button type="button" id="tlTab-${k}" aria-expanded="${k === tab}" data-tab="${k}">${t}</button>`).join('')}</div>`;
    home();
  }
  // What can be done at the part of him that was pressed: a short list beside the finger.
  function drawNear(o) {
    near.hidden = !o; if (!o) return; near.innerHTML = `<h2>${esc(o.name)}</h2>${o.items.length ? o.items.map((x) => `<button type="button" class="tl-i" data-use="${x.id}">${esc(x.label)}</button>`).join('') : '<p>Nothing to do here right now.</p>'}`;
    const w = near.offsetWidth, h = near.offsetHeight; near.style.left = `${Math.max(12, Math.min(el.clientWidth - w - 12, o.x + 14))}px`; near.style.top = `${Math.max(70, Math.min(el.clientHeight - h - 84, o.y - 24))}px`; near.querySelector('button')?.focus({ preventScroll: true });
  }
  // The strip for the thing in hand: what it is, how to move, any choices, and the button route.
  function drawStrip({ title, how, chips, spots, busy, end }, focus) {
    const key = JSON.stringify([title, how, chips, spots.map((s) => s.label), busy, buttons, end]); if (key === shown) return; const at = document.activeElement, had = mark = dock.contains(at) ? { ...at.dataset } : at === document.body ? mark : null, same = dock.classList.contains('in-use'); shown = key; dock.className = 'tl-dock in-use';
    dock.innerHTML = `<div class="tl-strip"><div class="tl-what"><b>${esc(title)}</b><p>${esc(how)}</p></div><div class="tl-acts${chips.length > 3 ? ' many' : ''}">${chips.map((c) => `<button type="button" class="tl-i${c.on ? ' on' : ''}" data-chip="${esc(c.id)}"${c.on == null ? '' : ` aria-pressed="${!!c.on}"`}${busy || c.off ? ' disabled' : ''}>${esc(c.label)}</button>`).join('')}${spots.length ? `<button type="button" class="tl-link" data-tl="buttons" aria-expanded="${buttons}">${buttons ? 'Hide buttons' : 'Use buttons'}</button>` : ''}<button type="button" class="tl-b" data-tl="put">${esc(end)}</button></div></div>${buttons && spots.length ? `<div class="tl-items tl-spots">${spots.map((s, i) => `<button type="button" class="tl-i" data-spot="${i}" data-name="${esc(s.label)}"${busy ? ' disabled' : ''}>${esc(s.label)}</button>`).join('')}</div>` : ''}`;
    if (!same && focus) { (buttons ? dock.querySelector('[data-spot],[data-chip]') : dock.querySelector('[data-chip],[data-tl="buttons"],[data-tl="put"]'))?.focus({ preventScroll: true }); return; }
    if (had?.name) (dock.querySelector(`[data-name="${CSS.escape(had.name)}"]`) || dock.querySelector('[data-spot]') || dock.querySelector('[data-tl="put"]'))?.focus({ preventScroll: true }); else if (had?.chip) dock.querySelector(`[data-chip="${CSS.escape(had.chip)}"]`)?.focus({ preventScroll: true }); else if (had?.tl) dock.querySelector(`[data-tl="${had.tl}"]`)?.focus({ preventScroll: true });
  }

  // ---------- captions ----------
  const HOLD_MS = 7500, MOST = 3;
  function say(who, text) { const p = document.createElement('p'); p.className = `tl-line ${who === 'find' ? 'found' : ''}`; p.innerHTML = `${WHO[who] ? `<b>${WHO[who]}</b> ` : ''}${esc(who === 'him' || who === 'leader' || who === 'team' || who === 'me' ? `“${text}”` : text)}`; said.append(p); while (said.children.length > MOST) said.firstChild.remove(); setTimeout(() => { p.classList.add('old'); setTimeout(() => p.remove(), 500); }, HOLD_MS); }
  function drawNotes(list) { noteList = list; if (!notes.hidden) paintNotes(); }
  const paintNotes = () => { notes.innerHTML = noteList.length ? `<ol>${[...noteList].reverse().map(([t, x]) => `<li><time>${t}</time>${esc(x)}</li>`).join('')}</ol>` : '<p>Nothing yet. What you find is written here with the time.</p>'; };
  function drawSheet(html, opts = {}) { sheet.hidden = !html; sheet.innerHTML = html || ''; el.classList.toggle('has-sheet', !!html); if (html) { sheet.setAttribute('aria-label', opts.name || 'Form'); sheet.scrollTop = 0; sheet.querySelector('select,input,button')?.focus({ preventScroll: true }); } }

  // ---------- wiring ----------
  const formData = (f) => { const o = {}; for (const x of f.querySelectorAll('[data-f]')) { if (x.type === 'checkbox') (o[x.dataset.f] ||= []).push(...(x.checked ? [x.value] : [])); else if (x.type === 'radio') { o[x.dataset.f] ??= ''; if (x.checked) o[x.dataset.f] = x.value; } else o[x.dataset.f] = x.value.trim(); } return o; };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (b.closest('.co')) { if (d.tl === 'exit') on.leave(); return; } // the coach's own buttons: coach-view.js
    if (d.use) { back = d.use; tab = null; drawNear(null); on.use(d.use); } else if (d.chip != null) on.chip(d.chip); else if (d.spot != null) on.spot(+d.spot);
    else if (d.tab) { tab = tab === d.tab ? null : d.tab; const now = d.tab; drawDock(items); dock.querySelector(`[data-tab="${now}"]`)?.focus(); }
    else if (d.tl === 'exit') on.leave(); else if (d.tl === 'teach' || d.tl === 'test') { const from = +(brief.querySelector('#tlFrom')?.value || 1); if (d.tl === 'teach' && from > 1) on.teach(from); else on.radio(d.tl); } else if (d.tl === 'go') on.teach(+radio.dataset.stage); else if (d.tl === 'begin') on.begin(); else if (d.tl === 'retry') on.retry(); else if (d.tl === 'put') on.put(); else if (d.tl === 'guide') on.guide(); else if (d.tl === 'resume') on.closeGuide();
    else if (d.tl === 'buttons') { buttons = !buttons; on.chip(null); } else if (d.tl === 'sound') soundLabel(on.sound());
    else if (d.tl === 'notes') { notes.hidden = !notes.hidden; b.setAttribute('aria-expanded', String(!notes.hidden)); if (!notes.hidden) paintNotes(); }
    else if (d.send != null) { if (!b.closest('form')) on.sheet({ send: d.send }); }
  });
  el.addEventListener('submit', (e) => { e.preventDefault(); on.sheet({ send: e.submitter?.dataset.send ?? 'ok', ...formData(e.target) }); });
  const soundLabel = (yes) => { const b = $('[data-tl="sound"]'); b.setAttribute('aria-pressed', String(yes)); b.textContent = yes ? 'Sound on' : 'Sound off'; };
  el.addEventListener('keydown', (e) => {
    if (!guide.hidden && e.key === 'Tab') { e.preventDefault(); guide.querySelector('[data-tl="resume"]').focus(); return; }
    if (e.key === 'Escape' && !near.hidden) { drawNear(null); canvas.focus({ preventScroll: true }); e.preventDefault(); return; }
    const t = e.target.closest?.('[data-tab]'); if (t && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const all = [...dock.querySelectorAll('[data-tab]')]; all[(all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length].focus(); e.preventDefault(); return; }
    if (t && e.key === 'Escape' && tab) { tab = null; drawDock(items); e.preventDefault(); return; }
    if (/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName) && e.key !== 'Escape') return; if (on.key(e)) { e.preventDefault(); e.stopPropagation(); }
  });
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drawNear(null); try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ } on.down(e); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => on.move(e)); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => on.up(e));
  canvas.tabIndex = -1; canvas.style.touchAction = 'none';

  return { canvas, el, covered: () => (el.classList.contains('coached') ? (el.classList.contains('has-sheet') ? [0, sheet.offsetWidth + 24] : coach.covered()) : [dock.hidden || dock.classList.contains('open') ? 0 : dock.offsetHeight, 0]), brief: briefing, loading, begun, radio: call, near: drawNear, coach, kit: coach.kit, again: () => { el.classList.add('again'); brief.hidden = true; coach.show(); coach.setting(0, true); }, // started from inside the lane: no start page, a dark screen until it is ready
    dock: drawDock, strip: drawStrip, say, notes: drawNotes, sheet: drawSheet, sound: soundLabel, clock: (t) => { const c = $('#tlClock'); if (c.textContent !== t) c.textContent = t; }, gripping: (k) => { canvas.dataset.grip = k || ''; },
    guide(yes) { guide.hidden = !yes; if (yes) { guide.scrollTop = 0; guide.querySelector('[data-tl="resume"]').focus({ preventScroll: true }); } else $('[data-tl="guide"]').focus(); },
    ending(then) { dock.hidden = true; $('.tl-top').hidden = true; said.innerHTML = ''; $('#tlEnd').hidden = false; setTimeout(then, 3200); }, close() { el.remove(); } };
}
