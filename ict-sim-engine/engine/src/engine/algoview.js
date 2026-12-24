// algoview.js — the "View ADTMC Algorithm" pop-up of a sick-call task: the pamphlet's own pages, to look things up during a
// run as at a real sick call. Reference only: opening it, or choosing a protocol in it, never answers a step and is never
// graded or recorded, and the run is not paused. The page images are the app's own files (src/assets/adtmc).
import { $, esc } from './util.js';

// pages: [{ v, t, algorithm: { src, page }, instructions: { src, page }, note?, both? }] (both = the note shows on both tabs) (config ADTMC_PAGES). A book whose entries are one
// page each has { v, t, src, page } instead, and shows no tabs; an entry can also be a text card, { v, t, card: [[heading, [lines]]], source }. words = { title, pickLabel, all, hint } for a book that is not the ADTMC.
const ADTMC = { title: 'ADTMC Algorithm', pickLabel: 'Protocol', all: 'All protocols', hint: 'For reference only. Looking here does not pick the protocol for your patient.' };
export function createAlgoView({ onClose }) {
  const dlg = $('#algoDlg'), pick = $('#algoPick'), img = $('#algoImg'), msg = $('#algoMsg'), box = $('#algoPage'), contents = $('#algoList'), card = $('#algoCard');
  let list = [], source = '', tab = 'algorithm', isOpen = false;
  const tabs = [...dlg.querySelectorAll('[data-algo]')];

  function show() {
    const p = list.find((x) => x.v === pick.value), at = p?.src ? p : p?.[tab];
    tabs.forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.algo === tab)); b.disabled = !p; });
    $('#algoNote').textContent = p && (tab === 'algorithm' || p.both) ? p.note || '' : '';
    $('#algoSrc').textContent = p ? p.source || `${source}, page ${at.page}` : source;
    box.scrollTop = box.scrollLeft = 0; img.hidden = true; contents.hidden = !!p; card.hidden = !p?.card;
    if (p?.card) { img.removeAttribute('src'); msg.textContent = ''; card.innerHTML = p.card.map(([h, lines]) => `<h3>${esc(h)}</h3>${lines.map((x) => `<p>${esc(x)}</p>`).join('')}`).join(''); return; }
    if (!p) { img.removeAttribute('src'); msg.textContent = ''; return; }
    msg.textContent = 'Loading the page…'; img.alt = `${p.t}${p.src ? '' : `, ${tab === 'algorithm' ? 'algorithm' : 'instructions'}`}: ${source}, page ${at.page}`;
    img.src = at.src;
  }
  img.addEventListener('load', () => { img.hidden = false; msg.textContent = ''; });
  img.addEventListener('error', () => { img.hidden = true; msg.textContent = 'This page did not load. Check your connection, then close this and open it again.'; });
  pick.addEventListener('change', () => { tab = 'algorithm'; show(); });
  contents.addEventListener('click', (e) => { const b = e.target.closest('[data-algo-v]'); if (!b) return; pick.value = b.dataset.algoV; tab = 'algorithm'; show(); box.focus(); });
  tabs.forEach((b) => b.addEventListener('click', () => { tab = b.dataset.algo; show(); }));

  function open({ pages, from, protocol, words = ADTMC }) {
    $('#algoT').textContent = words.title; $('#algoPickT').textContent = words.pickLabel; $('#algoHint').textContent = words.hint;
    dlg.querySelector('.algo-tabs').hidden = !!(pages[0].src || pages[0].card);
    // protocol = the learner's own pick. Without one the book opens at its list, so it never gives the protocol away.
    const same = list === pages && (!protocol || pick.value === protocol);
    if (list !== pages) {
      pick.innerHTML = `<option value="">${esc(words.all)}</option>${pages.map((p) => `<option value="${esc(p.v)}">${esc(p.t)}</option>`).join('')}`;
      contents.innerHTML = pages.map((p) => `<button type="button" class="cp-chip" data-algo-v="${esc(p.v)}">${esc(p.t)}</button>`).join('');
    }
    list = pages; source = from; isOpen = true;
    if (!same) { pick.value = protocol || ''; tab = 'algorithm'; }
    $('#algoHint').hidden = !!protocol;
    dlg.hidden = false; $('#case').inert = true; show(); (protocol ? $('#algoClose') : pick).focus();
  }
  function close() { if (!isOpen) return; isOpen = false; dlg.hidden = true; $('#case').inert = false; onClose?.(); }
  function reset() { close(); pick.value = ''; tab = 'algorithm'; } // a new patient starts with the book closed
  $('#algoClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // outside the page
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  return { open, close, reset };
}
