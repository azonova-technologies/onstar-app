import { Layout } from '@/constants/theme';

/** Feedback (6.4): topics, limits, database names, copy and layout. */
import { SIGN_IN_PROVIDERS } from '@/constants/auth';
import type { FeedbackCategoryOption } from '@/types/feedback';

/** Migration 20261031000000_feedback.sql. */
export const FEEDBACK_TABLE = 'feedback';

/**
 * Wireframe order (6.4-C). The keys must match the table's `feedback_category_check` and the Slack
 * labels in supabase/functions/feedback-notify/slack-message.ts.
 */
export const FEEDBACK_CATEGORIES: readonly FeedbackCategoryOption[] = [
  { id: 'bug', label: 'Bug' },
  { id: 'playback', label: 'Playback' },
  { id: 'content', label: 'Content' },
  { id: 'suggestion', label: 'Suggestion' },
  { id: 'other', label: 'Other' },
];

/** Trimmed message length in characters (6.4-E; counted as `char_length`, 6.4 Q2). */
export const FEEDBACK_MESSAGE_MIN = 10;
export const FEEDBACK_MESSAGE_MAX = 1000;
/**
 * The field's own cap, in UTF-16 units (what `maxLength` counts): room to go well past 1000, so the
 * "too long" message shows instead of a silent stop (6.4 Q3), even for 1000 emoji; it only stops huge pastes.
 */
export const FEEDBACK_MESSAGE_INPUT_MAX = FEEDBACK_MESSAGE_MAX * 4;
/** Device columns are short text (6.4-J). */
export const FEEDBACK_SHORT_TEXT_MAX = 64;

/** The app's only interface language for now (Settings' "English", 6.2-G). */
export const FEEDBACK_APP_LANGUAGE = 'en';

/** The daily limit trigger's error (6.4-J): SQLSTATE PT429 (HTTP 429 from PostgREST) and its message. */
export const FEEDBACK_RATE_LIMIT_CODE = 'PT429';
export const FEEDBACK_RATE_LIMIT_MESSAGE = 'feedback_rate_limited';
/** Postgres unique violation: a retry of a message that already arrived counts as sent (6.4 Q6). */
export const DUPLICATE_KEY_CODE = '23505';

export const FEEDBACK_COPY = {
  title: 'Feedback',
  back: 'Go back',
  home: 'Home',
  profile: 'Profile',
  topic: 'Topic',
  message: 'Message',
  messagePlaceholder: 'Tell us what happened or what you’d like to see.',
  counter: (count: number) => `${count} / ${FEEDBACK_MESSAGE_MAX}`,
  counterLabel: (count: number) => `${count} of ${FEEDBACK_MESSAGE_MAX} characters`,
  contact: 'You can email me about this',
  contactLabel: (email: string) => `You can email me about this, ${email}`,
  helper: 'We’ll include your app version and device type.',
  send: 'Give Feedback',
  sending: 'Sending…',
  topicRequired: 'Choose a topic.',
  messageTooShort: `Tell us a bit more (at least ${FEEDBACK_MESSAGE_MIN} characters).`,
  messageTooLong: `Use ${FEEDBACK_MESSAGE_MAX} characters or fewer.`,
  sendFailed: 'Couldn’t send your feedback. Please try again.',
  offline: 'You’re offline. Connect and try again.',
  rateLimited: 'You’ve sent a lot of feedback today. Try again tomorrow.',
  thanks: 'Thanks for your feedback',
  discardTitle: 'Discard feedback?',
  discardBody: 'Your feedback won’t be sent.',
  discard: 'Discard',
  keepEditing: 'Keep editing',
  guestTitle: 'Sign in to send feedback',
  guestBody: `Guests can’t send feedback. Sign in with ${SIGN_IN_PROVIDERS} to send it.`,
} as const;

export const FEEDBACK_LAYOUT = {
  headerHeight: 56,
  titleFontSize: 18,
  wideTitleFontSize: 32,
  /** Desktop form column (6.4-O, as 6.3-O). */
  /** Desktop: fills most of Profile's panel (was 480 on the full page). */
  wideMaxWidth: 720,
  minTouchTarget: Layout.minTouchTarget,
  labelFontSize: 14,
  inputFontSize: 16,
  inputLineHeight: 22,
  /** About six lines of text plus padding. */
  messageMinHeight: 6 * 22 + 2 * 12,
  inputRadius: 10,
  borderWidth: 1.5,
  helpFontSize: 13,
  checkboxSize: 22,
  checkboxRadius: 4,
} as const;
