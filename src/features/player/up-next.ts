import { UP_NEXT_COPY, UP_NEXT_TIMING } from '@/constants/player';
import { afterEpisodeEnd } from '@/features/player/episode-end';
import type { Series } from '@/types/home';
import type { PlayerFocus, SeriesEpisode } from '@/types/series';

/**
 * What the Player shows over a finished episode (wireframe 3.5). Phone and desktop hold one of
 * these for the episode on screen; any move to another episode resets it to `none`.
 */
export type UpNextState =
  | { kind: 'none' }
  /**
   * The next episode is open. `counting`: the 5 s countdown runs (autoplay on, no native screen
   * reader, 3.5-G / M). Without it the card waits for Play now.
   */
  | { kind: 'upNext'; episode: number; remaining: number; counting: boolean; autoplayOff: boolean }
  /** After Cancel / Dismiss, or after leaving the screen mid-countdown: Watch again + Next (3.5-B). */
  | { kind: 'cancelled'; episode: number }
  /** The last released episode: "You finished it" / "You're all caught up" (3.5-D). */
  | { kind: 'finished' };

export const UP_NEXT_NONE: UpNextState = { kind: 'none' };

export type EpisodeEndResult = {
  state: UpNextState;
  /** The next episode is locked: open the Unlock sheet / dialog, as 3.2 does (3.5-A). */
  unlock: number | null;
};

/**
 * The end of an episode, through 3.2's seam. `afterEpisodeEnd` is asked with autoplay on so its
 * answer is about the episodes only; the setting then decides whether the card counts down.
 */
export function upNextAfterEnd(
  episodes: readonly Pick<SeriesEpisode, 'number' | 'isLocked'>[],
  ended: number,
  { autoplayNext, screenReader }: { autoplayNext: boolean; screenReader: boolean },
): EpisodeEndResult {
  const outcome = afterEpisodeEnd(episodes, ended, true);
  if (outcome.kind === 'locked') return { state: UP_NEXT_NONE, unlock: outcome.episode };
  if (outcome.kind === 'stop') return { state: { kind: 'finished' }, unlock: null };
  return {
    state: {
      kind: 'upNext',
      episode: outcome.episode,
      remaining: UP_NEXT_TIMING.countdownSeconds,
      counting: autoplayNext && !screenReader,
      autoplayOff: !autoplayNext,
    },
    unlock: null,
  };
}

/** One second of the countdown. Only a running countdown changes; it never goes below 0. */
export function tickUpNext(state: UpNextState): UpNextState {
  if (state.kind !== 'upNext' || !state.counting || state.remaining <= 0) return state;
  return { ...state, remaining: state.remaining - 1 };
}

/** The countdown reached 0: the episode to play now, else null. */
export function upNextDue(state: UpNextState): number | null {
  return state.kind === 'upNext' && state.counting && state.remaining <= 0 ? state.episode : null;
}

/** Cancel / Dismiss, or leaving the screen during Up next. Other states stay as they are. */
export function cancelUpNext(state: UpNextState): UpNextState {
  return state.kind === 'upNext' ? { kind: 'cancelled', episode: state.episode } : state;
}

/** "UP NEXT · PLAYING IN 5", "UP NEXT · PAUSED", or "UP NEXT" without a countdown. Text only (3.5-J). */
export function upNextLabel(state: Extract<UpNextState, { kind: 'upNext' }>, paused: boolean): string {
  if (!state.counting) return UP_NEXT_COPY.label;
  const tail = paused ? UP_NEXT_COPY.paused : UP_NEXT_COPY.playingIn(state.remaining);
  return `${UP_NEXT_COPY.label}${UP_NEXT_COPY.separator}${tail}`;
}

/** Read once when the card appears, never per second (3.5-H). */
export function upNextAnnouncement(state: Extract<UpNextState, { kind: 'upNext' }>): string {
  return UP_NEXT_COPY.announcement(state.episode, state.counting ? state.remaining : null);
}

/** Heading and line for the last released episode: completed vs ongoing (3.5-D). */
export function finishedCopy(series: Pick<Series, 'title' | 'status' | 'episodeCount' | 'releasedEpisodeCount'>) {
  if (series.status === 'completed') {
    return {
      heading: UP_NEXT_COPY.finishedHeading,
      body: UP_NEXT_COPY.finishedBody(series.title, series.releasedEpisodeCount),
    };
  }
  const nextEpisode = series.releasedEpisodeCount + 1;
  return {
    heading: UP_NEXT_COPY.caughtUpHeading,
    body:
      nextEpisode <= series.episodeCount
        ? UP_NEXT_COPY.caughtUpBody(nextEpisode, series.episodeCount)
        : UP_NEXT_COPY.caughtUpBodyNoNext,
  };
}

/**
 * The 3 similar series under "You finished it" (3.5-E): the first of the Series page's own
 * "More like this" list (same genre, then shared tags, then the rest), never this series.
 */
export function similarSeries(
  related: readonly Series[],
  currentId: string,
  limit: number = UP_NEXT_TIMING.similarCount,
): Series[] {
  return related.filter((series) => series.id !== currentId).slice(0, limit);
}

export type UpNextKeyAction = 'playNow' | 'cancel';

/**
 * Web keys while Up next shows (3.5-I): Enter → Play now, Escape → Cancel. Enter is left alone
 * when a button or link has focus (it presses that one); modifier combos are never taken.
 */
export function upNextKeyAction(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  focus: PlayerFocus,
): UpNextKeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === 'Escape') return 'cancel';
  if (event.key === 'Enter' && (focus === 'body' || focus === 'player')) return 'playNow';
  return null;
}

/** Up next keys are on under the same rule as the player shortcuts (no sheet open, screen visible). */
export function upNextShortcutsOn({
  isWeb,
  isVisible,
  modalOpen,
  state,
}: {
  isWeb: boolean;
  isVisible: boolean;
  modalOpen: boolean;
  state: UpNextState;
}): boolean {
  return isWeb && isVisible && !modalOpen && state.kind === 'upNext';
}
