import { describe, expect, it } from 'vitest';

import {
  isFreshTimestamp,
  mapStreamEvent,
  parseSignatureHeader,
  safeEqual,
} from '../../../supabase/functions/stream-webhook/webhook-logic';
import {
  parseUploadRequest,
  posterKey,
  publicUrlFor,
} from '../../../supabase/functions/admin-uploads/upload-rules';

describe('mapStreamEvent', () => {
  it('ignores non-final events', () => {
    expect(mapStreamEvent({ uid: 'u', readyToStream: false, status: { state: 'inprogress' } })).toBeNull();
    expect(mapStreamEvent({ uid: 'u', status: { state: 'queued' } })).toBeNull();
  });
  it('marks a good vertical video ready with duration and thumbnail', () => {
    expect(
      mapStreamEvent({ uid: 'u', readyToStream: true, status: { state: 'ready' }, duration: 61.4, thumbnail: 'https://t/x.jpg', input: { width: 1080, height: 1920 } }),
    ).toEqual({ video_status: 'ready', duration_seconds: 61, thumbnail_url: 'https://t/x.jpg', error_reason: null });
  });
  it('fails a video over 5 minutes with the reason + fix sentence', () => {
    expect(mapStreamEvent({ uid: 'u', readyToStream: true, duration: 372, input: { width: 1080, height: 1920 } })).toEqual({
      video_status: 'failed',
      error_reason: 'The video is 6:12 long. Episodes can be up to 5 min. Trim it and upload again.',
    });
  });
  it('accepts exactly 5 minutes', () => {
    expect(mapStreamEvent({ uid: 'u', readyToStream: true, duration: 300, input: { width: 1080, height: 1920 } })?.video_status).toBe('ready');
  });
  it('fails a landscape video', () => {
    const result = mapStreamEvent({ uid: 'u', readyToStream: true, duration: 20, input: { width: 1920, height: 1080 } });
    expect(result?.video_status).toBe('failed');
  });
  it('fails on a Stream error and keeps its detail', () => {
    const result = mapStreamEvent({ uid: 'u', status: { state: 'error', errorReasonCode: 'ERR_NON_VIDEO', errorReasonText: 'not a video' } });
    expect(result).toEqual({ video_status: 'failed', error_reason: 'The video could not be processed (not a video). Check the file and upload it again.' });
  });
  it('tolerates missing metadata', () => {
    expect(mapStreamEvent({ uid: 'u', readyToStream: true })).toEqual({ video_status: 'ready', duration_seconds: 0, thumbnail_url: null, error_reason: null });
  });
});

describe('signature helpers', () => {
  it('parses the header', () => {
    expect(parseSignatureHeader('time=1230811200,sig1=60493ec9')).toEqual({ time: 1230811200, sig: '60493ec9' });
    expect(parseSignatureHeader(null)).toBeNull();
    expect(parseSignatureHeader('garbage')).toBeNull();
    expect(parseSignatureHeader('time=abc,sig1=zz')).toBeNull();
  });
  it('compares in constant-time shape and checks freshness', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
    expect(isFreshTimestamp(1000, 1100)).toBe(true);
    expect(isFreshTimestamp(1000, 1301)).toBe(false);
    expect(isFreshTimestamp(1301, 1000)).toBe(false);
  });
});

describe('parseUploadRequest', () => {
  const uuid = '5eed0000-0000-4000-8000-000000000001';
  it('accepts a video request', () => {
    expect(parseUploadRequest({ kind: 'video', seriesId: 'kolkata-files', episodeId: uuid, fileName: 'a.mp4', fileSize: 1000 }).ok).toBe(true);
  });
  it('rejects bad video requests', () => {
    expect(parseUploadRequest({ kind: 'video', seriesId: 'Bad Id', episodeId: uuid, fileName: 'a.mp4', fileSize: 1 }).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'video', seriesId: 'x', episodeId: 'nope', fileName: 'a.mp4', fileSize: 1 }).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'video', seriesId: 'x', episodeId: uuid, fileName: 'a.mp4', fileSize: 201 * 1024 * 1024 }).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'video', seriesId: 'x', episodeId: uuid, fileName: '', fileSize: 1 }).ok).toBe(false);
  });
  it('validates posters', () => {
    expect(parseUploadRequest({ kind: 'poster', seriesId: 'x', contentType: 'image/webp', fileSize: 10 }).ok).toBe(true);
    expect(parseUploadRequest({ kind: 'poster', seriesId: 'x', contentType: 'image/gif', fileSize: 10 }).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'poster', seriesId: 'x', contentType: 'image/png', fileSize: 3 * 1024 * 1024 }).ok).toBe(false);
  });
  it('rejects non-objects and unknown kinds', () => {
    expect(parseUploadRequest(null).ok).toBe(false);
    expect(parseUploadRequest([]).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'zip', seriesId: 'x', fileSize: 1 }).ok).toBe(false);
    expect(parseUploadRequest({ kind: 'poster', seriesId: 'x', contentType: 'image/png', fileSize: Number.NaN }).ok).toBe(false);
  });
  it('builds keys and public urls', () => {
    expect(posterKey('x', 'image/jpeg', 5)).toBe('posters/x/5.jpg');
    expect(() => posterKey('x', 'image/gif', 5)).toThrow();
    expect(publicUrlFor('https://pub.r2.dev/', 'posters/x/5.jpg')).toBe('https://pub.r2.dev/posters/x/5.jpg');
  });
});
