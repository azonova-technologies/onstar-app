import { Layout } from '@/constants/theme';

import { SIGN_IN_PROVIDERS } from '@/constants/auth';

/** Edit profile (6.3): limits, storage, copy and layout. */

/** `profiles` columns written by Edit profile (migration 20261030000000). */
export const PROFILE_DETAILS_COLUMNS = {
  displayName: 'display_name',
  contactEmail: 'contact_email',
  avatarUrl: 'avatar_url',
} as const;

export const NAME_MAX_LENGTH = 50;
/** RFC 5321's limit for a whole address. */
export const EMAIL_MAX_LENGTH = 254;
/**
 * Pragmatic format check (one @, a dot in the domain, no spaces). The database has the same rule
 * (`profiles_contact_email_check`), so the two must change together.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Stored instead of NULL when the user chose "none" (6.3-T): NULL means "never set", so Google's
 * photo and email are used; '' means "removed on purpose", so they are not.
 */
export const CLEARED_VALUE = '';

/** Supabase Storage (6.3-I): a public bucket, one folder per user, a new file per save. */
export const AVATAR_BUCKET = 'avatars';
export const AVATAR_IMAGE = {
  /** Square output, in pixels (6.3-L). */
  size: 512,
  /** JPEG quality: about 50–100 KB for a 512 px photo. */
  compress: 0.8,
  contentType: 'image/jpeg',
  extension: 'jpg',
} as const;

export const EDIT_PROFILE_COPY = {
  title: 'Edit profile',
  back: 'Go back',
  home: 'Home',
  profile: 'Profile',
  save: 'Save',
  saving: 'Saving…',
  photoLabel: 'Profile photo',
  changePhoto: 'Change photo',
  removePhoto: 'Remove photo',
  takePhoto: 'Take photo',
  chooseFromLibrary: 'Choose from library',
  cancel: 'Cancel',
  photoSheetTitle: 'Profile photo',
  name: 'Name',
  email: 'Email',
  emailPlaceholder: 'you@example.com',
  emailHelp: 'Used for receipts only.',
  mobile: 'Mobile number',
  mobilePlaceholder: 'Add mobile number',
  mobileHelp: 'Adding a mobile number to your account is coming soon.',
  mobileLabel: 'Mobile number, coming soon',
  mobileSoon: 'Mobile number verification is coming soon',
  nameRequired: 'Enter your name.',
  nameTooLong: `Use ${NAME_MAX_LENGTH} characters or fewer.`,
  emailInvalid: 'Enter an email like you@example.com.',
  emailTooLong: `Use ${EMAIL_MAX_LENGTH} characters or fewer.`,
  saved: 'Profile saved',
  saveFailed: 'Couldn’t save your profile. Please try again.',
  loadFailed: 'Couldn’t load your profile.',
  retry: 'Retry',
  loading: 'Loading your profile',
  photoDenied: 'Allow photo access to change your photo.',
  cameraDenied: 'Allow camera access to take a photo.',
  openSettings: 'Open settings',
  photoUnusable: 'Couldn’t use that photo. Try another one.',
  photoChanged: 'New photo ready. Save to keep it.',
  photoRemoved: 'Photo removed. Save to keep it.',
  discardTitle: 'Discard changes?',
  discardBody: 'Your changes to your profile won’t be saved.',
  discard: 'Discard',
  keepEditing: 'Keep editing',
  guestTitle: 'Sign in to edit your profile',
  guestBody: `Guests can’t change their name or photo. Sign in with ${SIGN_IN_PROVIDERS} to set up your profile.`,
  signIn: 'Sign in',
} as const;

export const EDIT_PROFILE_LAYOUT = {
  headerHeight: 56,
  titleFontSize: 18,
  wideTitleFontSize: 32,
  /** Desktop form column (6.3-O). */
  wideMaxWidth: 480,
  minTouchTarget: Layout.minTouchTarget,
  photoSize: 96,
  initialsFontSize: 32,
  labelFontSize: 14,
  inputFontSize: 16,
  inputMinHeight: 48,
  inputRadius: 10,
  borderWidth: 1.5,
  helpFontSize: 13,
  saveFontSize: 16,
} as const;
