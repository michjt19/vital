// authmsg.js — user-facing auth messages and the offline password policy (SECURITY_AUDIT.md VITAL-09/10).
// Pure functions, no DOM: unit-tested in tests/authmsg_unit.mjs.
//
// VITAL-09: raw Supabase error text is never shown. It can reveal whether an email has an account ("User already
// registered") and leaks server wording into the UI. Messages are generic; only network and rate-limit failures,
// which the user can act on, are told apart.
//
// VITAL-10: NIST SP 800-63B §3.1.1.2 — a length minimum plus a blocklist of common, expected and context-specific
// values; no composition rules, no forced rotation. Supabase's leaked-password (HIBP) check is a paid feature, so the
// blocklist runs here, offline. The server minimum must also be set to 12 (MANUAL_STEPS.md §1.3).

export const PW_MIN = 12;
export const PW_MAX = 72; // bcrypt (Supabase Auth) uses at most 72 bytes; longer is refused by the server

// Words that make up most guessed long passwords, plus this context (NIST "context-specific words").
// A password is refused when, once lower-cased and stripped of digits, symbols and spaces, it is one of these
// words, or the same word repeated (e.g. "Password1234!", "army army army", "medicmedic2024").
const COMMON_BASES = [
  'password', 'passw0rd', 'passwd', 'pass', 'qwerty', 'qwertyuiop', 'asdf', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'zxcvbnm',
  'qazwsx', 'letmein', 'welcome', 'admin', 'administrator', 'login', 'iloveyou', 'monkey', 'dragon', 'football',
  'baseball', 'basketball', 'soccer', 'hockey', 'master', 'shadow', 'sunshine', 'princess', 'superman', 'batman',
  'trustno', 'starwars', 'whatever', 'freedom', 'changeme', 'secret', 'default', 'abc', 'abcd', 'abcdef', 'abcdefg',
  'test', 'testing', 'user', 'guest', 'hello', 'helloworld', 'love', 'god', 'jesus', 'america', 'usa', 'merica',
  'army', 'usarmy', 'armystrong', 'hooah', 'soldier', 'medic', 'combatmedic', 'doc', 'docdoc', 'airborne', 'ranger',
  'infantry', 'sergeant', 'private', 'specialist', 'military', 'veteran', 'patriot', 'liberty', 'eagle', 'semperfi',
  'vital', 'vitaltraining', 'training', 'tourniquet', 'medicine', 'nurse', 'doctor', 'hospital',
  'summer', 'winter', 'spring', 'autumn', 'fall', 'january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december', 'monday', 'friday', 'computer', 'internet', 'samsung',
  'iphone', 'google', 'facebook', 'pokemon', 'minecraft', 'killer', 'michael', 'jennifer', 'jordan', 'charlie',
  'thomas', 'daniel', 'matthew', 'robert', 'ashley', 'jessica', 'hunter', 'buster', 'tigger', 'ginger', 'pepper',
];
const BASES = new Set(COMMON_BASES);
const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'abcdefghijklmnopqrstuvwxyz'];

// Returns null when acceptable, otherwise the message to show. email (optional) adds the context check.
export function passwordProblem(pw, email = '') {
  if (typeof pw !== 'string' || pw.length < PW_MIN) return `Use at least ${PW_MIN} characters. A short phrase of three or four words works well.`;
  if (new TextEncoder().encode(pw).length > PW_MAX) return `Use at most ${PW_MAX} characters.`;
  const lower = pw.toLowerCase();
  if (/^(.)\1+$/.test(lower) || new Set(lower).size < 4) return 'That password repeats too few characters. Choose something less predictable.';
  // Mostly straight runs along the keyboard or alphabet, forwards or backwards ("1234567890ab", "qwertyuiop12!").
  if (stripRuns(lower.replace(/[^a-z0-9]/g, '')).length < 4) return 'That password is mostly a keyboard or number sequence. Choose something less predictable.';
  const base = lower.replace(/[^a-z]/g, '');
  // Same check after common substitutions inside the word ("P@ssw0rd2024!" -> "password").
  const LEET = { '@': 'a', 4: 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', $: 's', 5: 's', 7: 't' };
  const core = lower.replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/[@431!0$57]/g, (c) => LEET[c]).replace(/[^a-z]/g, '');
  if (core && isRepeatOf(core)) return 'That password is too common. Choose something less predictable.';
  if (!base || isRepeatOf(base)) return 'That password is too common. Choose something less predictable.';
  const local = String(email).toLowerCase().split('@')[0].replace(/[^a-z0-9]/g, '');
  if (local.length >= 4 && lower.replace(/[^a-z0-9]/g, '').includes(local)) return 'Do not include your email address in your password.';
  return null;
}
// Remove every run of 4+ characters that appears, in order, in a keyboard row or the alphabet (either direction).
function stripRuns(t) {
  for (let len = t.length; len >= 4; len--) {
    for (let i = 0; i + len <= t.length; i++) {
      const piece = t.slice(i, i + len);
      if (ROWS.some((r) => r.includes(piece) || [...r].reverse().join('').includes(piece))) return stripRuns(t.slice(0, i) + t.slice(i + len));
    }
  }
  return t;
}
function isRepeatOf(base) {
  for (const w of BASES) {
    if (base.length % w.length) continue;
    if (w.repeat(base.length / w.length) === base) return true;
  }
  return false;
}

// Map a Supabase auth error to a generic message for the given form. Never returns the raw error text.
const isNet = (e) => !e || e.status === 0 || /fetch|network|failed to fetch|load failed/i.test(`${e.name} ${e.message}`);
const isRate = (e) => e && (e.status === 429 || /rate.?limit/i.test(`${e.code} ${e.message}`));
export function authErrorText(form, error) {
  if (!error) return '';
  if (isRate(error)) return 'Too many attempts. Wait a few minutes, then try again.';
  if (isNet(error)) return "Can't reach the server. Check your connection and try again.";
  switch (form) {
    case 'signin': return 'Email or password is incorrect.';
    case 'signup':
      if (error.code === 'weak_password') return passwordProblem('');
      return "We couldn't create an account with those details. If you already have an account, sign in or reset your password.";
    case 'reset-update':
      if (error.code === 'same_password') return 'Choose a password you have not used for this account before.';
      if (error.code === 'weak_password') return passwordProblem('');
      return 'Could not update your password. Open the reset link again, or request a new one.';
    default: return 'Something went wrong. Try again.';
  }
}
export const RESET_SENT = 'If an account exists for that email, a reset link is on its way. Check your inbox and spam folder. If nothing comes, wait a few minutes and ask again.';
// After asking for a reset link. Only two refusals are told apart, because they are the same for every email: no connection, and the limit all
// visitors share. Any other one reads like a success. "Asked again too soon" (over_email_send_rate_limit) comes only for an email that has an
// account, so naming it would give that away.
export function resetRequestText(error) {
  if (error && (isNet(error) || error.code === 'over_request_rate_limit')) return authErrorText('reset-request', error);
  return RESET_SENT;
}
