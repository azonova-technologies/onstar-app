import { ROUTES } from '@/constants/routes';
import { Layout, Scrims, Spacing } from '@/constants/theme';
import type { SeriesStatus } from '@/types/home';

export const HOME_COPY = {
  brand: 'OnStar',
  featuredBadge: 'Featured',
  playFirstEpisode: 'Play EP 1 free',
  myList: 'My List',
  heroRegionLabel: 'Featured series',
  goToSlideLabel: (slideNumber: number, total: number) => `Go to featured series ${slideNumber} of ${total}`,
  continueWatching: 'Continue watching',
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
  /** Desktop hero thumbnail strip: at most this many posters show; arrows page through the rest. */
  stripVisible: 5,
  /** Below this hero width the strip shows fewer posters so it never runs into the title. */
  stripFullWidth: 1280,
  stripNarrowVisible: 3,
  thumbWidth: 96,
  thumbHeight: 136,
  thumbGap: 12,
  /** Desktop slide change: eased cross-fade, Ken Burns zoom on the artwork, text rising this far. */
  /** Transition B (2026-12-11): the new slide fades in over the old one, which stays fully shown until covered. */
  fadeMs: 700,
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
  /** Column of ordinary wide pages (Settings, Genre, Notifications…); phones use the full window. */
  maxContentWidth: 960,
  /** Home, the episode page and the top bar: one wider page, so the episode page is never narrower than Home. */
  pageMaxWidth: 1600,
  /** Cards fully visible per rail (wireframe 2.1 shows 3, desktop shows 7). */
  mobileCardsPerRail: 3,
  wideCardsPerRail: 7,
  posterAspectRatio: 9 / 16,
  mobileGutter: 16,
  wideGutter: 24,
  cardGap: 10,
  sectionGap: 28,
  railTitleFontSize: 18,
  /** Desktop rail headings (Trending, New releases, every genre rail): ReelShort-sized, 700. */
  wideRailTitleFontSize: 24,
  wideRailTitleLineHeight: 30,
  /** Desktop: space between Home sections, so each rail heading has room above it. */
  wideSectionGap: 40,
  brandFontSize: 22,
  heroTitleFontSize: 22,
  wideHeroTitleFontSize: 36,
  bodyFontSize: 14,
  smallFontSize: 12,
  cardTitleFontSize: 13,
  progressHeight: 3,
  posterRadius: 8,
  heroRadius: 14,
  pillMinHeight: Layout.minTouchTarget,
  pillRadius: 999,
  pillBorderWidth: 1.5,
  pillFontSize: 14,
  badgeFontSize: 11,
  minTouchTarget: Layout.minTouchTarget,
} as const;

export const HOME_FOOTER_COPY = {
  legalName: 'OnStar',
  copyright: (year: number) => `© ${year} OnStar`,
  linksLabel: 'Footer',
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
export const CONTINUE_BAR = { height: 72, offset: Spacing.two } as const;
