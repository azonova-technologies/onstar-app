import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ONBOARDING_COPY, ONBOARDING_INTERACTION, ONBOARDING_LAYOUT, ONBOARDING_SLIDES } from '@/constants/onboarding';
import { Motion, Spacing } from '@/constants/theme';
import { DotIndicator } from '@/features/onboarding/DotIndicator';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { OnboardingSlide } from '@/features/onboarding/OnboardingSlide';
import { useHomeFeed } from '@/features/home/use-home-feed';
import { pickOnboardingPosters } from '@/features/onboarding/onboarding-art';
import { useLeaveOnboarding } from '@/features/onboarding/use-leave-onboarding';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { OnboardingSlideContent } from '@/types/onboarding';

const LAST_SLIDE_INDEX = ONBOARDING_SLIDES.length - 1;

/** Wireframe 1.2 — three swipeable slides; every exit lands on Sign in (1.3). */
export function OnboardingScreen() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const slideWidth = Math.min(windowWidth, ONBOARDING_LAYOUT.maxContentWidth);
  const listRef = useRef<FlatList<OnboardingSlideContent>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  // WHY: react-native-web wraps each cell in a row that doesn't stretch, so slides get an explicit height.
  const [listHeight, setListHeight] = useState<number>();
  // R2: advances every 5 s, pauses while a finger is down, and never moves when reduced motion is on (or unknown).
  const [touching, setTouching] = useState(false);
  const leave = useLeaveOnboarding();
  // Same query (and cache) as Home: the featured posters uploaded in the admin, and Home is warm after.
  const { data: feed } = useHomeFeed();
  const posters = pickOnboardingPosters(feed, ONBOARDING_SLIDES.length);

  // onScroll rather than onMomentumScrollEnd: react-native-web never fires momentum events.
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (slideWidth <= 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
    // Clamp: iOS overscroll bounce reports offsets past either end.
    setActiveIndex(Math.min(Math.max(index, 0), LAST_SLIDE_INDEX));
  };

  const goToSlide = (index: number) => {
    setActiveIndex(index);
    // Reduced motion unknown (null) → jump; the static presentation is the safe default.
    listRef.current?.scrollToOffset({ offset: index * slideWidth, animated: reducedMotion === false });
  };

  useEffect(() => {
    if (reducedMotion !== false || touching) return;
    const id = setTimeout(() => goToSlide((activeIndex + 1) % ONBOARDING_SLIDES.length), Motion.carouselInterval);
    return () => clearTimeout(id);
    // goToSlide only reads refs and the stable slide width.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, reducedMotion, touching, slideWidth]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={[styles.column, { width: slideWidth }]}>
        <View style={styles.header}>
          <OnboardingButton label={ONBOARDING_COPY.skip} variant="text" onPress={leave} />
        </View>

        <FlatList
          ref={listRef}
          testID="onboarding-slides"
          data={ONBOARDING_SLIDES}
          keyExtractor={(slide) => slide.id}
          extraData={posters.join('|')}
          renderItem={({ item, index }) => (
            <OnboardingSlide
              slide={item}
              width={slideWidth}
              height={listHeight}
              isActive={index === activeIndex}
              posterUrl={posters[index]}
            />
          )}
          getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={handleScroll}
          onTouchStart={() => setTouching(true)}
          onTouchEnd={() => setTouching(false)}
          onTouchCancel={() => setTouching(false)}
          onScrollBeginDrag={() => setTouching(true)}
          onScrollEndDrag={() => setTouching(false)}
          onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}
          scrollEventThrottle={ONBOARDING_INTERACTION.scrollEventThrottleMs}
          style={styles.list}
        />

        <View style={styles.footer}>
          <DotIndicator count={ONBOARDING_SLIDES.length} activeIndex={activeIndex} onSelect={goToSlide} />
          <View style={styles.actions}>
            <OnboardingButton label={ONBOARDING_COPY.getStarted} variant="primary" onPress={leave} />
            <OnboardingButton label={ONBOARDING_COPY.haveAccount} variant="secondary" onPress={leave} />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  column: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.three,
  },
  list: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    gap: Spacing.four,
  },
  actions: {
    gap: Spacing.two + Spacing.one,
  },
});
