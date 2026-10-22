import { BookmarkIcon } from '@/components/icons/BookmarkIcon';
import { GiftIcon } from '@/components/icons/GiftIcon';
import { HomeIcon } from '@/components/icons/HomeIcon';
import { PersonIcon } from '@/components/icons/PersonIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import type { AppTabIcon, IconProps } from '@/types/app-nav';

type TabIconProps = IconProps & {
  name: AppTabIcon;
};

export function TabIcon({ name, ...iconProps }: TabIconProps) {
  switch (name) {
    case 'home':
      return <HomeIcon {...iconProps} />;
    case 'play':
      return <PlayIcon {...iconProps} />;
    case 'bookmark':
      return <BookmarkIcon {...iconProps} />;
    case 'gift':
      return <GiftIcon {...iconProps} />;
    case 'person':
      return <PersonIcon {...iconProps} />;
  }
}
