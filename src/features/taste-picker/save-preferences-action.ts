import { PROFILE_COLUMNS, PROFILE_TABLE } from '@/constants/profile';
import { supabase } from '@/lib/supabase';
import type { LanguageId, SavedTastePreferences, TastePreferences } from '@/types/taste-picker';

export type SavedLanguages = { userId: string; languages: readonly LanguageId[] };

async function signedInUserId(): Promise<string> {
  // getSession waits for the stored session to load, so a web refresh on this screen still works.
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('No signed-in user to save preferences for.');
  return userId;
}

/**
 * Settings' Content languages (6.2-H): writes only `languages`, so the saved genres stay as they are
 * even when they couldn't be read.
 */
export async function saveLanguagePreferences(languages: readonly LanguageId[]): Promise<SavedLanguages> {
  const userId = await signedInUserId();
  const { error } = await supabase
    .from(PROFILE_TABLE)
    .update({ [PROFILE_COLUMNS.languages]: [...languages] })
    .eq(PROFILE_COLUMNS.id, userId)
    .select(PROFILE_COLUMNS.id)
    .single();
  if (error) throw error;
  return { userId, languages };
}

/**
 * Writes the picked genres and languages to the signed-in user's profile row
 * (guests included — they have a real anonymous `auth.uid()`).
 */
export async function savePreferences(preferences: TastePreferences): Promise<SavedTastePreferences> {
  // getSession waits for the stored session to load, so a web refresh on this screen still works.
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  const userId = data.session?.user.id;
  if (!userId) throw new Error('No signed-in user to save preferences for.');

  const { error } = await supabase
    .from(PROFILE_TABLE)
    .update({
      [PROFILE_COLUMNS.genres]: [...preferences.genres],
      [PROFILE_COLUMNS.languages]: [...preferences.languages],
    })
    .eq(PROFILE_COLUMNS.id, userId)
    // An update that matches no row (missing profile, or blocked by RLS) is not an error in
    // PostgREST; `.single()` turns "0 rows" into one so it isn't reported as saved.
    .select(PROFILE_COLUMNS.id)
    .single();
  if (error) throw error;

  return { userId, preferences };
}
