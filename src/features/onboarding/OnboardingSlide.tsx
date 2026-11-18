import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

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
  /** A series poster from the live catalogue; null keeps the themed tile. */
  posterUrl?: string | null;
};

/**
 * How a 9:16 poster fills the art slot. A tall slot (phones) is filled edge to edge. A slot much
 * wider than a poster (short desktop windows) would crop it down to a thin strip, so the whole
 * poster is shown centred over a blurred copy of itself instead.
 */
export function posterFraming(artWidth: number, artHeight: number): 'fill' | 'framed' {
  if (artWidth <= 0 || artHeight <= 0) return 'fill';
  return artWidth / artHeight > ONBOARDING_LAYOUT.maxFillAspectRatio ? 'framed' : 'fill';
}

export function OnboardingSlide({ slide, width, height, isActive, posterUrl = null }: OnboardingSlideProps) {
  const theme = useTheme();
  const [art, setArt] = useState({ width: 0, height: 0 });
  const framing = posterFraming(art.width, art.height);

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
        style={[styles.art, { backgroundColor: theme.backgroundElement }]}>
        {posterUrl && framing === 'fill' ? (
          <Image
            testID={`onboarding-poster-${slide.id}`}
            aria-hidden
            source={posterUrl}
            contentFit="cover"
            contentPosition="top"
            transition={0}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {posterUrl && framing === 'framed' ? (
          <>
            <Image
              testID={`onboarding-poster-backdrop-${slide.id}`}
              aria-hidden
              source={posterUrl}
              contentFit="cover"
              blurRadius={ONBOARDING_LAYOUT.backdropBlurRadius}
              transition={0}
              style={[StyleSheet.absoluteFill, styles.backdrop]}
            />
            <Image
              testID={`onboarding-poster-${slide.id}`}
              aria-hidden
              source={posterUrl}
              contentFit="contain"
              transition={0}
              style={StyleSheet.absoluteFill}
            />
          </>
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
  backdrop: {
    // Slightly zoomed and dimmed so the blur has no soft edges and the sharp poster stands out.
    transform: [{ scale: 1.15 }],
    opacity: 0.7,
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
