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

export type TopNavLink = {
  label: string;
  href: Href;
  /** Tab that shows this link as current; null for links outside the tabs (Browse). */
  tab: AppTabName | null;
};

export type IconProps = {
  color: string;
  /** Square box the icon is drawn in. Defaults to `ICON_SIZE`. */
  size?: number;
};
