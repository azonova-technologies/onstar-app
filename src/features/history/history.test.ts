import { HISTORY_LAYOUT } from '@/constants/history';
import { resumeHref, seriesHref } from '@/constants/routes';
import { MOCK_HOME_FEED, sampleWatchedAt } from '@/data/mock-home';
import {
  buildHistory,
  clampSwipeOffset,
  focusAfterRemove,
  historyItemFrom,
  historyKeyAction,
  metaLine,
  relativeTime,
  rowName,
  shouldStartSwipe,
  swipeOutcome,
  tabFromParam,
} from '@/features/history/history';
import { mergeContinueWatching } from '@/features/progress/watch-progress-rules';
import type { ContinueWatchingItem, Series } from '@/types/home';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** 28 Oct 2026, 15:00 local. */
const NOW = new Date(2026, 9, 28, 15, 0, 0);
const ago = (ms: number, now: Date = NOW) => new Date(now.getTime() - ms).toISOString();
const rel = (ms: number, now: Date = NOW) => relativeTime(ago(ms, now), now);

const sample = MOCK_HOME_FEED.continueWatching;
const seriesOf = (index: number) => sample[index].series;
const catalogue = MOCK_HOME_FEED.catalogue;
const byId = (id: string) => catalogue.find((series) => series.id === id) as Series;

const entry = (series: Series, overrides: Partial<ContinueWatchingItem> = {}): ContinueWatchingItem => ({
  series,
  lastWatched: { seriesId: series.id, number: 3 },
  positionSeconds: 30,
  durationSeconds: 120,
  updatedAt: ago(2 * HOUR),
  furthestEpisodeNumber: 3,
  ...overrides,
});

describe('relativeTime (5.2-B)', () => {
  it('under a minute → "Just now", also for a time in the future (clock skew)', () => {
    expect(rel(0)?.short).toBe('Just now');
    expect(rel(59_999)?.short).toBe('Just now');
    expect(rel(-5 * MIN)?.short).toBe('Just now');
    expect(rel(0)?.long).toBe('just now');
  });

  it('minutes, then hours (floored), with the spoken forms', () => {
    expect(rel(MIN)).toEqual({ short: '1 min ago', long: '1 minute ago', date: false });
    expect(rel(59 * MIN + 59_000)?.short).toBe('59 min ago');
    expect(rel(HOUR)).toEqual({ short: '1 h ago', long: '1 hour ago', date: false });
    expect(rel(2 * HOUR)?.long).toBe('2 hours ago');
    expect(rel(DAY - 1)?.short).toBe('23 h ago');
  });

  it('24 h or more: calendar days in local time', () => {
    expect(rel(DAY)?.short).toBe('Yesterday');
    // 28th 15:00 − 47 h = 26th 16:00 → two calendar days back.
    expect(rel(47 * HOUR)?.short).toBe('2 days ago');
    expect(rel(6 * DAY)?.short).toBe('6 days ago');
  });

  it('late at night, 47 h back is still "Yesterday" (calendar days, not 24 h blocks)', () => {
    const late = new Date(2026, 9, 28, 23, 30);
    expect(rel(47 * HOUR, late)?.short).toBe('Yesterday');
    const night = new Date(2026, 9, 28, 0, 30);
    expect(rel(25 * HOUR, night)?.short).toBe('2 days ago');
    // …and 2 h back, though it was yesterday's date, is "2 h ago" (hours come first).
    expect(rel(2 * HOUR, night)?.short).toBe('2 h ago');
  });

  it('7 days or more → the date; the year only when it isn\'t this year', () => {
    expect(rel(7 * DAY)).toEqual({ short: '21 Oct', long: '21 October', date: true });
    expect(relativeTime(new Date(2025, 11, 12, 9).toISOString(), NOW)).toEqual({
      short: '12 Dec 2025',
      long: '12 December 2025',
      date: true,
    });
  });

  it('unknown or broken times → null', () => {
    expect(relativeTime(null, NOW)).toBeNull();
    expect(relativeTime(undefined, NOW)).toBeNull();
    expect(relativeTime('not a date', NOW)).toBeNull();
  });
});

describe('sample times (5.2-A)', () => {
  it('anchor to now: 2 h, Yesterday, 3 / 4 / 6 days, then dates', () => {
    const now = new Date(2026, 9, 28, 9, 30);
    const at = (spec: Parameters<typeof sampleWatchedAt>[0]) => relativeTime(sampleWatchedAt(spec, now), now)?.short;
    expect(at({ hours: 2 })).toBe('2 h ago');
    expect(at({ days: 1 })).toBe('Yesterday');
    expect(at({ days: 3 })).toBe('3 days ago');
    expect(at({ days: 6 })).toBe('6 days ago');
    expect(at({ days: 9 })).toBe('19 Oct');
  });

  it('"Yesterday" holds right after midnight too', () => {
    const now = new Date(2026, 9, 28, 0, 1);
    expect(relativeTime(sampleWatchedAt({ days: 1 }, now), now)?.short).toBe('Yesterday');
  });
});

describe('buildHistory (5.2-A)', () => {
  it('the sample: one row per series, newest first, every row state', () => {
    const now = new Date();
    const rows = buildHistory({ progress: sample, hidden: {} });
    expect(rows.map((row) => row.series.id)).toEqual(sample.map((item) => item.series.id));
    const lines = rows.map((row) => metaLine(row, now));
    expect(lines.slice(0, 5)).toEqual([
      'EP 12 · 2 h ago',
      'EP 24 · Yesterday',
      'EP 3 · 3 days ago',
      'EP 36 · 4 days ago',
      'EP 15 · 6 days ago',
    ]);
    expect(lines[5]).toMatch(/^EP 10 · \d{1,2} [A-Z][a-z]{2}( \d{4})?$/);
    expect(lines[6]).toBe('EP 45 · Finished');
  });

  it('newest first by the last save; unknown times last in their old order', () => {
    const [a, b, c, d] = [seriesOf(0), seriesOf(1), seriesOf(2), seriesOf(3)];
    const rows = buildHistory({
      progress: [
        entry(a, { updatedAt: undefined }),
        entry(b, { updatedAt: ago(3 * DAY) }),
        entry(c, { updatedAt: 'broken' }),
        entry(d, { updatedAt: ago(MIN) }),
      ],
      hidden: {},
    });
    expect(rows.map((row) => row.series.id)).toEqual([d.id, b.id, a.id, c.id]);
    expect(rows[2].watchedAt).toBeNull();
  });

  it('removed series are left out (5.2-E)', () => {
    const rows = buildHistory({ progress: sample, hidden: { [seriesOf(0).id]: NOW.toISOString() } });
    expect(rows.map((row) => row.series.id)).not.toContain(seriesOf(0).id);
    expect(rows).toHaveLength(sample.length - 1);
  });

  it('this device\'s progress replaces the sample (the one merge, 3.2 §1.4)', () => {
    const merged = mergeContinueWatching(
      sample,
      {
        [seriesOf(2).id]: {
          episodeNumber: 5,
          positionSeconds: 4,
          durationSeconds: 100,
          updatedAt: new Date().toISOString(),
          furthestEpisodeNumber: 5,
        },
      },
      catalogue,
    );
    const rows = buildHistory({ progress: merged, hidden: {} });
    expect(rows[0].series.id).toBe(seriesOf(2).id);
    expect(metaLine(rows[0], new Date())).toBe('EP 5 · Just now');
  });
});

describe('row model (5.2-B, C, D)', () => {
  const ceo = seriesOf(0);

  it('EP N is the resume episode; the bar is furthest / planned total (5.1-F)', () => {
    const row = historyItemFrom(entry(ceo, { lastWatched: { seriesId: ceo.id, number: 12 }, furthestEpisodeNumber: 15 }));
    expect(row.episode).toBe(12);
    expect(row.progress).toBeCloseTo(15 / ceo.episodeCount);
    expect(row.finished).toBe(false);
  });

  it('Finished: completed series, last episode watched to the end; bar full, meta says Finished', () => {
    const ghar = sample[6].series;
    const row = historyItemFrom(sample[6]);
    expect(ghar.status).toBe('completed');
    expect(row.finished).toBe(true);
    expect(row.progress).toBe(1);
    expect(metaLine(row, NOW)).toBe('EP 45 · Finished');
  });

  it('the last episode not quite finished (more than 2 s and 5 % left) is not Finished', () => {
    const ghar = sample[6].series;
    const row = historyItemFrom(entry(ghar, { lastWatched: { seriesId: ghar.id, number: 45 }, positionSeconds: 60, durationSeconds: 120 }));
    expect(row.finished).toBe(false);
    expect(metaLine(row, NOW)).toBe('EP 45 · 2 h ago');
  });

  it('an ongoing series watched to its last released episode shows a time, not Finished', () => {
    const row = historyItemFrom(sample[5]);
    expect(sample[5].series.status).toBe('ongoing');
    expect(row.finished).toBe(false);
  });

  it('no time known → just "EP N"', () => {
    expect(metaLine(historyItemFrom(entry(ceo, { updatedAt: undefined })), NOW)).toBe('EP 3');
  });

  it('tap targets: in progress resumes (Continue watching\'s link), finished opens the Series page (5.1-G)', () => {
    expect(historyItemFrom(entry(ceo)).target).toEqual({ href: resumeHref(ceo.id), episode: 3, playable: true });
    expect(historyItemFrom(sample[6]).target).toEqual({ href: seriesHref(sample[6].series.id), episode: null, playable: true });
  });

  it('the resume episode is never locked: it counts as unlocked (3.1-C / 3.2-F)', () => {
    const locked = byId(ceo.id);
    const past = locked.freeEpisodes + 5;
    const row = historyItemFrom(entry(locked, { lastWatched: { seriesId: ceo.id, number: past }, furthestEpisodeNumber: 1 }));
    expect(row.target).toEqual({ href: resumeHref(ceo.id), episode: past, playable: true });
  });

  it('names: one per row, full words, with the action', () => {
    expect(rowName(historyItemFrom(entry(ceo, { lastWatched: { seriesId: ceo.id, number: 12 } })), NOW)).toBe(
      `${ceo.title}, episode 12, watched 2 hours ago. Resume.`,
    );
    expect(rowName(historyItemFrom(sample[6]), NOW)).toBe(`${sample[6].series.title}, episode 45, finished. Open series.`);
    expect(rowName(historyItemFrom(entry(ceo, { updatedAt: ago(8 * DAY) })), NOW)).toBe(
      `${ceo.title}, episode 3, watched on 20 October. Resume.`,
    );
    expect(rowName(historyItemFrom(entry(ceo, { updatedAt: undefined })), NOW)).toBe(`${ceo.title}, episode 3. Resume.`);
  });
});

describe('focus after remove', () => {
  const items = [seriesOf(0), seriesOf(1), seriesOf(2)].map((series) => ({ series }));

  it('the row below, else the one above, else the empty state', () => {
    expect(focusAfterRemove(items, seriesOf(0).id)).toBe(seriesOf(1).id);
    expect(focusAfterRemove(items, seriesOf(2).id)).toBe(seriesOf(1).id);
    expect(focusAfterRemove([{ series: seriesOf(0) }], seriesOf(0).id)).toBeNull();
    expect(focusAfterRemove(items, 'unknown')).toBe(seriesOf(0).id);
  });
});

describe('swipe (5.2-E)', () => {
  it('starts only for a mostly sideways drag, left (or right on an open row)', () => {
    expect(shouldStartSwipe(-4, 0, false)).toBe(false);
    expect(shouldStartSwipe(-20, 0, false)).toBe(true);
    expect(shouldStartSwipe(-20, 18, false)).toBe(false);
    expect(shouldStartSwipe(20, 0, false)).toBe(false);
    expect(shouldStartSwipe(20, 0, true)).toBe(true);
  });

  it('clamps between closed and the row\'s width', () => {
    expect(clampSwipeOffset(30, 375)).toBe(0);
    expect(clampSwipeOffset(-100, 375)).toBe(-100);
    expect(clampSwipeOffset(-500, 375)).toBe(-375);
  });

  it('settles: short → closed, past 88 px → open, past half → removed; a fast flick opens', () => {
    const width = 375;
    expect(swipeOutcome(-40, 0, width)).toBe('close');
    expect(swipeOutcome(-HISTORY_LAYOUT.actionWidth, 0, width)).toBe('open');
    expect(swipeOutcome(-187, 0, width)).toBe('open');
    expect(swipeOutcome(-188, 0, width)).toBe('remove');
    expect(swipeOutcome(-30, -0.8, width)).toBe('open');
    expect(swipeOutcome(-4, -0.8, width)).toBe('close');
  });
});

describe('keys and segment param', () => {
  it('Delete / Backspace remove; Escape closes an open row only', () => {
    expect(historyKeyAction('Delete', false)).toBe('remove');
    expect(historyKeyAction('Backspace', false)).toBe('remove');
    expect(historyKeyAction('Escape', true)).toBe('closeSwipe');
    expect(historyKeyAction('Escape', false)).toBeNull();
    expect(historyKeyAction('Enter', false)).toBeNull();
  });

  it('?tab=history opens History; anything else is Saved (5.2-J)', () => {
    expect(tabFromParam('history')).toBe('history');
    expect(tabFromParam(['history'])).toBe('history');
    expect(tabFromParam('liked')).toBe('liked');
    expect(tabFromParam('saved')).toBe('saved');
    expect(tabFromParam(undefined)).toBe('saved');
    expect(tabFromParam('nope')).toBe('saved');
  });
});
