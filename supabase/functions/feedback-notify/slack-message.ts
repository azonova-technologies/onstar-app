/**
 * Feedback → Slack (6.4 N4): the pure part of the `feedback-notify` Edge Function. No Deno or app
 * imports, so Jest can test it (src/features/feedback/feedback-notify.test.ts).
 */

/** Topic labels. Same keys as FEEDBACK_CATEGORIES in src/constants/feedback.ts and the table's check. */
const CATEGORY_LABELS: Record<string, string> = {
  bug: 'Bug',
  playback: 'Playback',
  content: 'Content',
  suggestion: 'Suggestion',
  other: 'Other',
};

/** The message is cut here in Slack; the full text stays in the table. */
export const SLACK_MESSAGE_MAX = 500;

/** One `public.feedback` row as the Database Webhook sends it. */
export type FeedbackRecord = {
  id?: unknown;
  category?: unknown;
  message?: unknown;
  contact_ok?: unknown;
  contact_email?: unknown;
  app_version?: unknown;
  platform?: unknown;
  os_version?: unknown;
  app_language?: unknown;
};

/** Supabase Database Webhook body: `{ type, table, schema, record, old_record }`. */
export type WebhookPayload = {
  type?: unknown;
  table?: unknown;
  schema?: unknown;
  record?: FeedbackRecord | null;
};

export type SlackMessage = {
  text: string;
  blocks: ({ type: 'section'; text: { type: 'mrkdwn'; text: string } } | {
    type: 'context';
    elements: { type: 'mrkdwn'; text: string }[];
  })[];
};

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Slack reads `&`, `<` and `>` as markup (links, @channel). User text is escaped so it can't ping
 * anyone or add links.
 */
export function escapeSlack(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Cut at `max` characters (code points, so an emoji is never split), with "…" when cut. */
export function clip(value: string, max: number): string {
  const characters = Array.from(value);
  return characters.length > max ? `${characters.slice(0, max).join('').trimEnd()}…` : value;
}

/**
 * The shared secret the webhook sends in `x-webhook-secret` (6.4 N3). Compared in constant time;
 * an empty configured secret refuses everything.
 */
export function isAuthorised(received: string | null | undefined, expected: string): boolean {
  if (!expected || typeof received !== 'string' || received.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= received.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * The Slack message for a new feedback row, or null when the payload isn't an INSERT into
 * `public.feedback`. Shows the topic, the message (cut at 500), app / device details and the row id;
 * the reply address only when the user allowed it. Never the user id.
 */
export function buildSlackMessage(payload: WebhookPayload | null | undefined): SlackMessage | null {
  if (!payload || payload.type !== 'INSERT' || payload.table !== 'feedback' || payload.schema !== 'public') return null;
  const record = payload.record;
  if (!record) return null;

  const category = text(record.category);
  const topic = CATEGORY_LABELS[category] ?? (category || 'Unknown');
  const message = clip(text(record.message), SLACK_MESSAGE_MAX);
  const quoted = escapeSlack(message)
    .split('\n')
    .map((line) => `>${line}`)
    .join('\n');

  const device = [
    `OnStar TV ${text(record.app_version) || '?'}`,
    [text(record.platform), text(record.os_version)].filter(Boolean).join(' ') || 'unknown device',
    text(record.app_language),
  ]
    .filter(Boolean)
    .map(escapeSlack)
    .join(' · ');
  const email = text(record.contact_email);
  const reply = record.contact_ok === true && email ? `Reply to: ${escapeSlack(email)}` : 'No reply wanted';
  const id = escapeSlack(text(record.id));

  return {
    text: `New feedback: ${topic}`,
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*New feedback · ${escapeSlack(topic)}*\n${quoted}` } },
      {
        type: 'context',
        elements: [
          { type: 'mrkdwn', text: `${device} · ${reply}` },
          { type: 'mrkdwn', text: `Row id: \`${id}\`` },
        ],
      },
    ],
  };
}
