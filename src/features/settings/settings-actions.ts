import { PROFILE_COLUMNS, PROFILE_TABLE, QUERY_KEYS } from '@/constants/profile';
import { SETTINGS_COLUMNS } from '@/constants/settings';
import { parseSettings } from '@/features/settings/settings';
import { flushSyncBeforeSignOut } from '@/features/sync/sync-notify';
import { supabase } from '@/lib/supabase';
import type { AppSettings, SettingKey, SettingsSaveResult } from '@/types/settings';

export function profileSettingsQueryKey(userId: string) {
  return [QUERY_KEYS.profileSettings, userId] as const;
}

const SELECT_COLUMNS = Object.values(SETTINGS_COLUMNS).join(', ');

/** The viewer's settings from their profile row (6.2-A); unknown values read as the defaults. */
export async function fetchProfileSettings(userId: string): Promise<AppSettings> {
  const { data, error } = await supabase
    .from(PROFILE_TABLE)
    .select(SELECT_COLUMNS)
    .eq(PROFILE_COLUMNS.id, userId)
    .single();
  if (error) throw error;
  return parseSettings(data, 'columns');
}

/**
 * Writes one setting to the signed-in user's profile row (guests too: they have a real anonymous
 * `auth.uid()`). Same shape as the Taste picker's save (1.5): `.single()` turns "no row updated" into an error.
 */
export async function saveProfileSetting<Key extends SettingKey>(
  key: Key,
  value: AppSettings[Key],
): Promise<SettingsSaveResult> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('No signed-in user to save settings for.');

  const { error } = await supabase
    .from(PROFILE_TABLE)
    .update({ [SETTINGS_COLUMNS[key]]: value })
    .eq(PROFILE_COLUMNS.id, userId)
    .select(PROFILE_COLUMNS.id)
    .single();
  if (error) throw error;
  return { userId };
}

/** Log out (6.2-J): ends the Supabase session on this device only (other devices stay signed in). */
export async function logOut(): Promise<void> {
  // W3: the last saves and progress reach the account while the session is still valid (best effort, 3 s).
  await flushSyncBeforeSignOut();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
