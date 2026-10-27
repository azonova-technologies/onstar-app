import { afterEpisodeEnd } from '@/features/player/episode-end';
import { clampEpisode, hasPlayerAt, nextLine, openingEpisode } from '@/features/player/phone-player';
import type { SeriesEpisode } from '@/types/series';

const list = (count: number, lockedFrom = Infinity): SeriesEpisode[] =>
  Array.from({ length: count }, (_, index) => ({ seriesId: 's', number: index + 1, isLocked: index + 1 >= lockedFrom }));

describe('afterEpisodeEnd (3.2-H, the 3.5 seam)', () => {
  it('next open → advance', () => {
    expect(afterEpisodeEnd(list(10, 5), 3, true)).toEqual({ kind: 'advance', episode: 4 });
  });

  it('next locked → locked, even with autoplay off (the paywall)', () => {
    expect(afterEpisodeEnd(list(10, 5), 4, true)).toEqual({ kind: 'locked', episode: 5 });
    expect(afterEpisodeEnd(list(10, 5), 4, false)).toEqual({ kind: 'locked', episode: 5 });
  });

  it('last released episode, or autoplay off → stop', () => {
    expect(afterEpisodeEnd(list(10), 10, true)).toEqual({ kind: 'stop' });
    expect(afterEpisodeEnd(list(10), 3, false)).toEqual({ kind: 'stop' });
  });
});

describe('phone Player helpers', () => {
  it('keeps players for the previous, active and next episode only', () => {
    expect([10, 11, 12, 13, 14].filter((episode) => hasPlayerAt(episode, 12))).toEqual([11, 12, 13]);
  });

  it('clamps swipes and steps to the released episodes', () => {
    expect(clampEpisode(0, 20)).toBe(1);
    expect(clampEpisode(21, 20)).toBe(20);
    expect(clampEpisode(5, 0)).toBe(1);
  });

  it('?ep= (locked ones too) wins; otherwise the saved episode, else EP 1', () => {
    const detail = { episodes: list(20, 5), progress: { episodeNumber: 3, positionSeconds: 5, durationSeconds: 60 } };
    expect(openingEpisode(detail, '9')).toBe(9);
    expect(openingEpisode(detail, '99')).toBe(3);
    expect(openingEpisode(detail, 'abc')).toBe(3);
    expect(openingEpisode({ ...detail, progress: null }, undefined)).toBe(1);
  });

  it('builds the Next line and its spoken form', () => {
    const completed = { episodeCount: 60, status: 'completed' as const };
    expect(nextLine(completed, list(60, 13), 12)).toEqual({
      text: 'EP 12 / 60 · Next: EP 13 (locked)',
      label: 'Episode 12 of 60. Next: episode 13, locked',
    });
    expect(nextLine(completed, list(60, 13), 3).text).toBe('EP 3 / 60 · Next: EP 4');
    expect(nextLine(completed, list(60), 60).text).toBe('EP 60 / 60 · Last episode');
    expect(nextLine({ episodeCount: 50, status: 'ongoing' }, list(20), 20).text).toBe('EP 20 / 50 · Latest episode');
  });
});
