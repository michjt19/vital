// review.js — the page after a medical lane, built from the saved record (lane.completed) so it reads the same on any device, any day.
// Right after a run it can also show the notes the record does not hold (memory only). Sentences come from content.js.
import { esc, mmss } from '../engine/util.js';
import { CODES, LINES, TEXT, LIMITS, NOTES } from './content.js';

const kept = new Map(); // session → finalize() result, until the page is reloaded
export const keep = (session, r) => kept.set(session, r);
const PARTS = [['Scene size-up', /^6/], ['Primary assessment', /^7/], ['History and secondary assessment', /^8/], ['Focused physical exam', /^9/], ['Reassessment', /^10/], ['Also counted in this lane', /^(iv|dph|std15)$/], ['Critical criteria', /^11/]];
const WORD = { GO: ['ok', 'Done'], 'NO-GO': ['bad', 'Missed'], 'N/A': ['', 'Not needed'] }, OWN = new Set(['iv', 'dph', 'std15']); // OWN: counted here, but not lines on the sheet
const nameOf = Object.fromEntries(LINES.map((l) => [l.id, l.name]));

// The short source labels, written out for the medic. An unknown label is shown as it is, never dropped.
const SOURCES = [[/^Sheet (.+)$/, 'DA 7741 $1'], [/^Sheet$/, 'DA 7741'], [/^TEO3 2e(.*)$/, 'TE&O 081-000-0003, step 2e$1'], [/^TEO3$/, 'TE&O 081-000-0003, step 2e'], [/^TEO31$/, 'TE&O 081-000-0231'], [/^TEO83 (.+)$/, 'TE&O 081-68W-0283, step $1'], [/^TEO83$/, 'TE&O 081-68W-0283'],
  [/^ADTMC (.+)$/, 'ADTMC (MEDCOM Pam 40-7-21), $1'], [/^ADTMC$/, 'ADTMC (MEDCOM Pam 40-7-21)'], [/^Label$/, 'EpiPen label, FDA, revised 3/2026'], [/^Labels$/, 'EpiPen labels, FDA, 3/2026 and 8/2023; Amneal injector label'], [/^CPG81 (.+)$/, 'JTS CPG ID 81 (snakebite), $1'], [/^UK$/, 'Resuscitation Council UK, anaphylaxis guideline'], [/^(?:VITAL )?D\d+$/, 'VITAL design choice']];
export const cite = (s) => [...new Set(String(s || '').split('; ').map((x) => { const r = SOURCES.find(([re]) => re.test(x)); return r ? x.replace(r[0], r[1]) : x; }))];
const withSource = (text) => { const m = /^(.*?)\s*\(((?:Label|Sheet|TEO|ADTMC|TC |D\d)[^()]*)\)\.?$/s.exec(text); return m ? [m[1].replace(/([^.!?])$/, '$1.'), cite(m[2])] : [text, []]; };
const sentence = (e) => { const c = CODES[e.code]; return c ? { line: e.step, text: c.text, source: c.source, critical: c.critical } : null; };
const item = (x) => `<li><b>${esc(nameOf[x.line] || x.line)}</b><span>${esc(x.text)}</span><small>${esc([...(OWN.has(x.line) ? [] : [`DA 7741 line ${x.line}`]), ...cite(x.source).filter((s) => OWN.has(x.line) || s !== 'DA 7741')].join(' · '))}</small></li>`;
const time = (label, t, limit) => (t ? `<div><dt>${label}</dt><dd class="${t.over || !t.done ? 'bad' : 'ok'}"><b class="mono">${t.done ? mmss(t.active) : 'Not done'}</b> <span>limit ${mmss(limit)}</span></dd></div>` : '');
const mark = (label, t) => `<div><dt>${label}</dt><dd><b class="mono">${Number.isFinite(t) ? mmss(t) : 'Not given'}</b></dd></div>`;

export function medicalReview(r, { date = '' } = {}) {
  const all = r.errorLog.map(sentence).filter(Boolean), causes = all.filter((x) => x.critical), others = all.filter((x) => !x.critical), k = kept.get(r.session);
  const notes = k ? [...k.notes.map((n) => [n.text, cite(n.source || NOTES[n.code]?.source)]), ...k.review.laneNotes.map(withSource)] : [], T = r.timers || {}, M = r.marks || {};
  const rows = PARTS.map(([title, re]) => { const list = LINES.filter((l) => re.test(l.id) && r.measures[l.id]); return list.length ? `<tr class="tr-part"><th colspan="3" scope="colgroup">${title}</th></tr>${list.map((l) => `<tr><td class="mono">${OWN.has(l.id) ? '' : l.id}</td><td>${esc(l.name)}</td><td class="${WORD[r.measures[l.id]][0]}">${WORD[r.measures[l.id]][1]}</td></tr>`).join('')}` : ''; }).join('');
  return `<div class="tr">
    <header><p class="kicker">Lane review${date ? ` · ${esc(date)}` : ''}</p><h1 id="lnTitle" tabindex="-1">${esc(r.title)}</h1>
      <p class="tr-res"><span class="${r.go ? 'ok' : 'bad'}">${r.go ? TEXT.go : TEXT.nogo}</span> <span>${TEXT.missed(r.errors)}</span></p></header>
    <dl class="tr-times">${time('Begin to handoff', T.lane15, LIMITS.total)}${time('Emergency ambulance called', T.transport5, LIMITS.transport)}${mark('First epinephrine', M.epi1)}${mark('Second epinephrine', M.epi2)}<div><dt>Simulation Guide open</dt><dd><b class="mono">${mmss(r.paused || 0)}</b> <span>clock paused</span></dd></div></dl>
    ${causes.length ? `<section><h2>What made it a NO-GO</h2><ul class="tr-list">${causes.map(item).join('')}</ul></section>` : ''}
    ${others.length ? `<section><h2>${causes.length ? 'Other missed steps' : 'Missed steps'}</h2><ul class="tr-list">${others.map(item).join('')}</ul></section>` : ''}
    ${!all.length ? '<section><h2>Missed steps</h2><p>None.</p></section>' : ''}
    ${notes.length ? `<section><h2>Good to know</h2><ul class="tr-notes">${notes.map(([t, from]) => `<li><span>${esc(t)}</span>${from.length ? `<small>${esc(from.join(' · '))}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
    <details class="tr-all"><summary>Every step on the sheet</summary><div class="tablewrap"><table><tbody>${rows}</tbody></table></div></details>
    <div class="row"><a class="btn primary" href="#lane-medical">Run it again</a><a class="btn" href="#lanes">All lanes</a></div>
    <p class="small muted">${TEXT.aid}</p></div>`;
}
