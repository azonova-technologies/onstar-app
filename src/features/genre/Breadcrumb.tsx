import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GENRE_COPY, GENRE_LAYOUT } from '@/constants/genre';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type BreadcrumbLink = { label: string; onPress: () => void };

type BreadcrumbProps = {
  current: string;
  onHome: () => void;
  /** Links between Home and the current page, e.g. the genre on a Series page (3.1-P). */
  trail?: readonly BreadcrumbLink[];
};

/** react-native-web passes `aria-current` to the DOM; React Native's types don't declare it. */
const CURRENT_PAGE_PROPS = (Platform.OS === 'web' ? { 'aria-current': 'page' } : {}) as object;

/** Desktop `Home › Romance` (2.5), or `Home › Romance › [Series title]` on the Series page (3.1-P). */
export function Breadcrumb({ current, onHome, trail = [] }: BreadcrumbProps) {
  const theme = useTheme();
  const textStyle = [styles.text, { color: theme.textSecondary }];
  const links: readonly BreadcrumbLink[] = [{ label: GENRE_COPY.home, onPress: onHome }, ...trail];

  return (
    <View testID="genre-breadcrumb" role="navigation" aria-label={GENRE_COPY.breadcrumbLabel} style={styles.row}>
      {links.map((link) => (
        <View key={link.label} style={styles.item}>
          <Pressable
            role="link"
            onPress={link.onPress}
            style={(state: PressableInteractionState) => [styles.link, { opacity: pressableOpacity(state) }]}>
            <Text style={[textStyle, styles.linkText]}>{link.label}</Text>
          </Pressable>
          <Text aria-hidden style={textStyle}>
            ›
          </Text>
        </View>
      ))}
      <Text {...CURRENT_PAGE_PROPS} style={textStyle}>
        {current}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  link: {
    minHeight: GENRE_LAYOUT.minTouchTarget,
    minWidth: GENRE_LAYOUT.minTouchTarget,
    justifyContent: 'center',
  },
  text: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.breadcrumbFontSize,
  },
  linkText: {
    textDecorationLine: 'underline',
  },
});
