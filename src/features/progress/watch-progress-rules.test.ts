import {
  continueWatchingFraction,
  isEpisodeFinished,
  mergeContinueWatching,
  nextRecord,
  progressToStore,
  resumePosition,
  shouldSaveProgress,
} from '@/features/progress/watch-progress-rules';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem } from '@/types/home';
import type { WatchProgressRecord } from '@/types/progress';

const episodes = (count: number, lockedFrom: number) =>
  Array.from({ length: count }, (_, index) => ({ number: index + 1, isLocked: index + 1 >= lockedFrom }));

const record = (overrides: Partial<WatchProgressRecord> = {}): WatchProgressRecord => ({
  episodeNumber: 12,
  positionSeconds: 42,
  durationSeconds: 118,
  updatedAt: '2026-10-27T10:00:00.000Z',
  furthestEpisodeNumber: 12,
  ...overrides,
});

describe('isEpisodeFinished (3.2-E: ≥ 95 % or the last 2 s)', () => {
  it('uses both thresholds', () => {
    expect(isEpisodeFinished(95, 100)).toBe(true);
    expect(isEpisodeFinished(94.9, 100)).toBe(false);
    // Short clip: 95 % of 13.5 s is 12.8 s, but the last 2 s start at 11.5 s.
    expect(isEpisodeFinished(11.5, 13.5)).toBe(true);
    expect(isEpisodeFinished(11.4, 13.5)).toBe(false);
  });

  it('is never finished while the length is unknown or broken', () => {
    expect(isEpisodeFinished(50, 0)).toBe(false);
    expect(isEpisodeFinished(50, Number.NaN)).toBe(false);
    expect(isEpisodeFinished(Number.NaN, 100)).toBe(false);
  });
});

describe('progressToStore (completion rule)', () => {
  const base = { seriesId: 's', episodeNumber: 3, positionSeconds: 40, durationSeconds: 100 };

  it('keeps an unfinished episode as reported', () => {
    expect(progressToStore(base, episodes(10, 5))).toEqual(base);
  });

  it('a finished episode moves to the next open one at 0', () => {
    expect(progressToStore({ ...base, positionSeconds: 99 }, episodes(10, 5))).toEqual({
      seriesId: 's',
      episodeNumber: 4,
      positionSeconds: 0,
      durationSeconds: 0,
    });
  });

  it('next locked, or the last episode: stays on the finished one, at its end', () => {
    expect(progressToStore({ ...base, episodeNumber: 4, positionSeconds: 99 }, episodes(10, 5))).toEqual({
      ...base,
      episodeNumber: 4,
      positionSeconds: 100,
      durationSeconds: 100,
    });
    expect(progressToStore({ ...base, episodeNumber: 10, positionSeconds: 100 }, episodes(10, 99))).toMatchObject({
      episodeNumber: 10,
      positionSeconds: 100,
    });
  });

  it('cleans negative / broken numbers', () => {
    expect(progressToStore({ ...base, positionSeconds: -4, durationSeconds: Number.NaN }, [])).toEqual({
      ...base,
      positionSeconds: 0,
      durationSeconds: 0,
    });
  });
});

describe('shouldSaveProgress (unchanged position + quick-swipe guard)', () => {
  const saved = { episodeNumber: 12 };

  it('skips a save when nothing moved since the last one', () => {
    expect(shouldSaveProgress({ episodeNumber: 12, positionSeconds: 42.2, durationSeconds: 118 }, saved, { episodeNumber: 12, positionSeconds: 42 })).toBe(false);
    expect(shouldSaveProgress({ episodeNumber: 12, positionSeconds: 43, durationSeconds: 118 }, saved, { episodeNumber: 12, positionSeconds: 42 })).toBe(true);
  });

  it('the saved episode always saves (a seek back to 0:00 is real progress)', () => {
    expect(shouldSaveProgress({ episodeNumber: 12, positionSeconds: 0, durationSeconds: 118 }, saved, null)).toBe(true);
  });

  it('another episode replaces the saved one only after 2 s, or once finished', () => {
    expect(shouldSaveProgress({ episodeNumber: 13, positionSeconds: 1.9, durationSeconds: 118 }, saved, null)).toBe(false);
    expect(shouldSaveProgress({ episodeNumber: 13, positionSeconds: 2, durationSeconds: 118 }, saved, null)).toBe(true);
    expect(shouldSaveProgress({ episodeNumber: 13, positionSeconds: 1, durationSeconds: 1.5 }, saved, null)).toBe(true);
    // Nothing saved yet: same guard.
    expect(shouldSaveProgress({ episodeNumber: 1, positionSeconds: 0.5, durationSeconds: 60 }, null, null)).toBe(false);
  });
});

describe('resumePosition (clamp)', () => {
  it('returns the saved second inside the episode', () => {
    expect(resumePosition(42, 118)).toBe(42);
  });

  it('starts over in the last 2 s or past the end (e.g. a sample 0:42 on a 13.5 s clip)', () => {
    expect(resumePosition(116, 118)).toBe(0);
    expect(resumePosition(42, 13.5)).toBe(0);
  });

  it('length unknown → the saved second; nothing / broken → 0', () => {
    expect(resumePosition(42, 0)).toBe(42);
    expect(resumePosition(0, 118)).toBe(0);
    expect(resumePosition(-3, 118)).toBe(0);
    expect(resumePosition(Number.NaN, 118)).toBe(0);
  });
});

describe('mergeContinueWatching (saved wins, newest first)', () => {
  const a = makeSeries({ id: 'a' });
  const b = makeSeries({ id: 'b' });
  const c = makeSeries({ id: 'c' });
  const sample: ContinueWatchingItem[] = [
    { series: a, lastWatched: { seriesId: 'a', number: 12 }, positionSeconds: 42, durationSeconds: 118, updatedAt: '2026-10-26T00:00:00.000Z' },
    { series: b, lastWatched: { seriesId: 'b', number: 3 }, updatedAt: '2026-10-25T00:00:00.000Z' },
  ];

  it('no saved progress: the sample as is', () => {
    expect(mergeContinueWatching(sample, {}, [a, b, c])).toEqual(sample);
  });

  it('a saved record replaces the sample entry and moves it to the front', () => {
    const merged = mergeContinueWatching(sample, { b: record({ episodeNumber: 4, positionSeconds: 7, updatedAt: '2026-10-27T00:00:00.000Z', furthestEpisodeNumber: 4 }) }, [a, b, c]);
    expect(merged.map((item) => item.series.id)).toEqual(['b', 'a']);
    expect(merged[0]).toEqual({
      series: b,
      lastWatched: { seriesId: 'b', number: 4 },
      positionSeconds: 7,
      durationSeconds: 118,
      updatedAt: '2026-10-27T00:00:00.000Z',
      furthestEpisodeNumber: 4,
    });
  });

  it('keeps the sample viewer’s unlocks after going back (3.2-F)', () => {
    const merged = mergeContinueWatching(sample, { a: record({ episodeNumber: 3, furthestEpisodeNumber: 3 }) }, [a, b, c]);
    expect(merged.find((item) => item.series.id === 'a')?.furthestEpisodeNumber).toBe(12);
  });

  it('adds a series watched for the first time; skips ids not in the catalogue', () => {
    const merged = mergeContinueWatching(
      sample,
      { c: record({ episodeNumber: 1, updatedAt: '2026-10-25T12:00:00.000Z' }), gone: record() },
      [a, b, c],
    );
    expect(merged.map((item) => item.series.id)).toEqual(['a', 'c', 'b']);
  });

  it('never reorders the sample it was given', () => {
    const copy = [...sample];
    mergeContinueWatching(sample, { b: record() }, [a, b]);
    expect(sample).toEqual(copy);
  });
});

describe('continueWatchingFraction and nextRecord', () => {
  it('bar = position / duration, 0–1', () => {
    expect(continueWatchingFraction({ positionSeconds: 42, durationSeconds: 84 })).toBe(0.5);
    expect(continueWatchingFraction({ positionSeconds: 200, durationSeconds: 84 })).toBe(1);
    expect(continueWatchingFraction({})).toBe(0);
  });

  it('records the time and the furthest episode', () => {
    const now = new Date('2026-10-27T12:00:00.000Z');
    const input = { seriesId: 's', episodeNumber: 3, positionSeconds: 5, durationSeconds: 60 };
    expect(nextRecord(input, record({ furthestEpisodeNumber: 12 }), now)).toEqual({
      episodeNumber: 3,
      positionSeconds: 5,
      durationSeconds: 60,
      updatedAt: '2026-10-27T12:00:00.000Z',
      furthestEpisodeNumber: 12,
    });
    expect(nextRecord({ ...input, episodeNumber: 14 }, record(), now).furthestEpisodeNumber).toBe(14);
    expect(nextRecord(input, null, now).furthestEpisodeNumber).toBe(3);
  });
});
