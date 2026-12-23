import { PHONE_PLAYER_COPY } from '@/constants/player';
import {
  clampEpisode,
  hasPlayerAt,
  nextLine,
  openingEpisode,
  PLAYER_WINDOW,
  playerShortcutsOn,
} from '@/features/player/phone-player';
import type { SeriesEpisode } from '@/types/series';

const episodes = (count: number, free = 4): SeriesEpisode[] =>
  Array.from({ length: count }, (_, index) => ({ seriesId: 's', number: index + 1, isLocked: index + 1 > free }));

describe('hasPlayerAt (at most 3 players kept)', () => {
  it('keeps the previous, the active and the next episode', () => {
    expect(PLAYER_WINDOW).toEqual({ behind: 1, ahead: 1 });
    const kept = Array.from({ length: 20 }, (_, index) => index + 1).filter((episode) => hasPlayerAt(episode, 10));
    expect(kept).toEqual([9, 10, 11]);
  });

  it('near the start there is no previous page to keep', () => {
    expect(Array.from({ length: 5 }, (_, index) => index + 1).filter((episode) => hasPlayerAt(episode, 1))).toEqual([1, 2]);
  });
});

describe('clampEpisode', () => {
  it('keeps an episode inside 1…count, so swiping past either end stays put', () => {
    expect(clampEpisode(0, 60)).toBe(1);
    expect(clampEpisode(-3, 60)).toBe(1);
    expect(clampEpisode(61, 60)).toBe(60);
    expect(clampEpisode(12, 60)).toBe(12);
  });

  it('rounds a fractional page', () => {
    expect(clampEpisode(12.4, 60)).toBe(12);
    expect(clampEpisode(12.6, 60)).toBe(13);
  });

  it('with no released episodes it is EP 1', () => {
    expect(clampEpisode(5, 0)).toBe(1);
  });
});

describe('openingEpisode (3.2 §1.1)', () => {
  const detail = (progress: { episodeNumber: number } | null, count = 60) => ({
    episodes: episodes(count),
    progress: progress ? { ...progress, positionSeconds: 0, durationSeconds: 0 } : null,
  });

  it('?ep=N wins when it is a released episode, locked ones included', () => {
    expect(openingEpisode(detail({ episodeNumber: 12 }), '7')).toBe(7);
    expect(openingEpisode(detail({ episodeNumber: 12 }), '30')).toBe(30);
  });

  it('an array param uses its first value', () => {
    expect(openingEpisode(detail(null), ['9', '3'])).toBe(9);
  });

  it('otherwise the saved episode, else EP 1', () => {
    expect(openingEpisode(detail({ episodeNumber: 12 }), undefined)).toBe(12);
    expect(openingEpisode(detail(null), undefined)).toBe(1);
  });

  it.each(['abc', '0', '-2', '3.5', '61', '', ' 4'])('ignores the invalid ?ep=%j', (param) => {
    expect(openingEpisode(detail({ episodeNumber: 12 }), param)).toBe(12);
  });

  it('a saved episode beyond what is released is clamped to the last one', () => {
    expect(openingEpisode(detail({ episodeNumber: 99 }, 20), undefined)).toBe(20);
  });
});

describe('nextLine (3.2 §2)', () => {
  const completed = { episodeCount: 60, status: 'completed' as const };
  const ongoing = { episodeCount: 60, status: 'ongoing' as const };

  it('open next episode', () => {
    expect(nextLine(completed, episodes(60), 2)).toEqual({
      text: 'EP 2 / 60 · Next: EP 3',
      label: 'Episode 2 of 60. Next: episode 3',
    });
  });

  it('a locked next episode says so, on screen and aloud', () => {
    expect(nextLine(completed, episodes(60), 4)).toEqual({
      text: 'EP 4 / 60 · Next: EP 5 (locked)',
      label: 'Episode 4 of 60. Next: episode 5, locked',
    });
  });

  it('the last released episode of a completed series is "Last episode"', () => {
    expect(nextLine(completed, episodes(60), 60)).toEqual({
      text: `EP 60 / 60${PHONE_PLAYER_COPY.separator}Last episode`,
      label: 'Episode 60 of 60. Last episode',
    });
  });

  it('the newest released episode of an ongoing series is "Latest episode"', () => {
    expect(nextLine(ongoing, episodes(20), 20)).toEqual({
      text: 'EP 20 / 60 · Latest episode',
      label: 'Episode 20 of 60. Latest episode',
    });
  });
});

describe('playerShortcutsOn', () => {
  it('only on web, while the screen is visible, and with no sheet open over it', () => {
    expect(playerShortcutsOn({ isWeb: true, isVisible: true, modalOpen: false })).toBe(true);
    expect(playerShortcutsOn({ isWeb: false, isVisible: true, modalOpen: false })).toBe(false);
    expect(playerShortcutsOn({ isWeb: true, isVisible: false, modalOpen: false })).toBe(false);
    expect(playerShortcutsOn({ isWeb: true, isVisible: true, modalOpen: true })).toBe(false);
  });
});
