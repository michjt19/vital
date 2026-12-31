// issues.js — "Report an issue": pure helpers for the device-side outbox (Phase 3.4) and for replies (migration 20261230044344).
// Reports queue on the device (per account) and send when signed in and online; client_id makes a re-send harmless
// (the server rejects a duplicate with 23505, which counts as delivered).
export const ISSUE_NOTE_MAX = 500;

const rid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));

// ctx: { ict, step?, question? }. Returns the queued record (uid scopes it to the account that wrote it). accessibility is there only when ticked.
export function newReport(ctx, note, uid, now = Date.now(), access = false) {
  return { client_id: rid(), uid, ict_id: ctx.ict || null, step_id: ctx.step || null, question_id: ctx.question || null, note: String(note || '').trim().slice(0, ISSUE_NOTE_MAX) || null, ts: now, ...(access ? { accessibility: true } : {}) };
}
// What gets sent: never the uid (the server stamps auth.uid()) and never the local timestamp.
export const reportRow = (r) => ({ client_id: r.client_id, ict_id: r.ict_id, step_id: r.step_id, question_id: r.question_id, note: r.note, ...(r.accessibility ? { accessibility: true } : {}) });

// Human label for where the report points, e.g. "Apply a tourniquet · step S3".
export function issueWhere(r, titleOf) {
  const parts = [r.ict_id ? titleOf(r.ict_id) || r.ict_id : 'Whole site'];
  if (r.step_id) parts.push('step ' + r.step_id);
  if (r.question_id) parts.push('question ' + r.question_id);
  return parts.join(' · ');
}
// Queue maintenance: keep only well-formed records; split into this account's and everyone else's.
export function partitionQueue(q, uid) {
  const ok = (Array.isArray(q) ? q : []).filter((r) => r && typeof r.client_id === 'string' && r.uid);
  return { mine: ok.filter((r) => r.uid === uid), others: ok.filter((r) => r.uid !== uid) };
}

// ---------- replies ----------
// r = a report row with issue_messages: [{ id, by_admin, body, created_at, read_at? }]. "They answered" is not a status: it is a question whose
// newest message is the Soldier's. Everything below reads the row; nothing is stored on the device.
export const OPEN_STATUSES = ['open', 'under_review', 'question'], CLOSED_STATUSES = ['fixed', 'no_change', 'resolved'];
export const REPLY_KINDS = { question: ['Question', 'The report stays open until they answer.'], fixed: ['Fixed', 'This closes the report.'], no_change: ['No change', 'Say why it stays as it is. This closes the report.'] };
export const messagesOf = (r) => [...(r.issue_messages || [])].sort((a, b) => a.id - b.id);
export const isClosed = (r) => CLOSED_STATUSES.includes(r.status);
export const isAnswered = (r) => { const m = messagesOf(r).pop(); return r.status === 'question' && !!m && !m.by_admin; };
export const isWaiting = (r) => r.status === 'question' && !isAnswered(r); // the admin asked and the Soldier has not answered
export const needsAdmin = (r) => r.status === 'open' || isAnswered(r);
export const unreadIn = (r) => messagesOf(r).filter((m) => m.by_admin && !m.read_at);
// The kind a new reply starts on: ask first, then close.
export const firstKind = (r) => (messagesOf(r).some((m) => m.by_admin) ? 'fixed' : 'question');
// [text, tone] for the Soldier (Home's tag tones) and [text, badge class] for the admin.
export const myTag = (r) => (isAnswered(r) ? ['Answer sent', 'none'] : { open: ['Sent', 'none'], under_review: ['Under review', 'info'], question: ['Question for you', 'warn'], fixed: ['Fixed', 'go'], no_change: ['No change', 'none'], resolved: ['Closed', 'none'] }[r.status] || [r.status, 'none']);
export const adminTag = (r) => (isAnswered(r) ? ['They answered', ' warn'] : { open: ['Open', ' warn'], under_review: ['Under review', ''], question: ['Waiting for their answer', ''], fixed: ['Fixed', ' ok'], no_change: ['No change', ''], resolved: ['Closed, no reply', ''] }[r.status] || [r.status, '']);
// Home's notice, or null when there is nothing new: { title, text, button }.
export function replyNotice(reports, titleOf) {
  const u = (reports || []).filter((r) => unreadIn(r).length); if (!u.length) return null;
  if (u.length > 1) return { title: `You have replies to ${u.length} reports`, text: 'Open My reports to read them.', button: 'Read the replies' };
  const r = u[0], end = { question: 'The VITAL admin has a question.', fixed: 'Marked fixed.', no_change: 'No change was made.' }[r.status] || 'The VITAL admin replied.';
  return { title: 'You have a reply to your report', text: `${issueWhere(r, titleOf)}. ${end}`, button: 'Read the reply' };
}
// Admin list: what needs a look first, then newest first.
export const adminOrder = (rows) => [...rows].sort((a, b) => needsAdmin(b) - needsAdmin(a) || String(b.created_at).localeCompare(String(a.created_at)));
