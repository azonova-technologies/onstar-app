import { FOR_YOU_FEED } from '@/constants/for-you';
import { MOCK_FOR_YOU_SERIES } from '@/data/mock-for-you';
import {
  fetchForYouFeed,
  forYouCardLabel,
  forYouFeedQueryKey,
  forYouMeta,
  formatCount,
  interleaveByGenre,
  NO_PREFERENCES,
  orderForYouFeed,
  pageOf,
  pickPlayableSource,
} from '@/features/for-you/for-you-feed';
import type { ForYouItem } from '@/types/for-you';
import type { Series } from '@/types/home';

const series = (overrides: Partial<Series>): Series => ({
  id: 'id',
  title: 'Title',
  genre: 'romance',
  language: 'hindi',
  episodeCount: 60,
  releasedEpisodeCount: 60,
  status: 'completed',
  hook: 'Hook',
  synopsis: 'Synopsis',
  freeEpisodes: 4,
  posterUrl: null,
  likeCount: 0,
  tags: [],
  cast: [],
  isNew: false,
  publishedAt: '2026-01-01',
  ...overrides,
});

const ids = (list: readonly { id: string }[]) => list.map((entry) => entry.id);

const catalogue = [
  series({ id: 'r1', genre: 'romance', language: 'hindi' }),
  series({ id: 'r2', genre: 'romance', language: 'tamil' }),
  series({ id: 'v1', genre: 'revenge', language: 'hindi' }),
  series({ id: 'v2', genre: 'revenge', language: 'english' }),
  series({ id: 'f1', genre: 'family', language: 'tamil' }),
  series({ id: 'f2', genre: 'family', language: 'hindi' }),
];

describe('orderForYouFeed', () => {
  it('mixes genres in catalogue order when there are no picks (guests, skipped, failed read)', () => {
    expect(ids(orderForYouFeed(catalogue, NO_PREFERENCES))).toEqual(['r1', 'v1', 'f1', 'r2', 'v2', 'f2']);
  });

  it('puts picked genres first, then everything else', () => {
    const ordered = orderForYouFeed(catalogue, { genres: ['family'], languages: [] });
    expect(ids(ordered)).toEqual(['f1', 'f2', 'r1', 'v1', 'r2', 'v2']);
  });

  it('orders picks by catalogue genre order, not by the order they were saved', () => {
    const ordered = orderForYouFeed(catalogue, { genres: ['family', 'revenge'], languages: [] });
    expect(ids(ordered).slice(0, 4)).toEqual(['v1', 'f1', 'v2', 'f2']);
  });

  it('narrows to saved languages', () => {
    const ordered = orderForYouFeed(catalogue, { genres: [], languages: ['tamil'] });
    expect(ids(ordered)).toEqual(['r2', 'f1']);
  });

  it('falls back to every language when none of the saved ones has a series', () => {
    const ordered = orderForYouFeed(catalogue, { genres: ['revenge'], languages: ['bengali'] });
    expect(ids(ordered)).toHaveLength(catalogue.length);
    expect(ids(ordered).slice(0, 2)).toEqual(['v1', 'v2']);
  });

  it('keeps every series exactly once', () => {
    const ordered = orderForYouFeed(MOCK_FOR_YOU_SERIES, { genres: ['thriller', 'comedy'], languages: [] });
    expect(new Set(ids(ordered)).size).toBe(MOCK_FOR_YOU_SERIES.length);
  });
});

describe('interleaveByGenre', () => {
  it('keeps each genre’s own order', () => {
    const list = [series({ id: 'a', genre: 'family' }), series({ id: 'b', genre: 'family' }), series({ id: 'c', genre: 'romance' })];
    expect(ids(interleaveByGenre(list))).toEqual(['c', 'a', 'b']);
  });
});

describe('pageOf and fetchForYouFeed', () => {
  it('cuts pages and points to the next one', () => {
    expect(pageOf(catalogue, null, 4)).toMatchObject({ nextCursor: '4' });
    expect(ids(pageOf(catalogue, null, 4).items.map((item) => item.series))).toEqual(['r1', 'r2', 'v1', 'v2']);
    expect(pageOf(catalogue, '4', 4)).toMatchObject({ nextCursor: null });
    expect(pageOf(catalogue, '4', 4).items).toHaveLength(2);
  });

  it('treats an unreadable cursor as the first page', () => {
    expect(ids(pageOf(catalogue, 'oops', 2).items.map((item) => item.series))).toEqual(['r1', 'r2']);
    expect(ids(pageOf(catalogue, '-3', 2).items.map((item) => item.series))).toEqual(['r1', 'r2']);
  });

  it('returns an empty last page past the end', () => {
    expect(pageOf(catalogue, '99', 2)).toEqual({ items: [], nextCursor: null });
  });

  it('pages through the whole sample feed, each series once, each with an EP 1 video', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page = await fetchForYouFeed({ cursor, preferences: NO_PREFERENCES });
      expect(page.items.length).toBeLessThanOrEqual(FOR_YOU_FEED.pageSize);
      page.items.forEach((item) => {
        expect(item.episode).toMatchObject({ seriesId: item.series.id, number: 1 });
        expect(item.episode.source.hlsUrl ?? item.episode.source.mp4Url).toBeTruthy();
      });
      seen.push(...page.items.map((item) => item.series.id));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor !== null);

    expect(new Set(seen).size).toBe(MOCK_FOR_YOU_SERIES.length);
    expect(pages).toBe(Math.ceil(MOCK_FOR_YOU_SERIES.length / FOR_YOU_FEED.pageSize));
  });

  it('keys the query by preferences under the shared prefix', () => {
    expect(forYouFeedQueryKey({ genres: ['romance'], languages: [] })).toEqual([
      'for-you-feed',
      { genres: ['romance'], languages: [] },
    ]);
  });
});

describe('labels', () => {
  const item: ForYouItem = {
    series: series({ title: 'Monsoon Hearts', genre: 'romance', episodeCount: 50 }),
    episode: { seriesId: 'id', number: 1, posterUrl: null, durationSeconds: 10, source: { hlsUrl: null, mp4Url: 'x.mp4' } },
  };

  it('builds the wireframe meta line', () => {
    expect(forYouMeta(item)).toBe('EP 1 · Romance · 50 episodes');
  });

  it('names the card for screen readers', () => {
    expect(forYouCardLabel(item)).toBe('Monsoon Hearts, EP 1, Romance · 50 episodes');
  });
});

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1K'],
    [1250, '1.3K'],
    [12_400, '12.4K'],
    [215_700, '216K'],
    [1_250_000, '1.3M'],
    [-5, '0'],
  ])('%d → %s', (input, expected) => {
    expect(formatCount(input)).toBe(expected);
  });
});

describe('pickPlayableSource', () => {
  const both = { hlsUrl: 'https://x/master.m3u8', mp4Url: 'https://x/video.mp4' };

  it('plays HLS natively where it can (iOS, Android, Safari)', () => {
    expect(pickPlayableSource(both, { nativeHls: true, hlsJs: true })).toEqual({ kind: 'native-hls', uri: both.hlsUrl });
  });

  it('uses hls.js in browsers without native HLS', () => {
    expect(pickPlayableSource(both, { nativeHls: false, hlsJs: true })).toEqual({ kind: 'hls-js', uri: both.hlsUrl });
  });

  it('falls back to the MP4 when HLS can’t play', () => {
    expect(pickPlayableSource(both, { nativeHls: false, hlsJs: false })).toEqual({ kind: 'file', asset: both.mp4Url });
  });

  it('plays a bundled file', () => {
    expect(pickPlayableSource({ hlsUrl: null, mp4Url: 42 }, { nativeHls: true, hlsJs: true })).toEqual({ kind: 'file', asset: 42 });
  });

  it('returns null when nothing can play', () => {
    expect(pickPlayableSource({ hlsUrl: 'https://x/master.m3u8', mp4Url: null }, { nativeHls: false, hlsJs: false })).toBeNull();
  });
});
