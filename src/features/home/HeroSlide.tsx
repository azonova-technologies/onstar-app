import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComingSoonButton } from '@/components/ComingSoonButton';
import { SeriesPoster } from '@/components/SeriesPoster';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { HERO_CAROUSEL, HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { Scrim } from '@/features/for-you/Scrim';
import { heroMeta } from '@/features/home/home-feed';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { HomeBanner } from '@/types/home';
import type { PressableInteractionState } from '@/types/onboarding';

type HeroSlideProps = {
  banner: HomeBanner;
  width: number;
  isWide: boolean;
  onOpenSeries: (seriesId: string) => void;
  /** Hover / focus pause the auto-rotation (WCAG 2.2.2). */
  onInteractionChange: (isInteracting: boolean) => void;
};

/** `#rrggbb` → the same colour fully transparent, so a gradient fades without going grey. */
function clearOf(color: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}00` : 'transparent';
}

/**
 * Phone: one tappable tile; the poster fills it edge to edge under a dark gradient that keeps the title readable.
 * Desktop: text + actions left; the poster covers the right part of the card and fades into the background.
 * Without a poster both fall back to the themed tile.
 */
export function HeroSlide({ banner, width, isWide, onOpenSeries, onInteractionChange }: HeroSlideProps) {
  const theme = useTheme();
  const { series } = banner;
  const meta = heroMeta(series);
  const open = () => onOpenSeries(series.id);
  const pauseHandlers = {
    onHoverIn: () => onInteractionChange(true),
    onHoverOut: () => onInteractionChange(false),
    onFocus: () => onInteractionChange(true),
    onBlur: () => onInteractionChange(false),
  };

  const posterUrl = series.posterUrl;
  const badge = (onArt: boolean) => (
    <View style={[styles.badge, { backgroundColor: onArt ? theme.onVideo : theme.text }]}>
      <Text style={[styles.badgeLabel, { color: onArt ? theme.onLight : theme.background }]}>{HOME_COPY.featuredBadge}</Text>
    </View>
  );

  if (!isWide) {
    const onArt = posterUrl !== null;
    return (
      <Pressable
        {...pauseHandlers}
        role="link"
        aria-label={`${HOME_COPY.featuredBadge}: ${series.title}, ${meta}`}
        onPress={open}
        style={(state: PressableInteractionState) => [
          styles.mobileTile,
          {
            width,
            height: width / HERO_CAROUSEL.mobileAspectRatio,
            backgroundColor: theme.backgroundElement,
            opacity: pressableOpacity(state),
          },
        ]}>
        {onArt ? (
          <>
            <Image aria-hidden testID="hero-poster" source={posterUrl} contentFit="cover" transition={0} style={StyleSheet.absoluteFill} />
            <Scrim colors={HERO_CAROUSEL.phoneScrim} style={StyleSheet.absoluteFill} />
          </>
        ) : null}
        {badge(onArt)}
        <Text aria-hidden numberOfLines={2} style={[styles.mobileTitle, { color: onArt ? theme.onVideo : theme.text }]}>
          {series.title}
        </Text>
        <Text aria-hidden numberOfLines={1} style={[styles.meta, { color: onArt ? theme.onVideoMuted : theme.textSecondary }]}>
          {meta}
        </Text>
      </Pressable>
    );
  }

  const trailerHeight = HERO_CAROUSEL.desktopTrailerHeight;
  const artWidth = width * HERO_CAROUSEL.widePosterFraction;
  return (
    <View
      style={[
        styles.wideCard,
        { width, minHeight: trailerHeight + styles.wideCard.padding * 2, borderColor: theme.backgroundSelected },
      ]}>
      {posterUrl ? (
        <View aria-hidden testID="hero-poster" style={[styles.wideArt, { width: artWidth }]}>
          <Image source={posterUrl} contentFit="cover" transition={0} style={StyleSheet.absoluteFill} />
          <Scrim
            direction="to right"
            colors={[theme.background, `${theme.background} 15%`, `${clearOf(theme.background)} 65%`]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      <View style={[styles.wideText, posterUrl ? { maxWidth: width * (1 - HERO_CAROUSEL.widePosterFraction) + artWidth * 0.25 } : null]}>
        {badge(false)}
        <Text role="heading" aria-level={2} style={[styles.wideTitle, { color: theme.text }]}>
          {series.title}
        </Text>
        <Text style={[styles.meta, { color: theme.textSecondary }]}>{meta}</Text>
        <Text numberOfLines={2} style={[styles.hook, { color: theme.text }]}>
          {series.hook}
        </Text>
        <View style={styles.actions}>
          <Pressable
            {...pauseHandlers}
            role="button"
            aria-label={`${HOME_COPY.playFirstEpisode}: ${series.title}`}
            onPress={open}
            style={(state: PressableInteractionState) => [
              styles.playButton,
              { backgroundColor: theme.text, opacity: pressableOpacity(state) },
            ]}>
            <View aria-hidden style={[styles.playTriangle, { borderLeftColor: theme.background }]} />
            <Text style={[styles.playLabel, { color: theme.background }]}>{HOME_COPY.playFirstEpisode}</Text>
          </Pressable>
          <ComingSoonButton label={HOME_COPY.myList} variant="secondary" />
        </View>
      </View>
      {posterUrl ? null : (
        <SeriesPoster posterUrl={null} width={trailerHeight * HOME_LAYOUT.posterAspectRatio} height={trailerHeight} />
      )}
    </View>
  );
}

const PLAY_TRIANGLE = 6;

const styles = StyleSheet.create({
  mobileTile: {
    borderRadius: HOME_LAYOUT.heroRadius,
    overflow: 'hidden',
    padding: Spacing.three,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: HOME_LAYOUT.pillRadius,
  },
  badgeLabel: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.badgeFontSize,
    fontWeight: '700',
  },
  mobileTitle: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.heroTitleFontSize,
    fontWeight: '800',
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.smallFontSize,
  },
  wideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.five,
    padding: Spacing.five,
    borderWidth: 1,
    borderRadius: HOME_LAYOUT.heroRadius,
    overflow: 'hidden',
  },
  wideArt: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
  },
  wideText: {
    flex: 1,
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  wideTitle: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.wideHeroTitleFontSize,
    fontWeight: '800',
  },
  hook: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.bodyFontSize + 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: HOME_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: APP_NAV_LAYOUT.buttonRadius,
  },
  playTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: PLAY_TRIANGLE,
    borderBottomWidth: PLAY_TRIANGLE,
    borderLeftWidth: PLAY_TRIANGLE * 1.6,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  playLabel: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
});
