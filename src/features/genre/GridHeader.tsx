import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { GENRE_COPY, GENRE_LAYOUT } from '@/constants/genre';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type GridHeaderProps = {
  title: string;
  onBack: () => void;
  onSearch: () => void;
};

/** Phone header (wireframe 2.5): back · centred title (level 1) · search. */
export function GridHeader({ title, onBack, onSearch }: GridHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.bar}>
      <BackButton label={GENRE_COPY.back} onPress={onBack} />
      <Text role="heading" aria-level={1} numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {title}
      </Text>
      <Pressable
        role="button"
        aria-label={GENRE_COPY.search}
        onPress={onSearch}
        style={(state: PressableInteractionState) => [styles.iconButton, { opacity: pressableOpacity(state) }]}>
        <SearchIcon color={theme.text} size={GENRE_LAYOUT.iconSize} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: GENRE_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.titleFontSize,
    fontWeight: '700',
  },
  iconButton: {
    width: GENRE_LAYOUT.minTouchTarget,
    height: GENRE_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
