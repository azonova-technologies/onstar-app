import { PROFILE_COLUMNS, PROFILE_TABLE } from '@/constants/profile';
import { supabase } from '@/lib/supabase';
import type { SavedTastePreferences, TastePreferences } from '@/types/taste-picker';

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
