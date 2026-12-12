// recovery.js — detect a Supabase password-recovery redirect (query or fragment). Pure; never logs tokens.
export function parseRecovery(href) {
  let u; try { u = new URL(href); } catch { return { isRecovery: false }; }
  const q = u.searchParams, f = new URLSearchParams((u.hash || '').slice(1));
  const get = (k) => q.get(k) || f.get(k) || undefined;
  const error = get('error_code') || get('error') || undefined;
  if (get('type') !== 'recovery') return error ? { isRecovery: false, error } : { isRecovery: false };
  return { isRecovery: true, access_token: get('access_token'), refresh_token: get('refresh_token') };
}
