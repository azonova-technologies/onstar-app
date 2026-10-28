import { EPISODES_SHEET_COPY } from '@/constants/player';
import { SERIES_COPY } from '@/constants/series';
import type { Series } from '@/types/home';
import type { SeriesEpisode } from '@/types/series';

/**
 * Wireframe 3.3 subtitle: "[Series title] · 60 episodes · Completed". An ongoing series counts its
 * released episodes against the planned total, like the grid (3.1-W, 3.2-K):
 * "Monsoon Hearts · 20 of 50 released · Ongoing" (3.3-D).
 */
export function episodesSheetSubtitle(series: Pick<Series, 'title' | 'episodeCount' | 'releasedEpisodeCount' | 'status'>): string {
  const completed = series.status === 'completed';
  const count = completed
    ? SERIES_COPY.episodesLong(series.episodeCount)
    : EPISODES_SHEET_COPY.released(series.releasedEpisodeCount, series.episodeCount);
  return [series.title, count, completed ? SERIES_COPY.completed : SERIES_COPY.ongoing].join(SERIES_COPY.metaSeparator);
}

export type EpisodeKeyAction = 'locked' | 'current' | 'open';

/**
 * What a key in the sheet does (3.3 §Behaviour): a locked one only shows the toast (payments are
 * production-only; no Unlock sheet), the current one closes the sheet, an open one jumps there.
 */
export function episodeKeyAction(episode: Pick<SeriesEpisode, 'number' | 'isLocked'>, current: number): EpisodeKeyAction {
  if (episode.isLocked) return 'locked';
  return episode.number === current ? 'current' : 'open';
}
