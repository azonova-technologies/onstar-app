import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GENRE_COPY, GENRE_LAYOUT } from '@/constants/genre';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type BreadcrumbProps = {
  current: string;
  onHome: () => void;
};

/** react-native-web passes `aria-current` to the DOM; React Native's types don't declare it. */
const CURRENT_PAGE_PROPS = (Platform.OS === 'web' ? { 'aria-current': 'page' } : {}) as object;

/** Desktop `Home › Romance` (page 8 shows `Home › Romance › [Series title]`, so Romance lands here). */
export function Breadcrumb({ current, onHome }: BreadcrumbProps) {
  const theme = useTheme();
  const textStyle = [styles.text, { color: theme.textSecondary }];

  return (
    <View testID="genre-breadcrumb" role="navigation" aria-label={GENRE_COPY.breadcrumbLabel} style={styles.row}>
      <Pressable
        role="link"
        onPress={onHome}
        style={(state: PressableInteractionState) => [styles.link, { opacity: pressableOpacity(state) }]}>
        <Text style={[textStyle, styles.linkText]}>{GENRE_COPY.home}</Text>
      </Pressable>
      <Text aria-hidden style={textStyle}>
        ›
      </Text>
      <Text {...CURRENT_PAGE_PROPS} style={textStyle}>
        {current}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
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
