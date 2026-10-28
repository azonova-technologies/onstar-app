import { playerHref, resumeHref, seriesHref } from '@/constants/routes';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import {
  buildMyList,
  cardName,
  focusAfterRemoval,
  isAllSelected,
  isMyListEmpty,
  myListKeyAction,
  myListProgressFraction,
  myListStatus,
  myListTarget,
  progressFromItem,
  pruneSelection,
  selectedInOrder,
  statusLine,
  toggleSelectAll,
  toggleSelection,
} from '@/features/my-list/my-list';
import { mergeContinueWatching } from '@/features/progress/watch-progress-rules';
import { makeSeries } from '@/test-utils/series';
import type { ContinueWatchingItem } from '@/types/home';
import type { MyListProgress } from '@/types/my-list';

const completed = makeSeries({ id: 'done', title: 'Done Show', episodeCount: 45, releasedEpisodeCount: 45, status: 'completed' });
const ongoing = makeSeries({ id: 'going', title: 'Going Show', episodeCount: 40, releasedEpisodeCount: 12, status: 'ongoing', freeEpisodes: 6 });

const at = (episodeNumber: number, positionSeconds: number, furthestEpisodeNumber = episodeNumber, durationSeconds = 118): MyListProgress => ({
  episodeNumber,
  positionSeconds,
  durationSeconds,
  furthestEpisodeNumber,
});

describe('myListStatus (5.1-B…E)', () => {
  it('no progress → Not started', () => {
    expect(myListStatus(completed, null)).toEqual({ kind: 'notStarted' });
    expect(myListStatus(ongoing, null, 10)).toEqual({ kind: 'notStarted' });
  });

  it('in progress → the resume episode over the planned total, not the furthest', () => {
    expect(myListStatus(completed, at(12, 42))).toEqual({ kind: 'inProgress', episode: 12, total: 45 });
    // Went back to EP 3 after reaching EP 20.
    expect(myListStatus(completed, at(3, 10, 20))).toEqual({ kind: 'inProgress', episode: 3, total: 45 });
  });

  it('completed + last episode watched to the end → Finished', () => {
    expect(myListStatus(completed, at(45, 118))).toEqual({ kind: 'finished' });
    // Within the last 2 s counts (3.2-E).
    expect(myListStatus(completed, at(45, 116.5))).toEqual({ kind: 'finished' });
  });

  it('last episode not finished, or an ongoing series → not Finished', () => {
    expect(myListStatus(completed, at(45, 30))).toEqual({ kind: 'inProgress', episode: 45, total: 45 });
    expect(myListStatus(ongoing, at(12, 118), 12)).toEqual({ kind: 'inProgress', episode: 12, total: 40 });
  });
});

describe('myListStatus — New EPs', () => {
  const seenTen = 10;
  it('shows when the seen episode was watched to the end and more are out (12 > 10)', () => {
    expect(myListStatus(ongoing, at(10, 118, 10), seenTen)).toEqual({ kind: 'newEpisodes', firstNew: 11 });
  });

  it('not when nothing new is out (seen = released)', () => {
    expect(myListStatus(ongoing, at(12, 118, 12), 12).kind).toBe('inProgress');
  });

  it('not when the last seen episode is only half watched', () => {
    expect(myListStatus(ongoing, at(10, 40, 10), seenTen).kind).toBe('inProgress');
  });

  it('not when a new episode was already started elsewhere (furthest past the seen count)', () => {
    expect(myListStatus(ongoing, at(11, 20, 11), seenTen).kind).toBe('inProgress');
  });

  it('not for a save from before 5.1 (no seen count)', () => {
    expect(myListStatus(ongoing, at(10, 118, 10)).kind).toBe('inProgress');
  });

  it('first new episode is seen + 1', () => {
    expect(myListStatus(ongoing, at(10, 118, 10), seenTen)).toEqual({ kind: 'newEpisodes', firstNew: 11 });
  });
});

describe('myListProgressFraction (5.1-F)', () => {
  it('furthest / planned total', () => {
    const progress = at(3, 10, 20);
    expect(myListProgressFraction(completed, progress, myListStatus(completed, progress))).toBeCloseTo(20 / 45);
    const going = at(10, 118, 10);
    expect(myListProgressFraction(ongoing, going, myListStatus(ongoing, going, 10))).toBeCloseTo(10 / 40);
  });

  it('0 when not started, 1 when finished', () => {
    expect(myListProgressFraction(completed, null, { kind: 'notStarted' })).toBe(0);
    expect(myListProgressFraction(completed, at(45, 118), { kind: 'finished' })).toBe(1);
  });

  it('never outside 0–1', () => {
    expect(myListProgressFraction(completed, at(60, 0, 60), { kind: 'inProgress', episode: 60, total: 45 })).toBe(1);
    expect(myListProgressFraction(makeSeries({ episodeCount: 0 }), at(1, 0), { kind: 'inProgress', episode: 1, total: 0 })).toBe(0);
  });
});

describe('myListTarget (5.1-G)', () => {
  it('in progress → the Continue-watching resume link (saved episode and second)', () => {
    const progress = at(12, 42);
    expect(myListTarget(completed, progress, myListStatus(completed, progress))).toEqual({
      href: resumeHref('done'),
      episode: 12,
      playable: true,
    });
  });

  it('not started → EP 1', () => {
    expect(myListTarget(completed, null, { kind: 'notStarted' })).toEqual({ href: playerHref('done', 1), episode: 1, playable: true });
  });

  it('finished → the Series page', () => {
    expect(myListTarget(completed, at(45, 118), { kind: 'finished' })).toEqual({ href: seriesHref('done'), episode: null, playable: true });
  });

  it('New EPs → the first new episode; locked when past the free ones and the viewer’s unlocks', () => {
    const progress = at(10, 118, 10);
    expect(myListTarget(ongoing, progress, { kind: 'newEpisodes', firstNew: 11 })).toEqual({
      href: playerHref('going', 11),
      episode: 11,
      playable: false,
    });
    const generous = makeSeries({ ...ongoing, freeEpisodes: 12 });
    expect(myListTarget(generous, progress, { kind: 'newEpisodes', firstNew: 11 }).playable).toBe(true);
  });

  it('a resume episode is open by the lock rule (unlocked through the furthest)', () => {
    const progress = at(3, 0, 20);
    expect(myListTarget(completed, progress, myListStatus(completed, progress)).playable).toBe(true);
  });
});

describe('progressFromItem', () => {
  it('maps a merged Continue-watching item; furthest at least the last watched', () => {
    const item: ContinueWatchingItem = { series: completed, lastWatched: { seriesId: 'done', number: 12 }, positionSeconds: 42, durationSeconds: 118 };
    expect(progressFromItem(item)).toEqual({ episodeNumber: 12, positionSeconds: 42, durationSeconds: 118, furthestEpisodeNumber: 12 });
    expect(progressFromItem({ series: completed, lastWatched: { seriesId: 'done', number: 2 } })).toEqual({
      episodeNumber: 2,
      positionSeconds: 0,
      durationSeconds: 0,
      furthestEpisodeNumber: 2,
    });
    expect(progressFromItem(undefined)).toBeNull();
  });
});

describe('buildMyList (5.1-A)', () => {
  const a = makeSeries({ id: 'a', title: 'A' });
  const b = makeSeries({ id: 'b', title: 'B' });
  const c = makeSeries({ id: 'c', title: 'C' });

  it('newest save first; ids not in the catalogue are skipped', () => {
    const items = buildMyList({
      savedIds: { a: true, b: true, gone: true, c: true },
      savedMeta: {
        a: { savedAt: '2026-10-01T00:00:00.000Z' },
        b: { savedAt: '2026-10-03T00:00:00.000Z' },
        c: { savedAt: '2026-10-02T00:00:00.000Z' },
        gone: { savedAt: '2026-10-09T00:00:00.000Z' },
      },
      catalogue: [a, b, c],
      progress: [],
    });
    expect(items.map((item) => item.series.id)).toEqual(['b', 'c', 'a']);
  });

  it('saves without a time (from before 5.1) go last, in the order they were saved', () => {
    const items = buildMyList({
      savedIds: { a: true, b: true, c: true },
      savedMeta: { c: { savedAt: '2026-10-02T00:00:00.000Z' } },
      catalogue: [a, b, c],
      progress: [],
    });
    expect(items.map((item) => item.series.id)).toEqual(['c', 'a', 'b']);
  });

  it('the sample list shows every status, newest first', () => {
    const progress = mergeContinueWatching(MOCK_HOME_FEED.continueWatching, {}, MOCK_HOME_FEED.catalogue);
    const items = buildMyList({
      savedIds: Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const])),
      savedMeta: MOCK_SAVED_SERIES,
      catalogue: MOCK_HOME_FEED.catalogue,
      progress,
    });
    expect(items.map((item) => [item.series.id, statusLine(item.status)])).toEqual([
      ['ceo-secret-bride', 'EP 12 / 60'],
      ['monsoon-hearts', 'Not started'],
      ['badla-second-wife', 'EP 24 / 70'],
      ['reborn-queen', 'EP 3 / 90'],
      ['bengaluru-roommates', 'New EPs'],
      ['ghar-wapsi', 'Finished'],
    ]);
    expect(items.at(-1)?.progress).toBe(1);
  });
});

describe('copy', () => {
  it('status lines match the wireframe', () => {
    expect(statusLine({ kind: 'inProgress', episode: 12, total: 60 })).toBe('EP 12 / 60');
    expect(statusLine({ kind: 'notStarted' })).toBe('Not started');
    expect(statusLine({ kind: 'newEpisodes', firstNew: 13 })).toBe('New EPs');
    expect(statusLine({ kind: 'finished' })).toBe('Finished');
  });

  it('card names: one full sentence; no action word in Edit mode', () => {
    const series = makeSeries({ title: 'The CEO’s Secret Bride' });
    expect(cardName({ series, status: { kind: 'inProgress', episode: 12, total: 60 } }, false)).toBe(
      'The CEO’s Secret Bride, episode 12 of 60. Resume.',
    );
    expect(cardName({ series, status: { kind: 'inProgress', episode: 12, total: 60 } }, true)).toBe(
      'The CEO’s Secret Bride, episode 12 of 60',
    );
    expect(cardName({ series, status: { kind: 'notStarted' } }, false)).toBe('The CEO’s Secret Bride, not started');
    expect(cardName({ series, status: { kind: 'newEpisodes', firstNew: 11 } }, false)).toBe('The CEO’s Secret Bride, new episodes');
    expect(cardName({ series, status: { kind: 'finished' } }, false)).toBe('The CEO’s Secret Bride, finished');
  });
});

describe('selection (5.1-H)', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ series: makeSeries({ id }) }));

  it('toggles one id', () => {
    expect(toggleSelection([], 'a')).toEqual(['a']);
    expect(toggleSelection(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('select all, then clear when all are selected', () => {
    expect(toggleSelectAll(['b'], items)).toEqual(['a', 'b', 'c']);
    expect(isAllSelected(['a', 'b', 'c'], items)).toBe(true);
    expect(toggleSelectAll(['c', 'a', 'b'], items)).toEqual([]);
    expect(isAllSelected([], [])).toBe(false);
  });

  it('prune drops ids that left the list (same array when nothing changes)', () => {
    const selection = ['a', 'c'];
    expect(pruneSelection(selection, items)).toBe(selection);
    expect(pruneSelection(['a', 'x'], items)).toEqual(['a']);
  });

  it('selected ids come out in grid order', () => {
    expect(selectedInOrder(['c', 'a'], items)).toEqual(['a', 'c']);
  });

  it('focus after removal: first card left, or null for the empty state', () => {
    expect(focusAfterRemoval(items, ['a'])).toBe('b');
    expect(focusAfterRemoval(items, ['a', 'b', 'c'])).toBeNull();
  });

  it('empty check and Escape', () => {
    expect(isMyListEmpty([])).toBe(true);
    expect(isMyListEmpty(items)).toBe(false);
    expect(myListKeyAction('Escape', true)).toBe('exitEdit');
    expect(myListKeyAction('Escape', false)).toBeNull();
    expect(myListKeyAction('Enter', true)).toBeNull();
  });
});
