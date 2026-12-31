// coach-view.js — a practice lane, Instruction: what the coach shows. The card at the lower left, the bar of stages, the ring on the
// place to work, title cards and the closing screen. Markup and wiring only: coach.js decides what is on them.
import { esc } from '../engine/util.js';

const ARROW = 74, COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

// on(name, value): the medic pressed something. place(point): where a place in the scene is on the screen, or null.
// lesson: { STAGES, KIT, cite, end: { title, all, test, foot } }
export function createCoachView(el, on, place, { STAGES, KIT, cite, end: CLOSING }) {
  const many = COUNT[STAGES.length], box = document.createElement('div'); box.className = 'co'; box.hidden = true;
  box.innerHTML = `<svg class="co-mark" id="coMark" aria-hidden="true" hidden><defs><marker id="coHead" viewBox="0 0 12 12" refX="7" refY="6" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M1.5 1.5 9 6l-7.5 4.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>
    <g class="co-ring"><circle class="co-soft" r="30"/><circle class="co-line" r="30"/><circle class="co-fill" r="30" pathLength="100" transform="rotate(-90)"/><path class="co-turn" d="M-40 8A41 41 0 1 1 8 40" marker-end="url(#coHead)"/></g><path class="co-arrow" marker-end="url(#coHead)"/></svg>
  <nav class="co-bar" id="coBar" aria-label="Stages" hidden></nav>
  <div class="co-list" id="coList" role="region" aria-label="All ${many} stages" tabindex="-1" hidden></div>
  <section class="co-card" id="coCard" aria-label="Coach" hidden></section>
  <div class="co-film" aria-hidden="true"><i></i><i></i></div>
  <div class="co-watch" id="coWatch" hidden><span>Watch the movement</span><button type="button" class="tl-b" data-co="stop">Stop</button></div>
  <div class="co-title" id="coTitle" role="status" hidden></div>
  <div class="co-dark" id="coDark" role="status"></div>
  <div class="co-end" id="coEnd" hidden></div>`;
  el.append(box);
  const $ = (s) => box.querySelector(s), card = $('#coCard'), bar = $('#coBar'), list = $('#coList'), mark = $('#coMark'), title = $('#coTitle'), dark = $('#coDark'), end = $('#coEnd'), film = $('.co-film'), watch = $('#coWatch');
  let kit = {}, last = null, seen = null, stages = null, ring = null;

  // ---------- the card ----------
  const TICK = '<svg class="co-tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7 12.4 3.3 3.3L17 9"/></svg>';
  const where = (c) => `<p class="co-at">${esc(c.stageName)}<span>Step ${c.n} of ${c.of}</span></p>`;
  const BODY = {
    ask: (c) => `${where(c)}<h2 tabindex="-1">${esc(c.title)}</h2><div class="co-choices">${c.choices.map((x) => `<button type="button" class="co-choice${x.wrong ? ' wrong' : x.right ? ' right' : ''}" data-co="answer" data-v="${esc(x.id)}"${x.wrong || x.right ? ' disabled' : ''}>${esc(x.label)}</button>${x.wrong ? `<p class="co-no" role="status">${esc(x.wrong)}</p>` : ''}`).join('')}</div>`,
    tray: (c) => `${where(c)}<h2 tabindex="-1">${esc(c.title)}</h2><div class="co-tray">${c.items.map((x) => `<button type="button" class="co-item${x.wrong ? ' wrong' : ''}" data-co="kit" data-v="${esc(x.id)}"${x.wrong ? ' disabled' : ''}>${kit[x.id] ? `<img src="${kit[x.id]}" alt="" width="160" height="110">` : ''}<span>${esc(KIT[x.id][0])}</span></button>`).join('')}</div>${c.last ? `<p class="co-no" role="status">Not that one. ${esc(KIT[c.last][1])}</p>` : ''}`,
    do: (c) => `${where(c)}<h2 tabindex="-1">${esc(c.title)}</h2><p class="co-how">${esc(c.how || '')}</p>${c.fix ? `<p class="co-no" role="status">${esc(c.fix.text)} <small>${esc(cite(c.fix.src).join(' · '))}</small></p>` : ''}${c.count ? `<p class="co-count" id="coCount">${c.count[0]} of ${c.count[1]}</p>` : ''}
      ${c.chips.length ? `<div class="co-choices">${c.chips.map((x) => `<button type="button" class="co-choice${x.off ? ' right' : ''}" data-co="chip" data-v="${esc(x.id)}"${x.off ? ' disabled' : ''}>${esc(x.label)}</button>`).join('')}</div>` : ''}
      ${c.go ? `<div class="co-row"><button type="button" class="primary" data-co="go">${esc(c.go[1])}</button></div>` : ''}
      ${c.showing ? '' : c.show || c.spots.length ? `<div class="co-row">${c.show ? `<button type="button" class="tl-b" data-co="show"${c.busy ? ' disabled' : ''}>Show me</button>` : ''}${c.spots.length ? `<button type="button" class="tl-link" data-co="buttons" aria-expanded="${c.buttons}">${c.buttons ? 'Hide buttons' : 'Use buttons'}</button>` : ''}</div>` : ''}
      ${c.buttons && c.spots.length ? `<div class="co-spots">${c.spots.map((s) => `<button type="button" class="tl-i" data-co="spot" data-v="${esc(s)}"${c.busy ? ' disabled' : ''}>${esc(s)}</button>`).join('')}</div>` : ''}`,
    right: (c) => `${where(c)}<div class="co-good">${TICK}<h2 tabindex="-1">${esc(c.title)}</h2></div><p class="co-why">${esc(c.why)}</p><div class="co-row"><button type="button" class="primary" data-co="next">Next</button><cite>${esc(cite(c.src).join(' · '))}</cite></div>`,
  };
  function drawCard(c, focus) {
    if (!c) { card.hidden = true; last = null; return; } const key = JSON.stringify(c); if (key === last) return; const now = document.activeElement, had = card.contains(now) ? { ...now.dataset } : null, fresh = seen !== c.id + c.kind; last = key; seen = c.id + c.kind;
    card.hidden = false; card.dataset.kind = c.kind; card.innerHTML = BODY[c.kind](c); if (fresh) { card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); card.scrollTop = 0; }
    // the keyboard goes to the one thing to press, or to the new words; while a card is only redrawn it stays where it was
    if (focus && (c.kind === 'right' || c.go)) card.querySelector('.primary').focus({ preventScroll: true }); else if (focus || fresh) card.querySelector('h2').focus({ preventScroll: true });
    else if (had) ((had.co && card.querySelector(`[data-co="${had.co}"]${had.v ? `[data-v="${CSS.escape(had.v)}"]` : ''}:not([disabled])`)) || card.querySelector('[data-co]:not([disabled])') || card.querySelector('h2')).focus({ preventScroll: true });
  }

  // ---------- the ring ----------
  // m: { at or screen, to or path (places to go through), dir, hold, round, both, breath, wait }. touching: the hand is on it, so the ring steps back and only fills.
  // A smooth line through the places a hand has to pass, starting just outside the ring.
  const through = (P) => { const [a, b] = P, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, g = Math.min(0.8, 36 / l), Q = [{ x: a.x + (b.x - a.x) * g, y: a.y + (b.y - a.y) * g }, ...P.slice(1)]; let d = `M${Q[0].x} ${Q[0].y}`; for (let i = 1; i < Q.length; i++) { const p0 = Q[i - 2] || Q[i - 1], p1 = Q[i - 1], p2 = Q[i], p3 = Q[i + 1] || p2; d += `C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`; } return d; };
  const curve = (x, y, dx, dy) => `M${x} ${y}q${dx * 0.5 - dy * 0.10} ${dy * 0.5 + dx * 0.10} ${dx} ${dy}`;
  function drawMark(m, { touching, filled, breath } = {}) {
    const p = m && (m.screen ? { x: m.screen[0] * el.clientWidth, y: m.screen[1] * el.clientHeight } : place(m.at)); if (!p) { if (!mark.hidden) { mark.setAttribute('hidden', ''); mark.hidden = true; } ring = null; return; }
    if (mark.hidden !== false || !ring || Math.hypot(ring.x - p.x, ring.y - p.y) > 60) { mark.classList.remove('new'); void mark.getBoundingClientRect(); mark.classList.add('new'); } // a new place: it pulses again, then rests
    if (mark.hidden !== false) { mark.removeAttribute('hidden'); mark.hidden = false; } if (!ring || Math.hypot(ring.x - p.x, ring.y - p.y) > 60) ring = p; else ring = { x: ring.x + (p.x - ring.x) * 0.35, y: ring.y + (p.y - ring.y) * 0.35 };
    const fill = m.wait ?? filled ?? 0, x = ring.x, y = ring.y; mark.classList.toggle('touching', !!touching && !fill); mark.classList.toggle('holding', fill > 0); mark.classList.toggle('round', !!m.round);
    $('.co-ring').setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${m.breath ? (breath < 0.42 ? 0.86 + 0.5 * (breath / 0.42) : 1.36 - 0.5 * ((breath - 0.42) / 0.58)).toFixed(3) : 1})`); $('.co-fill').setAttribute('stroke-dashoffset', String(100 - 100 * fill));
    const a = $('.co-arrow'), to = m.to && place(m.to); let d = to ? [to.x - p.x, to.y - p.y] : m.dir || null;
    const way = m.path?.map(place).filter(Boolean); if (way?.length) { d = way; a.setAttribute('d', through([{ x, y }, ...way])); } else if (d) { const l = Math.hypot(...d) || 1, far = to ? Math.max(ARROW, Math.min(l, 260)) : ARROW + 26, s = 36 / l; a.setAttribute('d', curve(x + d[0] * s, y + d[1] * s, (d[0] / l) * (far - 30), (d[1] / l) * (far - 30))); } a.style.display = d ? '' : 'none'; if (m.both) a.setAttribute('marker-start', 'url(#coHead)'); else a.removeAttribute('marker-start');
  }

  // ---------- the bar of stages and its list ----------
  function drawBar(s) {
    stages = s; bar.hidden = !s; if (!s) { openList(false); return; }
    bar.innerHTML = `<button type="button" data-co="list" aria-expanded="false" aria-controls="coList"><span class="co-now"><b>${s.now}</b> ${esc(s.stages[s.now - 1])}</span><span class="co-nine" aria-hidden="true">${s.stages.map((_, i) => `<i class="${i + 1 < s.now ? 'done' : i + 1 === s.now ? 'now' : ''}"></i>`).join('')}</span><span class="co-sr">Stage ${s.now} of ${s.stages.length}. Show all stages</span></button>`; if (!list.hidden) openList(true);
  }
  function openList(yes) {
    if (yes && stages) list.innerHTML = `<h2>${many[0].toUpperCase()}${many.slice(1)} stages</h2><ol>${stages.stages.map((n, i) => { const k = i + 1, can = k <= stages.furthest + 1; return `<li class="${k < stages.now ? 'done' : k === stages.now ? 'now' : ''}"><span>${esc(n)}</span>${k === stages.now ? '<em>You are here</em>' : can ? `<button type="button" class="tl-link" data-co="again" data-v="${k}" aria-label="Start at ${esc(n)}">Start here</button>` : ''}</li>`; }).join('')}</ol>`;
    list.hidden = !yes; bar.querySelector('button')?.setAttribute('aria-expanded', String(!!yes)); if (yes) list.focus({ preventScroll: true });
  }

  // ---------- film ----------
  const bars = (yes) => film.classList.toggle('on', !!yes);
  function drawTitle(t) { bars(t); title.hidden = !t; if (t) { title.innerHTML = `<p>Stage ${t.n} of ${t.of}</p><h1>${esc(t.name)}</h1><button type="button" class="co-skip" data-co="skip">Continue</button>`; title.querySelector('button').focus({ preventScroll: true }); } }
  function drawDark(text, kind = 'cut') { dark.className = `co-dark${text != null ? ' on ' + kind : ''}`; if (text != null) dark.innerHTML = kind === 'cut' ? `<p>${esc(text)}</p>` : text; }
  const setting = (k, loading) => { if (k != null && !loading && el.classList.contains('again')) k = 0.7 + 0.3 * k; if (k == null) { drawDark(null); return; } if (!dark.classList.contains('set')) drawDark('<p>Setting the scene</p><span class="co-load"><i></i></span>', 'set'); dark.querySelector('i').style.transform = `scaleX(${k})`; };

  function drawEnd({ stages: names, rows, first = 1 }) {
    end.hidden = false; end.innerHTML = `<div class="co-done"><header><h1 tabindex="-1">${esc(CLOSING.title)}</h1><p>${first > 1 ? `You worked from stage ${first}, ${esc(names[first - 1])}, to handoff. The stages before it were done for you.` : CLOSING.all} This was coached, so there is no score and no time limit. ${CLOSING.test}</p><div><button type="button" class="primary" data-co="again" data-v="test">Start Evaluation</button><button type="button" class="tl-b" data-tl="exit">Back to Practice lanes</button></div></header>
      <ol>${names.map((n, i) => `<li><h2>${esc(n)}</h2><p>${i + 1 < first ? 'Done for you this time.' : esc(rows[i])}</p><button type="button" class="tl-link" data-co="again" data-v="${i + 1}" aria-label="Do ${esc(n)} again">Do it again</button></li>`).join('')}</ol>
      <footer><p>${esc(CLOSING.foot)} Training aid. Supplements hands-on training. Not a Table result.</p></footer></div>`; end.querySelector('h1').focus({ preventScroll: true });
  }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-co]'); if (!b) { if (!title.hidden) on('skip'); return; } if (b.disabled) return; const d = b.dataset;
    if (d.co === 'list') openList(list.hidden); else on(d.co, d.v);
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { openList(false); bar.querySelector('button')?.focus(); e.stopPropagation(); } });
  return {
    show: () => { box.hidden = false; }, kit: (k) => { kit = k; }, card: drawCard, mark: drawMark, bar: drawBar, title: drawTitle, dark: (t) => drawDark(t), setting, end: drawEnd,
    count: (c) => { const q = $('#coCount'), t = `${c[0]} of ${c[1]}`; if (q && q.textContent !== t) q.textContent = t; },
    watch: (yes) => { bars(yes); watch.hidden = !yes; box.classList.toggle('watching', !!yes); if (yes) watch.querySelector('button').focus({ preventScroll: true }); }, dip: (yes) => box.classList.toggle('dip', !!yes),
    sheetFix: (f) => { const s = el.querySelector('#tlSheet form'); if (!s) return; let p = s.querySelector('.co-no'); if (!p) { p = document.createElement('p'); p.className = 'co-no'; p.setAttribute('role', 'alert'); s.querySelector('.tl-row').before(p); } p.textContent = f.text; p.scrollIntoView({ block: 'nearest' }); },
    // how much of the picture the card covers: [from the bottom, from the left]
    covered: () => { if (box.hidden || card.hidden) return [0, 0]; return el.clientWidth < 760 ? [card.offsetHeight + 12, 0] : [0, card.offsetWidth + 24]; }, STAGES,
  };
}
