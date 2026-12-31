// tour.js — the first-run guided tour. Welcome → overview → a live walkthrough of the real pages (a spotlight glides
// from feature to feature while a coach card explains it) → the Settings profile, which must be filled in to finish.
// When it opens is decided in onboarding.js (once per account). Everything here is either pure (steps, placement,
// profile check: unit-tested in tests/tour_unit.mjs) or the DOM controller created by createTour(), which main.js wires
// to routing, the profile form and the onboarding.completed record. Training aid copy throughout.

// Finish-card copy. The orientation is offered once, on the first-run tour only (D4); it is never promised for later.
export const finishCopy = (offer) => (offer
  ? '<p>Next up: the 3-minute simulator orientation, offered once, now. It teaches every control the simulator grades (orbit and zoom, dragging kit onto the casualty, handles and holds) on a 3D casualty. Nothing is scored. Help &amp; tutorials lists the controls any time.</p>'
  : '<p>You can take this tour again from Help &amp; tutorials. Each run opens with a short brief before it starts.</p>');

const NEW_LANES = typeof __LANES_V2__ === 'undefined' || __LANES_V2__; // Practice lanes page (D37); off only in a VITAL_LANES=0 test build
// The route the overview maps out. `nav` = the sidebar link whose icon is shown (data-nav value); `icon` overrides it.
const PLAY = '<svg class="ico" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
export const TOUR_STOPS = [
  { nav: 'dashboard', label: 'Home', blurb: 'Your next task and where you stand' },
  { nav: 'catalog', label: 'Task catalog', blurb: 'Your Individual Critical Tasks' },
  { nav: 'catalog', icon: PLAY, label: 'Task page', blurb: 'Practice, then evaluate' },
  { nav: 'records', label: 'My training', blurb: 'Your record and validation dates' },
  { nav: 'lanes', label: 'Practice lanes', blurb: NEW_LANES ? 'One patient, first contact to handoff' : 'Several tasks on one clock' },
  { nav: 'help', label: 'Help & tutorials', blurb: 'Controls, grading, this tour' },
  { nav: 'settings', label: 'Settings', blurb: 'Your profile (last stop)' },
];

// kind 'modal' = centered card over a scrim. Otherwise the step routes to `route` (string or ctx => string), spotlights
// `target` (first match; `up` = widen to the closest matching ancestor) and shows the card beside it.
// `interactive` lets the user use the spotlit element; `gate` names a check that must pass before Next.
export const TOUR_STEPS = [
  { id: 'welcome', kind: 'modal' },
  { id: 'overview', kind: 'modal' },
  { id: 'home-next', stop: 0, route: '#dashboard', target: '#dNext', title: 'Your next task, picked for you',
    body: () => 'VITAL picks it from your own record: a task you missed first, then anything past its sustain-by date, then unfinished work, anything due soon, and new tasks. Start with guided practice, or take the test when you are ready.' },
  { id: 'home-ready', stop: 0, route: '#dashboard', target: '#dMore', emptyTarget: '#dNext', title: 'Where each task stands',
    body: (c) => (c?.firstTask === null ? 'New tasks are coming soon. Each one will show here with your status.' : 'Each card shows one status, like NO-GO, Due soon, Not started or GO. Open a card to practice or test. Your readiness figures are on My training.') },
  { id: 'catalog', stop: 1, route: '#catalog', target: '#catList', title: 'Your Individual Critical Tasks',
    body: (c) => c.firstTask === null
      ? 'New tasks are coming soon. They will be listed here, with their task number and your status.'
      : c.hasMos
      ? `Every delivered ${c.mos} ICT lives here with its task number and your status, followed by Additional skills (Non-ICTs). Open one to see its conditions, standards and references.`
      : 'Your delivered tasks appear here once your MOS is set. You will do that at the last stop of this tour.' },
  { id: 'task', stop: 2, route: (c) => (c.firstTask ? `#task-${c.firstTask}` : '#catalog'), target: '#taskBody .launch', emptyTarget: '#catList', up: '.card', title: 'Practice, then evaluate',
    body: (c) => c?.firstTask === null ? 'New tasks are coming soon. Each one will offer guided Practice and a GO / NO-GO Evaluate.' : 'Instruction coaches you step by step and never fails you. Evaluation is GO / NO-GO: no hints, and the whole run is graded when you end it. One GO checks off the task in VITAL.' },
  { id: 'records', stop: 3, route: '#records', target: '#recTable', up: '.card', title: 'Your training record',
    body: () => 'Every run, test and completion is saved to your VITAL account automatically, so it follows you to any device. Print a transcript when your trainer asks for one.' },
  { id: 'validation', stop: 3, route: '#records', target: '#recValCard', title: 'Track your validation dates',
    body: () => 'Log when you were validated hands-on and when it expires; VITAL reminds you 30 days out. These are your own reference notes, not official validation records.' },
  { id: 'lanes', stop: 4, route: '#lanes', target: NEW_LANES ? '#lnPick' : '#lnQuick', title: 'Practice lanes',
    body: () => NEW_LANES ? 'A lane gives you one patient, from first contact to handoff, with the clock running. Pick the trauma lane or a medical lane. Practice only: lanes do not award Medic Tables credit.' : 'Chain several tasks back to back in evaluation mode on one clock, then review one combined after-action review. Practice only: lanes do not award Medic Tables credit.' },
  { id: 'help', stop: 5, route: '#help', target: '#helpTour', title: 'Help & tutorials',
    body: () => 'How grading works and every simulator control. Come back here any time to read them or take this tour again. Each run opens with a short brief before it starts.' },
  { id: 'settings', stop: 6, route: '#settings', target: '#setProfile', interactive: true, gate: 'profile', next: 'Save and finish', title: 'Last stop: your profile',
    body: (c) => `${c.profileFilled ? 'Check your details.' : 'Fill in your details.'} Your name, unit and MOS go on your training record and decide which tasks you see. Save to finish the tour. Never enter an SSN or DoD ID.` },
  { id: 'finish', kind: 'modal' },
];
export const WALK = TOUR_STEPS.filter((s) => s.kind !== 'modal'); // the numbered steps ("3 of 9")

// What is still missing from the profile (labels, in form order). `mosCodes` = the MOS codes VITAL supports.
export function profileGaps({ name, unit, mos } = {}, mosCodes = []) {
  const gaps = [];
  if (!String(name || '').trim()) gaps.push('name');
  if (!String(unit || '').trim()) gaps.push('unit');
  if (!mosCodes.includes(mos)) gaps.push('MOS');
  return gaps;
}

// Where the coach card goes. t = spotlight rect {x,y,w,h}, p = card size {w,h}, viewport vw×vh. Tries right, left,
// below, above (in that order) and takes the first that fits inside the margins; the card is centred on the target
// along the other axis and clamped on screen. Narrow screens, or no side that fits: docked to the bottom edge, or to
// the top when the target sits in the lower half. Returns {x, y, side}.
export function placeCard(t, p, vw, vh, gap = 16, m = 12) {
  const clampX = (x) => Math.max(m, Math.min(vw - p.w - m, x)), clampY = (y) => Math.max(m, Math.min(vh - p.h - m, y));
  if (vw >= 720) {
    const cx = t.x + t.w / 2 - p.w / 2, cy = t.y + t.h / 2 - p.h / 2;
    const tries = [
      ['right', t.x + t.w + gap, clampY(cy), t.x + t.w + gap + p.w <= vw - m],
      ['left', t.x - gap - p.w, clampY(cy), t.x - gap - p.w >= m],
      ['bottom', clampX(cx), t.y + t.h + gap, t.y + t.h + gap + p.h <= vh - m],
      ['top', clampX(cx), t.y - gap - p.h, t.y - gap - p.h >= m],
    ];
    for (const [side, x, y, ok] of tries) if (ok && p.h <= vh - 2 * m) return { x, y, side };
  }
  const low = t.y + t.h / 2 > vh / 2;
  return { x: clampX((vw - p.w) / 2), y: low ? m : Math.max(m, vh - p.h - m), side: low ? 'dock-top' : 'dock-bottom' };
}

// clip-path for the click shield: everything except the spotlight (so only the spotlit element can be used).
export const holeClip = (r) => `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${r.x}px ${r.y}px, ${r.x + r.w}px ${r.y}px, ${r.x + r.w}px ${r.y + r.h}px, ${r.x}px ${r.y + r.h}px, ${r.x}px ${r.y}px)`;

// ---------- DOM controller ----------
// deps: $, esc; go(hash); ctx() → {name, unit, mos, hasMos, mosCodes, firstTask, hero, profileFilled};
// navIcon(nav) → svg html; profile() → {name, unit, mos} as typed; saveProfile(); closeDrawer(); reduced() → bool;
// done(result, stepId) with result 'orient' | 'home' | 'skip'. ctx().offerOrientation: true only on an account's first-run
// tour (decisions.md D4: the orientation is a one-time part of onboarding); a replay never offers it.
export function createTour(d) {
  const { $, esc } = d, root = $('#tour'), shield = $('#tourShield'), hole = $('#tourHole'), card = $('#tourCard');
  let i = 0, open = false, raf = 0, seq = 0, el = null, last = '';
  const step = () => TOUR_STEPS[i];
  const PAD = 8;

  function rectOf(e) { const r = e.getBoundingClientRect(); return { x: Math.round(r.left - PAD), y: Math.round(r.top - PAD), w: Math.round(r.width + 2 * PAD), h: Math.round(r.height + 2 * PAD) }; }
  function find(s) { const e = document.querySelector(s.emptyTarget && !d.ctx().firstTask ? s.emptyTarget : s.target); return e && s.up ? e.closest(s.up) || e : e; }
  function layout() {
    const s = step(), vw = innerWidth, vh = innerHeight;
    if (s.kind === 'modal' || !el || !el.isConnected || !el.getClientRects().length) {
      hole.hidden = true; shield.style.clipPath = ''; root.classList.toggle('modal', true);
      card.style.left = Math.max(12, (vw - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(12, (vh - card.offsetHeight) / 2) + 'px'; return;
    }
    root.classList.toggle('modal', false);
    const r = rectOf(el), key = `${r.x},${r.y},${r.w},${r.h},${vw},${vh},${card.offsetHeight}`;
    if (key === last) return; last = key;
    hole.hidden = false; Object.assign(hole.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    shield.style.clipPath = s.interactive ? holeClip(r) : '';
    const pos = placeCard(r, { w: card.offsetWidth, h: card.offsetHeight }, vw, vh);
    card.style.left = pos.x + 'px'; card.style.top = pos.y + 'px'; card.dataset.side = pos.side;
  }
  function loop() { if (!open) return; if (step().kind !== 'modal') { const e = find(step()); if (e && e !== el) el = e; } layout(); raf = requestAnimationFrame(loop); }

  function header(s) {
    const n = WALK.indexOf(s) + 1, stop = TOUR_STOPS[s.stop];
    return `<div class="tc-top"><p class="kicker"><span class="tc-ico" aria-hidden="true">${(stop.icon || d.navIcon(stop.nav))}</span>${esc(stop.label)}</p><span class="tc-count">${n} of ${WALK.length}</span></div>
      <div class="tc-bar" aria-hidden="true">${WALK.map((_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</div>`;
  }
  function render() {
    hole.classList.remove('new'); void hole.offsetWidth; hole.classList.add('new'); // the ring pulses again for each stop, then rests
    const s = step(), c = d.ctx();
    let html = '', back = 'Back', next = s.next || 'Next', skip = true;
    if (s.id === 'welcome') {
      html = `<div class="tc-hero">${c.hero || ''}</div><p class="kicker">Welcome to VITAL</p><h2 id="tourT" tabindex="-1">Train the tasks that keep Soldiers alive</h2>
        <p>VITAL is a 3D training aid for 68W Individual Critical Tasks. Practice on a virtual casualty, then evaluate yourself GO / NO-GO. It supplements hands-on training.</p>
        <p class="tc-note">A two-minute tour of the app, then a quick profile check.</p>`;
      back = ''; next = 'Show me around';
    } else if (s.id === 'overview') {
      html = `<p class="kicker">Overview</p><h2 id="tourT" tabindex="-1">Here is the route</h2><p>Seven stops, in the order you will use them.</p>
        <ol class="tc-route">${TOUR_STOPS.map((st, k) => `<li><span class="tc-node" aria-hidden="true">${(st.icon || d.navIcon(st.nav))}</span><span><b>${esc(st.label)}</b><small>${esc(st.blurb)}</small></span>${k === TOUR_STOPS.length - 1 ? '<span class="tag">Required</span>' : ''}</li>`).join('')}</ol>`;
      next = 'Start the tour';
    } else if (s.id === 'finish') {
      html = `<div class="tc-done" aria-hidden="true"><svg viewBox="0 0 24 24" class="ico"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><p class="kicker">Tour complete</p>
        <h2 id="tourT" tabindex="-1">You are set${c.name ? ', ' + esc(c.name) : ''}</h2>` + finishCopy(c.offerOrientation);
      if (c.offerOrientation) { back = 'Go to Home'; next = 'Start orientation'; } else { back = ''; next = 'Go to Home'; }
      skip = false;
    } else {
      const gaps = s.gate === 'profile' ? profileGaps(d.profile(), c.mosCodes) : [];
      html = header(s) + `<h2 id="tourT" tabindex="-1">${esc(s.title)}</h2><p>${esc(s.body(c))}</p>` +
        (s.gate === 'profile' ? `<p class="tc-gate ${gaps.length ? '' : 'ok'}" id="tourGate" role="status">${gaps.length ? 'Still needed: ' + esc(gaps.join(', ')) + '.' : 'All set. Save to finish.'}</p>` : '');
      if (i === 2) back = 'Back to overview';
    }
    card.innerHTML = `${skip ? '<button type="button" class="tc-skip linkbtn" data-tour="skip">Skip tour</button>' : ''}<div class="tc-body">${html}</div>
      <div class="tc-foot">${back ? `<button type="button" class="quiet" data-tour="back">${esc(back)}</button>` : '<span></span>'}<button type="button" class="primary" data-tour="next" id="tourNext">${esc(next)} <span aria-hidden="true">→</span></button></div>`;
    root.classList.toggle('wide', s.id === 'overview' || s.id === 'welcome');
    gate();
  }
  function gate() {
    const s = step(); if (s.gate !== 'profile') return;
    const gaps = profileGaps(d.profile(), d.ctx().mosCodes), g = $('#tourGate'), nb = $('#tourNext');
    if (nb) nb.disabled = gaps.length > 0;
    if (g) { g.className = 'tc-gate' + (gaps.length ? '' : ' ok'); g.textContent = gaps.length ? 'Still needed: ' + gaps.join(', ') + '.' : 'All set. Save to finish.'; }
  }

  async function show(k) {
    const my = ++seq; i = k; const s = step(); d.closeDrawer(); last = ''; el = null;
    if (s.kind !== 'modal') {
      const want = typeof s.route === 'function' ? s.route(d.ctx()) : s.route;
      if (location.hash !== want) d.go(want);
      el = await waitFor(s, 3000); if (my !== seq || !open) return;
      if (el) el.scrollIntoView({ block: innerWidth < 720 ? 'start' : 'center', behavior: d.reduced() ? 'auto' : 'smooth' });
    }
    render(); layout();
    (card.querySelector('[data-tour=next]:not(:disabled)') || (s.interactive && el?.querySelector('input,select')) || card.querySelector('h2'))?.focus({ preventScroll: true });
  }
  function waitFor(s, ms) {
    const t0 = performance.now();
    return new Promise((res) => { const tick = () => { const e = find(s); if (e && e.getClientRects().length) return res(e); if (performance.now() - t0 > ms) return res(null); requestAnimationFrame(tick); }; tick(); });
  }
  function finish(result) { open = false; cancelAnimationFrame(raf); root.hidden = true; document.body.classList.remove('touring'); d.done(result, step().id); }

  function next() {
    const s = step();
    if (s.gate === 'profile') { if (profileGaps(d.profile(), d.ctx().mosCodes).length) return gate(); return d.saveProfile(); } // the submit listener below advances
    if (s.id === 'finish') return finish(d.ctx().offerOrientation ? 'orient' : 'home');
    show(i + 1);
  }
  function back() { const s = step(); if (s.id === 'finish') return finish('home'); if (i > 0) show(i - 1); }

  card.addEventListener('click', (e) => { const b = e.target.closest('[data-tour]'); if (!b) return; const a = b.dataset.tour; if (a === 'next') next(); else if (a === 'back') back(); else if (a === 'skip') finish('skip'); });
  document.addEventListener('input', (e) => { if (open && e.target.closest('#setProfile')) gate(); });
  document.addEventListener('change', (e) => { if (open && e.target.closest('#setProfile')) gate(); });
  // The form's own Save button also counts as "Save and finish" during the profile step.
  document.addEventListener('submit', (e) => { if (open && step().gate === 'profile' && e.target.id === 'setProfile') setTimeout(() => { if (open && step().gate === 'profile' && !profileGaps(d.profile(), d.ctx().mosCodes).length) show(i + 1); }, 0); });
  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(step().id === 'finish' ? 'home' : 'skip'); return; }
    const typing = e.target.closest?.('input,select,textarea');
    if (!typing && e.key === 'ArrowRight' && !$('#tourNext')?.disabled) { e.preventDefault(); next(); }
    if (!typing && e.key === 'ArrowLeft' && i > 0 && step().id !== 'finish') { e.preventDefault(); back(); }
    if (e.key === 'Tab') { // keep focus inside the card (and the spotlit form on interactive steps)
      const pool = [card, step().interactive && el].filter(Boolean).flatMap((r) => [...r.querySelectorAll('button,input,select,textarea,a[href]')]).filter((x) => !x.disabled && x.getClientRects().length);
      if (!pool.length) return; const k = pool.indexOf(document.activeElement);
      if (k < 0 || (e.shiftKey && k === 0) || (!e.shiftKey && k === pool.length - 1)) { e.preventDefault(); pool[e.shiftKey ? (k <= 0 ? pool.length - 1 : k - 1) : (k < 0 ? 0 : 0)].focus(); }
    }
  }, true);

  return {
    get open() { return open; },
    start(k = 0) { open = true; root.hidden = false; document.body.classList.add('touring'); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); show(k); },
    refocus() { if (open && !root.contains(document.activeElement) && !(step().interactive && el?.contains(document.activeElement))) card.querySelector('[data-tour=next]:not(:disabled), h2')?.focus({ preventScroll: true }); },
  };
}
