import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { planTicket, ticketPatch, PENDING_EXPIRY_MS } from '../../../supabase/functions/admin-uploads/ticket-plan';
import { isMissingColumnError, planWebhookWrite } from '../../../supabase/functions/stream-webhook/pending-logic';
import type { EpisodeUpdate } from '../../../supabase/functions/stream-webhook/webhook-logic';

const NOW = new Date('2026-12-22T12:00:00Z');
const row = (over: Record<string, unknown> = {}) => ({
  video_status: 'ready',
  stream_uid: 'old',
  pending_stream_uid: null,
  pending_upload_started_at: null,
  ...over,
});

describe('ticket: Replace of a ready video stores the NEW uid as pending, never touching the live video', () => {
  it('plans replace for a ready row with a stream uid', () => {
    expect(planTicket(row(), NOW)).toEqual({ mode: 'replace' });
  });
  it('patch writes pending_* only (no stream_uid, status, duration or thumbnail)', () => {
    const patch = ticketPatch({ mode: 'replace' }, 'new', NOW);
    expect(patch).toEqual({ pending_stream_uid: 'new', pending_upload_started_at: NOW.toISOString(), error_reason: null });
    for (const key of ['stream_uid', 'video_status', 'duration_seconds', 'thumbnail_url']) expect(patch).not.toHaveProperty(key);
  });
  it('brand-new / failed / processing rows keep the direct path (stream_uid set at ticket time)', () => {
    for (const r of [row({ video_status: 'uploading', stream_uid: null }), row({ video_status: 'failed' }), row({ video_status: 'processing' }), row({ stream_uid: null })]) {
      expect(planTicket(r, NOW)).toEqual({ mode: 'direct' });
    }
    expect(ticketPatch({ mode: 'direct' }, 'new', NOW, true)).toMatchObject({ stream_uid: 'new', video_status: 'uploading', pending_stream_uid: null, pending_upload_started_at: null });
  });
  it('direct patch omits pending columns when the schema does not have them yet', () => {
    expect(ticketPatch({ mode: 'direct' }, 'new', NOW, false)).not.toHaveProperty('pending_stream_uid');
  });
  it('is busy while a fresh replacement is pending, but takes over an expired one', () => {
    const fresh = new Date(NOW.getTime() - 60_000).toISOString();
    const stale = new Date(NOW.getTime() - PENDING_EXPIRY_MS - 1).toISOString();
    expect(planTicket(row({ pending_stream_uid: 'p', pending_upload_started_at: fresh }), NOW)).toEqual({ mode: 'busy' });
    expect(planTicket(row({ pending_stream_uid: 'p', pending_upload_started_at: stale }), NOW)).toEqual({ mode: 'replace' });
  });
});

const ready: EpisodeUpdate = { video_status: 'ready', duration_seconds: 42, thumbnail_url: 'https://t/x.jpg', error_reason: null };
const failed: EpisodeUpdate = { video_status: 'failed', error_reason: 'The video is not vertical.' };
const base = { id: 'e', video_status: 'ready', stream_uid: 'old', pending_stream_uid: 'new' };

describe('webhook: pending uid', () => {
  it('ready event for the pending uid swaps pending into the live columns and clears pending', () => {
    expect(planWebhookWrite(base, 'new', ready)).toEqual({
      guard: { column: 'pending_stream_uid', uid: 'new' },
      patch: { stream_uid: 'new', video_status: 'ready', duration_seconds: 42, thumbnail_url: 'https://t/x.jpg', error_reason: null, pending_stream_uid: null, pending_upload_started_at: null },
    });
  });
  it('failed event for the pending uid clears pending, records the reason, leaves the live video alone', () => {
    const plan = planWebhookWrite(base, 'new', failed);
    expect(plan?.guard).toEqual({ column: 'pending_stream_uid', uid: 'new' });
    expect(plan?.patch).toEqual({ pending_stream_uid: null, pending_upload_started_at: null, error_reason: 'The video is not vertical.' });
  });
});

describe('webhook: late / duplicate / abandoned events are ignored', () => {
  it('event for an old or abandoned uid matches nothing', () => {
    expect(planWebhookWrite(base, 'abandoned', ready)).toBeNull();
    expect(planWebhookWrite(base, 'abandoned', failed)).toBeNull();
  });
  it('after the swap, a duplicate ready event is an idempotent rewrite of the same values; a late failed event cannot downgrade the live video', () => {
    const swapped = { id: 'e', video_status: 'ready', stream_uid: 'new', pending_stream_uid: null };
    expect(planWebhookWrite(swapped, 'new', ready)?.patch).toMatchObject({ video_status: 'ready', duration_seconds: 42 });
    expect(planWebhookWrite(swapped, 'new', ready)?.patch).not.toHaveProperty('pending_stream_uid');
    expect(planWebhookWrite(swapped, 'new', failed)).toBeNull();
  });
  it('the old live uid reporting again while a replacement is pending does not touch pending', () => {
    const plan = planWebhookWrite(base, 'old', ready);
    expect(plan?.guard).toEqual({ column: 'stream_uid', uid: 'old' });
    expect(plan?.patch).not.toHaveProperty('pending_stream_uid');
  });
  it('legacy rows (no pending) still fail on a failed event for the live uid while processing', () => {
    const legacy = { id: 'e', video_status: 'processing', stream_uid: 'u', pending_stream_uid: null };
    expect(planWebhookWrite(legacy, 'u', failed)?.patch).toEqual({ video_status: 'failed', error_reason: 'The video is not vertical.' });
  });
});

describe('schema compatibility', () => {
  it('recognises an undefined-column error (migration not applied yet)', () => {
    expect(isMissingColumnError({ code: '42703', message: 'column episodes.pending_stream_uid does not exist' })).toBe(true);
    expect(isMissingColumnError({ message: 'column "pending_stream_uid" does not exist' })).toBe(true);
    expect(isMissingColumnError({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isMissingColumnError(null)).toBe(false);
  });
});

describe('migration file', () => {
  const sql = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261222090000_episode_pending_replacement.sql'), 'utf8');
  it('is marked not applied, idempotent, and the sweep expires abandoned pending uploads without touching the live video', () => {
    expect(sql.split('\n')[0]).toMatch(/^-- NOT APPLIED - apply via Supabase SQL editor, then deploy admin-uploads and stream-webhook functions/);
    expect(sql).toMatch(/add column if not exists pending_stream_uid/);
    expect(sql).toMatch(/add column if not exists pending_upload_started_at/);
    const sweep = sql.slice(sql.indexOf('update public.episodes\n     set pending_stream_uid = null'));
    expect(sweep).toMatch(/pending_upload_started_at < now\(\) - interval '2 hours'/);
    const setClause = sweep.slice(0, sweep.indexOf('where'));
    for (const live of ['stream_uid =', 'video_status', 'duration_seconds', 'thumbnail_url']) expect(setClause.replace('pending_stream_uid =', '')).not.toContain(live);
  });
});
