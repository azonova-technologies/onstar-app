import {
  buildSlackMessage,
  clip,
  escapeSlack,
  isAuthorised,
  SLACK_MESSAGE_MAX,
  type WebhookPayload,
} from '../../../supabase/functions/feedback-notify/slack-message';
import { FEEDBACK_CATEGORIES } from '@/constants/feedback';

/** The Database Webhook's body for one new row (6.4 N2). */
function insert(record: Record<string, unknown>): WebhookPayload {
  return {
    type: 'INSERT',
    table: 'feedback',
    schema: 'public',
    record: {
      id: 'row-1',
      category: 'playback',
      message: 'The video stops at 2:10.',
      contact_ok: true,
      contact_email: 'priya@gmail.com',
      app_version: '1.0.0',
      platform: 'android',
      os_version: '14',
      app_language: 'en',
      ...record,
    },
  };
}

const allText = (payload: WebhookPayload) => JSON.stringify(buildSlackMessage(payload));

describe('feedback-notify Edge Function: Slack message (6.4 N3–N5)', () => {
  it('topic, quoted message, app / device, reply address and row id', () => {
    const message = buildSlackMessage(insert({}));
    expect(message?.text).toBe('New feedback: Playback');
    expect(message?.blocks[0]).toEqual({
      type: 'section',
      text: { type: 'mrkdwn', text: '*New feedback · Playback*\n>The video stops at 2:10.' },
    });
    expect(message?.blocks[1]).toEqual({
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: 'OnStar TV 1.0.0 · android 14 · en · Reply to: priya@gmail.com' },
        { type: 'mrkdwn', text: 'Row id: `row-1`' },
      ],
    });
  });

  it('every app topic has a Slack label', () => {
    for (const option of FEEDBACK_CATEGORIES) {
      expect(buildSlackMessage(insert({ category: option.id }))?.text).toBe(`New feedback: ${option.label}`);
    }
  });

  it('no email when the user didn’t allow a reply', () => {
    const text = allText(insert({ contact_ok: false, contact_email: '' }));
    expect(text).toContain('No reply wanted');
    expect(allText(insert({ contact_ok: false, contact_email: 'leak@x.io' }))).not.toContain('leak@x.io');
  });

  it('never the user id', () => {
    expect(allText(insert({ user_id: 'secret-user-id' }))).not.toContain('secret-user-id');
  });

  it('each line quoted; cut at 500 characters', () => {
    expect(buildSlackMessage(insert({ message: 'one\ntwo' }))?.blocks[0]).toMatchObject({ text: { text: '*New feedback · Playback*\n>one\n>two' } });
    const long = buildSlackMessage(insert({ message: 'x'.repeat(900) }));
    expect(JSON.stringify(long)).toContain(`${'x'.repeat(SLACK_MESSAGE_MAX)}…`);
    expect(JSON.stringify(long)).not.toContain('x'.repeat(SLACK_MESSAGE_MAX + 1));
    expect(clip('👍'.repeat(3), 2)).toBe('👍👍…');
    expect(clip('short', 10)).toBe('short');
  });

  it('user text can’t ping or link: & < > escaped', () => {
    expect(escapeSlack('<!channel> & <https://x.io|y>')).toBe('&lt;!channel&gt; &amp; &lt;https://x.io|y&gt;');
    expect(allText(insert({ message: 'hey <!channel> look' }))).not.toContain('<!channel>');
  });

  it('ignores anything but an INSERT into public.feedback', () => {
    expect(buildSlackMessage({ ...insert({}), type: 'UPDATE' })).toBeNull();
    expect(buildSlackMessage({ ...insert({}), table: 'profiles' })).toBeNull();
    expect(buildSlackMessage({ ...insert({}), schema: 'auth' })).toBeNull();
    expect(buildSlackMessage({ type: 'INSERT', table: 'feedback', schema: 'public', record: null })).toBeNull();
    expect(buildSlackMessage(null)).toBeNull();
  });

  it('missing fields don’t crash', () => {
    const message = buildSlackMessage({ type: 'INSERT', table: 'feedback', schema: 'public', record: {} });
    expect(message?.text).toBe('New feedback: Unknown');
    expect(JSON.stringify(message)).toContain('OnStar TV ? · unknown device · No reply wanted');
  });

  it('the shared secret header (6.4 N3)', () => {
    expect(isAuthorised('s3cret-value', 's3cret-value')).toBe(true);
    expect(isAuthorised('s3cret-valuX', 's3cret-value')).toBe(false);
    expect(isAuthorised('short', 's3cret-value')).toBe(false);
    expect(isAuthorised(null, 's3cret-value')).toBe(false);
    // Not configured: everything refused.
    expect(isAuthorised('', '')).toBe(false);
    expect(isAuthorised('anything', '')).toBe(false);
  });
});
