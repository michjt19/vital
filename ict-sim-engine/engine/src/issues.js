// issues.js — Phase 3.4 "Report an issue": pure helpers for the device-side outbox.
// Reports queue on the device (per account) and send when signed in and online; client_id makes a re-send harmless
// (the server rejects a duplicate with 23505, which counts as delivered).
export const ISSUE_NOTE_MAX = 500;
export const ISSUE_STATUS = { open: 'Open', under_review: 'Under review', resolved: 'Resolved' };

const rid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));

// ctx: { ict, step?, question? }. Returns the queued record (uid scopes it to the account that wrote it).
export function newReport(ctx, note, uid, now = Date.now()) {
  return { client_id: rid(), uid, ict_id: ctx.ict || null, step_id: ctx.step || null, question_id: ctx.question || null, note: String(note || '').trim().slice(0, ISSUE_NOTE_MAX) || null, ts: now };
}
// What gets sent: never the uid (the server stamps auth.uid()) and never the local timestamp.
export const reportRow = (r) => ({ client_id: r.client_id, ict_id: r.ict_id, step_id: r.step_id, question_id: r.question_id, note: r.note });

// Human label for where the report points, e.g. "Apply a tourniquet · step S3".
export function issueWhere(r, titleOf) {
  const parts = [r.ict_id ? titleOf(r.ict_id) || r.ict_id : 'General'];
  if (r.step_id) parts.push('step ' + r.step_id);
  if (r.question_id) parts.push('question ' + r.question_id);
  return parts.join(' · ');
}
// Queue maintenance: keep only well-formed records; split into this account's and everyone else's.
export function partitionQueue(q, uid) {
  const ok = (Array.isArray(q) ? q : []).filter((r) => r && typeof r.client_id === 'string' && r.uid);
  return { mine: ok.filter((r) => r.uid === uid), others: ok.filter((r) => r.uid !== uid) };
}
