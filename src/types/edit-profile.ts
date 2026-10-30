/**
 * Name, receipts email and photo from the viewer's `profiles` row (6.3). `null` = never set (Google's
 * value is used instead); '' = cleared on purpose (6.3-T).
 */
export type ProfileDetails = {
  displayName: string | null;
  contactEmail: string | null;
  avatarUrl: string | null;
};

/** A picked photo, already cropped square, resized and compressed (6.3-L). */
export type PreparedPhoto = {
  /** Shown in the circle at once (file:// on phones, blob: / data: on web). */
  uri: string;
  /** The JPEG, uploaded only when Save is pressed. */
  base64: string;
};

export type PhotoChange = { kind: 'keep' } | { kind: 'new'; photo: PreparedPhoto } | { kind: 'remove' };

export type PhotoSource = 'library' | 'camera';

export type PickPhotoResult =
  | { kind: 'picked'; photo: PreparedPhoto }
  | { kind: 'cancelled' }
  /** `canAskAgain` false: only the system Settings app can allow it now. */
  | { kind: 'denied'; source: PhotoSource; canAskAgain: boolean }
  | { kind: 'unusable' };

/** What the form starts from and what Save compares against. */
export type EditProfileBaseline = {
  name: string;
  /** What the email field starts with (the Google email when nothing is stored, 6.3-C). */
  emailDraft: string;
  /** `contact_email` as stored: null = never set, so the prefill counts as a change. */
  emailStored: string | null;
  /** The photo shown before any change (stored, or Google's). */
  photoUrl: string | null;
  /** The stored `avatar_url`, for deleting our old file after a new one is saved. */
  storedAvatarUrl: string | null;
};

export type EditProfileDraft = {
  name: string;
  email: string;
  photo: PhotoChange;
};

export type FieldErrors = {
  name: string | null;
  email: string | null;
};

/** Only the columns that changed (6.3 brief: "writes the changed columns only"). */
export type ProfileDetailsPatch = Partial<{
  display_name: string;
  contact_email: string;
  avatar_url: string;
}>;

export type SaveProfileInput = {
  userId: string;
  patch: ProfileDetailsPatch;
  photo: PhotoChange;
  storedAvatarUrl: string | null;
};

export type EditProfileFocusTarget = 'signIn';
