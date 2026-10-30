import type { Session } from '@supabase/supabase-js';

import {
  AVATAR_IMAGE,
  CLEARED_VALUE,
  EDIT_PROFILE_COPY,
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  NAME_MAX_LENGTH,
  PROFILE_DETAILS_COLUMNS,
} from '@/constants/edit-profile';
import { effectivePhotoUrl, googleProfile } from '@/features/profile/profile';
import type {
  EditProfileBaseline,
  EditProfileDraft,
  FieldErrors,
  ProfileDetails,
  ProfileDetailsPatch,
} from '@/types/edit-profile';

/**
 * Characters counted as Postgres `char_length` does (code points): 👍 is one, but "कि" is two and
 * 👨‍👩‍👧 is five. Shared with Feedback (6.4 Q2), so the app and the database checks always agree.
 */
export function characterCount(text: string): number {
  return Array.from(text).length;
}

export function normalizeName(raw: string): string {
  return raw.trim();
}

/** Receipts email (6.3-A): trimmed and lowercased. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Required, 1–50 characters after trimming. */
export function nameError(raw: string): string | null {
  const name = normalizeName(raw);
  if (!name) return EDIT_PROFILE_COPY.nameRequired;
  if (characterCount(name) > NAME_MAX_LENGTH) return EDIT_PROFILE_COPY.nameTooLong;
  return null;
}

/** Optional (6.3-A); when filled in, a valid address of at most 254 characters. */
export function emailError(raw: string): string | null {
  const email = normalizeEmail(raw);
  if (!email) return null;
  if (email.length > EMAIL_MAX_LENGTH) return EDIT_PROFILE_COPY.emailTooLong;
  if (!EMAIL_PATTERN.test(email)) return EDIT_PROFILE_COPY.emailInvalid;
  return null;
}

export function fieldErrors(draft: Pick<EditProfileDraft, 'name' | 'email'>): FieldErrors {
  return { name: nameError(draft.name), email: emailError(draft.email) };
}

export function isValid(draft: Pick<EditProfileDraft, 'name' | 'email'>): boolean {
  const errors = fieldErrors(draft);
  return errors.name === null && errors.email === null;
}

/**
 * Where the form starts (6.3-C, D): the saved values, with Google's name, sign-in email and photo
 * filling anything never saved.
 */
export function baselineFor(details: ProfileDetails, session: Session | null): EditProfileBaseline {
  const google = googleProfile(session);
  const emailStored = details.contactEmail;
  return {
    name: details.displayName?.trim() || google.name || '',
    emailDraft: emailStored === null ? (google.email?.toLowerCase() ?? '') : emailStored,
    emailStored,
    photoUrl: effectivePhotoUrl(details.avatarUrl, google.photoUrl),
    storedAvatarUrl: details.avatarUrl,
  };
}

export function draftFor(baseline: EditProfileBaseline): EditProfileDraft {
  return { name: baseline.name, email: baseline.emailDraft, photo: { kind: 'keep' } };
}

function emailChanged(baseline: EditProfileBaseline, draft: EditProfileDraft): boolean {
  const email = normalizeEmail(draft.email);
  // Never stored: the Google prefill is saved as is (6.3-C); emptying the prefill stores "none".
  if (baseline.emailStored === null) return email !== '' || baseline.emailDraft !== '';
  return email !== baseline.emailStored;
}

/** The name and email columns that differ from the profile. The photo column is added on save. */
export function changedColumns(baseline: EditProfileBaseline, draft: EditProfileDraft): ProfileDetailsPatch {
  const patch: ProfileDetailsPatch = {};
  const name = normalizeName(draft.name);
  if (name !== baseline.name) patch[PROFILE_DETAILS_COLUMNS.displayName] = name;
  if (emailChanged(baseline, draft)) patch[PROFILE_DETAILS_COLUMNS.contactEmail] = normalizeEmail(draft.email) || CLEARED_VALUE;
  return patch;
}

/** Nothing typed or picked since the form opened (unlike `isDirty`, a Google prefill counts as untouched). */
export function isUntouched(baseline: EditProfileBaseline, draft: EditProfileDraft): boolean {
  return draft.name === baseline.name && draft.email === baseline.emailDraft && draft.photo.kind === 'keep';
}

export function isDirty(baseline: EditProfileBaseline, draft: EditProfileDraft): boolean {
  return draft.photo.kind !== 'keep' || Object.keys(changedColumns(baseline, draft)).length > 0;
}

/** The photo the circle shows right now: a fresh pick, none after Remove, or the starting one. */
export function previewPhotoUrl(baseline: EditProfileBaseline, draft: EditProfileDraft): string | null {
  if (draft.photo.kind === 'new') return draft.photo.photo.uri;
  if (draft.photo.kind === 'remove') return null;
  return baseline.photoUrl;
}

/** `{userId}/{timestamp}.jpg`: a new file on every save, so no cache shows an old photo (6.3-N). */
export function avatarPath(userId: string, now: number): string {
  return `${userId}/${now}.${AVATAR_IMAGE.extension}`;
}

/**
 * The bucket path of one of this user's own uploads, or null for anything else (Google's photo,
 * another host, another user's folder): only our own files are ever deleted (6.3-D).
 * `publicPrefix` is the bucket's public URL ending in `/avatars/`.
 */
export function ownAvatarPath(url: string | null, userId: string, publicPrefix: string): string | null {
  if (!url || !publicPrefix.endsWith('/') || !url.startsWith(publicPrefix)) return null;
  const path = decodeURIComponent(url.slice(publicPrefix.length).split(/[?#]/)[0] ?? '');
  return path.startsWith(`${userId}/`) && !path.includes('..') ? path : null;
}

/** The largest centred square inside a picked photo (web has no crop editor, 6.3-L). */
export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height);
  return {
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
    width: side,
    height: side,
  };
}
