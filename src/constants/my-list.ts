import { Layout } from '@/constants/theme';

/** My List (5.1). */

export const MY_LIST_COPY = {
  title: 'My List',
  edit: 'Edit',
  done: 'Done',
  editLabel: 'Edit My List',
  doneLabel: 'Done editing',
  tabsLabel: 'My List sections',
  saved: 'Saved',
  history: 'History',
  liked: 'Liked',
  likedEmptyTitle: 'Nothing liked yet',
  likedEmptyBody: 'Tap the heart on a series you love and it will show up here.',
  loading: 'Loading My List',
  // Status lines (wireframe 5.1).
  episodeProgress: (episode: number, total: number) => `EP ${episode} / ${total}`,
  notStarted: 'Not started',
  newEpisodes: 'New EPs',
  finished: 'Finished',
  // Spoken forms.
  episodeProgressLong: (episode: number, total: number) => `episode ${episode} of ${total}`,
  notStartedLong: 'not started',
  newEpisodesLong: 'new episodes',
  finishedLong: 'finished',
  resume: 'Resume.',
  // Edit mode (5.1-H).
  selectAll: 'Select all',
  deselectAll: 'Deselect all',
  remove: (count: number) => (count > 0 ? `Remove (${count})` : 'Remove'),
  removeLabel: (count: number) => (count === 1 ? 'Remove 1 series' : `Remove ${count} series`),
  removed: (count: number) => (count === 1 ? '1 series removed' : `${count} series removed`),
  undo: 'Undo',
  undoLabel: (count: number) => (count === 1 ? 'Undo, put 1 series back' : `Undo, put ${count} series back`),
  restored: (count: number) => (count === 1 ? '1 series put back' : `${count} series put back`),
  // Empty state (5.1-I).
  emptyTitle: 'Your list is empty',
  emptyBody: 'Tap the bookmark on any series to save it here.',
  goHome: 'Go to Home',
} as const;

export const MY_LIST_TIMING = {
  /** How long Undo stays after Remove (5.1-H). */
  undoMs: 5000,
} as const;

export const MY_LIST_LAYOUT = {
  /** Wireframe 5.1: big title on the left. */
  titleFontSize: 28,
  wideTitleFontSize: 40,
  headerHeight: 56,
  headerActionFontSize: 16,
  segmentHeight: Layout.minTouchTarget,
  segmentRadius: 999,
  segmentBorderWidth: 1.5,
  segmentFontSize: 15,
  /** Desktop: the segmented control doesn't stretch across the page. */
  wideSegmentMaxWidth: 480,
  /**
   * Desktop sizes (2026-12): My List read small in its panel, so posters, gaps, tabs and text all
   * step up. Posters are at least this wide (5 a row in the panel), between 3 and 6 columns.
   */
  wideMinPosterWidth: 200,
  wideMinColumns: 3,
  wideMaxColumns: 6,
  wideCardGap: 16,
  wideSegmentHeight: 52,
  wideSegmentFontSize: 17,
  wideHeaderActionFontSize: 18,
  wideCardTitleFontSize: 16,
  wideCardMetaFontSize: 14,
  rowGap: 20,
  sectionGap: 16,
  checkSize: 26,
  checkInset: 6,
  checkBorderWidth: 2,
  editBarPadding: 12,
  buttonHeight: Layout.minTouchTarget,
  /** Desktop edit bar buttons (5.1-L). */
  wideEditButtonWidth: 180,
  buttonRadius: 999,
  buttonFontSize: 15,
  emptyIconSize: 48,
  emptyTitleFontSize: 20,
  bodyFontSize: 15,
  minTouchTarget: Layout.minTouchTarget,
  toastGap: 12,
} as const;
