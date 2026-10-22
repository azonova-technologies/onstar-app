import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CoinPill } from '@/components/CoinPill';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type HomeHeaderProps = {
  onSearch: () => void;
};

/** Phone header (wireframe 2.1): brand as the page heading, coin pill, search. */
export function HomeHeader({ onSearch }: HomeHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.header}>
      <Text role="heading" aria-level={1} style={[styles.brand, { color: theme.text }]}>
        {HOME_COPY.brand}
      </Text>
      <View style={styles.actions}>
        <CoinPill />
        <Pressable
          role="button"
          aria-label={APP_NAV_COPY.search}
          onPress={onSearch}
          style={(state: PressableInteractionState) => [styles.iconButton, { opacity: pressableOpacity(state) }]}>
          <SearchIcon color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: HOME_LAYOUT.mobileGutter,
    paddingRight: Spacing.two,
    paddingVertical: Spacing.one,
  },
  brand: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.brandFontSize,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  iconButton: {
    width: HOME_LAYOUT.minTouchTarget,
    height: HOME_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
