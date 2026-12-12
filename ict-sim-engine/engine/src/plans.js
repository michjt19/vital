// plans.js — Phase 2.5 training-plan builder & calendar helpers. Pure: no DOM, no network.
import { progressFrom } from './engine/progress.js';

export const HORIZONS = [30, 60, 90];
export const NEEDS = ['overdue', 'not-started']; // spec 2.5 step 3: pre-check Soldiers who need a selected task most

// Local calendar date as YYYY-MM-DD (plans store a date, not an instant).
export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(y, m - 1, d + n)); };

// Soldiers to pre-check: any selected task is overdue or not started for them.
export function suggestAttendees(members, evsByUser, ictIds, now = Date.now()) {
  if (!ictIds.length) return [];
  return (members || []).filter((m) => ictIds.some((id) => NEEDS.includes(progressFrom(evsByUser.get(m.user_id) || [], id, now).status))).map((m) => m.user_id);
}

// Equipment for the selected tasks: union of each package's TASK.equipment, first-seen order, case-insensitive dedupe.
export function equipmentFor(pkgs) {
  const seen = new Set(), out = [];
  for (const p of pkgs) for (const item of p?.TASK?.equipment || []) { const k = String(item).trim().toLowerCase(); if (k && !seen.has(k)) { seen.add(k); out.push(String(item).trim()); } }
  return out;
}

// Returns an error message or null. f: { title, event_date, event_time, location, duration_min, notes, tasks: [], unit_id }
export function validatePlan(f, today, { isNew = true } = {}) {
  const t = (f.title || '').trim();
  if (!t || t.length > 120) return 'Title is required (120 characters max).';
  if (!f.unit_id) return 'Choose the section this plan is for.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.event_date || '')) return 'Choose a date.';
  if (isNew && f.event_date < today) return 'The date is in the past.';
  if (f.event_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.event_time)) return 'Time must be HH:MM (24-hour).';
  if ((f.location || '').length > 120) return 'Location is 120 characters max.';
  if (f.duration_min != null && f.duration_min !== '' && !(Number.isInteger(+f.duration_min) && +f.duration_min >= 5 && +f.duration_min <= 1440)) return 'Duration must be 5–1440 minutes.';
  if ((f.notes || '').length > 1000) return 'Notes are 1000 characters max.';
  if (!f.tasks || !f.tasks.length) return 'Pick at least one task.';
  return null;
}

// Month grids covering [today, today + days]. Each month: { y, m (0-11), label, weeks: [[iso|null ×7]] } (weeks start Sunday).
export function calendarMonths(today, days) {
  const end = addDays(today, days), out = [];
  let [y, m] = today.split('-').map(Number); m -= 1;
  for (;;) {
    const first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate(), cells = Array(first.getDay()).fill(null);
    for (let d = 1; d <= n; d++) cells.push(isoDate(new Date(y, m, d)));
    while (cells.length % 7) cells.push(null);
    const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    out.push({ y, m, label: first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), weeks });
    if (isoDate(new Date(y, m + 1, 0)) >= end) return out;
    m++; if (m > 11) { m = 0; y++; }
  }
}

// Plans in [today, today + days], soonest first (date, then time; untimed last on a day).
export const plansInWindow = (plans, today, days) => (plans || []).filter((p) => p.event_date >= today && p.event_date <= addDays(today, days)).sort(byWhen);
export const byWhen = (a, b) => a.event_date.localeCompare(b.event_date) || (a.event_time || '99').localeCompare(b.event_time || '99') || a.title.localeCompare(b.title);
// Soldier dashboard: next n published plans from today.
export const upcoming = (plans, today, n = 2) => (plans || []).filter((p) => p.status !== 'draft' && p.event_date >= today).sort(byWhen).slice(0, n);
