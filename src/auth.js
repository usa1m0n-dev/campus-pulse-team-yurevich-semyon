import { requireDb } from './supabase.js';
export async function watchSession(onChange, onError) {
  const db = requireDb();
  let revision = 0;
  const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => {
    revision++;
    // No awaited database calls inside the Supabase auth callback.
    queueMicrotask(() => onChange(session));
  });
  const version = revision;
  const { data, error } = await db.auth.getSession();
  if (version === revision) error ? onError(error) : onChange(data.session);
  return () => subscription.unsubscribe();
}
export async function authenticate(mode, email, password) {
  const auth = requireDb().auth;
  const result = mode === 'signup'
    ? await auth.signUp({ email, password, options: { emailRedirectTo: new URL('./', window.location.href).href } })
    : await auth.signInWithPassword({ email, password });
  if (result.error) throw result.error;
  return result.data;
}
export async function signOut() {
  const { error } = await requireDb().auth.signOut();
  if (error) throw error;
}
