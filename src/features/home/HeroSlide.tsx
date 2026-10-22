import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ComingSoonButton } from '@/components/ComingSoonButton';
import { SeriesPoster } from '@/components/SeriesPoster';
import { APP_NAV_LAYOUT } from '@/constants/app-nav';
import { HERO_CAROUSEL, HOME_COPY, HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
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

/** Phone: one tappable banner tile. Desktop: text + actions left, 9:16 trailer tile right. */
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

  const badge = (
    <View style={[styles.badge, { backgroundColor: theme.text }]}>
      <Text style={[styles.badgeLabel, { color: theme.background }]}>{HOME_COPY.featuredBadge}</Text>
    </View>
  );

  if (!isWide) {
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
        {badge}
        <Text aria-hidden numberOfLines={2} style={[styles.mobileTitle, { color: theme.text }]}>
          {series.title}
        </Text>
        <Text aria-hidden numberOfLines={1} style={[styles.meta, { color: theme.textSecondary }]}>
          {meta}
        </Text>
      </Pressable>
    );
  }

  const trailerHeight = HERO_CAROUSEL.desktopTrailerHeight;
  return (
    <View style={[styles.wideCard, { width, borderColor: theme.backgroundSelected }]}>
      <View style={styles.wideText}>
        {badge}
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
      <SeriesPoster
        posterUrl={series.posterUrl}
        width={trailerHeight * HOME_LAYOUT.posterAspectRatio}
        height={trailerHeight}
      />
    </View>
  );
}

const PLAY_TRIANGLE = 6;

const styles = StyleSheet.create({
  mobileTile: {
    borderRadius: HOME_LAYOUT.heroRadius,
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
