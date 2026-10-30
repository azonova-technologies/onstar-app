import type { Session } from '@supabase/supabase-js';

import { EMAIL_MAX_LENGTH, EMAIL_PATTERN } from '@/constants/edit-profile';
import {
  DUPLICATE_KEY_CODE,
  FEEDBACK_APP_LANGUAGE,
  FEEDBACK_COPY,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  FEEDBACK_RATE_LIMIT_CODE,
  FEEDBACK_RATE_LIMIT_MESSAGE,
  FEEDBACK_SHORT_TEXT_MAX,
} from '@/constants/feedback';
import { characterCount } from '@/features/edit-profile/edit-profile';
import type { ProfileDetails } from '@/types/edit-profile';
import type {
  FeedbackDevice,
  FeedbackDraft,
  FeedbackErrors,
  FeedbackInsert,
  FeedbackSendFailure,
} from '@/types/feedback';

export const EMPTY_FEEDBACK: FeedbackDraft = { category: null, message: '', contactOk: true };

export function normalizeMessage(raw: string): string {
  return raw.trim();
}

/** The live counter (6.4-E, Q3): the trimmed text, counted as the database does. */
export function messageLength(raw: string): number {
  return characterCount(normalizeMessage(raw));
}

export function messageError(raw: string): string | null {
  const length = messageLength(raw);
  if (length < FEEDBACK_MESSAGE_MIN) return FEEDBACK_COPY.messageTooShort;
  if (length > FEEDBACK_MESSAGE_MAX) return FEEDBACK_COPY.messageTooLong;
  return null;
}

export function feedbackErrors(draft: FeedbackDraft): FeedbackErrors {
  return {
    category: draft.category ? null : FEEDBACK_COPY.topicRequired,
    message: messageError(draft.message),
  };
}

export function isValid(draft: FeedbackDraft): boolean {
  const errors = feedbackErrors(draft);
  return errors.category === null && errors.message === null;
}

/** Leaving asks first only when a topic is picked or text (not just spaces) is typed (6.4-M, Q11). */
export function isDirty(draft: FeedbackDraft): boolean {
  return draft.category !== null || normalizeMessage(draft.message) !== '';
}

function usableEmail(raw: string | null | undefined): string | null {
  const email = raw?.trim().toLowerCase() ?? '';
  if (!email || email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

/**
 * The address the checkbox offers (6.4-F, Q4): the receipts email when one is saved, else the Google
 * sign-in email (also when the receipts email was cleared on purpose, or the profile can't be read).
 * None for guests or without a session.
 */
export function contactEmailFor(session: Session | null, details: ProfileDetails | undefined): string | null {
  if (!session || session.user.is_anonymous) return null;
  return usableEmail(details?.contactEmail) ?? usableEmail(session.user.email);
}

function short(value: string): string {
  return Array.from(value).slice(0, FEEDBACK_SHORT_TEXT_MAX).join('');
}

/**
 * The OS version (6.4 Q8): iOS `Platform.Version` ("17.4"), Android's release ("14", or the API level
 * when it's missing), nothing on the web (not the user agent).
 */
export function osVersionFor(os: string, version: unknown, androidRelease: unknown): string {
  if (os === 'android') {
    if (typeof androidRelease === 'string' && androidRelease) return androidRelease;
    return version === undefined || version === null ? '' : String(version);
  }
  if (os === 'ios') return version === undefined || version === null ? '' : String(version);
  return '';
}

/** What is attached to every message (6.4-G). */
export function deviceFor(input: {
  os: string;
  version: unknown;
  androidRelease: unknown;
  appVersion: string;
}): FeedbackDevice {
  return {
    appVersion: short(input.appVersion),
    platform: short(input.os),
    osVersion: short(osVersionFor(input.os, input.version, input.androidRelease)),
    appLanguage: FEEDBACK_APP_LANGUAGE,
  };
}

/** The row to insert. The email is stored only when the box is ticked and an address exists (6.4 Q4). */
export function feedbackRow(input: {
  id: string;
  draft: FeedbackDraft;
  contactEmail: string | null;
  device: FeedbackDevice;
}): FeedbackInsert {
  const { id, draft, contactEmail, device } = input;
  if (!draft.category) throw new Error('A topic is required.');
  const contactOk = draft.contactOk && contactEmail !== null;
  return {
    id,
    category: draft.category,
    message: normalizeMessage(draft.message),
    contact_ok: contactOk,
    contact_email: contactOk && contactEmail ? contactEmail : '',
    app_version: device.appVersion,
    platform: device.platform,
    os_version: device.osVersion,
    app_language: device.appLanguage,
  };
}

type RandomSource = {
  randomUUID?: () => string;
  getRandomValues?: (array: Uint8Array) => Uint8Array;
};

/**
 * A version-4 UUID for the row (6.4-I, Q7), without a new package: `crypto.randomUUID()` where it
 * exists, else random bytes from `getRandomValues`, else `Math.random`. The id isn't a secret (users
 * can't read rows), it only has to be unique.
 */
export function newFeedbackId(source: RandomSource | undefined = globalThis.crypto as RandomSource | undefined): string {
  if (typeof source?.randomUUID === 'function') return source.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof source?.getRandomValues === 'function') source.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Offline per `expo-network` (6.4-L). On the web it reports `UNKNOWN` when online and `NONE` when
 * offline, and `isConnected` can be false either way, so `UNKNOWN` never counts as offline.
 */
export function isOfflineState(state: { type?: string; isConnected?: boolean | null } | null | undefined): boolean {
  if (!state) return false;
  if (state.type === 'NONE') return true;
  return state.isConnected === false && state.type !== undefined && state.type !== 'UNKNOWN';
}

type ErrorLike ={ code?: unknown; message?: unknown } | null | undefined;

/** The daily limit trigger refused it (6.4-J). */
export function isRateLimited(error: ErrorLike): boolean {
  if (!error) return false;
  return (
    error.code === FEEDBACK_RATE_LIMIT_CODE ||
    (typeof error.message === 'string' && error.message.includes(FEEDBACK_RATE_LIMIT_MESSAGE))
  );
}

/** The same id is already stored: an earlier try arrived (6.4 Q6). */
export function isDuplicate(error: ErrorLike): boolean {
  return Boolean(error) && error?.code === DUPLICATE_KEY_CODE;
}

export function sendFailureFor(error: ErrorLike, offline: boolean): FeedbackSendFailure {
  if (isRateLimited(error)) return 'rateLimited';
  if (offline) return 'offline';
  return 'failed';
}

export function sendFailureMessage(failure: FeedbackSendFailure): string {
  if (failure === 'offline') return FEEDBACK_COPY.offline;
  if (failure === 'rateLimited') return FEEDBACK_COPY.rateLimited;
  return FEEDBACK_COPY.sendFailed;
}
