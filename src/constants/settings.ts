import { SIGN_IN_PROVIDERS } from '@/constants/auth';
import { Colors, Layout } from '@/constants/theme';
import type { AppSettings, SettingKey, ToggleSettingKey, VideoQuality } from '@/types/settings';

/** First run, and any value missing or unknown in storage or on the profile (6.2-A). */
export const SETTINGS_DEFAULTS: AppSettings = {
  autoplayNext: true,
  videoQuality: 'auto',
  dataSaver: false,
  notifyNewEpisodes: true,
  notifyRewards: true,
};

/** Picker order, best first after Auto (6.2-D). */
export const VIDEO_QUALITIES: readonly { id: VideoQuality; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
  { id: '480p', label: '480p' },
];

/** Data saver's ceiling on mobile data (6.2-E). */
export const DATA_SAVER_CAP: VideoQuality = '480p';

/** `profiles` columns, one per setting (6.2-A; migration 20261029000000). */
export const SETTINGS_COLUMNS: Record<SettingKey, string> = {
  autoplayNext: 'autoplay_next',
  videoQuality: 'video_quality',
  dataSaver: 'data_saver',
  notifyNewEpisodes: 'notify_new_episodes',
  notifyRewards: 'notify_rewards',
};

/** Shown when `expo-constants` has no version (never expected). */
export const FALLBACK_APP_VERSION = '1.0.0';

export const TOGGLE_LABELS: Record<ToggleSettingKey, string> = {
  autoplayNext: 'Autoplay next episode',
  dataSaver: 'Data saver',
  notifyNewEpisodes: 'New episodes',
  notifyRewards: 'Rewards reminders',
};

export const SETTINGS_COPY = {
  title: 'Settings',
  back: 'Go back',
  home: 'Home',
  profile: 'Profile',
  sections: {
    playback: 'Playback',
    notifications: 'Notifications',
    language: 'Language',
    about: 'About',
    account: 'Account',
  },
  videoQuality: 'Video quality',
  appLanguage: 'App language',
  appLanguageValue: 'English',
  appLanguageSoon: 'More app languages are coming soon',
  contentLanguages: 'Content languages',
  legal: 'Terms · Privacy · Refund policy',
  legalLabel: 'Terms, Privacy and Refund policy',
  logOut: 'Log out',
  signIn: 'Sign in',
  deleteAccount: 'Delete account',
  version: (version: string) => `Version ${version}`,
  /** "Auto · 480p on mobile data" (6.2-E). */
  capped: (label: string) => `${label} · 480p on mobile data`,
  /** One announcement per change (fixed rule). */
  toggled: (label: string, on: boolean) => `${label} ${on ? 'on' : 'off'}`,
  qualityChanged: (label: string) => `Video quality: ${label}`,
  saveFailed: (label: string) => `Couldn’t save ${label}. Please try again.`,
  // Video quality picker.
  qualityTitle: 'Video quality',
  qualityNote: 'Data saver keeps videos at 480p on mobile data.',
  // Log out dialog (6.2-J).
  logOutTitle: 'Log out?',
  logOutBody: `You can sign in again with ${SIGN_IN_PROVIDERS} at any time. Your list, likes and history are removed from this device. Sign in again to get back what is saved to your account.`,
  cancel: 'Cancel',
  loggingOut: 'Logging out…',
  logOutFailed: 'We couldn’t log you out. Please try again.',
} as const;

export const LEGAL_LINKS_COPY = {
  title: 'Terms · Privacy · Refund policy',
  terms: 'Terms',
  privacy: 'Privacy Policy',
  refundPolicy: 'Refund policy',
} as const;

export const SETTINGS_LAYOUT = {
  headerHeight: 56,
  titleFontSize: 18,
  wideTitleFontSize: 32,
  /** As Profile rows (6.1): 52 tall, 16 px label, 15 px value. */
  rowMinHeight: 52,
  rowFontSize: 16,
  rowValueFontSize: 15,
  chevronSize: 16,
  sectionFontSize: 12,
  sectionLetterSpacing: 1.2,
  sectionPaddingTop: 20,
  sectionPaddingBottom: 6,
  /** The drawn box of a toggle row (wireframe checkboxes, 6.2-B). */
  checkboxSize: 22,
  checkboxRadius: 3,
  checkboxBorder: 1.5,
  versionFontSize: 13,
  minTouchTarget: Layout.minTouchTarget,
  /** Desktop: as History / Profile (5.2-K, 6.1-H). */
  wideMaxWidth: 720,
  widePaddingHorizontal: 12,
  optionMinHeight: 48,
} as const;

/** Red for Delete account, readable on the dark layers (7 : 1 or more). */
export const SETTINGS_COLORS = {
  danger: Colors.dark.danger,
} as const;
