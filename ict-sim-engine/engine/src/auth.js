import { createClient } from '@supabase/supabase-js';
import { fetchAllPages } from './paging.js';

const sb = createClient(__SUPABASE_URL__, __SUPABASE_ANON_KEY__);

export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: { message: error.message } };
  return { session: data.session };
}

export async function signUp(email, password, profile) {
  const { data, error } = await sb.auth.signUp({ email, password });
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

// ---------- Phase 2.1 roles & org (RLS on the server decides what each call may read or write) ----------
// Readers resolve null on failure (offline, RLS, network) so the UI can say "unavailable" — they never throw.
// Writers resolve { error } with a message, or {} on success.
const rd = async (q) => { try { const { data, error } = await q; return error ? null : (data ?? []); } catch { return null; } };
const wr = async (q) => { try { const { error } = await q; return error ? { error: { message: error.message, code: error.code } } : {}; } catch (e) { return { error: { message: e?.message || 'Network error' } }; } };

export const getMyRoles = (userId) => rd(sb.from('user_roles').select('role,unit_id').eq('user_id', userId));
export const listUnits = () => rd(sb.from('org_units').select('id,parent_id,name,kind').order('name'));
export const getMyRequests = (userId) => rd(sb.from('role_requests').select('id,role,status,unit_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }));

// A Soldier belongs to one section: replace any existing membership.
export async function setMySection(userId, unitId) {
  const del = await wr(sb.from('user_roles').delete().eq('user_id', userId).eq('role', 'soldier'));
  if (del.error || !unitId) return del;
  return wr(sb.from('user_roles').insert({ user_id: userId, role: 'soldier', unit_id: unitId }));
}
export const requestRole = (userId, role, unitId, note) =>
  wr(sb.from('role_requests').insert({ user_id: userId, role, unit_id: unitId || null, note: note ? String(note).slice(0, 500) : null }));

// Admin only (RLS + review_role_request enforce it).
export async function listPendingRequests() {
  const reqs = await rd(sb.from('role_requests').select('id,user_id,role,unit_id,note,created_at').eq('status', 'pending').order('created_at'));
  if (!reqs || !reqs.length) return reqs;
  const profs = await rd(sb.from('profiles').select('id,full_name,rank,mos,unit').in('id', [...new Set(reqs.map((r) => r.user_id))]));
  const by = new Map((profs || []).map((p) => [p.id, p]));
  return reqs.map((r) => ({ ...r, profile: by.get(r.user_id) || null }));
}
export const reviewRequest = (id, approve, unitId, note) =>
  wr(sb.rpc('review_role_request', { p_request: id, p_approve: approve, p_unit: unitId || null, p_note: note || null }));
export const createUnit = ({ name, kind, parent_id }) => wr(sb.from('org_units').insert({ name: name.trim(), kind, parent_id: parent_id || null }));
export const renameUnit = (id, name) => wr(sb.from('org_units').update({ name: name.trim() }).eq('id', id));
