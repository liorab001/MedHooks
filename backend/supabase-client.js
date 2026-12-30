// MedHooks Supabase browser client. Safe to expose the publishable/anon key only
// when Row Level Security is enabled and policies are applied.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.MEDHOOKS_SUPABASE_CONFIG || {};
const supabaseUrl = config.url || '';
const supabaseAnonKey = config.anonKey || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export async function signInWithGoogle() {
  if (!supabase) throw new Error('Supabase is not configured. See docs/backend-setup.md.');
  const redirectTo = window.location.origin + window.location.pathname;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } }
  });
  if (error) throw error;
  return data;
}

export async function signOutMedHooks() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getMedHooksUser() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError') throw error;
  return data?.user ?? null;
}

export function onMedHooksAuthChange(callback) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}
