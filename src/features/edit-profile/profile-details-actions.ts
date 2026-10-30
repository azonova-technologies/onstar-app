import { PROFILE_COLUMNS, PROFILE_TABLE, QUERY_KEYS } from '@/constants/profile';
import { AVATAR_BUCKET, AVATAR_IMAGE, CLEARED_VALUE, PROFILE_DETAILS_COLUMNS } from '@/constants/edit-profile';
import { avatarPath, ownAvatarPath } from '@/features/edit-profile/edit-profile';
import { base64ToArrayBuffer } from '@/lib/base64';
import { supabase } from '@/lib/supabase';
import type { ProfileDetails, ProfileDetailsPatch, SaveProfileInput } from '@/types/edit-profile';

export function profileDetailsQueryKey(userId: string) {
  return [QUERY_KEYS.profileDetails, userId] as const;
}

const SELECT_COLUMNS = Object.values(PROFILE_DETAILS_COLUMNS).join(', ');

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function parseProfileDetails(row: Record<string, unknown> | null | undefined): ProfileDetails {
  return {
    displayName: textOrNull(row?.[PROFILE_DETAILS_COLUMNS.displayName]),
    contactEmail: textOrNull(row?.[PROFILE_DETAILS_COLUMNS.contactEmail]),
    avatarUrl: textOrNull(row?.[PROFILE_DETAILS_COLUMNS.avatarUrl]),
  };
}

/** The viewer's name, receipts email and photo URL from their `profiles` row. */
export async function fetchProfileDetails(userId: string): Promise<ProfileDetails> {
  const { data, error } = await supabase
    .from(PROFILE_TABLE)
    .select(SELECT_COLUMNS)
    .eq(PROFILE_COLUMNS.id, userId)
    .single();
  if (error) throw error;
  return parseProfileDetails(data as unknown as Record<string, unknown>);
}

function storageBucket() {
  return supabase.storage.from(AVATAR_BUCKET);
}

/** Best effort: a file left behind costs a little storage, never the user's save (6.3-N). */
async function removeQuietly(path: string): Promise<void> {
  try {
    await storageBucket().remove([path]);
  } catch {
    // Ignored on purpose.
  }
}

/**
 * Save (6.3-N): upload a new photo (a new file, no upsert) → write only the changed columns →
 * delete our previous file. If the row can't be written, the file just uploaded is deleted again,
 * so nothing is left half saved.
 */
export async function saveProfileDetails(
  { userId, patch, photo, storedAvatarUrl }: SaveProfileInput,
  now: () => number = Date.now,
): Promise<ProfileDetails> {
  const update: ProfileDetailsPatch = { ...patch };
  let uploadedPath: string | null = null;

  if (photo.kind === 'new') {
    const path = avatarPath(userId, now());
    const { error } = await storageBucket().upload(path, base64ToArrayBuffer(photo.photo.base64), {
      contentType: AVATAR_IMAGE.contentType,
      upsert: false,
    });
    if (error) throw error;
    uploadedPath = path;
    update[PROFILE_DETAILS_COLUMNS.avatarUrl] = storageBucket().getPublicUrl(path).data.publicUrl;
  } else if (photo.kind === 'remove') {
    update[PROFILE_DETAILS_COLUMNS.avatarUrl] = CLEARED_VALUE;
  }

  const { data, error } = await supabase
    .from(PROFILE_TABLE)
    .update(update)
    .eq(PROFILE_COLUMNS.id, userId)
    .select(SELECT_COLUMNS)
    .single();
  if (error) {
    if (uploadedPath) await removeQuietly(uploadedPath);
    throw error;
  }

  if (photo.kind !== 'keep') {
    // The bucket's own public URL ('…/object/public/avatars/') tells our files from Google's.
    const publicPrefix = storageBucket().getPublicUrl('').data.publicUrl;
    const previous = ownAvatarPath(storedAvatarUrl, userId, publicPrefix);
    if (previous && previous !== uploadedPath) await removeQuietly(previous);
  }
  return parseProfileDetails(data as unknown as Record<string, unknown>);
}
