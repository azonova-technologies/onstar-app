/** Supabase `public.profiles` — one row per auth user, created by the `handle_new_user` trigger. */
export const PROFILE_TABLE = 'profiles';

export const PROFILE_COLUMNS = {
  id: 'id',
  genres: 'genres',
  languages: 'languages',
} as const;

export const QUERY_KEYS = {
  profilePreferences: 'profile-preferences',
} as const;
