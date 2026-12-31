import { createClient } from '@supabase/supabase-js';
import { fetchAllPages } from './paging.js';

const sb = createClient(__SUPABASE_URL__, __SUPABASE_ANON_KEY__);

export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: { message: error.message } };
  return { session: data.session };
}

export async function signUp(email, password, profile) {
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: profile } });
  if (error) return { error: { message: error.message } };
  const user = data.user;
  if (user && profile) {
    const { error: profileError } = await sb.from('profiles').upsert({
      id: user.id,
      full_name: profile.full_name,
      rank: profile.rank,
      mos: profile.mos,
      unit: profile.unit,
    });
    if (profileError) console.warn('profile upsert failed:', profileError.message);
  }
  return { session: data.session };
}

export async function signOut() {
  await sb.auth.signOut();
}

export async function getSession() {
  const { data } = await sb.auth.getSession();
  return data.session ?? null;
}

export function onAuthChange(cb) {
  const { data } = sb.auth.onAuthStateChange(cb);
  return data.subscription.unsubscribe.bind(data.subscription);
}

export async function getProfile(userId) {
  try {
    const { data, error } = await sb.from('profiles').select('full_name,rank,mos,unit').eq('id', userId).maybeSingle();
    return error ? null : (data ?? null);
  } catch { return null; }
}

export async function updateProfile(userId, { full_name, rank, mos, unit }) {
  try {
    const { error } = await sb.from('profiles').upsert({ id: userId, full_name, rank, mos, unit });
    return !error;
  } catch { return false; }
}

// Never rejects: false = no session or refresh failed (offline maps to sync 'offline').
export async function refreshIfNeeded() {
  try {
    const { data } = await sb.auth.getSession();
    const s = data && data.session;
    if (!s) return false;
    if (s.expires_at && s.expires_at * 1000 - Date.now() >= 60000) return true;
    const { data: r, error } = await sb.auth.refreshSession();
    return !error && !!(r && r.session);
  } catch { return false; }
}

export async function pushEvents(userId, rows) {
  const { error } = await sb.from('training_events')
    .upsert(rows.map(r => ({ ...r, user_id: userId })), { onConflict: 'user_id,client_uuid', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

const PULL_PAGE = 1000;
const PULL_OVERLAP_MS = 300000; // 5 min: covers late-committing transactions

export async function pullEvents(userId, sinceIso) {
  // Overlap re-fetches recent rows; the client dedupes them by uuid (store.mergeEvents).
  const from = sinceIso ? new Date(Date.parse(sinceIso) - PULL_OVERLAP_MS).toISOString() : null;
  const rows = await fetchAllPages((lo, hi) => {
    let q = sb.from('training_events').select('payload,created_at').eq('user_id', userId);
    if (from) q = q.gte('created_at', from);
    return q.order('created_at', { ascending: true }).order('id', { ascending: true }).range(lo, hi);
  }, PULL_PAGE);
  return { rows };
}

export async function sendPasswordReset(email, redirectTo) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
  return error ? { error: { message: error.message } } : {};
}

export async function updatePassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  return error ? { error: { message: error.message } } : {};
}

export async function setRecoverySession(access_token, refresh_token) {
  const { error } = await sb.auth.setSession({ access_token, refresh_token });
  return error ? { error: { message: error.message } } : {};
}

// ---------- roles (the admin role only; RLS on the server decides what each call may read or write) ----------
// Readers resolve null on failure (offline, RLS, network) so the UI can say "unavailable" — they never throw.
// Writers resolve { error } with a message, or {} on success.
const rd = async (q) => { try { const { data, error } = await q; return error ? null : (data ?? []); } catch { return null; } };
const wr = async (q) => { try { const { error } = await q; return error ? { error: { message: error.message, code: error.code } } : {}; } catch (e) { return { error: { message: e?.message || 'Network error' } }; } };

// Self-service account deletion (migration 20261221101208): deletes the caller's auth user; every row cascades.
// Resolves {} or { error }. The server refuses anon and the only admin.
export const deleteMyAccount = () => wr(sb.rpc('delete_my_account'));

export const getMyRoles = (userId) => rd(sb.from('user_roles').select('role').eq('user_id', userId));

// ---------- account approval (SECURITY_AUDIT.md VITAL-01): new accounts are pending until an admin approves ----------
// Own status: 'approved' | 'pending' | 'denied', or null when unknown (offline, error, approval not deployed). Never throws.
export async function getMyAccountStatus(userId) {
  try { const { data, error } = await sb.from('account_status').select('status').eq('user_id', userId).maybeSingle(); return error || !data ? null : data.status; } catch { return null; }
}
// Admin only (the RPCs refuse everyone else). listAccounts resolves null on failure.
export const listAccounts = (status) => rd(sb.rpc('admin_list_accounts', { p_status: status || null }));
export const reviewAccount = (userId, approve, note) => wr(sb.rpc('admin_review_account', { p_user: userId, p_approve: !!approve, p_note: note || null }));

// A delete/update that RLS filters out returns no error and no rows; report that instead of claiming success.
const wr1 = async (q, what) => { try { const { data, error } = await q.select('id'); if (error) return { error: { message: error.message, code: error.code } }; return data && data.length ? {} : { error: { message: `${what} not found or you no longer have access`, code: 'gone' } }; } catch (e) { return { error: { message: e?.message || 'Network error' } }; } };
// Issue reports. A Soldier adds and reads their own; a duplicate client_id (23505) means it already arrived. The admin list never selects user_id.
// Replies (migration 20261230044344) are written only through the three functions below, which check who is asking.
export async function sendIssue(row) { const r = await wr(sb.from('issue_reports').insert(row)); return r.error && r.error.code !== '23505' ? r : {}; }
const ISSUE_COLS = 'id,ict_id,step_id,question_id,accessibility,note,status,created_at,issue_messages';
export const listIssues = (statuses) => rd(sb.from('issue_reports').select(`${ISSUE_COLS}(id,by_admin,body,created_at)`).in('status', statuses).order('created_at', { ascending: false }).limit(200));
export const listMyReports = (userId) => rd(sb.from('issue_reports').select(`${ISSUE_COLS}(id,by_admin,body,created_at,read_at)`).eq('user_id', userId).order('created_at', { ascending: false }).limit(200));
export const replyIssue = (id, kind, body) => wr(sb.rpc('admin_reply_issue', { p_report: id, p_kind: kind, p_body: body }));
export const answerIssue = (id, body) => wr(sb.rpc('answer_issue', { p_report: id, p_body: body }));
export const readReplies = (throughId) => wr(sb.rpc('read_issue_replies', { p_through: throughId }));
export const setIssueStatus = (id, status) => wr1(sb.from('issue_reports').update({ status }).eq('id', id), 'Report');
// Phase 3.5 self-reported validation dates (reference only). Owner read/write only.
export const listMyValidations = (userId) => rd(sb.from('validation_entries').select('id,ict_id,validated_date,expiration_date,note').eq('user_id', userId).order('expiration_date', { ascending: true, nullsFirst: false }));
export const saveValidation = (id, f) => (id ? wr1(sb.from('validation_entries').update({ ...f, updated_at: new Date().toISOString() }).eq('id', id), 'Entry') : wr(sb.from('validation_entries').insert(f)));
export const deleteValidation = (id) => wr1(sb.from('validation_entries').delete().eq('id', id), 'Entry');
export const listContentFlags = () => rd(sb.from('content_flags').select('ict_id,under_review'));
export const setContentFlag = (ictId, on) => wr(sb.from('content_flags').upsert({ ict_id: ictId, under_review: !!on, updated_at: new Date().toISOString() }));
