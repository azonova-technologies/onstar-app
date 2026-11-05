import { createClient } from '@supabase/supabase-js';

import type { Database } from '../types/database';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url) && Boolean(anonKey);

/** Only the public anon key is ever used here. Row access is decided by RLS (`is_admin()`). */
export const supabase = createClient<Database>(url ?? 'http://invalid.local', anonKey ?? 'missing-anon-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
