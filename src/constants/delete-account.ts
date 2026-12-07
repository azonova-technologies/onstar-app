import { SIGN_IN_PROVIDERS } from '@/constants/auth';
import { Colors, Layout } from '@/constants/theme';

/** Feature 6.5 Delete account: copy, the confirm word, colours and layout. */

/** The Edge Function in supabase/functions/delete-account (6.5-I). */
export const DELETE_ACCOUNT_FUNCTION = 'delete-account';

/** Typed exactly, in capitals; spaces around it are ignored (6.5-C). */
export const DELETE_CONFIRM_WORD = 'DELETE';
/** Only stops huge pastes; the match rule is the real check. */
export const DELETE_CONFIRM_INPUT_MAX = 32;

export const DELETE_ACCOUNT_COPY = {
  /** Phone header and the breadcrumb's last crumb. */
  screenTitle: 'Delete account',
  title: 'Delete your account?',
  removesIntro: 'This permanently removes:',
  removes: [
    'Your coins and bonus coins',
    'Unlocked episodes and VIP access',
    'Watch history and My List',
    // Not in the wireframe (6.5-B).
    'Your profile, photo and preferences',
  ],
  vipNote: 'Have an active VIP plan? Cancel it in your app store account first, or it keeps renewing.',
  confirmLabel: 'Type DELETE to confirm',
  confirmPlaceholder: 'DELETE',
  confirmError: 'Type DELETE to confirm.',
  delete: 'Delete my account',
  deleting: 'Deleting…',
  cancel: 'Cancel',
  back: 'Go back',
  profile: 'Profile',
  settings: 'Settings',
  guestTitle: 'Sign in to delete your account',
  guestBody: `Sign in with the ${SIGN_IN_PROVIDERS} account you want to delete.`,
  offline: "You're offline. Connect and try again.",
  expired: 'Your session has expired. Sign in again to delete your account.',
  failed: "Couldn't delete your account. Please try again.",
  signInAgain: 'Sign in',
  /** Shown and announced on Sign in afterwards (6.5-L). */
  deleted: 'Your account has been deleted.',
  // Apple's guidance when its access couldn't be revoked for the viewer (TN3194).
  deletedAppleRemains:
    'Your account has been deleted. To also remove Apple access, follow support.apple.com/en-us/102571.',
  appleCancelled: 'Your account was not deleted. Confirm with Apple to delete it.',
} as const;

/**
 * The button is the same in both themes: white on 6.2's light red is 5.6 : 1, and the red against
 * the black page is 3.8 : 1 (white on the dark red #FF6369 would be only 2.9 : 1; 6.5-E, Q1).
 * The icon and its circle use the theme's error red (useErrorColor).
 */
export const DELETE_ACCOUNT_COLORS = {
  buttonFill: Colors.dark.dangerFill,
  buttonText: Colors.dark.onVideo,
} as const;

export const DELETE_ACCOUNT_LAYOUT = {
  headerHeight: 56,
  phoneHeaderFontSize: 18,
  titleFontSize: 24,
  wideTitleFontSize: 32,
  /** Desktop column (6.5-M, as 6.4-O). */
  wideMaxWidth: 480,
  minTouchTarget: Layout.minTouchTarget,
  iconCircle: 72,
  iconBorder: 2,
  bodyFontSize: 16,
  bodyLineHeight: 22,
  labelFontSize: 14,
  inputHeight: 48,
  inputRadius: 10,
  borderWidth: 1.5,
  noteRadius: 10,
  helpFontSize: 13,
} as const;

/** Before DELETE is typed (as 6.4-P). */
export const DELETE_DIMMED_OPACITY = 0.4;
