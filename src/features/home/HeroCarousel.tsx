import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { HERO_CAROUSEL, HOME_COPY } from '@/constants/home';
import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import { Spacing } from '@/constants/theme';
import { HeroSlide } from '@/features/home/HeroSlide';
import { DotIndicator } from '@/features/onboarding/DotIndicator';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import type { HomeBanner } from '@/types/home';

type HeroCarouselProps = {
  banners: readonly HomeBanner[];
  /** Slide width = carousel width. */
  width: number;
  isWide: boolean;
  onOpenSeries: (seriesId: string) => void;
};

/**
 * Featured series. Advances every 5 s unless reduced motion is on (or not yet known),
 * pauses while a slide is hovered / focused / touched, and stops for good once the
 * viewer swipes or picks a dot — they've taken control (WCAG 2.2.2).
 */
export function HeroCarousel({ banners, width, isWide, onOpenSeries }: HeroCarouselProps) {
  const reducedMotion = useReducedMotion();
  const listRef = useRef<FlatList<HomeBanner>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const count = banners.length;
  const canRotate = reducedMotion === false && !isPaused && !isStopped && count > 1;

  useEffect(() => {
    if (!canRotate) return;
    const timer = setTimeout(() => {
      const next = (activeIndex + 1) % count;
      setActiveIndex(next);
      listRef.current?.scrollToOffset({ offset: next * width, animated: true });
    }, HERO_CAROUSEL.autoAdvanceMs);
    return () => clearTimeout(timer);
  }, [canRotate, activeIndex, count, width]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setActiveIndex(Math.min(Math.max(index, 0), count - 1));
  };

  const selectSlide = (index: number) => {
    setIsStopped(true);
    setActiveIndex(index);
    listRef.current?.scrollToOffset({ offset: index * width, animated: reducedMotion === false });
  };

  if (count === 0) return null;

  return (
    <View
      testID="hero-region"
      role="region"
      aria-label={HOME_COPY.heroRegionLabel}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      style={styles.container}>
      <FlatList
        // Remount on resize so paging offsets match the new width.
        key={width}
        ref={listRef}
        testID="hero-carousel"
        data={banners}
        keyExtractor={(banner) => banner.id}
        renderItem={({ item }) => (
          <HeroSlide
            banner={item}
            width={width}
            isWide={isWide}
            onOpenSeries={onOpenSeries}
            onInteractionChange={setIsPaused}
          />
        )}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        initialScrollIndex={activeIndex}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setIsStopped(true)}
        onScroll={handleScroll}
        scrollEventThrottle={ONBOARDING_INTERACTION.scrollEventThrottleMs}
        style={{ width }}
      />
      {count > 1 ? (
        <View style={[styles.dots, isWide ? styles.dotsWide : null]}>
          <DotIndicator
            count={count}
            activeIndex={activeIndex}
            onSelect={selectSlide}
            getLabel={HOME_COPY.goToSlideLabel}
            testIDPrefix="hero-dot"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  dots: {
    alignItems: 'center',
  },
  dotsWide: {
    alignItems: 'flex-start',
    paddingLeft: Spacing.five,
  },
});
