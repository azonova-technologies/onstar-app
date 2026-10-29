import { NOTIFICATIONS_COPY } from '@/constants/notifications';
import { playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SERIES_COPY } from '@/constants/series';
import { MOCK_HOME_FEED } from '@/data/mock-home';
import { MOCK_SAVED_SERIES } from '@/data/mock-my-list';
import { sampleNotifications } from '@/data/mock-notifications';
import { relativeTime } from '@/features/history/history';
import { myListStatus, progressFromItem } from '@/features/my-list/my-list';
import {
  addFound,
  bellName,
  buildNotificationList,
  deriveNotifications,
  markAllRead,
  markRead,
  newEpisodesId,
  notificationCopy,
  notificationsKeyAction,
  notificationTarget,
  prune,
  rowName,
  seriesCompleteId,
  timeLine,
  unreadCount,
  vipRenewalId,
} from '@/features/notifications/notifications';
import { freeEpisodesOf, isEpisodeLocked, unlockedThrough } from '@/features/series/series-detail';
import type { Series } from '@/types/home';
import type { SavedSeriesMeta } from '@/types/my-list';
import type { NotificationMap, StoredNotification } from '@/types/notifications';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 28 Oct 2026, 15:00 local. */
const NOW = new Date(2026, 9, 28, 15, 0, 0);
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

const catalogue = MOCK_HOME_FEED.catalogue;
const byId = (id: string) => catalogue.find((series) => series.id === id) as Series;
const series = (id: string, overrides: Partial<Series>): Series => ({ ...byId(id), ...overrides });

const saved = (entries: Record<string, number | undefined>) => ({
  savedIds: Object.fromEntries(Object.keys(entries).map((id) => [id, true as const])),
  savedMeta: Object.fromEntries(
    Object.entries(entries).map(([id, seen]) => {
      const meta: SavedSeriesMeta = { savedAt: ago(DAY) };
      if (seen !== undefined) meta.seenReleasedCount = seen;
      return [id, meta];
    }),
  ),
});

const stored = (overrides: Partial<StoredNotification> & Pick<StoredNotification, 'id'>): StoredNotification => ({
  type: 'newEpisodes',
  seriesId: 'monsoon-hearts',
  fromEpisode: 21,
  toEpisode: 30,
  createdAt: ago(HOUR),
  readAt: null,
  ...overrides,
});
const mapOf = (...rows: StoredNotification[]): NotificationMap => Object.fromEntries(rows.map((row) => [row.id, row]));

describe('ids (5.3-F)', () => {
  it('are stable per series and release', () => {
    expect(newEpisodesId('monsoon-hearts', 30)).toBe('new-eps:monsoon-hearts:30');
    expect(seriesCompleteId('ghar-wapsi')).toBe('series-complete:ghar-wapsi');
    expect(vipRenewalId('sample')).toBe('vip-renewal:sample');
  });
});

describe('deriveNotifications (5.3-A…C)', () => {
  const derive = (entries: Record<string, number | undefined>, cat: readonly Series[] = catalogue) =>
    deriveNotifications({ ...saved(entries), catalogue: cat, now: NOW });

  it('New episodes: saved, ongoing, more out than seen → EP seen+1 … released, unread, timed now', () => {
    expect(derive({ 'bengaluru-roommates': 10 })).toEqual([
      {
        id: 'new-eps:bengaluru-roommates:12',
        type: 'newEpisodes',
        seriesId: 'bengaluru-roommates',
        fromEpisode: 11,
        toEpisode: 12,
        createdAt: NOW.toISOString(),
        readAt: null,
      },
    ]);
  });

  it('New episodes: doesn’t wait for the viewer to have watched them all (unlike 5.1-D)', () => {
    // Badla: 30 out, saved at 20; the viewer is only on EP 24.
    expect(derive({ 'badla-second-wife': 20 })).toHaveLength(1);
  });

  it('a single new episode has from = to', () => {
    const [row] = derive({ 'bengaluru-roommates': 11 });
    expect(row).toMatchObject({ fromEpisode: 12, toEpisode: 12 });
  });

  it('nothing when up to date, not saved, no seen count (pre-5.1) or missing from the catalogue', () => {
    expect(derive({ 'monsoon-hearts': 20 })).toEqual([]);
    expect(derive({ 'monsoon-hearts': 25 })).toEqual([]);
    expect(derive({ 'monsoon-hearts': undefined })).toEqual([]);
    expect(derive({ 'gone-series': 1 })).toEqual([]);
    expect(deriveNotifications({ savedIds: {}, savedMeta: {}, catalogue, now: NOW })).toEqual([]);
  });

  it('the first-run sample list finds only Bengaluru Roommates', () => {
    const ids = Object.fromEntries(Object.keys(MOCK_SAVED_SERIES).map((id) => [id, true as const]));
    const found = deriveNotifications({ savedIds: ids, savedMeta: MOCK_SAVED_SERIES, catalogue, now: NOW });
    expect(found.map((row) => row.id)).toEqual(['new-eps:bengaluru-roommates:12']);
  });

  it('Series complete: saved while coming out, now completed with every episode out', () => {
    const cat = [series('monsoon-hearts', { status: 'completed', releasedEpisodeCount: 50, episodeCount: 50 })];
    expect(derive({ 'monsoon-hearts': 20 }, cat)).toEqual([
      { id: 'series-complete:monsoon-hearts', type: 'seriesComplete', seriesId: 'monsoon-hearts', createdAt: NOW.toISOString(), readAt: null },
    ]);
  });

  it('Series complete stands in for the last batch: no New-episodes row too', () => {
    const cat = [series('monsoon-hearts', { status: 'completed', releasedEpisodeCount: 50, episodeCount: 50 })];
    expect(derive({ 'monsoon-hearts': 20 }, cat).map((row) => row.type)).toEqual(['seriesComplete']);
  });

  it('no Series complete when saved after completion, or completed but not all out', () => {
    expect(derive({ 'ghar-wapsi': 45 })).toEqual([]);
    const partial = [series('monsoon-hearts', { status: 'completed', releasedEpisodeCount: 40, episodeCount: 50 })];
    expect(derive({ 'monsoon-hearts': 20 }, partial)).toEqual([]);
  });
});

describe('addFound', () => {
  const empty = { items: {}, retiredIds: [] as string[] };
  const found = (id: string, overrides: Partial<StoredNotification> = {}) => stored({ id, createdAt: NOW.toISOString(), ...overrides });

  it('adds new ids; known ids keep their read state and time', () => {
    const read = stored({ id: 'new-eps:monsoon-hearts:30', readAt: ago(HOUR), createdAt: ago(2 * HOUR) });
    const state = { items: mapOf(read), retiredIds: [] };
    expect(addFound(state, [found('new-eps:monsoon-hearts:30')], NOW)).toBe(state);
    const next = addFound(empty, [found('a')], NOW);
    expect(Object.keys(next.items)).toEqual(['a']);
  });

  it('returns the same state when nothing is new (no store write)', () => {
    expect(addFound(empty, [], NOW)).toBe(empty);
  });

  it('a new release replaces an unread older row for the same series; a read one stays', () => {
    const unreadOld = stored({ id: 'new-eps:monsoon-hearts:25', toEpisode: 25 });
    const next = addFound({ items: mapOf(unreadOld), retiredIds: [] }, [found('new-eps:monsoon-hearts:30')], NOW);
    expect(Object.keys(next.items)).toEqual(['new-eps:monsoon-hearts:30']);

    const readOld = stored({ id: 'new-eps:monsoon-hearts:25', readAt: ago(HOUR) });
    const kept = addFound({ items: mapOf(readOld), retiredIds: [] }, [found('new-eps:monsoon-hearts:30')], NOW);
    expect(Object.keys(kept.items).sort()).toEqual(['new-eps:monsoon-hearts:25', 'new-eps:monsoon-hearts:30']);
  });

  it('other series are untouched', () => {
    const other = stored({ id: 'new-eps:badla-second-wife:30', seriesId: 'badla-second-wife' });
    const next = addFound({ items: mapOf(other), retiredIds: [] }, [found('new-eps:monsoon-hearts:30')], NOW);
    expect(Object.keys(next.items).sort()).toEqual(['new-eps:badla-second-wife:30', 'new-eps:monsoon-hearts:30']);
  });

  it('retired ids are not found again (5.3-R)', () => {
    const state = { items: {}, retiredIds: ['new-eps:monsoon-hearts:30'] };
    expect(addFound(state, [found('new-eps:monsoon-hearts:30')], NOW)).toBe(state);
  });
});

describe('prune (5.3-I)', () => {
  const limits = { maxItems: 3, maxAgeDays: 90, maxRetiredIds: 4 };

  it('keeps the newest rows and remembers the dropped ids', () => {
    const rows = [1, 2, 3, 4, 5].map((n) => stored({ id: `r${n}`, createdAt: ago(n * HOUR) }));
    const next = prune({ items: mapOf(...rows), retiredIds: [] }, NOW, limits);
    expect(Object.keys(next.items).sort()).toEqual(['r1', 'r2', 'r3']);
    expect(next.retiredIds).toEqual(['r4', 'r5']);
  });

  it('drops rows older than 90 days', () => {
    const next = prune({ items: mapOf(stored({ id: 'new' }), stored({ id: 'old', createdAt: ago(91 * DAY) })), retiredIds: [] }, NOW, limits);
    expect(Object.keys(next.items)).toEqual(['new']);
    expect(next.retiredIds).toEqual(['old']);
  });

  it('caps the retired ids, newest first; unchanged state is returned as is', () => {
    const rows = [1, 2, 3, 4, 5].map((n) => stored({ id: `r${n}`, createdAt: ago(n * HOUR) }));
    const next = prune({ items: mapOf(...rows), retiredIds: ['x', 'y', 'z'] }, NOW, limits);
    expect(next.retiredIds).toEqual(['r4', 'r5', 'x', 'y']);
    const small = { items: mapOf(rows[0]), retiredIds: [] };
    expect(prune(small, NOW, limits)).toBe(small);
  });
});

describe('read state (5.3-G, H)', () => {
  const items = mapOf(stored({ id: 'a' }), stored({ id: 'b', readAt: ago(HOUR) }), stored({ id: 'c' }));

  it('markRead marks one; unknown / already read → same map', () => {
    const next = markRead(items, 'a', NOW);
    expect(next.a.readAt).toBe(NOW.toISOString());
    expect(next.c.readAt).toBeNull();
    expect(markRead(items, 'b', NOW)).toBe(items);
    expect(markRead(items, 'nope', NOW)).toBe(items);
  });

  it('markAllRead marks every unread row and keeps earlier read times', () => {
    const next = markAllRead(items, NOW);
    expect(Object.values(next).every((row) => row.readAt !== null)).toBe(true);
    expect(next.b.readAt).toBe(ago(HOUR));
    expect(markAllRead(next, NOW)).toBe(next);
  });
});

describe('copy (5.3-D)', () => {
  const monsoon = byId('monsoon-hearts');

  it('New episodes: range and single', () => {
    expect(notificationCopy(stored({ id: 'x', fromEpisode: 61, toEpisode: 70 }), monsoon)).toEqual({
      lead: 'New episodes',
      body: 'Monsoon Hearts EP 61–70 are out',
      spokenBody: 'Monsoon Hearts episodes 61 to 70 are out',
    });
    expect(notificationCopy(stored({ id: 'x', fromEpisode: 61, toEpisode: 61 }), monsoon)).toEqual({
      lead: 'New episodes',
      body: 'Monsoon Hearts EP 61 is out',
      spokenBody: 'Monsoon Hearts episode 61 is out',
    });
  });

  it('Series complete, VIP renews and Rewards (type only)', () => {
    expect(notificationCopy(stored({ id: 'x', type: 'seriesComplete' }), byId('ghar-wapsi')).body).toBe(
      'Ghar Wapsi in your list has all episodes',
    );
    expect(notificationCopy(stored({ id: 'x', type: 'vipRenewal', seriesId: undefined }), null)).toMatchObject({
      lead: 'VIP renews tomorrow',
      body: 'manage in your store account',
    });
    expect(notificationCopy(stored({ id: 'x', type: 'rewardsReminder', seriesId: undefined }), null).lead).toBe(
      NOTIFICATIONS_COPY.rewardsReminderLead,
    );
  });
});

describe('deep links (5.3-E)', () => {
  it('New episodes → the Player at the first new episode, and marks the series seen', () => {
    const roommates = byId('bengaluru-roommates');
    const target = notificationTarget(stored({ id: 'x', seriesId: roommates.id, fromEpisode: 11, toEpisode: 12 }), roommates);
    expect(target).toEqual({
      kind: 'route',
      href: playerHref('bengaluru-roommates', 11),
      markSeen: { seriesId: 'bengaluru-roommates', releasedEpisodeCount: 12 },
    });
  });

  it('the sample New-episodes row opens a locked episode, so the Player shows the Unlock sheet (3.1-C)', () => {
    const roommates = byId('bengaluru-roommates');
    const progress = progressFromItem(MOCK_HOME_FEED.continueWatching.find((item) => item.series.id === roommates.id));
    expect(isEpisodeLocked(11, freeEpisodesOf(roommates), unlockedThrough(progress))).toBe(true);
  });

  it('Series complete → the Series page; VIP → the coming-soon toast; Rewards → the Rewards tab', () => {
    const ghar = byId('ghar-wapsi');
    expect(notificationTarget(stored({ id: 'x', type: 'seriesComplete', seriesId: ghar.id }), ghar)).toEqual({
      kind: 'route',
      href: seriesHref('ghar-wapsi'),
      markSeen: { seriesId: 'ghar-wapsi', releasedEpisodeCount: 45 },
    });
    expect(notificationTarget(stored({ id: 'x', type: 'vipRenewal' }), null)).toEqual({
      kind: 'toast',
      message: SERIES_COPY.subscriptionSoon,
    });
    expect(notificationTarget(stored({ id: 'x', type: 'rewardsReminder' }), null)).toEqual({
      kind: 'route',
      href: ROUTES.rewards,
      markSeen: null,
    });
  });

  it('markSeen turns My List’s "New EPs" into the usual status (5.1-D interplay)', () => {
    const roommates = byId('bengaluru-roommates');
    const progress = progressFromItem(MOCK_HOME_FEED.continueWatching.find((item) => item.series.id === roommates.id));
    expect(myListStatus(roommates, progress, 10).kind).toBe('newEpisodes');
    const target = notificationTarget(stored({ id: 'x', seriesId: roommates.id }), roommates);
    const seen = target.kind === 'route' ? target.markSeen?.releasedEpisodeCount : undefined;
    expect(myListStatus(roommates, progress, seen).kind).toBe('inProgress');
  });
});

describe('the list', () => {
  it('the first-run sample: three rows newest first, only the first unread', () => {
    const rows = buildNotificationList(sampleNotifications(NOW), catalogue);
    expect(rows.map((row) => row.lead)).toEqual(['New episodes', 'Series complete', 'VIP renews tomorrow']);
    expect(rows.map((row) => row.unread)).toEqual([true, false, false]);
    expect(rows.map((row) => timeLine(row, NOW))).toEqual(['2 h ago', '3 days ago', '4 days ago']);
    expect(rows[0].body).toBe('Bengaluru Roommates EP 11–12 are out');
    expect(unreadCount(rows)).toBe(1);
  });

  it('skips series rows missing from the catalogue (not counted as unread); VIP needs no series', () => {
    const items = mapOf(stored({ id: 'gone', seriesId: 'gone-series' }), stored({ id: 'vip', type: 'vipRenewal', seriesId: undefined }));
    const rows = buildNotificationList(items, catalogue);
    expect(rows.map((row) => row.notification.id)).toEqual(['vip']);
    expect(unreadCount(rows)).toBe(1);
  });

  it('equal times sort by id; broken times go last', () => {
    const items = mapOf(
      stored({ id: 'b', createdAt: ago(HOUR) }),
      stored({ id: 'a', createdAt: ago(HOUR) }),
      stored({ id: 'z', createdAt: 'broken' }),
      stored({ id: 'new', createdAt: ago(1000) }),
    );
    expect(buildNotificationList(items, catalogue).map((row) => row.notification.id)).toEqual(['new', 'a', 'b', 'z']);
  });
});

describe('names and keys', () => {
  const [newRow, completeRow, vipRow] = buildNotificationList(sampleNotifications(NOW), catalogue);

  it('row names carry unread state, the spoken body and the time in full', () => {
    expect(rowName(newRow, NOW)).toBe('Unread. New episodes: Bengaluru Roommates episodes 11 to 12 are out. 2 hours ago.');
    expect(rowName(completeRow, NOW)).toBe('Series complete: Ghar Wapsi in your list has all episodes. 3 days ago.');
    expect(rowName(vipRow, NOW)).toBe('VIP renews tomorrow: manage in your store account. 4 days ago.');
  });

  it('reuses 5.2’s relativeTime as is (5.3-O)', () => {
    expect(timeLine(newRow, NOW)).toBe(relativeTime(newRow.notification.createdAt, NOW)?.short);
    const justNow = { ...newRow, notification: { ...newRow.notification, createdAt: NOW.toISOString() } };
    expect(timeLine(justNow, NOW)).toBe('Just now');
    expect(rowName(justNow, NOW)).toMatch(/Just now\.$/);
  });

  it('a row with an unknown time leaves the time out', () => {
    const broken = { ...completeRow, notification: { ...completeRow.notification, createdAt: 'broken' } };
    expect(timeLine(broken, NOW)).toBe('');
    expect(rowName(broken, NOW)).toBe('Series complete: Ghar Wapsi in your list has all episodes.');
  });

  it('bell name and Escape', () => {
    expect(bellName(0)).toBe('Notifications');
    expect(bellName(2)).toBe('Notifications, 2 unread');
    expect(notificationsKeyAction('Escape')).toBe('back');
    expect(notificationsKeyAction('Enter')).toBeNull();
  });
});
