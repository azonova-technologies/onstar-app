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
  { id: 'browse', label: 'Categories', href: ROUTES.search },
  { id: 'my-list', label: 'My List', href: ROUTES.myList },
  { id: 'rewards', label: 'Rewards', href: ROUTES.rewards },
];

/** At and above this window width the top bar replaces the bottom tabs. */
export const WIDE_LAYOUT_BREAKPOINT = 768;

/** Visual only until the coin store exists (brief: "dummy, non-functional"). */
export const DUMMY_COIN_BALANCE = 120;

export const APP_NAV_COPY = {
  brand: 'OnStar',
  homeLink: 'OnStar, Home',
  mainNavLabel: 'Main',
  tabsLabel: 'Sections',
  search: 'Search',
  searchPlaceholder: 'Search series, genres',
  coinBalanceLabel: (coins: number) => `${coins} coins`,
  getCoins: 'Get coins',
  profile: 'Profile',
  comingSoonLabel: (label: string) => `${label}, coming soon`,
} as const;

export const ICON_SIZE = 24;
export const ICON_STROKE = 2;

export const APP_NAV_LAYOUT = {
  tabBarHeight: 56,
  tabLabelFontSize: 11,
  topNavHeight: 68,
  brandFontSize: 25,
  linkFontSize: 18,
  /** Space between the top bar's text links (ReelShort-style spacing, 2026-12 polish). */
  linkGap: 32,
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
