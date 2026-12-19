// profile.js — pure merge of a Supabase profile row into local learner/prefs. Non-empty server value wins; else keep local.
export function mergeProfile(profile, learner, prefs) {
  const L = learner || {}, P = profile || {};
  const pick = (srv, loc) => { const s = typeof srv === 'string' ? srv.trim() : ''; return s || loc || ''; };
  const out = { name: pick(P.full_name, L.name), unit: pick(P.unit, L.unit), rank: pick(P.rank, L.rank) };
  const mos = pick(P.mos, prefs && prefs.mos);
  const changed = out.name !== (L.name || '') || out.unit !== (L.unit || '') || out.rank !== (L.rank || '') || mos !== ((prefs && prefs.mos) || '');
  return { learner: out, mos, changed };
}
// Sign-up metadata as a fallback: returns the profile row with blank fields filled from it, or null if nothing to fill.
// The row must have been read (null = read failed); a value saved on the server or this device always wins.
export function signupFill(profile, meta, learner, mos) {
  if (!profile || !meta) return null;
  const L = learner || {}, local = { full_name: L.name, rank: L.rank, mos, unit: L.unit };
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const out = { ...profile };
  let filled = false;
  for (const k of Object.keys(local)) {
    if (!text(profile[k]) && !text(local[k]) && text(meta[k])) { out[k] = text(meta[k]).slice(0, 40); filled = true; }
  }
  return filled ? out : null;
}
// Upsert payload with only non-empty trimmed values (empty never overwrites server data).
export function profilePayload(learner, mos) {
  const L = learner || {}, o = {};
  const put = (k, v) => { const t = typeof v === 'string' ? v.trim() : ''; if (t) o[k] = t; };
  put('full_name', L.name); put('rank', L.rank); put('mos', mos); put('unit', L.unit);
  return o;
}
// Profile hydrate decision (pure). Paused: the device record belongs to another account, so neither read nor write.
// Dirty: a local edit has not reached the server yet, so push it first and do not let the server copy overwrite it.
export function hydrateAction({ paused, dirty }) {
  if (paused) return 'skip';
  return dirty ? 'push' : 'merge';
}
// prefs.profileDirty holds the user id whose local profile edit is not yet confirmed on the server ('' = clean).
export function profileDirtyFor(prefs, userId) {
  return !!(prefs && userId && prefs.profileDirty && prefs.profileDirty === userId);
}
// Paused (device record belongs to another account): a local edit must not mark the profile dirty for the signed-in account.
export const shouldMarkDirty = (paused) => !paused;
// Erase while paused: the learner profile belongs to the other account, so clear it (incl. MOS); dirty is always cleared.
export const eraseProfileReset = (wasPaused) => ({ clearLearner: !!wasPaused, clearDirty: true, clearMos: !!wasPaused });
