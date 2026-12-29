// profile.js — the soldier's name, rank, MOS and unit: the copy on this device and the one saved in the account (a Supabase profile row).
const FIELDS = ['full_name', 'rank', 'mos', 'unit'];
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const CAN_EMPTY = ['mos', 'unit']; // the Settings form requires a name and has no rank field, so those two are never emptied
// The account stores a blank both for "never filled in" and for "emptied in Settings". Registration saves all four details together, so a
// blank MOS or unit beside filled details was emptied by the soldier.
const emptied = (row, k) => CAN_EMPTY.includes(k) && !text(row[k]) && FIELDS.some((f) => text(row[f]));

// Merge the account's row into this device's copy: a saved value wins, an emptied one is emptied here too, otherwise the local value stays.
export function mergeProfile(profile, learner, prefs) {
  const L = learner || {}, P = profile || {};
  const pick = (k, loc) => text(P[k]) || (emptied(P, k) ? '' : loc || '');
  const out = { name: pick('full_name', L.name), unit: pick('unit', L.unit), rank: pick('rank', L.rank) };
  const mos = pick('mos', prefs && prefs.mos);
  const changed = out.name !== (L.name || '') || out.unit !== (L.unit || '') || out.rank !== (L.rank || '') || mos !== ((prefs && prefs.mos) || '');
  return { learner: out, mos, changed };
}
// Sign-up metadata as a fallback: returns the profile row with blank fields filled from it, or null if nothing to fill.
// The row must have been read (null = read failed); a value saved on the server or this device always wins, and so does an emptied one.
export function signupFill(profile, meta, learner, mos) {
  if (!profile || !meta) return null;
  const L = learner || {}, local = { full_name: L.name, rank: L.rank, mos, unit: L.unit };
  const out = { ...profile };
  let filled = false;
  for (const k of Object.keys(local)) {
    if (text(profile[k]) || emptied(profile, k)) continue;
    if (text(local[k])) out[k] = text(local[k]); // kept in the row, so the merge does not read it as emptied
    else if (text(meta[k])) { out[k] = text(meta[k]).slice(0, 40); filled = true; }
  }
  return filled ? out : null;
}
// The details the soldier just emptied in Settings: the form showed a value and now it is blank. A field that was blank all along is not
// one: on a new device the saved profile may not have loaded yet.
export const emptiedFields = (shown, now) => CAN_EMPTY.filter((k) => text(shown[k]) && !text(now[k]));
// Upsert payload: trimmed values, and a blank only for a detail the soldier emptied. Any other blank is left out, so it never overwrites
// server data.
export function profilePayload(learner, mos, blanks = []) {
  const L = learner || {}, o = {};
  const put = (k, v) => { const t = text(v); if (t || blanks.includes(k)) o[k] = t; };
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
