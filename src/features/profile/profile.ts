import type { Session } from '@supabase/supabase-js';

import { APP_NAV_COPY } from '@/constants/app-nav';
import { OAUTH_PROVIDER } from '@/constants/auth';
import { PROFILE_COPY } from '@/constants/profile-screen';
import { LANGUAGES } from '@/constants/taste-picker';
import type { AuthStatus } from '@/types/auth';
import type { ProfileDetails } from '@/types/edit-profile';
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

/** Name, photo and sign-in email from Google's sign-in data (6.1-A); nulls when missing. */
export function googleProfile(session: Session | null): {
  name: string | null;
  photoUrl: string | null;
  email: string | null;
} {
  const user = session?.user;
  const metadata = user?.user_metadata as Record<string, unknown> | undefined;
  // A guest who linked Google keeps empty user metadata: Supabase puts Google's data on the identity.
  const identity = user?.identities?.find((item) => item.provider === OAUTH_PROVIDER)?.identity_data;
  const read = (...keys: string[]) =>
    [metadata, identity].flatMap((source) => keys.map((key) => metadataText(source, key))).find(Boolean) ?? null;
  return {
    name: read('full_name', 'name'),
    photoUrl: read('avatar_url', 'picture'),
    email: user?.email?.trim() || null,
  };
}

/**
 * The photo to show (6.3-D, K): the stored `avatar_url`; Google's photo when nothing is stored
 * (null); none when the user removed it ('').
 */
export function effectivePhotoUrl(storedAvatarUrl: string | null | undefined, googlePhotoUrl: string | null): string | null {
  if (storedAvatarUrl === undefined || storedAvatarUrl === null) return googlePhotoUrl;
  return storedAvatarUrl.trim() ? storedAvatarUrl : null;
}

/**
 * Profile header (6.1-A). The name and photo saved in Edit profile (6.3) come first; Google's
 * sign-in data fills in anything never saved, or everything while the profile row is loading or
 * can't be read.
 */
export function identityFor(
  session: Session | null,
  status: AuthStatus,
  details?: ProfileDetails | null,
): ProfileIdentity {
  if (status === 'restoring') return { kind: 'restoring' };
  const user = session?.user;
  if (!user || user.is_anonymous) return { kind: 'guest' };

  const google = googleProfile(session);
  const savedName = details?.displayName?.trim() || null;
  const ownName = savedName ?? google.name;
  // No name at all: the email takes the name line and the second line goes (6.1-L).
  const name = ownName ?? google.email ?? PROFILE_COPY.title;
  return {
    kind: 'signedIn',
    name,
    email: ownName ? google.email : null,
    photoUrl: effectivePhotoUrl(details?.avatarUrl, google.photoUrl),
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
