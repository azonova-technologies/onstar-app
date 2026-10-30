import type { Session } from '@supabase/supabase-js';

import { FEEDBACK_CATEGORIES, FEEDBACK_COPY } from '@/constants/feedback';
import {
  EMPTY_FEEDBACK,
  contactEmailFor,
  deviceFor,
  feedbackErrors,
  feedbackRow,
  isDirty,
  isDuplicate,
  isOfflineState,
  isRateLimited,
  isValid,
  messageError,
  messageLength,
  newFeedbackId,
  osVersionFor,
  sendFailureFor,
  sendFailureMessage,
} from '@/features/feedback/feedback';
import type { FeedbackDraft } from '@/types/feedback';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const google = (email: string | undefined) =>
  ({ user: { id: 'u1', is_anonymous: false, email, user_metadata: {} } }) as unknown as Session;
const guest = { user: { id: 'g1', is_anonymous: true } } as unknown as Session;
const draft = (change: Partial<FeedbackDraft>): FeedbackDraft => ({ ...EMPTY_FEEDBACK, ...change });
const device = { appVersion: '1.0.0', platform: 'android', osVersion: '14', appLanguage: 'en' };

describe('Feedback rules (6.4)', () => {
  it('topics in wireframe order, stored as lowercase keys (6.4-C)', () => {
    expect(FEEDBACK_CATEGORIES.map((option) => option.label)).toEqual(['Bug', 'Playback', 'Content', 'Suggestion', 'Other']);
    expect(FEEDBACK_CATEGORIES.map((option) => option.id)).toEqual(['bug', 'playback', 'content', 'suggestion', 'other']);
  });

  it('starts empty with the checkbox on (6.4-F)', () => {
    expect(EMPTY_FEEDBACK).toEqual({ category: null, message: '', contactOk: true });
  });

  describe('message (6.4-E)', () => {
    it('counts the trimmed text', () => {
      expect(messageLength('   hello   ')).toBe(5);
      expect(messageLength('\n\nhi\n')).toBe(2);
    });

    it('counts as Postgres char_length: 👍 is one, कि is two (6.4 Q2)', () => {
      expect(messageLength('👍')).toBe(1);
      expect(messageLength('कि')).toBe(2);
      expect(messageLength('👨‍👩‍👧')).toBe(5);
    });

    it.each([
      ['', FEEDBACK_COPY.messageTooShort],
      ['         ', FEEDBACK_COPY.messageTooShort],
      ['123456789', FEEDBACK_COPY.messageTooShort],
      ['  123456789  ', FEEDBACK_COPY.messageTooShort],
      ['1234567890', null],
      ['x'.repeat(1000), null],
      [`  ${'x'.repeat(1000)}  `, null],
      ['x'.repeat(1001), FEEDBACK_COPY.messageTooLong],
      ['👍'.repeat(1000), null],
      ['👍'.repeat(1001), FEEDBACK_COPY.messageTooLong],
      ['नमस्ते दोस्तों', null],
    ])('%j → %s', (message, error) => {
      expect(messageError(message)).toBe(error);
    });

    it('copy', () => {
      expect(FEEDBACK_COPY.messageTooShort).toBe('Tell us a bit more (at least 10 characters).');
      expect(FEEDBACK_COPY.messageTooLong).toBe('Use 1000 characters or fewer.');
      expect(FEEDBACK_COPY.topicRequired).toBe('Choose a topic.');
      expect(FEEDBACK_COPY.counter(42)).toBe('42 / 1000');
    });
  });

  it('errors and validity need a topic and a valid message', () => {
    expect(feedbackErrors(EMPTY_FEEDBACK)).toEqual({ category: 'Choose a topic.', message: FEEDBACK_COPY.messageTooShort });
    expect(isValid(draft({ message: 'Playback stutters' }))).toBe(false);
    expect(isValid(draft({ category: 'bug', message: 'short' }))).toBe(false);
    expect(isValid(draft({ category: 'bug', message: 'Playback stutters' }))).toBe(true);
  });

  it('dirty: a topic or non-space text; spaces or the checkbox alone are not (6.4 Q11)', () => {
    expect(isDirty(EMPTY_FEEDBACK)).toBe(false);
    expect(isDirty(draft({ message: '   \n ' }))).toBe(false);
    expect(isDirty(draft({ contactOk: false }))).toBe(false);
    expect(isDirty(draft({ message: 'a' }))).toBe(true);
    expect(isDirty(draft({ category: 'other' }))).toBe(true);
  });

  describe('contact email (6.4-F, Q4)', () => {
    it('the receipts email when saved, lowercased', () => {
      expect(contactEmailFor(google('priya@gmail.com'), { displayName: null, contactEmail: ' Bills@Example.com ', avatarUrl: null })).toBe(
        'bills@example.com',
      );
    });

    it('the Google email when none is saved, cleared on purpose, or the row is unreadable', () => {
      const session = google('Priya@Gmail.com');
      expect(contactEmailFor(session, { displayName: null, contactEmail: null, avatarUrl: null })).toBe('priya@gmail.com');
      expect(contactEmailFor(session, { displayName: null, contactEmail: '', avatarUrl: null })).toBe('priya@gmail.com');
      expect(contactEmailFor(session, undefined)).toBe('priya@gmail.com');
    });

    it('none for guests, no session, or no usable address', () => {
      expect(contactEmailFor(guest, undefined)).toBeNull();
      expect(contactEmailFor(null, undefined)).toBeNull();
      expect(contactEmailFor(google(undefined), undefined)).toBeNull();
      expect(contactEmailFor(google('not-an-email'), undefined)).toBeNull();
    });
  });

  describe('device details (6.4-G, Q8)', () => {
    it.each([
      ['ios', '17.4', undefined, '17.4'],
      ['android', 34, '14', '14'],
      ['android', 34, undefined, '34'],
      ['web', undefined, undefined, ''],
      ['web', '5.0 (Windows NT 10.0)', undefined, ''],
    ])('%s %j / release %j → %j', (os, version, release, expected) => {
      expect(osVersionFor(os, version, release)).toBe(expected);
    });

    it('app version, platform and "en"; long values cut to 64', () => {
      expect(deviceFor({ os: 'ios', version: '17.4', androidRelease: undefined, appVersion: '1.0.0' })).toEqual({
        appVersion: '1.0.0',
        platform: 'ios',
        osVersion: '17.4',
        appLanguage: 'en',
      });
      expect(deviceFor({ os: 'web', version: undefined, androidRelease: undefined, appVersion: 'v'.repeat(80) }).appVersion).toHaveLength(64);
    });
  });

  describe('row (6.4-F, I)', () => {
    it('trimmed message, the email snapshot when ticked', () => {
      expect(
        feedbackRow({ id: 'id-1', draft: draft({ category: 'playback', message: '  Video stops at 2:10  ' }), contactEmail: 'p@x.io', device }),
      ).toEqual({
        id: 'id-1',
        category: 'playback',
        message: 'Video stops at 2:10',
        contact_ok: true,
        contact_email: 'p@x.io',
        app_version: '1.0.0',
        platform: 'android',
        os_version: '14',
        app_language: 'en',
      });
    });

    it("unticked, or no address: contact_ok false and '' (6.4 Q4)", () => {
      const unticked = feedbackRow({ id: 'a', draft: draft({ category: 'bug', message: 'x'.repeat(10), contactOk: false }), contactEmail: 'p@x.io', device });
      expect([unticked.contact_ok, unticked.contact_email]).toEqual([false, '']);
      const none = feedbackRow({ id: 'b', draft: draft({ category: 'bug', message: 'x'.repeat(10) }), contactEmail: null, device });
      expect([none.contact_ok, none.contact_email]).toEqual([false, '']);
    });

    it('needs a topic', () => {
      expect(() => feedbackRow({ id: 'c', draft: draft({ message: 'x'.repeat(10) }), contactEmail: null, device })).toThrow();
    });
  });

  describe('id (6.4 Q7)', () => {
    it('crypto.randomUUID when there is one', () => {
      expect(newFeedbackId({ randomUUID: () => 'from-crypto' })).toBe('from-crypto');
    });

    it('a v4 UUID from getRandomValues, or Math.random, otherwise', () => {
      const getRandomValues = jest.fn((bytes: Uint8Array) => bytes.fill(0xff));
      expect(newFeedbackId({ getRandomValues })).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
      expect(newFeedbackId({})).toMatch(UUID);
      expect(newFeedbackId(undefined)).toMatch(/^[0-9a-f-]{36}$/);
      const ids = new Set(Array.from({ length: 200 }, () => newFeedbackId({})));
      expect(ids.size).toBe(200);
    });
  });

  describe('send errors (6.4-J, L, Q6, Q9)', () => {
    it('rate limit by code or message', () => {
      expect(isRateLimited({ code: 'PT429', message: 'x' })).toBe(true);
      expect(isRateLimited({ code: 'P0001', message: 'feedback_rate_limited' })).toBe(true);
      expect(isRateLimited({ code: '42501', message: 'new row violates row-level security policy' })).toBe(false);
      expect(isRateLimited(null)).toBe(false);
    });

    it('a duplicate id means it already arrived', () => {
      expect(isDuplicate({ code: '23505' })).toBe(true);
      expect(isDuplicate({ code: '23514' })).toBe(false);
      expect(isDuplicate(null)).toBe(false);
    });

    it('which message shows', () => {
      expect(sendFailureFor({ code: 'PT429' }, true)).toBe('rateLimited');
      expect(sendFailureFor({ message: 'Failed to fetch' }, true)).toBe('offline');
      expect(sendFailureFor({ code: '500' }, false)).toBe('failed');
      expect(sendFailureMessage('offline')).toBe('You’re offline. Connect and try again.');
      expect(sendFailureMessage('rateLimited')).toBe('You’ve sent a lot of feedback today. Try again tomorrow.');
      expect(sendFailureMessage('failed')).toBe('Couldn’t send your feedback. Please try again.');
    });

    it('offline per expo-network: NONE, or not connected on a known type; web UNKNOWN never counts', () => {
      expect(isOfflineState({ type: 'NONE', isConnected: false })).toBe(true);
      expect(isOfflineState({ type: 'WIFI', isConnected: false })).toBe(true);
      expect(isOfflineState({ type: 'UNKNOWN', isConnected: false })).toBe(false);
      expect(isOfflineState({ type: 'CELLULAR', isConnected: true })).toBe(false);
      expect(isOfflineState({})).toBe(false);
      expect(isOfflineState(null)).toBe(false);
    });
  });
});
