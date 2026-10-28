import { PHONE_PLAYER_COPY } from '@/constants/player';
import { currentEpisodeOf, parseEpisodeParam } from '@/features/series/series-detail';
import type { Series } from '@/types/home';
import type { SeriesDetail, SeriesEpisode } from '@/types/series';

/** Pager pages that keep a player: the previous one (warm for a swipe back), the active one and the next (preloaded). At most 3 (3.2 §1.1). */
export const PLAYER_WINDOW = { behind: 1, ahead: 1 } as const;

export function hasPlayerAt(episode: number, active: number): boolean {
  return episode >= active - PLAYER_WINDOW.behind && episode <= active + PLAYER_WINDOW.ahead;
}

/** An episode number kept inside the released episodes (swiping past EP 1 or the last stays put). */
export function clampEpisode(episode: number, count: number): number {
  if (count <= 0) return 1;
  return Math.min(Math.max(1, Math.round(episode)), count);
}

/**
 * The episode the Player opens on (3.2 §1.1): `?ep=N` when it's a released episode (locked ones
 * included — they show the locked state and the Unlock sheet), otherwise the saved episode, else EP 1.
 */
export function openingEpisode(detail: Pick<SeriesDetail, 'progress' | 'episodes'>, param: unknown): number {
  return parseEpisodeParam(param, detail.episodes.length) ?? currentEpisodeOf(detail);
}

/** "EP 12 / 60 · Next: EP 13 (locked)" and its spoken form (3.2 §2). */
export function nextLine(series: Pick<Series, 'episodeCount' | 'status'>, episodes: readonly SeriesEpisode[], episode: number) {
  const next = episodes.find((candidate) => candidate.number === episode + 1);
  const position = PHONE_PLAYER_COPY.position(episode, series.episodeCount);
  const spokenPosition = PHONE_PLAYER_COPY.positionLabel(episode, series.episodeCount);
  const end = series.status === 'completed' ? PHONE_PLAYER_COPY.lastEpisode : PHONE_PLAYER_COPY.latestEpisode;
  const tail = next ? PHONE_PLAYER_COPY.next(next.number, next.isLocked) : end;
  const spokenTail = next ? PHONE_PLAYER_COPY.nextLabel(next.number, next.isLocked) : end;
  return {
    text: `${position}${PHONE_PLAYER_COPY.separator}${tail}`,
    label: `${spokenPosition}. ${spokenTail}`,
  };
}

/**
 * Web shortcuts (Space, ← / →, ↑ / ↓) on the phone Player: only while the screen is visible and no
 * sheet (Unlock, Episodes) is open over it (3.2, 3.3).
 */
export function playerShortcutsOn({ isWeb, isVisible, modalOpen }: { isWeb: boolean; isVisible: boolean; modalOpen: boolean }): boolean {
  return isWeb && isVisible && !modalOpen;
}
