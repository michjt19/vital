// recovery.js — detect a Supabase password-recovery redirect (query or fragment). Pure; never logs tokens.
export function parseRecovery(href) {
  let u; try { u = new URL(href); } catch { return { isRecovery: false }; }
  const q = u.searchParams, f = new URLSearchParams((u.hash || '').slice(1));
  const get = (k) => q.get(k) || f.get(k) || undefined;
  const code = get('error_code'), type = get('type'), error = code || get('error') || undefined;
  // Only a recovery-link failure routes to the reset view; other auth-link errors get a generic message on Sign in.
  if (error) return { isRecovery: false, error, recoveryError: type === 'recovery' || (code === 'otp_expired' && !type) };
  if (type !== 'recovery') return { isRecovery: false };
  return { isRecovery: true, access_token: get('access_token'), refresh_token: get('refresh_token') };
}

export const RESET_EXPIRED_MSG = 'This reset link has expired or was already used. Request a new one from Sign in.';
export const RESET_NEED_LINK_MSG = 'To set a new password, open the reset link from your email. No link? Use “Forgot password?” on the Sign in page.';
// #reset-password form state (pure): enabled only for a live recovery on this page load (recovery tokens accepted or
// PASSWORD_RECOVERY fired), never for an ordinary signed-in session (no current-password check on updateUser).
export function resetFormState({ session, recoveryActive, recoveryFailed }) {
  if (recoveryFailed) return { enabled: false, msg: RESET_EXPIRED_MSG };
  if (!session || !recoveryActive) return { enabled: false, msg: RESET_NEED_LINK_MSG };
  return { enabled: true, msg: '' };
}
