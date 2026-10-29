import { NOTIFICATIONS_COPY, NOTIFICATIONS_LIMITS } from '@/constants/notifications';
import { playerHref, ROUTES, seriesHref } from '@/constants/routes';
import { SERIES_COPY } from '@/constants/series';
import { relativeTime } from '@/features/history/history';
import type { Series } from '@/types/home';
import type { SavedSeriesMeta } from '@/types/my-list';
import type {
  NotificationItem,
  NotificationMap,
  NotificationTarget,
  StoredNotification,
} from '@/types/notifications';

/**
 * Notifications rules (5.3). Pure: no React, no storage. The hook feeds in the saves store
 * (My List), the catalogue from Home's feed query and the stored notifications.
 */

const DAY_MS = 86_400_000;

// ── Ids (5.3-F) ──────────────────────────────────────────────────────────────

/** One id per release: a later release gets a new id, so it shows again as unread. */
export const newEpisodesId = (seriesId: string, releasedEpisodeCount: number) =>
  `new-eps:${seriesId}:${releasedEpisodeCount}`;
export const seriesCompleteId = (seriesId: string) => `series-complete:${seriesId}`;
export const vipRenewalId = (key: string) => `vip-renewal:${key}`;

// ── Derivation (5.3-A, B, C) ─────────────────────────────────────────────────

type DeriveInput = {
  savedIds: Readonly<Record<string, true>>;
  savedMeta: Readonly<Record<string, SavedSeriesMeta>>;
  catalogue: readonly Series[];
  now: Date;
};

/**
 * What My List says is new right now, as unread notifications timed `now`:
 * - **New episodes:** saved, ongoing, more episodes out than when the viewer last saw it (5.3-B).
 *   Unlike My List's "New EPs" (5.1-D) it doesn't wait for the viewer to have watched them all.
 * - **Series complete:** saved while still coming out, now completed with every episode out (5.3-C).
 *   It stands in for the last batch's New-episodes row.
 * Saves without a seen count (from before 5.1) and series missing from the catalogue give nothing.
 */
export function deriveNotifications({ savedIds, savedMeta, catalogue, now }: DeriveInput): StoredNotification[] {
  const createdAt = now.toISOString();
  const found: StoredNotification[] = [];
  for (const seriesId of Object.keys(savedIds)) {
    const series = catalogue.find((candidate) => candidate.id === seriesId);
    const seen = savedMeta[seriesId]?.seenReleasedCount;
    if (!series || seen === undefined || !Number.isFinite(seen)) continue;
    const released = series.releasedEpisodeCount;
    if (series.status === 'completed') {
      if (released >= series.episodeCount && seen < series.episodeCount) {
        found.push({ id: seriesCompleteId(seriesId), type: 'seriesComplete', seriesId, createdAt, readAt: null });
      }
      continue;
    }
    if (released > seen) {
      found.push({
        id: newEpisodesId(seriesId, released),
        type: 'newEpisodes',
        seriesId,
        fromEpisode: Math.max(1, seen + 1),
        toEpisode: released,
        createdAt,
        readAt: null,
      });
    }
  }
  return found;
}

type State = { items: NotificationMap; retiredIds: readonly string[] };

/**
 * Adds newly found notifications. Known ids (stored or retired) are left alone, so read state and
 * times survive recomputing. A new release replaces an **unread** older New-episodes row for the
 * same series (one unread per series, 5.3-B); read ones stay. Returns `state` itself when nothing
 * changed, so the store doesn't write.
 */
export function addFound(state: State, found: readonly StoredNotification[], now: Date): State {
  const known = new Set([...Object.keys(state.items), ...state.retiredIds]);
  const fresh = found.filter((notification) => !known.has(notification.id));
  if (fresh.length === 0) return state;
  const items: Record<string, StoredNotification> = { ...state.items };
  for (const notification of fresh) {
    if (notification.type === 'newEpisodes') {
      for (const existing of Object.values(items)) {
        if (existing.type === 'newEpisodes' && existing.seriesId === notification.seriesId && existing.readAt === null) {
          delete items[existing.id];
        }
      }
    }
    items[notification.id] = notification;
  }
  return prune({ items, retiredIds: state.retiredIds }, now);
}

const timeOf = (iso: string | null | undefined) => {
  const parsed = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Newest first; equal times by id so the order is stable. */
const newestFirst = (a: StoredNotification, b: StoredNotification) =>
  timeOf(b.createdAt) - timeOf(a.createdAt) || a.id.localeCompare(b.id);

/**
 * Keeps the newest 50 rows younger than 90 days (5.3-I). Dropped ids are remembered (up to 200)
 * so a condition that still holds isn't announced again (5.3-R).
 */
type Limits = { maxItems: number; maxAgeDays: number; maxRetiredIds: number };

export function prune(state: State, now: Date, limits: Limits = NOTIFICATIONS_LIMITS): State {
  const oldest = now.getTime() - limits.maxAgeDays * DAY_MS;
  const sorted = Object.values(state.items).sort(newestFirst);
  const kept = sorted.filter((notification) => timeOf(notification.createdAt) >= oldest).slice(0, limits.maxItems);
  if (kept.length === sorted.length) return state;
  const keptIds = new Set(kept.map((notification) => notification.id));
  const dropped = sorted.filter((notification) => !keptIds.has(notification.id)).map((notification) => notification.id);
  const retiredIds = [...dropped, ...state.retiredIds.filter((id) => !dropped.includes(id))].slice(0, limits.maxRetiredIds);
  return { items: Object.fromEntries(kept.map((notification) => [notification.id, notification])), retiredIds };
}

// ── Read state (5.3-G, H) ────────────────────────────────────────────────────

/** Marks one row read. Unknown or already-read ids return `items` itself. */
export function markRead(items: NotificationMap, id: string, now: Date): NotificationMap {
  const notification = items[id];
  if (!notification || notification.readAt !== null) return items;
  return { ...items, [id]: { ...notification, readAt: now.toISOString() } };
}

/** Marks every unread row read (5.3-H). Nothing unread → `items` itself. */
export function markAllRead(items: NotificationMap, now: Date): NotificationMap {
  const unread = Object.values(items).filter((notification) => notification.readAt === null);
  if (unread.length === 0) return items;
  const readAt = now.toISOString();
  return { ...items, ...Object.fromEntries(unread.map((notification) => [notification.id, { ...notification, readAt }])) };
}

// ── Copy (5.3-D) ─────────────────────────────────────────────────────────────

type Copy = { lead: string; body: string; spokenBody: string };

export function notificationCopy(notification: StoredNotification, series: Series | null): Copy {
  const title = series?.title ?? '';
  switch (notification.type) {
    case 'newEpisodes': {
      const from = notification.fromEpisode ?? 1;
      const to = notification.toEpisode ?? from;
      const single = to <= from;
      return {
        lead: NOTIFICATIONS_COPY.newEpisodesLead,
        body: single ? NOTIFICATIONS_COPY.newEpisodesSingle(title, from) : NOTIFICATIONS_COPY.newEpisodesRange(title, from, to),
        spokenBody: single
          ? NOTIFICATIONS_COPY.newEpisodesSingleLong(title, from)
          : NOTIFICATIONS_COPY.newEpisodesRangeLong(title, from, to),
      };
    }
    case 'seriesComplete': {
      const body = NOTIFICATIONS_COPY.seriesComplete(title);
      return { lead: NOTIFICATIONS_COPY.seriesCompleteLead, body, spokenBody: body };
    }
    case 'vipRenewal':
      return { lead: NOTIFICATIONS_COPY.vipRenewalLead, body: NOTIFICATIONS_COPY.vipRenewal, spokenBody: NOTIFICATIONS_COPY.vipRenewal };
    case 'rewardsReminder':
      return {
        lead: NOTIFICATIONS_COPY.rewardsReminderLead,
        body: NOTIFICATIONS_COPY.rewardsReminder,
        spokenBody: NOTIFICATIONS_COPY.rewardsReminder,
      };
  }
}

// ── Deep links (5.3-E) ───────────────────────────────────────────────────────

/**
 * - New episodes → the Player at the first new episode. A locked one opens the Player's Unlock
 *   sheet (desktop: the Series page's Unlock window), as 5.1-G.
 * - Series complete → the Series page.
 * - VIP → "Subscription feature is coming soon" (no payments).
 * - Rewards reminder → the Rewards tab.
 * Both series rows also mark the series' released episodes as seen for My List (5.1-D).
 */
export function notificationTarget(notification: StoredNotification, series: Series | null): NotificationTarget {
  const seen = series ? { seriesId: series.id, releasedEpisodeCount: series.releasedEpisodeCount } : null;
  switch (notification.type) {
    case 'newEpisodes':
      return series
        ? { kind: 'route', href: playerHref(series.id, notification.fromEpisode ?? 1), markSeen: seen }
        : { kind: 'route', href: ROUTES.home, markSeen: null };
    case 'seriesComplete':
      return series
        ? { kind: 'route', href: seriesHref(series.id), markSeen: seen }
        : { kind: 'route', href: ROUTES.home, markSeen: null };
    case 'vipRenewal':
      return { kind: 'toast', message: SERIES_COPY.subscriptionSoon };
    case 'rewardsReminder':
      return { kind: 'route', href: ROUTES.rewards, markSeen: null };
  }
}

// ── The list (5.3-I) ─────────────────────────────────────────────────────────

const needsSeries = (notification: StoredNotification) =>
  notification.type === 'newEpisodes' || notification.type === 'seriesComplete';

/**
 * Rows newest first. Series rows whose series is no longer in the catalogue are skipped (and so
 * not counted as unread), like `buildMyList` (5.3-E).
 */
export function buildNotificationList(items: NotificationMap, catalogue: readonly Series[]): NotificationItem[] {
  const rows: NotificationItem[] = [];
  for (const notification of Object.values(items).sort(newestFirst)) {
    const series = notification.seriesId
      ? (catalogue.find((candidate) => candidate.id === notification.seriesId) ?? null)
      : null;
    if (needsSeries(notification) && !series) continue;
    rows.push({
      notification,
      series,
      unread: notification.readAt === null,
      ...notificationCopy(notification, series),
      target: notificationTarget(notification, series),
    });
  }
  return rows;
}

export function unreadCount(rows: readonly Pick<NotificationItem, 'unread'>[]): number {
  return rows.filter((row) => row.unread).length;
}

// ── Text on screen and for screen readers ────────────────────────────────────

/** "2 h ago" under the text (5.2-B rules); '' when the time is unknown. */
export function timeLine(item: Pick<NotificationItem, 'notification'>, now: Date): string {
  return relativeTime(item.notification.createdAt, now)?.short ?? '';
}

/**
 * One name per row: "Unread. New episodes: Monsoon Hearts episodes 61 to 70 are out. 2 hours ago."
 * Read rows drop "Unread.", so the state isn't shown by the dot alone (5.3-G).
 */
export function rowName(item: Pick<NotificationItem, 'notification' | 'unread' | 'lead' | 'spokenBody'>, now: Date): string {
  const when = relativeTime(item.notification.createdAt, now);
  const parts = [item.unread ? NOTIFICATIONS_COPY.unread : null, `${item.lead}: ${item.spokenBody}.`, when ? `${capitalise(when.long)}.` : null];
  return parts.filter(Boolean).join(' ');
}

const capitalise = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);

/** The bell's name (5.3-K): "Notifications, 2 unread" or "Notifications". */
export function bellName(count: number): string {
  return count > 0 ? NOTIFICATIONS_COPY.bellLabelUnread(count) : NOTIFICATIONS_COPY.bellLabel;
}

/** Web keys on the screen: Escape goes back (5.3-M). */
export function notificationsKeyAction(key: string): 'back' | null {
  return key === 'Escape' ? 'back' : null;
}
