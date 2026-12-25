// screen.js — trauma lane: everything on the screen that is not the 3D scene. The briefing, the clock, captions, the row of things the
// medic can do, forms, notes and the Simulation Guide. Markup and wiring only; words of the scenario come from here and content.js.
import { esc } from '../engine/util.js';
import { controlsHtml } from '../engine/guide.js';

export const TABS = [['hands', 'Hands'], ['kit', 'Aid bag'], ['meds', 'Medicine'], ['talk', 'Talk'], ['move', 'Move'], ['card', 'Card']];
const WHO = { him: 'Casualty', me: 'You', leader: 'Platoon leader', team: 'Security', find: '' };
// The Simulation Guide list for this lane (D4: the guide explains the controls, never the medicine).
export const LANE_CONTROLS = [
  ['Choose', 'Pick what to do from the row at the bottom. The view moves to the right place.'],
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
  el.innerHTML = `<canvas id="tlView" aria-label="The trench and the casualty, seen through your eyes"></canvas><div class="tl-edge" aria-hidden="true"></div>
  <header class="tl-top"><button type="button" class="tl-b" data-tl="exit">Exit</button><span class="tl-clock" id="tlClock" role="timer" aria-label="Run time" hidden>00:00</span><span class="tl-gap"></span>
    <button type="button" class="tl-b" data-tl="notes" aria-expanded="false" hidden>My notes</button><button type="button" class="tl-b" data-tl="sound" aria-pressed="true">Sound on</button><button type="button" class="tl-b" data-tl="guide" hidden><span><span class="tl-wide">Simulation </span>Guide</span></button></header>
  <div class="tl-notes" id="tlNotes" role="region" aria-label="My notes" tabindex="0" hidden></div>
  <div class="tl-said" id="tlSaid" aria-live="polite"></div>
  <div class="tl-foot"><div class="tl-sheet" id="tlSheet" role="group" aria-label="Form" hidden></div><div class="tl-dock" id="tlDock" hidden></div></div>
  <div class="tl-brief" id="tlBrief"></div>
  <div class="tl-guide" id="tlGuide" role="dialog" aria-modal="true" aria-labelledby="tlGuideT" hidden><div class="tl-card"><p class="kicker">Run paused</p><h2 id="tlGuideT">Simulation Guide</h2><p>The clock is stopped until you close this. Time with the guide open is shown in your review.</p><dl class="tl-keys">${controlsHtml(esc, LANE_CONTROLS)}</dl><div class="tl-row"><button type="button" class="primary" data-tl="resume">Back to the casualty</button></div></div></div>
  <div class="tl-end" id="tlEnd" hidden><p>Hours later, after dark, the litter team is here. You hand him over.</p></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), canvas = $('#tlView'), dock = $('#tlDock'), said = $('#tlSaid'), sheet = $('#tlSheet'), notes = $('#tlNotes'), brief = $('#tlBrief'), guide = $('#tlGuide');
  let tab = 'hands', buttons = false, noteList = [], items = [], shown = null, back = null, mark = null; // mark: the button the keyboard was on, kept while the row is redrawn or its buttons are off

  // ---------- before the run ----------
  const LOAD = { loading: ['Getting the trench ready…', true], ready: ['Begin', false], failed: ['Try again', false] };
  function briefing(state) {
    const [label, off] = LOAD[state], first = !brief.firstChild;
    if (first) brief.innerHTML = `<div class="tl-card"><p class="kicker">Trauma lane 1</p><h1 tabindex="-1">Trench assault</h1>
      <p>Late winter, late afternoon. Your platoon holds a trench line. Enemy drones are overhead, so nobody moves in the open.</p>
      <blockquote>“One down around the next corner, hit less than a minute ago. Enemy still in the trench. He's awake and yelling. No aircraft. Ground evacuation after dark, four hours at the earliest.”</blockquote>
      <p>You see through the medic's eyes, from the first shot to handoff. Choose what to do from the row at the bottom, then do it with your hands: press, drag and hold on the casualty. Nobody tells you what comes next, and you see only what you check.</p>
      <ul class="tl-facts"><li><b>Clock</b> Starts when you press Begin</li><li><b>Sound</b> Gunfire and explosions. Turn it off at the top right</li><li><b>Flashes</b> Muzzle flashes at the start. To remove them, turn on Reduce motion in Settings first</li><li><b>Result</b> A practice GO or NO-GO, with every missed step explained</li></ul>
      <p class="tl-msg" role="status"></p><div class="tl-row"><button type="button" class="primary" data-tl="begin"></button><button type="button" class="tl-link" data-tl="exit">Back to Practice lanes</button></div><p class="small muted">Training aid. Supplements hands-on training. Not a Table result.</p></div>`;
    const b = brief.querySelector('[data-tl="begin"], [data-tl="retry"]'); b.dataset.tl = state === 'failed' ? 'retry' : 'begin'; b.textContent = label; b.disabled = off;
    brief.querySelector('.tl-msg').textContent = state === 'failed' ? 'The lane did not load. Check your connection, then try again.' : ''; if (first) brief.querySelector('h1').focus(); else if (state !== 'loading') b.focus();
  }
  const loading = (k) => { const b = brief.querySelector('[data-tl="begin"]'); if (b?.disabled) b.textContent = `Getting the trench ready… ${Math.round(k * 100)}%`; };
  function begun() { brief.hidden = true; for (const k of ['notes', 'guide']) $(`[data-tl="${k}"]`).hidden = false; $('#tlClock').hidden = false; dock.hidden = false; }

  // ---------- what the medic can do ----------
  function drawDock(list, focus) {
    items = list; const tabs = TABS.filter(([k]) => list.some((x) => x.tab === k)); if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
    const at = document.activeElement, inside = dock.contains(at), home = () => { if (focus || inside || at === document.body) (dock.querySelector(`[data-use="${back}"]`) || dock.querySelector('[data-use]'))?.focus({ preventScroll: true }); }; mark = null;
    const key = JSON.stringify([tab, list]); if (key === shown) { if (!inside) home(); return; } shown = key; dock.className = 'tl-dock';
    dock.innerHTML = `${tabs.length > 1 ? `<div class="tl-tabs" role="tablist" aria-label="What to use">${tabs.map(([k, t]) => `<button type="button" role="tab" id="tlTab-${k}" aria-controls="tlItems" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-tab="${k}">${t}</button>`).join('')}</div>` : ''}<div class="tl-items" id="tlItems" role="tabpanel" aria-label="${esc(TABS.find(([k]) => k === tab)[1])}">${list.filter((x) => x.tab === tab).map((x) => `<button type="button" class="tl-i" data-use="${x.id}">${esc(x.label)}</button>`).join('')}</div>`;
    home();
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
    if (d.use) { back = d.use; on.use(d.use); } else if (d.chip != null) on.chip(d.chip); else if (d.spot != null) on.spot(+d.spot);
    else if (d.tab) { tab = d.tab; drawDock(items); dock.querySelector(`[data-tab="${tab}"]`)?.focus(); }
    else if (d.tl === 'exit') on.leave(); else if (d.tl === 'begin') on.begin(); else if (d.tl === 'retry') on.retry(); else if (d.tl === 'put') on.put(); else if (d.tl === 'guide') on.guide(); else if (d.tl === 'resume') on.closeGuide();
    else if (d.tl === 'buttons') { buttons = !buttons; on.chip(null); } else if (d.tl === 'sound') soundLabel(on.sound());
    else if (d.tl === 'notes') { notes.hidden = !notes.hidden; b.setAttribute('aria-expanded', String(!notes.hidden)); if (!notes.hidden) paintNotes(); }
    else if (d.send != null) { if (!b.closest('form')) on.sheet({ send: d.send }); }
  });
  el.addEventListener('submit', (e) => { e.preventDefault(); on.sheet({ send: e.submitter?.dataset.send ?? 'ok', ...formData(e.target) }); });
  const soundLabel = (yes) => { const b = $('[data-tl="sound"]'); b.setAttribute('aria-pressed', String(yes)); b.textContent = yes ? 'Sound on' : 'Sound off'; };
  el.addEventListener('keydown', (e) => {
    if (!guide.hidden && e.key === 'Tab') { e.preventDefault(); guide.querySelector('[data-tl="resume"]').focus(); return; }
    const t = e.target.closest?.('[role="tab"]'); if (t && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const all = [...dock.querySelectorAll('[role="tab"]')], n = all[(all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; tab = n.dataset.tab; drawDock(items); dock.querySelector(`[data-tab="${tab}"]`).focus(); e.preventDefault(); return; }
    if (/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName) && e.key !== 'Escape') return; if (on.key(e)) { e.preventDefault(); e.stopPropagation(); }
  });
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone */ } on.down(e); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => on.move(e)); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => on.up(e));
  canvas.tabIndex = -1; canvas.style.touchAction = 'none';

  return { canvas, el, covered: () => (dock.hidden ? 0 : dock.offsetHeight), brief: briefing, loading, begun, dock: drawDock, strip: drawStrip, say, notes: drawNotes, sheet: drawSheet, sound: soundLabel, clock: (t) => { const c = $('#tlClock'); if (c.textContent !== t) c.textContent = t; }, gripping: (k) => { canvas.dataset.grip = k || ''; },
    guide(yes) { guide.hidden = !yes; if (yes) { guide.scrollTop = 0; guide.querySelector('[data-tl="resume"]').focus({ preventScroll: true }); } else $('[data-tl="guide"]').focus(); },
    ending(then) { dock.hidden = true; $('.tl-top').hidden = true; said.innerHTML = ''; $('#tlEnd').hidden = false; setTimeout(then, 3200); }, close() { el.remove(); } };
}
