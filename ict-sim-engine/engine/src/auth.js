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
