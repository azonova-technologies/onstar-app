import { PROFILE_COLUMNS, PROFILE_TABLE, QUERY_KEYS } from '@/constants/profile';
import { GENRES, LANGUAGES } from '@/constants/taste-picker';
import { supabase } from '@/lib/supabase';
import type { GenreId, LanguageId, TastePreferences } from '@/types/taste-picker';

export function profilePreferencesQueryKey(userId: string) {
  return [QUERY_KEYS.profilePreferences, userId] as const;
}

export function isGenreId(value: unknown): value is GenreId {
  return GENRES.some((genre) => genre.id === value);
}

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGES.some((language) => language.id === value);
}

/** Keeps only ids this app version knows; null / non-array columns read as "nothing picked". */
export function parseIdList<Id extends string>(value: unknown, isId: (item: unknown) => item is Id): Id[] {
  return Array.isArray(value) ? value.filter(isId) : [];
}

/** Read side of the Taste picker — Home rails (2.1) and Settings use this. */
export async function fetchPreferences(userId: string): Promise<TastePreferences> {
  const { data, error } = await supabase
    .from(PROFILE_TABLE)
    .select(`${PROFILE_COLUMNS.genres}, ${PROFILE_COLUMNS.languages}`)
    .eq(PROFILE_COLUMNS.id, userId)
    .single();
  if (error) throw error;

  const row: Record<string, unknown> = data;
  return {
    genres: parseIdList(row[PROFILE_COLUMNS.genres], isGenreId),
    languages: parseIdList(row[PROFILE_COLUMNS.languages], isLanguageId),
  };
}
