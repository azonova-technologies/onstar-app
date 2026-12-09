import {
  cancelUpNext,
  finishedCopy,
  similarSeries,
  tickUpNext,
  UP_NEXT_NONE,
  upNextAfterEnd,
  upNextAnnouncement,
  upNextDue,
  upNextKeyAction,
  upNextLabel,
  upNextShortcutsOn,
  type UpNextState,
} from '@/features/player/up-next';
import { makeSeries } from '@/test-utils/series';
import type { SeriesEpisode } from '@/types/series';

const list = (count: number, lockedFrom = Infinity): SeriesEpisode[] =>
  Array.from({ length: count }, (_, index) => ({ seriesId: 's', number: index + 1, isLocked: index + 1 >= lockedFrom }));
const ON = { autoplayNext: true, screenReader: false };

const counting = (remaining: number): Extract<UpNextState, { kind: 'upNext' }> => ({
  kind: 'upNext',
  episode: 4,
  remaining,
  counting: true,
  autoplayOff: false,
});

describe('upNextAfterEnd (3.5 over 3.2-H)', () => {
  it('next open → Up next with the configured countdown', () => {
    expect(upNextAfterEnd(list(10, 5), 3, ON)).toEqual({ state: counting(3), unlock: null });
  });

  it('next locked → no Up next, the Unlock sheet (3.5-A), even with autoplay off', () => {
    expect(upNextAfterEnd(list(10, 5), 4, ON)).toEqual({ state: UP_NEXT_NONE, unlock: 5 });
    expect(upNextAfterEnd(list(10, 5), 4, { autoplayNext: false, screenReader: false }).unlock).toBe(5);
  });

  it('last released episode → finished, whatever the setting', () => {
    expect(upNextAfterEnd(list(10), 10, ON).state).toEqual({ kind: 'finished' });
    expect(upNextAfterEnd(list(10), 10, { autoplayNext: false, screenReader: false }).state).toEqual({ kind: 'finished' });
  });

  it('autoplay off → the card without a countdown, offered with Dismiss (3.5-M)', () => {
    expect(upNextAfterEnd(list(10), 3, { autoplayNext: false, screenReader: false }).state).toEqual({
      ...counting(3),
      counting: false,
      autoplayOff: true,
    });
  });

  it('screen reader on → no countdown, so nobody is rushed (3.5-G)', () => {
    expect(upNextAfterEnd(list(10), 3, { autoplayNext: true, screenReader: true }).state).toMatchObject({
      counting: false,
      autoplayOff: false,
    });
  });
});

describe('countdown steps', () => {
  it('5 → 0, one a second, never below 0; due only at 0', () => {
    let state: UpNextState = counting(5);
    const seen: number[] = [];
    for (let step = 0; step < 7; step += 1) {
      state = tickUpNext(state);
      seen.push((state as { remaining: number }).remaining);
    }
    expect(seen).toEqual([4, 3, 2, 1, 0, 0, 0]);
    expect(upNextDue(counting(1))).toBeNull();
    expect(upNextDue(counting(0))).toBe(4);
  });

  it('a card without a countdown never ticks or comes due', () => {
    const waiting = { ...counting(5), counting: false };
    expect(tickUpNext(waiting)).toBe(waiting);
    expect(upNextDue({ ...waiting, remaining: 0 })).toBeNull();
  });

  it('Cancel → cancelled on the same episode; other states unchanged', () => {
    expect(cancelUpNext(counting(3))).toEqual({ kind: 'cancelled', episode: 4 });
    expect(cancelUpNext({ kind: 'finished' })).toEqual({ kind: 'finished' });
    expect(cancelUpNext(UP_NEXT_NONE)).toBe(UP_NEXT_NONE);
  });
});

describe('copy', () => {
  it('label: "UP NEXT · PLAYING IN 5", "UP NEXT · PAUSED", "UP NEXT"', () => {
    expect(upNextLabel(counting(5), false)).toBe('UP NEXT · PLAYING IN 5');
    expect(upNextLabel(counting(2), true)).toBe('UP NEXT · PAUSED');
    expect(upNextLabel({ ...counting(5), counting: false }, false)).toBe('UP NEXT');
  });

  it('announcement: once, with the seconds only when it counts down', () => {
    expect(upNextAnnouncement(counting(5))).toBe('Up next: Episode 4, playing in 5 seconds');
    expect(upNextAnnouncement({ ...counting(5), counting: false })).toBe('Up next: Episode 4');
  });

  it('completed: "You finished it" + all episodes watched', () => {
    const series = makeSeries({ title: 'The CEO’s Secret Bride', status: 'completed', episodeCount: 60, releasedEpisodeCount: 60 });
    expect(finishedCopy(series)).toEqual({
      heading: 'You finished it',
      body: 'You’ve watched all 60 episodes of The CEO’s Secret Bride.',
    });
  });

  it('ongoing: "You’re all caught up" + the next episode is coming soon (3.5-D)', () => {
    const series = makeSeries({ title: 'Monsoon Hearts', status: 'ongoing', episodeCount: 50, releasedEpisodeCount: 20 });
    expect(finishedCopy(series)).toEqual({
      heading: 'You’re all caught up',
      body: 'EP 21 of 50 is coming soon. Until then, try these:',
    });
    const allOut = makeSeries({ status: 'ongoing', episodeCount: 20, releasedEpisodeCount: 20 });
    expect(finishedCopy(allOut).body).toBe('New episodes are coming soon. Until then, try these:');
  });
});

describe('similarSeries (3.5-E)', () => {
  it('the first 3 of the related list, never the current series', () => {
    const related = ['a', 'current', 'b', 'c', 'd'].map((id) => makeSeries({ id }));
    expect(similarSeries(related, 'current').map((series) => series.id)).toEqual(['a', 'b', 'c']);
    expect(similarSeries(related.slice(0, 2), 'current')).toHaveLength(1);
  });
});

describe('web keys (3.5-I)', () => {
  it('Enter → Play now only from the page or the player; Escape → Cancel; modifiers ignored', () => {
    expect(upNextKeyAction({ key: 'Enter' }, 'body')).toBe('playNow');
    expect(upNextKeyAction({ key: 'Enter' }, 'player')).toBe('playNow');
    expect(upNextKeyAction({ key: 'Enter' }, 'playerButton')).toBeNull();
    expect(upNextKeyAction({ key: 'Enter' }, 'outside')).toBeNull();
    expect(upNextKeyAction({ key: 'Escape' }, 'outside')).toBe('cancel');
    expect(upNextKeyAction({ key: 'Enter', metaKey: true }, 'body')).toBeNull();
    expect(upNextKeyAction({ key: ' ' }, 'body')).toBeNull();
  });

  it('on only on web, screen visible, no sheet open, while Up next shows', () => {
    const base = { isWeb: true, isVisible: true, modalOpen: false, state: counting(5) as UpNextState };
    expect(upNextShortcutsOn(base)).toBe(true);
    expect(upNextShortcutsOn({ ...base, isWeb: false })).toBe(false);
    expect(upNextShortcutsOn({ ...base, isVisible: false })).toBe(false);
    expect(upNextShortcutsOn({ ...base, modalOpen: true })).toBe(false);
    expect(upNextShortcutsOn({ ...base, state: { kind: 'finished' } })).toBe(false);
  });
});
