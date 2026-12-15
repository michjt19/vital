// aliases.js — package-id migration (decisions.md D4, 2026-12-14). Pure: no DOM, no storage.
//
// D4 renamed three packages. Stored and synced events are append-only, so records keep the id they were written with
// and are NEVER rewritten. Every read maps an old id to its new one through this single table, so progress, records,
// activity, AAR history, lanes, gamify, validations, flags and deep links attribute old records to the new package.
// New events are always written with the new ids (the runner writes pkg.id).
//
//   io-0237 → io-0238           IO is ICT 081-000-0238 Place an Intraosseous Device (ICTL 68W SL1, 08 Apr 2026)
//   tq-tfc  → skill-tourniquet  Additional skill (Non-ICT): Limb Tourniquet (Two-Handed Windlass)
//   nd-ncd  → skill-ncd         Additional skill (Non-ICT): Needle Chest Decompression
//
// Append-only: add rows, never remove or repoint one (a removed row would orphan every record under that id).
export const PKG_ALIASES = Object.freeze({
  'io-0237': 'io-0238',
  'tq-tfc': 'skill-tourniquet',
  'nd-ncd': 'skill-ncd',
});

const own = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(PKG_ALIASES, k);
// Current id for any package id (unknown ids and non-strings pass through unchanged).
export const canonId = (id) => (own(id) ? PKG_ALIASES[id] : id);

// Read-time view of one event with package ids mapped. Returns the SAME object when nothing changes, otherwise a
// shallow copy: the stored event is never mutated. Fields that carry package ids:
//   ict                — every training event (run.*, test.submitted, ict.*, practice.completed, ...)
//   order              — lane.started (run order of the lane's tasks)
//   tasks[].ict        — lane.completed (compact per-task record)
export function canonEvent(e) {
  if (!e || typeof e !== 'object') return e;
  let out = e;
  const set = (k, v) => { if (out === e) out = { ...e }; out[k] = v; };
  if (own(e.ict)) set('ict', canonId(e.ict));
  if (Array.isArray(e.order) && e.order.some(own)) set('order', e.order.map(canonId));
  if (Array.isArray(e.tasks) && e.tasks.some((t) => t && typeof t === 'object' && own(t.ict))) set('tasks', e.tasks.map((t) => (t && typeof t === 'object' && own(t.ict) ? { ...t, ict: canonId(t.ict) } : t)));
  return out;
}
export const canonEvents = (events) => (Array.isArray(events) ? events.map(canonEvent) : []);

// Server rows keyed by ict_id (content flags): rows under a current id win over rows under an old id, so an admin
// clearing the flag on the current id is never overridden by a stale row recorded under the old one.
export function canonFlags(rows) {
  const out = {};
  for (const r of rows || []) if (r && own(r.ict_id)) out[canonId(r.ict_id)] = !!r.under_review;
  for (const r of rows || []) if (r && typeof r.ict_id === 'string' && !own(r.ict_id)) out[r.ict_id] = !!r.under_review;
  return out;
}
