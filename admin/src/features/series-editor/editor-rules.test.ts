import { describe, expect, it } from 'vitest';

import {
    accessFor,
    appShowsCount,
    canDeleteSeries,
    checkPosterFile,
    checkVideoFile,
    checkVideoMeta,
    deleteConfirmMatches,
    effectiveVideoStatus,
    hasPendingReplacement,
    replaceConfirmMessage,
    EMPTY_SERIES_FORM,
    episodesToPublishWithSeries,
    inAppState,
    isDirty,
    makeSeriesId,
    moveEpisode,
    moveEpisodeTo,
    nextPosition,
    parseList,
    publishChecklist,
    rowMenu,
    validateSeriesForm,
    type EditorEpisode,
    type VideoStatus,
} from './editor-rules';

const NOW = new Date('2026-11-05T12:00:00Z');

function ep(position: number, video_status: VideoStatus, overrides: Partial<EditorEpisode> = {}): EditorEpisode {
  return {
    id: `id-${position}`,
    series_id: 's',
    position,
    title: `Episode ${position}`,
    cliffhanger: null,
    video_status,
    error_reason: null,
    duration_seconds: null,
    thumbnail_url: null,
    stream_uid: `uid-${position}`,
    is_published: false,
    upload_started_at: null,
    pending_stream_uid: null,
    pending_upload_started_at: null,
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

describe('access', () => {
  it('follows the free count only', () => {
    expect(accessFor(1, 4)).toBe('free');
    expect(accessFor(4, 4)).toBe('free');
    expect(accessFor(5, 4)).toBe('locked');
    expect(accessFor(1, 0)).toBe('locked');
  });
});

describe('effectiveVideoStatus', () => {
  it('treats an upload older than 2 hours as failed', () => {
    const old = ep(1, 'uploading', { upload_started_at: '2026-11-05T09:59:00Z' });
    const recent = ep(1, 'uploading', { upload_started_at: '2026-11-05T10:01:00Z' });
    expect(effectiveVideoStatus(old, NOW)).toBe('failed');
    expect(effectiveVideoStatus(recent, NOW)).toBe('uploading');
  });
  it('leaves other states and a missing start time alone', () => {
    expect(effectiveVideoStatus(ep(1, 'processing', { upload_started_at: '2026-11-01T00:00:00Z' }), NOW)).toBe('processing');
    expect(effectiveVideoStatus(ep(1, 'uploading'), NOW)).toBe('uploading');
  });
});

describe('inAppState (held back)', () => {
  const list = [
    ep(5, 'ready', { is_published: true }),
    ep(6, 'processing'),
    ep(7, 'ready'),
    ep(8, 'failed'),
    ep(9, 'uploading'),
  ];
  it('shows Live for a published ready episode before the gap', () => {
    expect(inAppState(list[0]!, list, NOW)).toEqual({ state: 'live' });
  });
  it('holds back a ready episode after the first not-ready one and names the blocker', () => {
    expect(inAppState(list[2]!, list, NOW)).toEqual({ state: 'held_back', waitsForPosition: 6 });
  });
  it('shows Draft for an episode that is not ready', () => {
    expect(inAppState(list[1]!, list, NOW)).toEqual({ state: 'draft' });
    expect(inAppState(list[3]!, list, NOW)).toEqual({ state: 'draft' });
  });
  it('shows Draft for a ready but unpublished episode with no blocker', () => {
    const only = [ep(1, 'ready')];
    expect(inAppState(only[0]!, only, NOW)).toEqual({ state: 'draft' });
  });
  it('an upload stuck for over 2 hours blocks like a failed one', () => {
    const l = [ep(1, 'uploading', { upload_started_at: '2026-11-05T08:00:00Z' }), ep(2, 'ready', { is_published: true })];
    expect(inAppState(l[1]!, l, NOW)).toEqual({ state: 'held_back', waitsForPosition: 1 });
  });
  it('works on unsorted input', () => {
    const l = [ep(3, 'ready'), ep(1, 'ready', { is_published: true }), ep(2, 'processing')];
    expect(inAppState(l[0]!, l, NOW)).toEqual({ state: 'held_back', waitsForPosition: 2 });
  });
});

describe('appShowsCount', () => {
  it('counts the unbroken published+ready+stream run from EP 1', () => {
    const l = [
      ep(1, 'ready', { is_published: true }),
      ep(2, 'ready', { is_published: true }),
      ep(3, 'ready'),
      ep(4, 'ready', { is_published: true }),
    ];
    expect(appShowsCount(l, NOW)).toBe(2);
  });
  it('is 0 with no episodes or when EP 1 is not live', () => {
    expect(appShowsCount([], NOW)).toBe(0);
    expect(appShowsCount([ep(1, 'ready')], NOW)).toBe(0);
  });
  it('is 0 when EP 1 is ready and published but has no Stream video', () => {
    expect(appShowsCount([ep(1, 'ready', { is_published: true, stream_uid: null })], NOW)).toBe(0);
  });
});

describe('isReady (view-aligned: ready means playable)', () => {
  it('needs a Stream video, like the view’s first_gap', () => {
    const noUid = [ep(1, 'ready', { stream_uid: null }), ep(2, 'ready', { is_published: true })];
    expect(inAppState(noUid[1]!, noUid, NOW)).toEqual({ state: 'held_back', waitsForPosition: 1 });
    expect(episodesToPublishWithSeries(noUid, NOW)).toEqual([]);
    expect(publishChecklist({ poster_url: 'p', hook: 'h', synopsis: 's', genre: 'g', language: 'l' }, noUid, NOW).canPublish).toBe(false);
  });
});

describe('episodesToPublishWithSeries', () => {
  it('returns the draft ready run from EP 1 and stops at the first not-ready episode', () => {
    const l = [ep(1, 'ready'), ep(2, 'ready', { is_published: true }), ep(3, 'processing'), ep(4, 'ready')];
    expect(episodesToPublishWithSeries(l, NOW).map((e) => e.position)).toEqual([1]);
  });
});

describe('rowMenu', () => {
  it('Live: replace, preview, unpublish and a disabled delete with a hint', () => {
    const items = rowMenu(ep(5, 'ready', { is_published: true }), NOW, true);
    expect(items.map((i) => i.action)).toEqual(['replace', 'preview', 'unpublish', 'delete']);
    const del = items.find((i) => i.action === 'delete');
    expect(del).toMatchObject({ disabled: true, hint: 'Unpublish first' });
    expect(items.find((i) => i.action === 'preview')?.disabled).toBe(false);
  });
  it('Live: preview is disabled without a Stream customer code', () => {
    const preview = rowMenu(ep(5, 'ready', { is_published: true }), NOW, false).find((i) => i.action === 'preview');
    expect(preview?.disabled).toBe(true);
  });
  it('Draft failed: retry, replace, delete (enabled)', () => {
    const items = rowMenu(ep(8, 'failed'), NOW, true);
    expect(items.map((i) => i.action)).toEqual(['retry', 'replace', 'delete']);
    expect(items.find((i) => i.action === 'delete')?.disabled).toBe(false);
  });
  it('Draft not failed: no retry', () => {
    expect(rowMenu(ep(6, 'processing'), NOW, true).map((i) => i.action)).toEqual(['replace', 'delete']);
  });
  it('Upload in flight: retry and replace are disabled with a hint, delete stays', () => {
    const items = rowMenu(ep(8, 'failed'), NOW, true, true);
    for (const action of ['retry', 'replace'] as const) {
      expect(items.find((i) => i.action === action)).toMatchObject({ disabled: true, hint: 'Upload in progress' });
    }
    expect(items.find((i) => i.action === 'delete')?.disabled).toBe(false);
  });
  it('Upload in flight on a live episode disables replace too', () => {
    const items = rowMenu(ep(5, 'ready', { is_published: true }), NOW, true, true);
    expect(items.find((i) => i.action === 'replace')).toMatchObject({ disabled: true, hint: 'Upload in progress' });
  });
});

describe('pending replacement (W15)', () => {
  const pending = (startedAt: string | null) => ep(5, 'ready', { is_published: true, pending_stream_uid: 'new', pending_upload_started_at: startedAt });
  it('is pending while fresh, and an abandoned one (over 2 h) no longer counts, without touching the live status', () => {
    expect(hasPendingReplacement(pending('2026-11-05T11:00:00Z'), NOW)).toBe(true);
    expect(hasPendingReplacement(pending('2026-11-05T09:59:00Z'), NOW)).toBe(false);
    expect(hasPendingReplacement(ep(5, 'ready'), NOW)).toBe(false);
    expect(effectiveVideoStatus(pending('2026-11-05T09:59:00Z'), NOW)).toBe('ready');
  });
  it('Replace is disabled while a replacement is pending; Unpublish stays available', () => {
    const items = rowMenu(pending('2026-11-05T11:00:00Z'), NOW, true);
    expect(items.find((i) => i.action === 'replace')).toMatchObject({ disabled: true, hint: 'Replacement in progress' });
    expect(items.find((i) => i.action === 'unpublish')?.disabled).toBe(false);
  });
  it('Replace is enabled again once the pending upload expired', () => {
    expect(rowMenu(pending('2026-11-05T09:00:00Z'), NOW, true).find((i) => i.action === 'replace')?.disabled).toBe(false);
  });
  it('confirm copy says the current video stays live (and never claims it is hidden)', () => {
    const text = replaceConfirmMessage();
    expect(text).toMatch(/stays live until the new video is ready/i);
    expect(text).not.toMatch(/hides/i);
  });
});

describe('reorder', () => {
  it('moves up and down, and refuses at the ends', () => {
    expect(moveEpisode(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveEpisode(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveEpisode(['a', 'b', 'c'], 0, -1)).toBeNull();
    expect(moveEpisode(['a', 'b', 'c'], 2, 1)).toBeNull();
  });
  it('drags to an index', () => {
    expect(moveEpisodeTo(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveEpisodeTo(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveEpisodeTo(['a', 'b'], 1, 1)).toBeNull();
    expect(moveEpisodeTo(['a', 'b'], 0, 5)).toBeNull();
  });
  it('picks the next position', () => {
    expect(nextPosition([])).toBe(1);
    expect(nextPosition([{ position: 1 }, { position: 4 }])).toBe(5);
  });
});

describe('publishChecklist', () => {
  const complete = { poster_url: 'https://x/p.jpg', hook: 'h', synopsis: 's', genre: 'romance', language: 'hindi' };
  it('passes when everything is present and EP 1 is ready', () => {
    const c = publishChecklist(complete, [ep(1, 'ready')], NOW);
    expect(c.canPublish).toBe(true);
    expect(c.heldBackWarning).toBeNull();
  });
  it('fails each item independently', () => {
    const eps = [ep(1, 'ready')];
    expect(publishChecklist({ ...complete, poster_url: ' ' }, eps, NOW).items[0]?.ok).toBe(false);
    expect(publishChecklist({ ...complete, synopsis: '' }, eps, NOW).items[1]?.ok).toBe(false);
    expect(publishChecklist({ ...complete, language: null }, eps, NOW).items[2]?.ok).toBe(false);
    expect(publishChecklist(complete, [ep(1, 'processing')], NOW).canPublish).toBe(false);
    expect(publishChecklist(complete, [], NOW).items[3]?.ok).toBe(false);
  });
  it('writes the held-back warning with every held episode', () => {
    const c = publishChecklist(complete, [ep(1, 'ready'), ep(2, 'processing'), ep(3, 'ready'), ep(4, 'ready')], NOW);
    expect(c.heldBackWarning).toBe('EP 3, EP 4 held back until EP 2 is ready');
    expect(c.canPublish).toBe(true);
  });
  it('EP 1 missing while later episodes exist is not ready', () => {
    expect(publishChecklist(complete, [ep(2, 'ready')], NOW).items[3]?.ok).toBe(false);
  });
});

describe('series form', () => {
  const base = { ...EMPTY_SERIES_FORM, title: 'T' };
  it('requires a title and sane numbers', () => {
    expect(validateSeriesForm(EMPTY_SERIES_FORM).title).toBeDefined();
    expect(validateSeriesForm(base)).toEqual({});
    expect(validateSeriesForm({ ...base, planned_episodes: -1 }).planned_episodes).toBeDefined();
    expect(validateSeriesForm({ ...base, planned_episodes: 3, free_episode_count: 4 }).free_episode_count).toBeDefined();
    expect(validateSeriesForm({ ...base, planned_episodes: 0, free_episode_count: 4 })).toEqual({});
  });
  it('detects unsaved changes ignoring whitespace-only differences', () => {
    expect(isDirty(base, { ...base, title: ' T ' })).toBe(false);
    expect(isDirty(base, { ...base, title: 'U' })).toBe(true);
    expect(isDirty(base, { ...base, banner_url: 'https://pub.r2.dev/b.jpg', banner_r2_key: 'posters/x/1.jpg' })).toBe(true);
    expect(isDirty(base, { ...base, tags: ['a'] })).toBe(true);
    expect(isDirty(base, { ...base, free_episode_count: 5 })).toBe(true);
  });
  it('parses comma lists', () => {
    expect(parseList(' CEO, contract marriage ,,ceo')).toEqual(['CEO', 'contract marriage']);
    expect(parseList('')).toEqual([]);
  });
  it('makes unique url-safe ids', () => {
    expect(makeSeriesId("CEO's Secret Bride!", [])).toBe('ceo-s-secret-bride');
    expect(makeSeriesId('Kolkata Files', ['kolkata-files'])).toBe('kolkata-files-2');
    expect(makeSeriesId('Kolkata Files', ['kolkata-files', 'kolkata-files-2'])).toBe('kolkata-files-3');
    expect(makeSeriesId('!!!', [])).toBe('series');
    expect(makeSeriesId('Résumé Café', [])).toBe('resume-cafe');
  });
});

describe('file checks', () => {
  it('poster: type and 2 MB', () => {
    expect(checkPosterFile({ type: 'image/png', size: 100 }).ok).toBe(true);
    expect(checkPosterFile({ type: 'image/gif', size: 100 }).ok).toBe(false);
    expect(checkPosterFile({ type: 'image/webp', size: 2 * 1024 * 1024 + 1 }).ok).toBe(false);
    expect(checkPosterFile({ type: 'image/jpeg', size: 2 * 1024 * 1024 }).ok).toBe(true);
  });
  it('video: type and size', () => {
    expect(checkVideoFile({ name: 'a.mp4', type: 'video/mp4', size: 10 }).ok).toBe(true);
    expect(checkVideoFile({ name: 'a.mov', type: 'video/quicktime', size: 10 }).ok).toBe(true);
    expect(checkVideoFile({ name: 'a.MOV', type: '', size: 10 }).ok).toBe(true);
    expect(checkVideoFile({ name: 'a.avi', type: 'video/x-msvideo', size: 10 }).ok).toBe(false);
    expect(checkVideoFile({ name: 'a.mp4', type: 'video/mp4', size: 201 * 1024 * 1024 }).ok).toBe(false);
  });
  it('video: 9:16 and 5 min', () => {
    expect(checkVideoMeta({ width: 1080, height: 1920, durationSeconds: 120 }).ok).toBe(true);
    expect(checkVideoMeta({ width: 1080, height: 1920, durationSeconds: 300 }).ok).toBe(true);
    const long = checkVideoMeta({ width: 1080, height: 1920, durationSeconds: 372 });
    expect(long).toEqual({
      ok: false,
      message: 'The video is 6:12 long. Episodes can be up to 5 min. Trim it and upload again.',
    });
    expect(checkVideoMeta({ width: 1920, height: 1080, durationSeconds: 10 }).ok).toBe(false);
    expect(checkVideoMeta({ width: 1080, height: 1080, durationSeconds: 10 }).ok).toBe(false);
    expect(checkVideoMeta({ width: 1080, height: 1350, durationSeconds: 10 }).ok).toBe(false);
  });
  it('video: an unreadable length fails with a readable message', () => {
    for (const durationSeconds of [Number.POSITIVE_INFINITY, Number.NaN, 0, -5]) {
      const result = checkVideoMeta({ width: 1080, height: 1920, durationSeconds });
      expect(result).toEqual({
        ok: false,
        message: 'The video length could not be read. Re-export it as MP4 (H.264) and upload again.',
      });
    }
  });
});

describe('delete series', () => {
  it('is blocked only while live', () => {
    expect(canDeleteSeries('live')).toBe(false);
    expect(canDeleteSeries('draft')).toBe(true);
    expect(canDeleteSeries('unpublished')).toBe(true);
  });
  it('needs the exact title typed', () => {
    expect(deleteConfirmMatches('Kolkata Files', 'Kolkata Files')).toBe(true);
    expect(deleteConfirmMatches(' Kolkata Files ', 'Kolkata Files')).toBe(true);
    expect(deleteConfirmMatches('kolkata files', 'Kolkata Files')).toBe(false);
    expect(deleteConfirmMatches('', '')).toBe(false);
  });
});
