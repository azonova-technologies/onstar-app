import type { Session } from '@supabase/supabase-js';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { PROFILE_COPY } from '@/constants/profile-screen';
import { LANGUAGES } from '@/constants/taste-picker';
import type { AuthStatus } from '@/types/auth';
import type { ProfileIdentity, ProfileRow } from '@/types/profile';
import type { LanguageId } from '@/types/taste-picker';

/** A non-empty trimmed string from Google's user metadata, or null. */
function metadataText(metadata: Record<string, unknown> | undefined, key: string): string | null {
  const value = metadata?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * One or two capital letters: first and last word of a name ("Priya Sharma" → "PS"), or the
 * first letter of an email's local part ("dev@…" → "D"). Unicode-safe (Hindi names keep a whole character).
 */
export function initialsFor(text: string): string {
  const source = text.includes('@') ? (text.split('@')[0] ?? '') : text;
  const words = source.split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] ?? '')[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1] ?? '')[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/**
 * Profile header from the Supabase session (6.1-A). Google sign-in is the only provider (1.3), so
 * the name and photo come from Google's metadata until 6.3 stores them on `profiles`.
 */
export function identityFor(session: Session | null, status: AuthStatus): ProfileIdentity {
  if (status === 'restoring') return { kind: 'restoring' };
  const user = session?.user;
  if (!user || user.is_anonymous) return { kind: 'guest' };

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const email = user.email?.trim() || null;
  const googleName = metadataText(metadata, 'full_name') ?? metadataText(metadata, 'name');
  const photoUrl = metadataText(metadata, 'avatar_url') ?? metadataText(metadata, 'picture');
  // No Google name: the email takes the name line and the second line goes (6.1-L).
  const name = googleName ?? email ?? PROFILE_COPY.title;
  return {
    kind: 'signedIn',
    name,
    email: googleName ? email : null,
    photoUrl,
    initials: initialsFor(name),
  };
}

/**
 * The Language row's value (6.1-C): the Taste picker's content languages in catalogue order,
 * "All languages" when none are saved, null while loading or after an error.
 */
export function languageValue(languages: readonly LanguageId[] | undefined): string | null {
  if (!languages) return null;
  const labels = LANGUAGES.filter((language) => languages.includes(language.id)).map((language) => language.label);
  return labels.length ? labels.join(', ') : PROFILE_COPY.allLanguages;
}

/** Screen-reader name: "My wallet, coming soon", "Language, Hindi, English", "Share OnStar". */
export function profileRowName(row: ProfileRow, value: string | null): string {
  if (row.comingSoon) return APP_NAV_COPY.comingSoonLabel(row.label);
  return value ? `${row.label}, ${value}` : row.label;
}

/** Rows that open a page are links; rows that act in place (toast, share sheet) are buttons. */
export function profileRowRole(row: ProfileRow): 'link' | 'button' {
  return row.id === 'language' || row.id === 'feedback' ? 'link' : 'button';
}
