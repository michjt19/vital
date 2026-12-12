// validation.js — Phase 3.5 self-reported ICT validation tracker (pure). Reference only: these dates never change
// sim progress, GO status, or official currency. Dates are 'YYYY-MM-DD' strings compared as local calendar days.
import { addDays } from './plans.js';

export const VAL_SOON_DAYS = 30;     // "expiring soon" window (matches the 30-day reminder)
export const VAL_HOME_DAYS = 60;     // Home card looks this far ahead
export const VAL_NOTE_MAX = 300;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// 'expired' | 'soon' | 'ok' | 'none' (no expiration date entered). Past expirations show as expired at once (spec).
export function valStatus(e, today) {
  if (!e?.expiration_date) return 'none';
  if (e.expiration_date < today) return 'expired';
  return e.expiration_date <= addDays(today, VAL_SOON_DAYS) ? 'soon' : 'ok';
}
// Expired + due within `days`, soonest first.
export const upcomingExpiries = (entries, today, days = VAL_HOME_DAYS) =>
  (entries || []).filter((e) => e.expiration_date && e.expiration_date <= addDays(today, days)).sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));

// Trainer roster: earliest expiration per Soldier (expired ones included — they are the most urgent).
export function nextExpiryByUser(entries) {
  const m = new Map();
  for (const e of entries || []) if (e.expiration_date && (!m.has(e.user_id) || e.expiration_date < m.get(e.user_id).expiration_date)) m.set(e.user_id, e);
  return m;
}
// Every catalog task (deduped by package id or title). Playable packages keep their id; planned ones get 'cat:<slug>'.
export function taskOptions(mosList) {
  const seen = new Map();
  for (const m of mosList) for (const it of m.items) {
    const id = it.pkg || 'cat:' + it.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
    if (!seen.has(id)) seen.set(id, { id, label: it.title });
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
}
export const taskLabel = (opts, id) => opts.find((o) => o.id === id)?.label || id;

// Returns an error message or null. Dates are optional (spec: no date validation), but must be real dates if given.
export function validateEntry(f) {
  if (!f.ict_id) return 'Choose a task.';
  for (const k of ['validated_date', 'expiration_date']) if (f[k] && (!ISO.test(f[k]) || Number.isNaN(Date.parse(f[k])))) return 'Enter dates as YYYY-MM-DD.';
  if (!f.validated_date && !f.expiration_date) return 'Enter a validation date, an expiration date, or both.';
  if ((f.note || '').length > VAL_NOTE_MAX) return `Note is limited to ${VAL_NOTE_MAX} characters.`;
  return null;
}
