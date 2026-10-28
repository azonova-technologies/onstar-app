/** Phone Player (3.2), Unlock sheet and the overflow menu. Shared player copy stays in `series.ts` (`PLAYER_COPY`). */

export const PLAYER_DEFAULTS = {
  /** "Autoplay next episode" until Settings 6.2 exists (3.2-H). */
  autoplayNext: true,
} as const;

export const PHONE_PLAYER_COPY = {
  /** "EP 12 / 60 · Next: EP 13 (locked)" — wireframe 3.2. */
  position: (episode: number, total: number) => `EP ${episode} / ${total}`,
  next: (episode: number, locked: boolean) => `Next: EP ${episode}${locked ? ' (locked)' : ''}`,
  /** Completed series on its last episode; an ongoing one on its newest released episode (3.2-K). */
  lastEpisode: 'Last episode',
  latestEpisode: 'Latest episode',
  separator: ' · ',
  /** Spoken form: "Episode 12 of 60. Next: episode 13, locked". */
  positionLabel: (episode: number, total: number) => `Episode ${episode} of ${total}`,
  nextLabel: (episode: number, locked: boolean) => `Next: episode ${episode}${locked ? ', locked' : ''}`,
  /** Live-region announcements (3.2 §2). */
  episodeAnnouncement: (episode: number, total: number) => `Episode ${episode} of ${total}`,
  lockedAnnouncement: (episode: number) => `Episode ${episode} is locked`,
  // Screen-reader actions on the stage (3.2 §2).
  nextAction: 'Next episode',
  previousAction: 'Previous episode',
  more: 'More options',
  lockedTileBody: 'Unlock this episode to keep watching.',
  unlockButton: 'Unlock',
  unlockButtonLabel: (episode: number) => `Unlock episode ${episode}`,
} as const;

export const PLAYER_MENU_COPY = {
  label: 'Player options',
  goToSeries: 'Go to series page',
  autoplaySettings: 'Autoplay settings',
  autoplaySoon: 'Autoplay settings are coming soon',
  report: 'Report a problem',
  reportSoon: 'Reporting a problem is coming soon',
  close: 'Close menu',
} as const;

export const UNLOCK_COPY = {
  close: 'Close',
  /** The dialog is named by its heading (3.2 §1.3). */
  dialogLabel: (episode: number) => `EP ${episode} is locked`,
} as const;

/** The shared `BottomSheet` shell (3.3): Unlock and Episodes sheets. */
export const SHEET_COPY = {
  close: 'Close',
  handle: 'Swipe down to close',
} as const;

/** Episodes sheet (wireframe 3.3). */
export const EPISODES_SHEET_COPY = {
  heading: 'Episodes',
  /** "[Series title] · 60 episodes · Completed" / "Monsoon Hearts · 20 of 50 released · Ongoing" (3.3-D). */
  released: (released: number, total: number) => `${released} of ${total} released`,
  autoUnlock: 'Auto-unlock next episodes with coins',
} as const;

export const PLAYER_TIMING = {
  /** Swipe-down on the sheet further than this closes it (px). */
  sheetDismissDistance: 80,
} as const;

export const PLAYER_LAYOUT = {
  centrePlaySize: 72,
  railRight: 8,
  /** Space under the rail, above the bottom controls. */
  railBottom: 8,
  sheetRadius: 20,
  sheetHandleWidth: 40,
  sheetHandleHeight: 4,
  dialogMaxWidth: 440,
  /** Episodes sheet: tallest share of the screen; the keys scroll inside it beyond that (3.3). */
  episodesSheetMaxHeight: '85%',
  /** Episodes sheet side padding: 375 − 2 × 16 = 343 px → 6 keys of 50 px with 8 px gaps. */
  episodesSheetPadding: 16,
  checkboxSize: 24,
  menuWidth: 240,
} as const;

/** Up next and "You finished it" (wireframe 3.5). */
export const UP_NEXT_COPY = {
  /** "UP NEXT · PLAYING IN 5"; "UP NEXT · PAUSED" while focus is on the card (3.5-G); "UP NEXT" without a countdown. */
  label: 'UP NEXT',
  playingIn: (seconds: number) => `PLAYING IN ${seconds}`,
  paused: 'PAUSED',
  separator: ' · ',
  /** Spoken once when it appears (3.5-H). */
  announcement: (episode: number, seconds: number | null) =>
    seconds === null ? `Up next: Episode ${episode}` : `Up next: Episode ${episode}, playing in ${seconds} seconds`,
  pausedAnnouncement: 'Countdown paused',
  cardEpisode: (episode: number) => `EP ${episode}`,
  cardLabel: (episode: number, cliffhanger: string | null) =>
    cliffhanger ? `Episode ${episode}. ${cliffhanger}` : `Episode ${episode}`,
  playNow: 'Play now',
  playNowLabel: (episode: number) => `Play episode ${episode} now`,
  cancel: 'Cancel',
  cancelLabel: 'Cancel autoplay',
  /** Autoplay setting off: the card offers the episode without counting down (3.5-M). */
  dismiss: 'Dismiss',
  dismissLabel: 'Dismiss up next',
  /** After Cancel (3.5-B). */
  finishedLabel: (episode: number) => `EP ${episode} FINISHED`,
  watchAgain: 'Watch again',
  watchAgainLabel: (episode: number) => `Watch episode ${episode} again`,
  next: (episode: number) => `Next: EP ${episode}`,
  nextLabel: (episode: number) => `Play next episode, episode ${episode}`,
  /** Last released episode (3.5-D). */
  finishedHeading: 'You finished it',
  caughtUpHeading: 'You’re all caught up',
  finishedBody: (title: string, episodes: number) => `You’ve watched all ${episodes} episodes of ${title}.`,
  caughtUpBody: (nextEpisode: number, total: number) => `EP ${nextEpisode} of ${total} is coming soon. Until then, try these:`,
  caughtUpBodyNoNext: 'New episodes are coming soon. Until then, try these:',
  goToSeries: 'Go to series page',
} as const;

export const UP_NEXT_TIMING = {
  /** Wireframe 3.5: "5-second countdown, then auto-plays". */
  countdownSeconds: 5,
  tickMs: 1000,
  /** Similar series under "You finished it". */
  similarCount: 3,
} as const;

export const UP_NEXT_LAYOUT = {
  /** Dims the finished episode's last frame. */
  scrim: 'rgba(0,0,0,0.6)',
  cardRadius: 14,
  thumbnailWidth: 56,
  buttonHeight: 52,
  labelFontSize: 13,
  labelLetterSpacing: 1.5,
  headingFontSize: 22,
  cardGap: 12,
} as const;
