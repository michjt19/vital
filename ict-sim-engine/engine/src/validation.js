// validation.js — Phase 3.5 self-reported ICT validation tracker (pure). Reference only: these dates never change
// sim progress, GO status, or official currency. Dates are 'YYYY-MM-DD' strings compared as local calendar days.
import { addDays } from './dates.js';
import { canonId } from './engine/aliases.js';
import { ADDITIONAL_SKILLS } from './catalog.js';
import { ictlTitle } from './ictl-sl1.js';

export const VAL_SOON_DAYS = 30;     // "expiring soon" window (matches the 30-day reminder)
export const VAL_HOME_DAYS = 60;     // Home card looks this far ahead
export const VAL_NOTE_MAX = 300;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Additional-skill entries (decisions.md D15): an entry whose id is an Additional skill, or a pre-D4 alias of one
// ('tq-tfc', 'nd-ncd'), records a date observed but carries NO expiry: no expiring/expired chip, never on the Home
// expirations card, never in reminder emails (supabase/functions/validation-reminders keeps an inline copy of these ids).
export const VAL_SKILL_IDS = Object.freeze(ADDITIONAL_SKILLS.items.map((i) => i.pkg));
export const isSkillEntry = (id) => VAL_SKILL_IDS.includes(canonId(id));

// 'skill' (Additional skill: no expiry, D15) | 'expired' | 'soon' | 'ok' | 'none' (no expiration date entered).
// Past expirations show as expired at once (spec).
export function valStatus(e, today) {
  if (isSkillEntry(e?.ict_id)) return 'skill';
  if (!e?.expiration_date) return 'none';
  if (e.expiration_date < today) return 'expired';
  return e.expiration_date <= addDays(today, VAL_SOON_DAYS) ? 'soon' : 'ok';
}
// Expired + due within `days`, soonest first. Additional-skill entries are never listed (D15).
export const upcomingExpiries = (entries, today, days = VAL_HOME_DAYS) =>
  (entries || []).filter((e) => !isSkillEntry(e.ict_id) && e.expiration_date && e.expiration_date <= addDays(today, days)).sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));

// Every catalog task (deduped by package id or title). Playable packages keep their id; planned ones get 'cat:<slug>'.
export function taskOptions(mosList) {
  const seen = new Map();
  for (const m of mosList) for (const it of m.items) {
    const id = it.pkg || 'cat:' + it.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
    if (!seen.has(id)) seen.set(id, { id, label: it.title });
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
}
// Validation-tracker task ids (stored in validation_entries.ict_id — stable, never rewritten):
//   <package id>         an ICT or Additional skill that has a package (e.g. 'io-0238', 'skill-tourniquet');
//   'ictl:<task number>' an SL1 ICT from the ICTL without a package yet (e.g. 'ictl:081-000-0125');
//   'cat:<slug>'         retired catalog entries (older records only; never offered);
//   pre-D4 package ids   ('tq-tfc', 'io-0237', 'nd-ncd'; older records only; resolved through engine/aliases.js).
// If an ICT later gets a package, new entries use the package id; entries already saved as 'ictl:<number>' keep that id
// and still resolve (valLabels lists both ids for packaged ICTs).
export const ICTL_PREFIX = 'ictl:';
// sl1: [{ number, title }] (src/ictl-sl1.js; titles shown through ictlTitle, D15 display map). ictPkgs: [{ id, number }] registered ICT packages. skills: [{ id, label }].
// Returns { icts, skills } — the two option groups offered for new entries ("ICTs (Skill Level 1)", "Additional skills").
export function valTaskGroups(sl1, ictPkgs, skills) {
  const byNum = new Map((ictPkgs || []).map((p) => [p.number, p.id]));
  const icts = (sl1 || []).map((t) => ({ id: byNum.get(t.number) || ICTL_PREFIX + t.number, label: `${t.number} ${ictlTitle(t.title)}` }));
  return { icts, skills: [...(skills || [])] };
}
// Name lookup list for stored ids: the offered options, the 'ictl:<number>' id of every SL1 ICT (also for packaged ones),
// and any extra legacy options (retired / shelved catalog names from taskOptions).
export function valLabels(groups, sl1, legacy = []) {
  const out = [...groups.icts, ...groups.skills], have = new Set(out.map((o) => o.id));
  for (const t of sl1 || []) { const id = ICTL_PREFIX + t.number; if (!have.has(id)) { have.add(id); out.push({ id, label: `${t.number} ${ictlTitle(t.title)}` }); } }
  for (const o of legacy) if (!have.has(o.id)) { have.add(o.id); out.push(o); }
  return out;
}
// Entries saved under a pre-D4 package id (e.g. 'tq-tfc') show the renamed package's name (engine/aliases.js).
export const taskLabel = (opts, id) => opts.find((o) => o.id === id)?.label || opts.find((o) => o.id === canonId(id))?.label || id;
// Editing keeps the stored id (D4 addendum). When that id is no longer offered (retired 'cat:' entry, pre-D4 alias, or an
// 'ictl:' id whose ICT now has a package) the form shows it as a disabled, selected option with its resolved name, so the
// entry can be saved without changing its task. Returns null when the id is offered as is.
export const keptOption = (offeredIds, labels, id) => (!id || offeredIds.includes(id) ? null : { id, label: `${taskLabel(labels, id)} (saved entry — no longer offered)` });

// Returns an error message or null. Dates are optional (spec: no date validation), but must be real dates if given.
export function validateEntry(f) {
  if (!f.ict_id) return 'Choose a task.';
  for (const k of ['validated_date', 'expiration_date']) if (f[k] && (!ISO.test(f[k]) || Number.isNaN(Date.parse(f[k])))) return 'Enter dates as YYYY-MM-DD.';
  if (isSkillEntry(f.ict_id) && !f.validated_date && !f.expiration_date) return 'Enter the date observed (Additional skills carry no expiry).';
  if (!f.validated_date && !f.expiration_date) return 'Enter a validation date, an expiration date, or both.';
  if ((f.note || '').length > VAL_NOTE_MAX) return `Note is limited to ${VAL_NOTE_MAX} characters.`;
  return null;
}
