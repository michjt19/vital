// signout.js — what an explicit sign-out removes from this device (SECURITY_AUDIT.md VITAL-14, decision D-c).
// Sign-out is "sync, then wipe": main.js pushes unsynced records first and asks before discarding any that could not
// be sent. Then every key holding personal data (names, unit, results, reports, the session) is removed, so the next
// person on a shared laptop starts clean. Display preferences (theme, text size, motion, sound, quality) stay.
// Only an explicit sign-out wipes: an expired session (SIGNED_OUT from a failed refresh) never deletes anything.
import { ACCOUNT_KEY } from './account.js';
import { SYNC_KEY } from './sync.js';

export const EVENTS_KEY = 'ictse.events.v1';
export const PII_KEYS = [EVENTS_KEY, SYNC_KEY, 'ictse.issues.v1', ACCOUNT_KEY];
const PII_PREFIXES = ['ictse.events.v1.unreadable.'];             // set-aside copies of an unreadable record
const isAuthKey = (k) => /^sb-[a-z0-9]+-auth-token/.test(k);      // supabase-js session (+ code verifier)
export const KEEP_PREFS = ['theme', 'text', 'motion', 'sound', 'quality'];
export const PREF_KEY = 'ictse.prefs.v1';

// Keys to delete, given every key currently in storage.
export function keysToWipe(allKeys) {
  return allKeys.filter((k) => PII_KEYS.includes(k) || PII_PREFIXES.some((p) => k.startsWith(p)) || isAuthKey(k));
}
// Preferences with only the device settings kept (drops MOS, goal, nudges, profile markers).
export function scrubPrefs(prefs) {
  const out = {};
  for (const k of KEEP_PREFS) if (prefs && k in prefs) out[k] = prefs[k];
  return out;
}
// Apply to a Storage-like object. Returns the keys removed (for the test and the audit trail in the console-free UI).
export function wipeLocal(storage) {
  const all = []; for (let i = 0; i < storage.length; i++) all.push(storage.key(i));
  const gone = keysToWipe(all);
  for (const k of gone) storage.removeItem(k);
  try { const p = JSON.parse(storage.getItem(PREF_KEY) || '{}'); storage.setItem(PREF_KEY, JSON.stringify(scrubPrefs(p))); } catch { storage.removeItem(PREF_KEY); }
  return gone;
}
// VITAL open in another tab: does this storage event (sent only to the other tabs) mean the record this tab shows is no longer this
// device's? True after a sign-out or account deletion (the record is removed) and after "Start fresh" (it now belongs to another
// account). main.js then loads the page again, so nothing of the last soldier stays in this tab's memory. Everyday saves are not a hand-over.
const ownerIn = (text) => { try { return JSON.parse(text)?.userId ?? null; } catch { return null; } };
export function deviceHandedOver({ key, oldValue, newValue }) {
  if (key === null) return true; // all of this site's data was cleared
  if (key === EVENTS_KEY) return newValue === null;
  if (key === SYNC_KEY) { const was = ownerIn(oldValue); return was !== null && was !== ownerIn(newValue); }
  return false;
}
// Dialog copy when records could not be synced before sign-out.
export function signOutText(n, online) {
  const what = `${n} record${n === 1 ? '' : 's'} on this device ${n === 1 ? 'has' : 'have'} not reached your VITAL account${online ? '' : ' (no connection)'}.`;
  return `${what} Signing out removes all training data from this device, so ${n === 1 ? 'it' : 'they'} would be lost. Stay signed in until they sync to your account.`;
}

// ---------- self-service account deletion (plan 2026-12-21; decisions: self-service, immediate, reports go too) ----------
// The user must type DELETE before the button turns on. Exact word, case-sensitive, surrounding spaces ignored.
export const DELETE_WORD = 'DELETE';
export const deleteConfirmed = (typed) => String(typed ?? '').trim() === DELETE_WORD;
// Dialog body. n = records on this device that have not reached the account yet (they cannot be saved anywhere after).
export function deleteAccountText(n) {
  const base = "This permanently deletes your profile, training record, validation dates, and reports with their replies from VITAL's database and from this browser, and signs you out. It cannot be undone. VITAL's security log, which adds entries and never changes them, keeps a note under your account ID that the account was deleted, plus earlier entries: your account request and approval, any admin role you held and actions you took as an administrator, and changes administrators made to reports you sent, including the report's text. Details: About → Privacy.";
  return n > 0 ? `${base} ${n} record${n === 1 ? '' : 's'} on this device ${n === 1 ? 'has' : 'have'} not reached your account yet and will be lost.` : base;
}
// Run the server delete; only when it succeeds run cleanup (wipe this device, leave). On failure nothing local changes.
export async function deleteAccount(rpc, cleanup) {
  let r;
  try { r = await rpc(); } catch (e) { r = { error: { message: e?.message || 'Network error' } }; }
  if (r && r.error) return r;
  cleanup();
  return {};
}
