type EpisodeLock = { number: number; isLocked: boolean };

/** What happens when an episode plays to its end (wireframe 3.2 rule 2). */
export type EpisodeEndOutcome =
  /** The next episode is open: page to it and play from 0. 3.5 "Up next" will put its countdown here. */
  | { kind: 'advance'; episode: number }
  /** The next episode is locked: stay, stop, open the Unlock sheet. */
  | { kind: 'locked'; episode: number }
  /** Last released episode (3.5 "You finished it" later), or autoplay is off: stop. */
  | { kind: 'stop' };

/**
 * The single seam for "after an episode" (3.2-H). Pure; phone and desktop both call it, and 3.5
 * replaces only the `advance` branch's handling with a countdown.
 */
export function afterEpisodeEnd(
  episodes: readonly EpisodeLock[],
  ended: number,
  autoplayNext: boolean,
): EpisodeEndOutcome {
  const next = episodes.find((episode) => episode.number === ended + 1);
  if (!next) return { kind: 'stop' };
  // A locked next episode always opens the sheet: that's the paywall, not autoplay.
  if (next.isLocked) return { kind: 'locked', episode: next.number };
  return autoplayNext ? { kind: 'advance', episode: next.number } : { kind: 'stop' };
}
