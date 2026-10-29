import { sampleWatchedAt } from '@/data/mock-home';
import { newEpisodesId, seriesCompleteId, vipRenewalId } from '@/features/notifications/notifications';
import type { NotificationMap } from '@/types/notifications';

/**
 * First-run sample notifications (5.3-A): what the store starts with until something is stored on
 * this device, so every row type in wireframe 5.3 shows. Times count back from app start, like
 * History's sample (5.2-A).
 * - Bengaluru Roommates: saved with 10 out, 12 out now (the same id the rule finds, so it never
 *   shows twice). EP 11 is locked for this viewer, so the Unlock sheet shows.
 * - Ghar Wapsi: Series complete (read). The rule itself wouldn't find it: it was saved complete.
 * - VIP renews tomorrow (read): sample only until payments exist.
 */
export function sampleNotifications(now: Date = new Date()): NotificationMap {
  const newEpisodesAt = sampleWatchedAt({ hours: 2 }, now);
  const completeAt = sampleWatchedAt({ days: 3 }, now);
  const vipAt = sampleWatchedAt({ days: 4 }, now);
  const newEpisodes = newEpisodesId('bengaluru-roommates', 12);
  const complete = seriesCompleteId('ghar-wapsi');
  const vip = vipRenewalId('sample');
  return {
    [newEpisodes]: {
      id: newEpisodes,
      type: 'newEpisodes',
      seriesId: 'bengaluru-roommates',
      fromEpisode: 11,
      toEpisode: 12,
      createdAt: newEpisodesAt,
      readAt: null,
    },
    [complete]: { id: complete, type: 'seriesComplete', seriesId: 'ghar-wapsi', createdAt: completeAt, readAt: completeAt },
    [vip]: { id: vip, type: 'vipRenewal', createdAt: vipAt, readAt: vipAt },
  };
}
