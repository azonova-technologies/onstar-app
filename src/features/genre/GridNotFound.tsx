import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { GENRE_COPY, GENRE_LAYOUT } from '@/constants/genre';
import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { GridHeader } from '@/features/genre/GridHeader';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import type { TopNavId } from '@/types/app-nav';

type GridNotFoundProps = {
  title: string;
  /** Current top-bar link on desktop; null for pages that aren't in the bar (Series, 3.1-P). */
  activeNav: TopNavId | null;
  onBack: () => void;
  onSearch: () => void;
  onHome: () => void;
};

/** Unknown genre or rail id (decision G): a heading, one line and a way back to Home. */
export function GridNotFound({ title, activeNav, onBack, onSearch, onHome }: GridNotFoundProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const width = contentWidth ?? undefined;
  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;

  return (
    <View testID="grid-not-found" style={[styles.screen, { backgroundColor: theme.background }]}>
      {isWide ? (
        <AppTopNav active={activeNav} topInset={insets.top} />
      ) : (
        <View style={[styles.phoneHeader, { width, paddingTop: insets.top }]}>
          <GridHeader title={title} onBack={onBack} onSearch={onSearch} />
        </View>
      )}
      <View style={[styles.body, { width, paddingHorizontal: gutter }]}>
        {isWide ? (
          <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
        ) : null}
        <Text style={[styles.text, { color: theme.textSecondary }]}>{GENRE_COPY.notFoundBody}</Text>
        <OnboardingButton label={GENRE_COPY.goHome} variant="secondary" onPress={onHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  phoneHeader: {
    paddingHorizontal: Spacing.one,
  },
  body: {
    gap: Spacing.three,
    paddingVertical: Spacing.four,
    alignItems: 'flex-start',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.wideTitleFontSize,
    fontWeight: '800',
  },
  text: {
    fontFamily: Fonts.sans,
    fontSize: GENRE_LAYOUT.bodyFontSize,
  },
});
