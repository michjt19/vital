// viewpad.js — "Move view" in a sick-call task: buttons that do what dragging, scrolling and pinching do, for a keyboard, a switch, a voice
// command or one finger (WCAG 2.1.1, 2.5.1 and 2.5.7). Looking around is never judged or recorded, with these buttons or without them.
const icon = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// [what render.js moveView is told, its name, its picture], in the order they sit on the pad: three to a row.
const MOVES = [
  ['out', 'Move back', 'M5 12h14'], ['up', 'Look from higher', 'M6 15l6-6 6 6'], ['in', 'Move closer', 'M5 12h14M12 5v14'],
  ['left', 'Turn left', 'M15 6l-6 6 6 6'], ['home', 'Reset the view', 'M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5'], ['right', 'Turn right', 'M9 6l6 6-6 6'],
  ['down', 'Look from lower', 'M6 9l6 6 6-6'],
];
export const viewPadHtml = () => `<div class="vpad" id="cpView"><button type="button" class="vpad-t" aria-expanded="false" aria-controls="cpViewPad">${icon('M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3')}<span>Move view</span></button>
  <div class="vpad-b" id="cpViewPad" role="group" aria-label="Move view" hidden>${MOVES.map(([how, name, d]) => `<button type="button" data-move="${how}" aria-label="${name}" title="${name}">${icon(d)}</button>`).join('')}</div></div>`;

// move(how) is called for every press. close() shuts the pad, for the next run.
export function wireViewPad(el, move) {
  const top = el.querySelector('.vpad-t'), pad = el.querySelector('.vpad-b');
  const set = (open) => { pad.hidden = !open; top.setAttribute('aria-expanded', String(open)); };
  top.addEventListener('click', () => set(pad.hidden));
  pad.addEventListener('click', (e) => { const b = e.target.closest('[data-move]'); if (b) move(b.dataset.move); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pad.hidden) { e.stopPropagation(); set(false); top.focus(); } });
  return { close: () => set(false) };
}
