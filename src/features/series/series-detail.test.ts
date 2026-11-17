import { MOCK_HOME_FEED } from '@/data/mock-home';
import {
  currentEpisodeOf,
  episodeRanges,
  fetchSeriesDetail,
  freeEpisodesOf,
  isEpisodeLocked,
  isKnownSeriesId,
  nextLockedEpisode,
  nowPlayingMeta,
  parseEpisodeParam,
  rangeIndexFor,
  relatedSeries,
  sampleSeriesIds,
  seriesDetailFrom,
  seriesMeta,
  seriesQueryKey,
  startSecondsFor,
  unlockedThrough,
} from '@/features/series/series-detail';
import { makeCatalogue, makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem, Series } from '@/types/home';

const watching = (series: Series, number: number): ContinueWatchingItem => ({
  series,
  lastWatched: { seriesId: series.id, number },
});

const lockedNumbers = (detail: ReturnType<typeof seriesDetailFrom>) =>
  detail.episodes.filter((episode) => episode.isLocked).map((episode) => episode.number);

describe('isEpisodeLocked (3.1-C)', () => {
  it('opens the free episodes for a new viewer', () => {
    expect([1, 2, 3, 4].map((n) => isEpisodeLocked(n, 4, 0))).toEqual([false, false, false, false]);
    expect(isEpisodeLocked(5, 4, 0)).toBe(true);
  });

  it('opens everything up to the viewer’s unlocked-through', () => {
    expect(isEpisodeLocked(12, 4, 12)).toBe(false);
    expect(isEpisodeLocked(13, 4, 12)).toBe(true);
  });

  it('needs both: past the free episodes AND past what is unlocked', () => {
    // Unlocked-through below the free count changes nothing.
    expect(isEpisodeLocked(3, 4, 2)).toBe(false);
    expect(isEpisodeLocked(5, 4, 2)).toBe(true);
    // No free episodes at all.
    expect(isEpisodeLocked(1, 0, 0)).toBe(true);
    expect(isEpisodeLocked(1, 0, 1)).toBe(false);
  });

  it('reads progress as unlocked-through, 0 for a new viewer', () => {
    expect(unlockedThrough(null)).toBe(0);
    expect(unlockedThrough({ episodeNumber: 12 })).toBe(12);
    expect(unlockedThrough({ episodeNumber: -3 })).toBe(0);
  });

  it('3.2-F: unlocked-through is the furthest episode reached, so going back never re-locks', () => {
    expect(unlockedThrough({ episodeNumber: 3, furthestEpisodeNumber: 12 })).toBe(12);
    expect(unlockedThrough({ episodeNumber: 12, furthestEpisodeNumber: 3 })).toBe(12);
    const target = makeSeries({ id: 'back', freeEpisodes: 4, releasedEpisodeCount: 20 });
    const detail = seriesDetailFrom([target], [
      { series: target, lastWatched: { seriesId: 'back', number: 3 }, furthestEpisodeNumber: 12 },
    ], { seriesId: 'back' });
    expect(detail.episodes.filter((episode) => episode.isLocked)[0].number).toBe(13);
    expect(currentEpisodeOf(detail)).toBe(3);
  });

  it('startSecondsFor: the saved second for the saved episode, else 0', () => {
    const progress = { episodeNumber: 12, positionSeconds: 42, durationSeconds: 118 };
    expect(startSecondsFor(progress, 12)).toBe(42);
    expect(startSecondsFor(progress, 13)).toBe(0);
    expect(startSecondsFor(null, 1)).toBe(0);
  });

  it('falls back to 4 free episodes when the number is missing or broken', () => {
    expect(freeEpisodesOf(makeSeries({ freeEpisodes: 6 }))).toBe(6);
    expect(freeEpisodesOf(makeSeries({ freeEpisodes: 0 }))).toBe(0);
    expect(freeEpisodesOf(makeSeries({ freeEpisodes: Number.NaN }))).toBe(4);
    expect(freeEpisodesOf(makeSeries({ freeEpisodes: -1 }))).toBe(4);
  });
});

describe('seriesDetailFrom (3.1-A)', () => {
  const catalogue = makeCatalogue(20, { genre: 'romance' });
  const target = catalogue[0];

  it('new viewer: EP 1–4 open, 5 onwards locked (matches 3.1)', () => {
    const detail = seriesDetailFrom(catalogue, [], { seriesId: target.id });
    expect(detail.progress).toBeNull();
    expect(detail.episodes).toHaveLength(60);
    expect(lockedNumbers(detail)[0]).toBe(5);
    expect(lockedNumbers(detail)).toHaveLength(56);
    expect(currentEpisodeOf(detail)).toBe(1);
  });

  it('episode details (3.5-K): cliffhanger and thumbnail from the data layer, null when missing', () => {
    const detail = seriesDetailFrom(catalogue, [], { seriesId: target.id }, { 2: { cliffhanger: 'A twist.' } });
    expect(detail.episodes[1]).toMatchObject({ cliffhanger: 'A twist.', thumbnailUrl: null });
    expect(detail.episodes[2]).toMatchObject({ cliffhanger: null, thumbnailUrl: null });
  });

  it('returning viewer at EP 12: 1–12 open, 13 locked (matches page 8)', () => {
    const detail = seriesDetailFrom(catalogue, [watching(target, 12)], { seriesId: target.id });
    expect(detail.progress).toEqual({ episodeNumber: 12, positionSeconds: 0, durationSeconds: 0, furthestEpisodeNumber: 12 });
    expect(detail.episodes[11]).toEqual({
      seriesId: target.id,
      number: 12,
      isLocked: false,
      cliffhanger: null,
      thumbnailUrl: null,
      streamUid: null,
      durationSeconds: null,
    });
    expect(lockedNumbers(detail)[0]).toBe(13);
    expect(nextLockedEpisode(detail.episodes, 12)).toBe(13);
    expect(currentEpisodeOf(detail)).toBe(12);
  });

  it('only counts progress for this series', () => {
    const other = catalogue[1];
    const detail = seriesDetailFrom(catalogue, [watching(other, 30)], { seriesId: target.id });
    expect(detail.progress).toBeNull();
    expect(lockedNumbers(detail)[0]).toBe(5);
  });

  it('lists released episodes only (ongoing series)', () => {
    const ongoing = makeSeries({ id: 'ongoing', episodeCount: 50, releasedEpisodeCount: 20, status: 'ongoing' });
    const detail = seriesDetailFrom([ongoing], [], { seriesId: 'ongoing' });
    expect(detail.episodes.map((episode) => episode.number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('throws for an unknown id', () => {
    expect(() => seriesDetailFrom(catalogue, [], { seriesId: 'nope' })).toThrow('Unknown series: nope');
  });

  it('clamps the current episode to what is released', () => {
    const short = makeSeries({ id: 'short', releasedEpisodeCount: 10 });
    const detail = seriesDetailFrom([short], [watching(short, 40)], { seriesId: 'short' });
    expect(currentEpisodeOf(detail)).toBe(10);
  });

  it('the sample fetch returns the 16 sample series with progress from Continue watching', async () => {
    expect(sampleSeriesIds()).toHaveLength(16);
    const bride = await fetchSeriesDetail({ seriesId: 'ceo-secret-bride' });
    // Sample position (3.2-G): 0:42 of 1:58.
    expect(bride.progress).toEqual({ episodeNumber: 12, positionSeconds: 42, durationSeconds: 118, furthestEpisodeNumber: 12 });
    expect(lockedNumbers(bride)[0]).toBe(13);
    const hearts = await fetchSeriesDetail({ seriesId: 'monsoon-hearts' });
    expect(hearts.progress).toBeNull();
    expect(lockedNumbers(hearts)[0]).toBe(5);
    // Sample cliffhangers (3.5-K) come through the data layer, never imported by components.
    expect(bride.episodes[12].cliffhanger).toBe('Then he asks her to stay. For real this time.');
    expect(bride.episodes[40].cliffhanger).toBeNull();
  });

  it('every sample series has a synopsis and a free-episode count', () => {
    for (const series of MOCK_HOME_FEED.catalogue) {
      expect(series.synopsis.length).toBeGreaterThan(series.hook.length);
      expect(Number.isInteger(series.freeEpisodes)).toBe(true);
    }
  });

  it('knows its ids and query key', () => {
    expect(isKnownSeriesId('ceo-secret-bride')).toBe(true);
    expect(isKnownSeriesId('nope')).toBe(false);
    expect(isKnownSeriesId(undefined)).toBe(false);
    expect(seriesQueryKey('x')).toEqual(['series', { id: 'x' }]);
  });
});

describe('episodeRanges (3.1-L)', () => {
  const labels = (count: number) => episodeRanges(count).map((range) => range.label);

  it('chunks into 30s', () => {
    expect(labels(45)).toEqual(['1–30', '31–45']);
    expect(labels(60)).toEqual(['1–30', '31–60']);
    expect(labels(80)).toEqual(['1–30', '31–60', '61–80']);
  });

  it('exactly 30 is one chip; 31 adds a one-episode chip', () => {
    expect(labels(30)).toEqual(['1–30']);
    expect(labels(31)).toEqual(['1–30', '31']);
  });

  it('no episodes → no chips', () => {
    expect(episodeRanges(0)).toEqual([]);
  });

  it('keeps start and end', () => {
    expect(episodeRanges(45)[1]).toEqual({ start: 31, end: 45, label: '31–45' });
  });

  it('picks the chip holding an episode', () => {
    expect(rangeIndexFor(1)).toBe(0);
    expect(rangeIndexFor(30)).toBe(0);
    expect(rangeIndexFor(31)).toBe(1);
    expect(rangeIndexFor(61)).toBe(2);
    expect(rangeIndexFor(0)).toBe(0);
    // Never past the last chip.
    expect(rangeIndexFor(99, 30, 45)).toBe(1);
  });
});

describe('relatedSeries (3.1-O)', () => {
  const self = makeSeries({ id: 'self', title: 'Self', genre: 'romance', tags: ['CEO', 'rain'] });
  const catalogue = [
    self,
    makeSeries({ id: 'other-low', title: 'Other low', genre: 'comedy', likeCount: 1 }),
    makeSeries({ id: 'tag-high', title: 'Tag high', genre: 'thriller', tags: ['ceo'], likeCount: 900 }),
    makeSeries({ id: 'genre-low', title: 'Genre low', genre: 'romance', likeCount: 10 }),
    makeSeries({ id: 'genre-b', title: 'Beta', genre: 'romance', likeCount: 50 }),
    makeSeries({ id: 'genre-a', title: 'Alpha', genre: 'romance', likeCount: 50 }),
    makeSeries({ id: 'tag-low', title: 'Tag low', genre: 'family', tags: ['Rain'], likeCount: 5 }),
    makeSeries({ id: 'other-high', title: 'Other high', genre: 'crime', likeCount: 1000 }),
  ];

  it('same genre first, then shared tags, then the rest; likes then A–Z inside each', () => {
    expect(relatedSeries(catalogue, self).map((series) => series.id)).toEqual([
      'genre-a',
      'genre-b',
      'genre-low',
      'tag-high',
      'tag-low',
      'other-high',
      'other-low',
    ]);
  });

  it('never includes the series itself and respects the limit', () => {
    const ids = relatedSeries(catalogue, self, 3).map((series) => series.id);
    expect(ids).toEqual(['genre-a', 'genre-b', 'genre-low']);
    expect(relatedSeries(catalogue, self).some((series) => series.id === 'self')).toBe(false);
  });

  it('doesn’t reorder the catalogue it was given', () => {
    const before = catalogue.map((series) => series.id);
    relatedSeries(catalogue, self);
    expect(catalogue.map((series) => series.id)).toEqual(before);
  });
});

describe('labels and URL', () => {
  const series = makeSeries({ episodeCount: 60, genre: 'romance', language: 'hindi', status: 'completed' });

  it('meta lines', () => {
    expect(seriesMeta(series)).toBe('60 episodes · Romance · Hindi · Completed');
    expect(seriesMeta({ ...series, status: 'ongoing' })).toBe('60 episodes · Romance · Hindi · Ongoing');
    expect(nowPlayingMeta(series, 12)).toBe('Now playing EP 12 of 60 · Romance · Hindi · Completed');
  });

  it('parses ?ep=', () => {
    expect(parseEpisodeParam('12', 60)).toBe(12);
    expect(parseEpisodeParam(['7', '8'], 60)).toBe(7);
    expect(parseEpisodeParam('0', 60)).toBeNull();
    expect(parseEpisodeParam('61', 60)).toBeNull();
    expect(parseEpisodeParam('1.5', 60)).toBeNull();
    expect(parseEpisodeParam('abc', 60)).toBeNull();
    expect(parseEpisodeParam(undefined, 60)).toBeNull();
  });
});
