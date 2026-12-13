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
export const setMySection = (userId, unitId) => wr(sb.rpc('set_my_section', { p_unit: unitId || null })); // atomic; userId is the caller (auth.uid())
export const requestRole = (userId, role, unitId, note) =>
  wr(sb.from('role_requests').insert({ user_id: userId, role, unit_id: unitId || null, note: note ? String(note).slice(0, 500) : null }));

// Admin only (RLS + review_role_request enforce it).
export async function listPendingRequests() {
  const reqs = await rd(sb.from('role_requests').select('id,user_id,role,unit_id,note,created_at').eq('status', 'pending').order('created_at'));
  if (!reqs || !reqs.length) return reqs;
  const profs = await rd(sb.from('profiles').select('id,full_name,rank,mos,unit').in('id', [...new Set(reqs.map((r) => r.user_id))]));
  const by = new Map((profs || []).map((p) => [p.id, p]));
  // Sign-in email + account status from the admin-only RPC, so the reviewer sees more than a self-typed name (VITAL-04).
  const acc = new Map(((await listAccounts(null)) || []).map((a) => [a.user_id, a]));
  return reqs.map((r) => ({ ...r, profile: by.get(r.user_id) || null, email: acc.get(r.user_id)?.email || null, accountStatus: acc.get(r.user_id)?.status || null }));
}
export const reviewRequest = (id, approve, unitId, note) =>
  wr(sb.rpc('review_role_request', { p_request: id, p_approve: approve, p_unit: unitId || null, p_note: note || null }));
export const createUnit = ({ name, kind, parent_id }) => wr(sb.from('org_units').insert({ name: name.trim(), kind, parent_id: parent_id || null }));
export const renameUnit = (id, name) => wr1(sb.from('org_units').update({ name: name.trim() }).eq('id', id), 'Unit');

// ---------- account approval (SECURITY_AUDIT.md VITAL-01): new accounts are pending until an admin approves ----------
// Own status: 'approved' | 'pending' | 'denied', or null when unknown (offline, error, approval not deployed). Never throws.
export async function getMyAccountStatus(userId) {
  try { const { data, error } = await sb.from('account_status').select('status').eq('user_id', userId).maybeSingle(); return error || !data ? null : data.status; } catch { return null; }
}
// Admin only (the RPCs refuse everyone else). listAccounts resolves null on failure.
export const listAccounts = (status) => rd(sb.rpc('admin_list_accounts', { p_status: status || null }));
export const reviewAccount = (userId, approve, note) => wr(sb.rpc('admin_review_account', { p_user: userId, p_approve: !!approve, p_note: note || null }));

// ---------- Phase 2.2–2.4 trainer reads (RLS: only Soldiers in sections where the caller is a trainer) ----------
// Resolves { members: [{ user_id, unit_id, profile }], rows: [{ user_id, payload }] }, or null when anything failed.
export async function getSectionRecords(unitIds) {
  if (!unitIds || !unitIds.length) return { members: [], rows: [] };
  const mem = await rd(sb.from('user_roles').select('user_id,unit_id').eq('role', 'soldier').in('unit_id', unitIds));
  if (!mem) return null;
  if (!mem.length) return { members: [], rows: [] };
  const ids = [...new Set(mem.map((m) => m.user_id))];
  const profs = await rd(sb.from('profiles').select('id,full_name,rank,mos,unit').in('id', ids));
  if (!profs) return null;
  let rows;
  try {
    rows = await fetchAllPages((lo, hi) => sb.from('training_events').select('user_id,payload').in('user_id', ids)
      .neq('event_type', 'ict.opened').order('created_at', { ascending: true }).order('id', { ascending: true }).range(lo, hi), PULL_PAGE);
  } catch { return null; }
  const by = new Map(profs.map((p) => [p.id, p]));
  return { members: mem.map((m) => ({ ...m, profile: by.get(m.user_id) || null })), rows };
}

// ---------- Phase 2.5 training plans (RLS: trainers manage their sections' plans; Soldiers read plans they attend) ----------
const PLAN_COLS = 'id,unit_id,title,event_date,event_time,location,duration_min,notes,status,created_by,plan_tasks(ict_id),plan_attendees(user_id)';
const flat = (rows) => rows && rows.map(({ plan_tasks, plan_attendees, ...p }) => ({ ...p, event_time: p.event_time ? p.event_time.slice(0, 5) : null, tasks: (plan_tasks || []).map((t) => t.ict_id), attendees: (plan_attendees || []).map((a) => a.user_id) }));
export const listUnitPlans = async (unitIds, fromIso) => (unitIds && unitIds.length ? flat(await rd(sb.from('training_plans').select(PLAN_COLS).in('unit_id', unitIds).gte('event_date', fromIso).order('event_date'))) : []);
// Plans this user attends (Soldier dashboard). The inner join filters to own attendance even when the caller is also a trainer.
export const listMyPlans = async (userId, fromIso) => flat(await rd(sb.from('training_plans').select('id,unit_id,title,event_date,event_time,location,duration_min,notes,status,plan_tasks(ict_id),plan_attendees!inner(user_id)').eq('plan_attendees.user_id', userId).gte('event_date', fromIso).order('event_date')));
export async function savePlan(f) {
  try {
    const { data, error } = await sb.rpc('save_training_plan', { p_id: f.id || null, p_unit: f.unit_id, p_title: f.title, p_date: f.event_date, p_time: f.event_time || null, p_location: f.location || null, p_duration: f.duration_min === '' || f.duration_min == null ? null : +f.duration_min, p_notes: f.notes || null, p_tasks: f.tasks, p_attendees: f.attendees || [] });
    return error ? { error: { message: error.message, code: error.code } } : { id: data };
  } catch (e) { return { error: { message: e?.message || 'Network error' } }; }
}
// A delete/update that RLS filters out returns no error and no rows; report that instead of claiming success.
const wr1 = async (q, what) => { try { const { data, error } = await q.select('id'); if (error) return { error: { message: error.message, code: error.code } }; return data && data.length ? {} : { error: { message: `${what} not found or you no longer have access` } }; } catch (e) { return { error: { message: e?.message || 'Network error' } }; } };
export const deletePlan = (id) => wr1(sb.from('training_plans').delete().eq('id', id), 'Plan');
// Phase 3.3 leaderboard. Ranking runs server-side (section_leaderboard) and returns only rank + "First L." + me.
export const getLeaderboardOptIn = async (userId) => { const d = await rd(sb.from('profiles').select('leaderboard_opt_in').eq('id', userId)); return d ? !!d[0]?.leaderboard_opt_in : null; };
export const setLeaderboardOptIn = (userId, on) => wr1(sb.from('profiles').update({ leaderboard_opt_in: !!on }).eq('id', userId), 'Profile');
export const getSectionLeaderboard = () => rd(sb.rpc('section_leaderboard'));
// Phase 3.4 issue reports. Insert-only for users; a duplicate client_id (23505) means it already arrived.
export async function sendIssue(row) { const r = await wr(sb.from('issue_reports').insert(row)); return r.error && r.error.code !== '23505' ? r : {}; }
export const listIssues = () => rd(sb.from('issue_reports').select('id,ict_id,step_id,question_id,note,status,created_at').in('status', ['open', 'under_review']).order('created_at', { ascending: false }).limit(200));
export const setIssueStatus = (id, status) => wr1(sb.from('issue_reports').update({ status }).eq('id', id), 'Report');
// Phase 3.5 self-reported validation dates (reference only). Owner read/write; trainers read their sections' rows.
export const listMyValidations = (userId) => rd(sb.from('validation_entries').select('id,ict_id,validated_date,expiration_date,note').eq('user_id', userId).order('expiration_date', { ascending: true, nullsFirst: false }));
export const saveValidation = (id, f) => (id ? wr1(sb.from('validation_entries').update({ ...f, updated_at: new Date().toISOString() }).eq('id', id), 'Entry') : wr(sb.from('validation_entries').insert(f)));
export const deleteValidation = (id) => wr1(sb.from('validation_entries').delete().eq('id', id), 'Entry');
export const listSectionValidations = (userIds) => rd(sb.from('validation_entries').select('user_id,ict_id,expiration_date').in('user_id', userIds).not('expiration_date', 'is', null));
export const listContentFlags = () => rd(sb.from('content_flags').select('ict_id,under_review'));
export const setContentFlag = (ictId, on) => wr(sb.from('content_flags').upsert({ ict_id: ictId, under_review: !!on, updated_at: new Date().toISOString() }));
export const getSectionSettings = (unitIds) => rd(sb.from('section_settings').select('unit_id,leaderboard').in('unit_id', unitIds));
export const setSectionLeaderboard = (unitId, on) => wr(sb.from('section_settings').upsert({ unit_id: unitId, leaderboard: !!on, updated_at: new Date().toISOString() }));
// Fellowship measures: monthly aggregates only, scoped server-side to the caller's sections (unit_metrics).
// Resolves the jsonb summary, null when the caller has no scope, or undefined when the call failed (offline/error).
export async function getUnitMetrics(months, unitId) {
  try { const { data, error } = await sb.rpc('unit_metrics', { p_months: months, p_unit: unitId || null }); return error ? undefined : data ?? null; } catch { return undefined; }
}
// Practice lanes (RLS: trainers/admins manage their sections' lanes; Soldiers read their own section's).
const LANE_COLS = 'id,unit_id,title,tasks,time_limit_sec,randomize,notes';
export const listLanes = () => rd(sb.from('training_lanes').select(LANE_COLS).order('title'));
export const saveLane = (id, f) => {
  const row = { unit_id: f.unit_id, title: f.title.trim(), tasks: f.tasks, time_limit_sec: f.time_limit_sec ?? null, randomize: !!f.randomize, notes: f.notes ? String(f.notes).slice(0, 1000) : null };
  return id ? wr1(sb.from('training_lanes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id), 'Lane') : wr(sb.from('training_lanes').insert(row));
};
export const deleteLane = (id) => wr1(sb.from('training_lanes').delete().eq('id', id), 'Lane');
