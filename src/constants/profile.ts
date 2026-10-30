/** Supabase `public.profiles` — one row per auth user, created by the `handle_new_user` trigger. */
export const PROFILE_TABLE = 'profiles';

export const PROFILE_COLUMNS = {
  id: 'id',
  genres: 'genres',
  languages: 'languages',
} as const;

export const QUERY_KEYS = {
  profilePreferences: 'profile-preferences',
  /** Settings 6.2: the five settings columns (`SETTINGS_COLUMNS`). */
  profileSettings: 'profile-settings',
  /** Edit profile 6.3: name, receipts email and photo (`PROFILE_DETAILS_COLUMNS`). */
  profileDetails: 'profile-details',
} as const;

/** Profile reads retry once, so a failing read doesn't keep a screen waiting about 7 s (6.2-P, 6.1 §10 item 8). */
export const PROFILE_QUERY_RETRY = 1;
