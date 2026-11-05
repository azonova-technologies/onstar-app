// Pure rules for the Cloudflare Stream webhook. No Deno or network access here so the admin's
// Vitest suite can test them (admin/src/lib/stream-webhook.test.ts).

export const MAX_EPISODE_SECONDS = 300;
export const SIGNATURE_TOLERANCE_SECONDS = 300;

/** The part of Stream's webhook body this function reads. */
export type StreamWebhookPayload = {
  uid?: unknown;
  readyToStream?: unknown;
  status?: { state?: unknown; errorReasonCode?: unknown; errorReasonText?: unknown } | null;
  thumbnail?: unknown;
  duration?: unknown;
  input?: { width?: unknown; height?: unknown } | null;
};

export type EpisodeUpdate =
  | { video_status: 'ready'; duration_seconds: number; thumbnail_url: string | null; error_reason: null }
  | { video_status: 'failed'; error_reason: string };

export function formatMinutesSeconds(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * What to write to `episodes` for one Stream event, or null when the event is not final
 * (queued / downloading / in progress: the row already says "processing").
 * A video that processed fine but breaks the house rules (over 5 min, not vertical) is marked failed
 * with a reason + fix sentence, as on wireframe p.5 #11.
 */
export function mapStreamEvent(payload: StreamWebhookPayload): EpisodeUpdate | null {
  const state = payload.status?.state;

  if (state === 'error') {
    const text = payload.status?.errorReasonText;
    const code = payload.status?.errorReasonCode;
    const detail = typeof text === 'string' && text !== '' ? text : typeof code === 'string' ? code : '';
    return {
      video_status: 'failed',
      error_reason: `The video could not be processed${detail ? ` (${detail})` : ''}. Check the file and upload it again.`,
    };
  }

  if (payload.readyToStream !== true && state !== 'ready') return null;

  const duration = asNumber(payload.duration);
  if (duration !== null && duration > MAX_EPISODE_SECONDS) {
    return {
      video_status: 'failed',
      error_reason: `The video is ${formatMinutesSeconds(duration)} long. Episodes can be up to 5 min. Trim it and upload again.`,
    };
  }

  const width = asNumber(payload.input?.width);
  const height = asNumber(payload.input?.height);
  if (width !== null && height !== null && width >= height) {
    return {
      video_status: 'failed',
      error_reason: 'The video is not vertical. Episodes must be 9:16 portrait. Re-export it in portrait and upload again.',
    };
  }

  return {
    video_status: 'ready',
    duration_seconds: duration !== null && duration >= 0 ? Math.round(duration) : 0,
    thumbnail_url: typeof payload.thumbnail === 'string' && payload.thumbnail !== '' ? payload.thumbnail : null,
    error_reason: null,
  };
}

/** Parses `time=1700000000,sig1=abcdef…` from the `Webhook-Signature` header. */
export function parseSignatureHeader(header: string | null): { time: number; sig: string } | null {
  if (!header) return null;
  const parts = Object.fromEntries(
    header.split(',').map((piece) => {
      const index = piece.indexOf('=');
      return [piece.slice(0, index).trim(), piece.slice(index + 1).trim()];
    }),
  );
  const time = Number(parts['time']);
  const sig = parts['sig1'];
  if (!Number.isInteger(time) || typeof sig !== 'string' || sig === '') return null;
  return { time, sig };
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isFreshTimestamp(time: number, nowSeconds: number): boolean {
  return Math.abs(nowSeconds - time) <= SIGNATURE_TOLERANCE_SECONDS;
}
