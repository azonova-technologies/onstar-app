import { ROUTES } from '@/constants/routes';
import { Layout, Scrims, Spacing } from '@/constants/theme';
import type { SeriesStatus } from '@/types/home';

export const HOME_COPY = {
  brand: 'OnStar TV',
  featuredBadge: 'Featured',
  playFirstEpisode: 'Play EP 1 free',
  myList: 'My List',
  heroRegionLabel: 'Featured series',
  goToSlideLabel: (slideNumber: number, total: number) => `Go to featured series ${slideNumber} of ${total}`,
  continueWatching: 'Continue watching',
  dismissContinue: 'Dismiss continue watching',
  trending: 'Trending now',
  newReleases: 'New releases',
  seeAll: 'See all',
  seeAllLabel: (railTitle: string) => `See all: ${railTitle}`,
  genreFilterLabel: 'Filter rails by genre',
  allGenres: 'All',
  browseByGenre: 'Browse by genre',
  loading: 'Loading Home',
  errorTitle: 'Couldn’t load Home',
  errorBody: 'Check your connection and try again.',
  offlineTitle: 'You’re offline',
  offlineBody: 'Connect to the internet and try again. Your saved list is waiting.',
  retry: 'Try again',
  emptyFeed: 'Nothing to watch yet. Check back soon.',
  emptyGenreRail: (genre: string) => `No ${genre} series yet.`,
  episodeProgress: (episode: number, total: number) => `EP ${episode} / ${total}`,
  episodeCount: (count: number) => `${count} ${count === 1 ? 'ep' : 'eps'}`,
  episodeCountLong: (count: number) => `${count} ${count === 1 ? 'episode' : 'episodes'}`,
  /** Fewer out than planned: "1 of 5 episodes". */
  episodesOutOf: (released: number, planned: number) => `${released} of ${planned} episodes`,
  newEpisodes: (released: number, total: number) =>
    released < total ? `New · ${released} of ${total} eps` : `New · ${total} eps`,
  rankLabel: (rank: number) => `Number ${rank}`,
  metaSeparator: ' · ',
} as const;

export const HOME_FEED_QUERY_KEY = ['home-feed'] as const;

export const SERIES_STATUS_LABEL: Record<SeriesStatus, string> = {
  ongoing: 'Ongoing',
  completed: 'Completed',
};

/** "See all" targets for the fixed rails; genre rails link to `/genre/[id]` instead. */
export const HOME_RAIL_IDS = {
  continueWatching: 'continue-watching',
  trending: 'trending',
  newReleases: 'new-releases',
} as const;

export const HOME_RAIL_TITLES: Record<string, string> = {
  [HOME_RAIL_IDS.continueWatching]: HOME_COPY.continueWatching,
  [HOME_RAIL_IDS.trending]: HOME_COPY.trending,
  [HOME_RAIL_IDS.newReleases]: HOME_COPY.newReleases,
};

export const HERO_CAROUSEL = {
  autoAdvanceMs: 5000,
  /** Mobile banner shape (wireframe 2.1). */
  mobileAspectRatio: 16 / 9,
  desktopTrailerHeight: 300,
  /** Wide banner: share of the card the poster artwork covers, from the right edge. */
  widePosterFraction: 0.6,
  /** Desktop slide change: eased cross-fade, Ken Burns zoom on the artwork, text rising this far. */
  /** Transition B (2026-12-11): the new slide fades in over the old one, which stays fully shown until covered. */
  fadeMs: 700,
  /** Android / iOS card carousel (2026-12-23), as shares of the screen width. */
  cardWidthFraction: 0.65,
  cardGapFraction: 0.075,
  /** Keeps tablets from drawing a huge card. */
  cardMaxWidth: 360,
  /** The old text leaves first; the new title, tags and Play rise in after a pause, one after another. */
  textOutMs: 150,
  textDelayMs: 220,
  textInMs: 420,
  textStaggerMs: 70,
  kenBurnsScale: 1.04,
  textRise: 12,
  wideTitleFontSize: 46,
  wideTitleLineHeight: 54,
  /** Phone banner with artwork: dark gradient under the title (top → bottom). */
  phoneScrim: Scrims.heroPhone,
} as const;

export const HOME_LAYOUT = {
  /** HomeHeader below the status bar: its top padding, one touch target, bottom padding. */
  phoneHeaderHeight: Spacing.two + Layout.minTouchTarget + Spacing.one,
  /** Column of ordinary wide pages (Settings, Genre, Notifications…); phones use the full window. */
  /** Centered rails (curtains stay visible at the sides on wide theater Home). */
  maxContentWidth: 1140,
  /** Full cards per Home rail / Categories / My List / See-all grid on desktop (no peek cut). */
  wideColumns: 5,
  /** Tablet-width rails / grids. */
  tabletColumns: 4,
  /** Phone grids (rails still peek via `Layout.phoneRailCards`). */
  mobileColumns: 3,
  /** Matches `Layout.posterAspectRatio` (film / book-cover). */
  posterAspectRatio: 3 / 4,
  mobileGutter: 16,
  wideGutter: 32,
  /** Gap between posters — Home rails, Categories, My List, Liked, See all. */
  cardGap: 10,
  sectionGap: 28,
  railTitleFontSize: 18,
  /** Desktop rail headings (Trending, New releases, every genre rail). */
  wideRailTitleFontSize: 28,
  wideRailTitleLineHeight: 34,
  /** Desktop: space between Home sections, so each rail heading has room above it. */
  wideSectionGap: 40,
  brandFontSize: 22,
  heroTitleFontSize: 22,
  wideHeroTitleFontSize: 36,
  bodyFontSize: 14,
  smallFontSize: 12,
  cardTitleFontSize: 13,
  progressHeight: 3,
  posterRadius: 22,
  heroRadius: 14,
  pillMinHeight: Layout.minTouchTarget,
  pillRadius: 999,
  pillBorderWidth: 1.5,
  pillFontSize: 14,
  badgeFontSize: 11,
  minTouchTarget: Layout.minTouchTarget,
} as const;

/**
 * How many posters sit in a Home rail for this rail width.
 * Desktop: exactly `wideColumns` full cards (no fractional peek cut).
 */
export function postersPerRow(railWidth: number): number {
  if (railWidth >= Layout.breakpoints.desktop) return HOME_LAYOUT.wideColumns;
  if (railWidth >= Layout.breakpoints.tablet) return HOME_LAYOUT.tabletColumns;
  return Layout.phoneRailCards;
}

/** Poster width for a row that already excludes gutters (grids) or after subtracting them (rails). */
export function posterCardWidth(innerWidth: number, columns: number, gap: number = HOME_LAYOUT.cardGap): number {
  return Math.floor((innerWidth - gap * (Math.max(1, Math.floor(columns)) - 1)) / columns);
}

/**
 * Integer columns for Categories / My List / Liked / History grids / See all.
 * Same cap as Home desktop rails so poster size matches.
 */
export function gridColumns(innerWidth: number, isWide: boolean): number {
  if (!isWide) return HOME_LAYOUT.mobileColumns;
  const gap = HOME_LAYOUT.cardGap;
  // Floor so a narrow panel drops toward 3; never above Home's wide rail count.
  const minPoster = 140;
  const fit = Math.floor((innerWidth + gap) / (minPoster + gap));
  return Math.min(HOME_LAYOUT.wideColumns, Math.max(HOME_LAYOUT.mobileColumns, fit));
}

export const HOME_FOOTER_COPY = {
  legalName: 'OnStar TV',
  copyright: (year: number) => `© ${year} OnStar TV`,
  tagline: 'Short dramas. Big feelings.',
  linksLabel: 'Footer',
  companyHeading: 'Company',
  getAppHeading: 'Get the app',
  iosApp: 'Get the iOS app',
  androidApp: 'Get the Android app',
} as const;

export const HOME_FOOTER_LINKS = [
  { label: 'About', href: ROUTES.about },
  { label: 'Help', href: ROUTES.help },
  { label: 'Terms', href: ROUTES.terms },
  { label: 'Privacy', href: ROUTES.privacy },
  { label: 'Refund policy', href: ROUTES.refundPolicy },
  { label: 'Contact', href: ROUTES.contact },
] as const;

/** The docked Continue-watching bar: its height and its gap above the tab bar. Home's bottom padding adds both. */
export const CONTINUE_BAR = {
  height: 72,
  offset: Spacing.two,
  /** Phones/tablets dock a narrower bar (same cap as the desktop dock) instead of stretching edge to edge. */
  nativeMaxWidth: 480,
  /** The × hit area overhangs the bar's top edge by this much, so it stays clear of the play button. */
  dismissOverhang: 12,
  /** The visible × disc, inside the larger (Layout.minTouchTarget) hit area. */
  dismissDisc: 24,
} as const;
