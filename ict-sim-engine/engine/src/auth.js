import { createClient } from '@supabase/supabase-js';

const sb = createClient('__SUPABASE_URL__', '__SUPABASE_ANON_KEY__');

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
