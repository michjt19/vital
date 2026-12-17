// docentry.js — the stylised documentation "practice entry" shared by ICT packages (documentation measures).
// It never replicates a real form layout (no blocks, boxes, field order, logos or form numbers in a header): every form
// choice opens this same VITAL screen titled with the chosen form name. Entries are stored only as VITAL practice records.
import { esc } from './util.js';

export const PRACTICE_ENTRY_LABEL = 'Practice entry — training aid, not a medical record';

// fields: [{ id, label, type: 'select'|'checks'|'text', options?: [{ v, t }], required?: bool }]
// Ids are rendered as data-f attributes (stable). Values are collected by collectEntry().
export function entryHtml(form, fields, note = '') {
  const f = (x) => {
    const req = x.required ? ' <small>(required)</small>' : ' <small>(optional)</small>';
    if (x.type === 'select') return `<label class="fld">${esc(x.label)}${req}<select data-f="${esc(x.id)}"><option value="">Select…</option>${x.options.map((o) => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('')}</select></label>`;
    if (x.type === 'checks') return `<fieldset class="fld fchecks"><legend>${esc(x.label)}${req}</legend>${x.options.map((o) => `<label><input type="checkbox" data-f="${esc(x.id)}" value="${esc(o.v)}"> ${esc(o.t)}</label>`).join('')}</fieldset>`;
    return `<label class="fld">${esc(x.label)}${req}<input type="text" maxlength="120" data-f="${esc(x.id)}"></label>`;
  };
  return `<p class="ititle">${esc(form)} — practice entry</p><p class="small"><b>${esc(PRACTICE_ENTRY_LABEL)}</b></p>${note ? `<p class="small">${esc(note)}</p>` : ''}${fields.map(f).join('')}<div class="row"><button class="primary" data-p="submit">Submit entry</button></div>`;
}

export function collectEntry(el, fields) {
  const out = {};
  for (const x of fields) {
    if (x.type === 'checks') out[x.id] = [...el.querySelectorAll(`input[data-f="${x.id}"]:checked`)].map((i) => i.value);
    else out[x.id] = (el.querySelector(`[data-f="${x.id}"]`)?.value || '').trim();
  }
  return out;
}

// Required fields that are empty (names, for DOC_INCOMPLETE-style codes).
export const missingFields = (entry, fields) => fields.filter((x) => x.required && (Array.isArray(entry[x.id]) ? !entry[x.id].length : !entry[x.id])).map((x) => x.label);
