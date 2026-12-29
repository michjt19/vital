// onboarding.js — when the welcome tour opens (pure; main.js supplies the state).
// The tour is shown once per account, on its first sign-in. Finishing or skipping it writes an onboarding.completed
// event, which syncs to the account like any training record, so it never repeats on another device or after signing
// out. It is decided only after a successful pull of the account's record: never offline, never while sync is paused
// (device bound to another account), never before the account is approved. An account that already holds any record
// (training done before this rule existed, or on another device) counts as onboarded. It never opens over a task or a practice lane.
export const ONBOARD_EVENT = 'onboarding.completed';

export function onboardDue({ signedIn, gate, syncState, lastSync, events, hash = '', recovery = false, open = false }) {
  if (!signedIn || gate !== 'allow') return false;
  if (syncState !== 'idle' || !lastSync) return false;        // the account's cloud record has not been read yet
  if (Array.isArray(events) && events.length) return false;    // includes onboarding.completed
  const h = String(hash).replace(/^#/, '');
  if (recovery || open || h.startsWith('ict-') || h.startsWith('lane-') || ['landing', 'login', 'register', 'reset-password', 'orientation'].includes(h)) return false;
  return true;
}
