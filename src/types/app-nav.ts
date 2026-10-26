import type { Href } from 'expo-router';

/** File names inside `src/app/(tabs)/` — also the tab navigator's route names. */
export type AppTabName = 'home' | 'for-you' | 'my-list' | 'rewards' | 'profile';

export type AppTabIcon = 'home' | 'play' | 'bookmark' | 'gift' | 'person';

export type AppTab = {
  name: AppTabName;
  href: Href;
  label: string;
  icon: AppTabIcon;
};

/** What the desktop top bar can show as current: a tab, or Browse (the Search page, 2.3). */
export type TopNavId = AppTabName | 'browse';

export type TopNavLink = {
  id: TopNavId;
  label: string;
  href: Href;
};

export type IconProps = {
  color: string;
  /** Square box the icon is drawn in. Defaults to `ICON_SIZE`. */
  size?: number;
};
