import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { Colors, Fonts, Gradients, Spacing } from '@/constants/theme';
import { Scrim } from '@/features/for-you/Scrim';
import { useTheme } from '@/hooks/use-theme';
import type { OnboardingSlideContent } from '@/types/onboarding';

type OnboardingSlideProps = {
  slide: OnboardingSlideContent;
  width: number;
  /** Measured list height; undefined until the first layout pass. */
  height: number | undefined;
  isActive: boolean;
  /** A series poster from the live catalogue; null keeps the themed tile. */
  posterUrl?: string | null;
};

/**
 * How a 9:16 poster sits in the art slot. A tall slot (phones) is filled from the top so the
 * poster reads as a poster. A slot wider than it is tall (desktop web) is filled from the centre
 * and both sides fade into the page, like Home's featured banner.
 */
export function posterFraming(artWidth: number, artHeight: number): 'portrait' | 'wide' {
  if (artWidth <= 0 || artHeight <= 0) return 'portrait';
  return artWidth / artHeight > ONBOARDING_LAYOUT.maxPortraitAspectRatio ? 'wide' : 'portrait';
}

/** `#rrggbb` → the same colour fully transparent, so the fade doesn't go grey (as in HeroSlide). */
function clearOf(color: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}00` : 'transparent';
}

export function OnboardingSlide({ slide, width, height, isActive, posterUrl = null }: OnboardingSlideProps) {
  const theme = useTheme();
  const [art, setArt] = useState({ width: 0, height: 0 });
  const framing = posterFraming(art.width, art.height);
  const fade = ONBOARDING_LAYOUT.wideSideFade;

  const onArtLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setArt((current) => (current.width === w && current.height === h ? current : { width: w, height: h }));
  };

  return (
    // WHY: off-screen slides are hidden from assistive tech so a screen reader announces only the visible one.
    <View aria-hidden={!isActive} style={[styles.slide, { width, height }]}>
      {/* Key art: a series poster, the themed tile until one loads. Decorative. */}
      <View
        testID={`onboarding-art-${slide.id}`}
        aria-hidden
        onLayout={onArtLayout}
        style={[styles.art, { backgroundColor: Colors.dark.backgroundElement }]}>
        <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
        {posterUrl ? (
          <Image
            testID={`onboarding-poster-${slide.id}`}
            aria-hidden
            source={posterUrl}
            contentFit="cover"
            contentPosition={framing === 'wide' ? 'center' : 'top'}
            transition={0}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {posterUrl && framing === 'wide' ? (
          <View testID={`onboarding-side-fade-${slide.id}`} aria-hidden style={StyleSheet.absoluteFill}>
            <Scrim
              direction="to right"
              colors={[
                theme.background,
                `${clearOf(theme.background)} ${fade}%`,
                `${clearOf(theme.background)} ${100 - fade}%`,
                theme.background,
              ]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
      </View>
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
    // Fills the height left above the text.
    flex: 1,
    borderRadius: ONBOARDING_LAYOUT.artRadius,
    marginBottom: Spacing.two,
    overflow: 'hidden',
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
