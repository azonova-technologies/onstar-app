import { StyleSheet, Text, View } from 'react-native';

import { ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { OnboardingSlideContent } from '@/types/onboarding';

type OnboardingSlideProps = {
  slide: OnboardingSlideContent;
  width: number;
  /** Measured list height; undefined until the first layout pass. */
  height: number | undefined;
  isActive: boolean;
};

export function OnboardingSlide({ slide, width, height, isActive }: OnboardingSlideProps) {
  const theme = useTheme();

  return (
    // WHY: off-screen slides are hidden from assistive tech so a screen reader announces only the visible one.
    <View aria-hidden={!isActive} style={[styles.slide, { width, height }]}>
      {/* Key art / clip montage slot. Placeholder until brand art exists; decorative either way. */}
      <View
        testID={`onboarding-art-${slide.id}`}
        aria-hidden
        style={[styles.art, { backgroundColor: theme.backgroundElement }]}
      />
      <Text role="heading" aria-level={1} style={[styles.headline, { color: theme.text }]}>
        {slide.headline}
      </Text>
      <Text style={[styles.supportingLine, { color: theme.textSecondary }]}>{slide.supportingLine}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  art: {
    // Fills the height left above the text; 9:16 art will be cover-cropped into it.
    flex: 1,
    borderRadius: ONBOARDING_LAYOUT.artRadius,
    marginBottom: Spacing.two,
  },
  headline: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.headlineFontSize,
    fontWeight: '800',
  },
  supportingLine: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.supportingFontSize,
  },
});
