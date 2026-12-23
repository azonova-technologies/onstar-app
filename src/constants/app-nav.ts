import { Layout } from '@/constants/theme';

import { ROUTES } from '@/constants/routes';
import type { AppTab, TopNavLink } from '@/types/app-nav';

/** Wireframe 2.1 bottom tabs, in order. */
export const APP_TABS: readonly AppTab[] = [
  { name: 'home', href: ROUTES.home, label: 'Home', icon: 'home' },
  { name: 'for-you', href: ROUTES.forYou, label: 'For You', icon: 'play' },
  { name: 'my-list', href: ROUTES.myList, label: 'My List', icon: 'bookmark' },
  { name: 'rewards', href: ROUTES.rewards, label: 'Rewards', icon: 'gift' },
  { name: 'profile', href: ROUTES.profile, label: 'Profile', icon: 'person' },
];

/**
 * Desktop wireframe top bar, plus For You (2.2 decision K: the wireframe has no desktop For You,
 * and without a link it would only be reachable by URL). Profile is reached through the avatar.
 */
export const TOP_NAV_LINKS: readonly TopNavLink[] = [
  { id: 'home', label: 'Home', href: ROUTES.home },
  { id: 'for-you', label: 'For You', href: ROUTES.forYou },
  { id: 'browse', label: 'Categories', href: ROUTES.categories },
  { id: 'my-list', label: 'My List', href: ROUTES.myList },
  { id: 'rewards', label: 'Rewards', href: ROUTES.rewards },
];

/** At and above this window width the top bar replaces the bottom tabs. */
export const WIDE_LAYOUT_BREAKPOINT = 768;

/** Visual only until the coin store exists (brief: "dummy, non-functional"). */
export const DUMMY_COIN_BALANCE = 120;

export const APP_NAV_COPY = {
  brand: 'OnStar TV',
  homeLink: 'OnStar TV, Home',
  mainNavLabel: 'Main',
  tabsLabel: 'Sections',
  search: 'Search',
  searchPlaceholder: 'Search series, genres',
  coinBalanceLabel: (coins: number) => `${coins} coins`,
  getCoins: 'Get coins',
  profile: 'Profile',
  myList: 'My List',
  comingSoonLabel: (label: string) => `${label}, coming soon`,
} as const;

export const ICON_SIZE = 24;
/** Apple HIG–leaning stroke — thin enough to feel sleek, thick enough at 24px. */
export const ICON_STROKE = 1.75;

export const APP_NAV_LAYOUT = {
  tabBarHeight: 56,
  tabLabelFontSize: 11,
  topNavHeight: 68,
  brandFontSize: 25,
  linkFontSize: 18,
  /** Space between the top bar's text links (ReelShort-style spacing, 2026-12 polish). */
  linkGap: 32,
  /** Tablet widths (768–1023 px): smaller, tighter links so search, VIP and the avatar still fit. */
  compactLinkGap: 16,
  compactLinkFontSize: 16,
  /** Horizontal padding inside each tablet link; the desktop value (16) leaves Rewards under the icons at 768–900 px. */
  compactLinkPaddingX: 12,
  /** Smaller wordmark on the tablet bar, to win back room for the links. */
  compactBrandFontSize: 20,
  /** Resting opacity of an inactive link; hover lifts it to 1. */
  linkIdleOpacity: 0.85,
  /** Ring around the avatar while Profile is open. */
  avatarActiveBorderWidth: 2,
  searchMinWidth: 220,
  controlHeight: Layout.minTouchTarget,
  controlRadius: 999,
  buttonRadius: 10,
  borderWidth: 1.5,
  avatarSize: Layout.minTouchTarget,
  coinIconSize: 16,
  minTouchTarget: Layout.minTouchTarget,
} as const;

/** Desktop pages shown as a panel over a dimmed Home (For You, Categories / Search, My List, Profile). */
export const OVERLAY_LAYOUT = {
  /**
   * Panel width per page, so the page fills it and no empty bands sit at its sides. Capped by the
   * window less `edge` on each side.
   */
  width: {
    /** Search's own column is 720 px plus its gutters. */
    search: 768,
    categories: 1280,
    /** Same width as Categories, so the two grids match. */
    myList: 1280,
    profile: 840,
    /** Coming-soon notices (Rewards, Subscription). */
    notice: 560,
  },
  /** Least gap between the panel and the window's sides. */
  edge: 32,
  /** Gap under the top bar, and above the window's bottom edge. */
  top: 12,
  bottom: 24,
  radius: 16,
  /** The pointer at the panel's top edge, aimed at the top-bar item it drops down from. */
  caret: 14,
} as const;

/** "‹ Profile" at the top-left of a panel one level below Profile. */
export const PANEL_BACK_LAYOUT = { height: 36, fontSize: 15 } as const;
export const PANEL_BACK_COPY = { back: 'Back' } as const;

export type OverlaySize = keyof typeof OVERLAY_LAYOUT.width;
