// Feature 6.4 Feedback: posts each new `public.feedback` row to Slack.
//
// Called by a Database Webhook (Dashboard → Database → Webhooks, report §8) on INSERT into
// public.feedback, with the header `x-webhook-secret`. Deploy with `--no-verify-jwt`: the webhook
// sends no user token, so the shared secret is the check (6.4 N3).
//
// Secrets (`npx supabase secrets set …`):
//   FEEDBACK_WEBHOOK_SECRET     the same random value as the webhook's header
//   SLACK_FEEDBACK_WEBHOOK_URL  a Slack incoming-webhook URL for the team channel
//
// A failure here never loses feedback: the row is already stored (6.4 N5). It is only logged.
//
// Runs on Deno (Supabase Edge Runtime); left out of the app's tsconfig.

import { buildSlackMessage, isAuthorised, type WebhookPayload } from './slack-message.ts';

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('FEEDBACK_WEBHOOK_SECRET') ?? '';
  if (!isAuthorised(request.headers.get('x-webhook-secret'), secret)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const slackUrl = Deno.env.get('SLACK_FEEDBACK_WEBHOOK_URL');
  if (!slackUrl) {
    console.error('feedback-notify: SLACK_FEEDBACK_WEBHOOK_URL is not set');
    return new Response('Not configured', { status: 500 });
  }

  let payload: WebhookPayload;
  try {
    payload = (await request.json()) as WebhookPayload;
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const message = buildSlackMessage(payload);
  // Not an INSERT into public.feedback: nothing to send.
  if (!message) return new Response('Ignored', { status: 200 });

  try {
    const response = await fetch(slackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
    if (!response.ok) {
      console.error('feedback-notify: Slack answered', response.status, await response.text());
      return new Response('Slack failed', { status: 502 });
    }
  } catch (error) {
    console.error('feedback-notify: Slack unreachable', error);
    return new Response('Slack unreachable', { status: 502 });
  }

  return new Response('Sent', { status: 200 });
});
