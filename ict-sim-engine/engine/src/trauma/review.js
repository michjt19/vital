// review.js — the page after a trauma lane, built from the saved record (lane.completed) so it reads the same on any device, any day.
// Right after a run it can also show the notes the record does not hold (memory only). Sentences come from content.js.
import { esc, mmss } from '../engine/util.js';
import { CODES, LINES, TEXT, LIMITS, NOTES } from './content.js';

const kept = new Map(); // session → finalize() result, until the page is reloaded
export const keep = (session, r) => kept.set(session, r);
const PARTS = [['8', 'Care under fire'], ['9', 'Tactical field care'], ['10', 'Detailed physical exam'], ['11', 'Tactical evacuation care'], ['12', 'Critical criteria']];
const WORD = { GO: ['ok', 'Done'], 'NO-GO': ['bad', 'Missed'], 'N/A': ['', 'Not needed'] };
const nameOf = Object.fromEntries(LINES.map((l) => [l.id, l.name]));

// The short source labels of content.js, written out for the medic. An unknown label is shown as it is, never dropped.
const SOURCES = [[/^(?:TCCC )?CUF (§.+)$/, 'TCCC Guidelines, Care Under Fire $1'], [/^(?:TCCC )?(§.+)$/, 'TCCC Guidelines $1'], [/^TTA$/, 'TCCC Tactical Trauma Assessment checklist'], [/^M8 chest seal (.+)$/, 'TCCC chest seal skill sheet, step $1'], [/^M8 needle (.+)$/, 'TCCC needle decompression skill sheet, step $1'], [/^M8$/, 'TCCC Module 8, Respiration'], [/^M10$/, 'TCCC Module 10, Shock'], [/^M17$/, 'TCCC Module 17, Wounds'], [/^M15$/, 'TCCC Module 15, Analgesia'], [/^(?:VITAL )?D\d+$/, 'VITAL design choice'], [/^Lane\b.*$/, 'How this lane is built'], [/^Sheet$/, 'DA 7742']];
export const cite = (s) => [...new Set(String(s || '').split('; ').map((x) => { const r = SOURCES.find(([re]) => re.test(x)); return (r ? x.replace(r[0], r[1]) : x).replace(/step (?=\d+(,| to ))/, 'steps '); }))];
const withSource = (text) => { const m = /^(.*?)\s*\(((?:[^()]|\([^()]*\))*(?:§|D\d|M\d|TC |Lane )(?:[^()]|\([^()]*\))*)\)\.?$/s.exec(text); return m ? [m[1].replace(/([^.!?])$/, '$1.'), cite(m[2])] : [text, []]; };
// The sentence for one saved error. Exam sentences name the sheet lines that were missed in that region.
function sentence(e, r) {
  const c = CODES[e.code]; if (!c) return null;
  const inShock = r.errorLog.some((x) => x.code === 'TL1-12A-SHOCK' || x.code === 'TL1-9H-SHOCK');
  const gaps = Object.entries(r.measures).filter(([id, v]) => v === 'NO-GO' && id.startsWith(`${c.line}(`)).map(([id]) => nameOf[id]?.replace(/^(Head|Neck|Chest|Legs|Arms|Back and buttocks): /, '')).filter(Boolean).join(', ').toLowerCase();
  return { line: c.line, text: (inShock && c.textShock ? c.textShock : c.text).replace('{missed}', gaps || 'part of this region'), source: c.source, critical: c.critical };
}
const item = (x) => `<li><b>${esc(nameOf[x.line] || (/^10[a-g]$/.test(x.line) ? 'Exam' : x.line))}</b><span>${esc(x.text)}</span><small>${esc([`DA 7742 line ${x.line}`, ...cite(x.source).filter((s) => s !== 'DA 7742')].join(' · '))}</small></li>`;
const time = (label, t, limit, extra = '') => (t ? `<div><dt>${label}</dt><dd class="${t.over || !t.done ? 'bad' : 'ok'}"><b class="mono">${t.done ? mmss(t.active) : 'Not done'}</b> <span>limit ${mmss(limit)}</span>${extra}</dd></div>` : '');

export function traumaReview(r, { date = '' } = {}) {
  const all = r.errorLog.map((e) => sentence(e, r)).filter(Boolean), causes = all.filter((x) => x.critical), others = all.filter((x) => !x.critical), missed = Object.values(r.measures).filter((v) => v === 'NO-GO').length;
  const k = kept.get(r.session), notes = k ? [...k.notes.map((n) => `${n.text} (${n.source || NOTES[n.code]?.source})`), ...k.review.laneNotes] : [], T = r.timers || {};
  const rows = PARTS.map(([p, title]) => { const list = LINES.filter((l) => new RegExp(`^${p}[a-z]`).test(l.id) && r.measures[l.id]); return list.length ? `<tr class="tr-part"><th colspan="3" scope="colgroup">${title}</th></tr>${list.map((l) => `<tr><td class="mono">${l.id}</td><td>${esc(l.name)}</td><td class="${WORD[r.measures[l.id]][0]}">${WORD[r.measures[l.id]][1]}</td></tr>`).join('')}` : ''; }).join('');
  return `<div class="tr">
    <header><p class="kicker">Lane review${date ? ` · ${esc(date)}` : ''}</p><h1 id="lnTitle" tabindex="-1">${esc(r.title)}</h1>
      <p class="tr-res"><span class="${r.go ? 'ok' : 'bad'}">${r.go ? TEXT.go : TEXT.nogo}</span> <span>${TEXT.missed(missed)}</span></p></header>
    <dl class="tr-times"><div><dt>Begin to handoff</dt><dd><b class="mono">${mmss(r.time)}</b></dd></div>${time('First order to handoff', T.lane30, LIMITS.total)}${time('Chest treated, both wrists felt', T.lane7, LIMITS.life, T.lane7?.held > 0 ? ` <span>${mmss(T.lane7.held)} held for tension</span>` : '')}${time('First sign of tension to needle', T.needle3, LIMITS.needle)}${r.exam ? `<div><dt>Exam points</dt><dd class="${r.exam.pts >= r.exam.need ? 'ok' : 'bad'}"><b class="mono">${Number(r.exam.pts)}</b> <span>of ${Number(r.exam.of)}, ${Number(r.exam.need)} needed</span></dd></div>` : ''}<div><dt>Simulation Guide open</dt><dd><b class="mono">${mmss(r.paused || 0)}</b> <span>clock paused</span></dd></div></dl>
    ${causes.length ? `<section><h2>What made it a NO-GO</h2><ul class="tr-list">${causes.map(item).join('')}</ul></section>` : ''}
    ${others.length ? `<section><h2>${causes.length ? 'Other missed steps' : 'Missed steps'}</h2><ul class="tr-list">${others.map(item).join('')}</ul></section>` : ''}
    ${!all.length ? '<section><h2>Missed steps</h2><p>None.</p></section>' : ''}
    ${notes.length ? `<section><h2>Good to know</h2><ul class="tr-notes">${notes.map(withSource).map(([t, from]) => `<li><span>${esc(t)}</span>${from.length ? `<small>${esc(from.join(' · '))}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
    <details class="tr-all"><summary>Every step on the sheet</summary><div class="tablewrap"><table><tbody>${rows}</tbody></table></div></details>
    <div class="row"><a class="btn primary" href="#lane-trauma">Run it again</a><a class="btn" href="#lanes">All lanes</a></div>
    <p class="small muted">${TEXT.aid}</p></div>`;
}
