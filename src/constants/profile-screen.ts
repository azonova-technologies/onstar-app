import { Layout } from '@/constants/theme';

import { SIGN_IN_PROVIDERS } from '@/constants/auth';
import type { ProfileRow } from '@/types/profile';

/** Wireframe 6.1 rows, in order. The first three are production-only (toast, no navigation). */
export const PROFILE_ROWS: readonly ProfileRow[] = [
  { id: 'wallet', label: 'My wallet', comingSoon: 'Wallet' },
  { id: 'purchases', label: 'Purchase history', comingSoon: 'Purchase history' },
  { id: 'rewards', label: 'Rewards', comingSoon: 'Rewards' },
  { id: 'language', label: 'Language' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'share', label: 'Share OnStar TV' },
];

/** What Share OnStar links to until there are store links (6.1-E): this app's Home. */
export const ONSTAR_SHARE_PATH = '/home';

export const PROFILE_COPY = {
  title: 'Profile',
  loading: 'Loading your profile',
  settings: 'Settings',
  edit: 'Edit',
  editLabel: 'Edit profile',
  photoLabel: 'Profile photo',
  guestTitle: 'You’re watching as a guest',
  guestBody: `Sign in with ${SIGN_IN_PROVIDERS} to keep your list, history and coins on every device.`,
  signIn: 'Sign in',
  /** Content languages from the Taste picker; nothing saved narrows nothing (as Home, 6.1-C). */
  allLanguages: 'All languages',
  /** Same pattern as "Subscription feature is coming soon" (6.1-G). */
  comingSoon: (feature: string) => `${feature} feature is coming soon`,
  shareTitle: 'OnStar TV',
  shareMessage: (url: string) => `Watch short dramas on OnStar TV: ${url}`,
  linkCopied: 'Link copied',
  shareFailed: 'Couldn’t share OnStar TV.',
} as const;

export const PROFILE_LAYOUT = {
  headerHeight: 56,
  titleFontSize: 22,
  wideTitleFontSize: 32,
  /** Desktop column, as History and Notifications (5.2-K, 5.3-P). */
  wideMaxWidth: 720,
  widePaddingHorizontal: 12,
  minTouchTarget: Layout.minTouchTarget,
  avatarSize: 64,
  initialsFontSize: 22,
  nameFontSize: 18,
  emailFontSize: 14,
  editFontSize: 15,
  editRadius: 12,
  borderWidth: 1.5,
  rowMinHeight: 52,
  rowFontSize: 16,
  rowValueFontSize: 15,
  chevronSize: 16,
  guestIconSize: 48,
  guestTitleFontSize: 17,
  guestBodyFontSize: 14,
  guestRadius: 16,
  iconSize: 24,
} as const;
