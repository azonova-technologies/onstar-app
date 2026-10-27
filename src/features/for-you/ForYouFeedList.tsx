import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { FOR_YOU_COLORS, FOR_YOU_TIMING } from '@/constants/for-you';
import { indexFromOffset } from '@/features/for-you/feed-navigation';

type ForYouFeedListProps = {
  /** Window-based guess so the first card draws on the first frame; `onLayout` refines it. */
  estimatedSize: { width: number; height: number };
  pageCount: number;
  activeIndex: number;
  reducedMotion: boolean | null;
  keyForPage: (index: number) => string;
  renderPage: (index: number, width: number, height: number) => ReactElement;
  onActiveIndexChange: (index: number) => void;
};

/**
 * Phones: one card per screen, snapping (paging) vertical list. The card more than half on
 * screen is active. Moves made with keys or screen-reader actions scroll the list here.
 * Shared with the phone Player (3.2), one episode per page.
 */
export function ForYouFeedList({
  estimatedSize,
  pageCount,
  activeIndex,
  reducedMotion,
  keyForPage,
  renderPage,
  onActiveIndexChange,
}: ForYouFeedListProps) {
  const listRef = useRef<FlatList<number>>(null);
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const size = measured ?? (estimatedSize.width > 0 && estimatedSize.height > 0 ? estimatedSize : null);
  const pageHeight = size?.height ?? 0;
  const scrolledIndex = useRef(activeIndex);
  // The Player (3.2) opens on any episode, so the list starts at the first active page.
  const [initialIndex] = useState(activeIndex);
  // While the list scrolls itself (keys, screen-reader actions, Start over), the cards it passes
  // aren't choices: ignore them until it lands on the target.
  const programmaticTarget = useRef<number | null>(null);
  const programmaticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Whether any scroll event arrived during that move (the smooth scroll ran, or the viewer swiped).
  const programmaticMoved = useRef(false);

  useEffect(
    () => () => {
      if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
    },
    [],
  );

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== measured?.width || height !== measured?.height)) setMeasured({ width, height });
  };

  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageHeight <= 0) return;
    const index = indexFromOffset(nativeEvent.contentOffset.y, pageHeight, pageCount);
    if (programmaticTarget.current !== null) {
      programmaticMoved.current = true;
      if (index === programmaticTarget.current) programmaticTarget.current = null;
      return;
    }
    if (index !== scrolledIndex.current) {
      scrolledIndex.current = index;
      onActiveIndexChange(index);
    }
  };

  useEffect(() => {
    if (pageHeight <= 0 || scrolledIndex.current === activeIndex) return;
    // Only a one-card move animates; a long jump is instant (and reduced motion never animates).
    const animated = reducedMotion === false && Math.abs(activeIndex - scrolledIndex.current) === 1;
    scrolledIndex.current = activeIndex;
    programmaticTarget.current = activeIndex;
    programmaticMoved.current = false;
    if (programmaticTimer.current) clearTimeout(programmaticTimer.current);
    // Safety net in case the list never reports the exact target (e.g. interrupted by a swipe).
    // A smooth scroll that never ran at all (no scroll event: a paused or hidden page) is finished
    // without animation, so a later scroll from the old offset can't move the Player back an
    // episode (3.2 browser check). A scroll that moved, or a swipe, is left alone.
    const target = activeIndex;
    programmaticTimer.current = setTimeout(() => {
      programmaticTarget.current = null;
      if (animated && !programmaticMoved.current) {
        listRef.current?.scrollToOffset({ offset: target * pageHeight, animated: false });
      }
    }, FOR_YOU_TIMING.programmaticScrollMs);
    listRef.current?.scrollToOffset({ offset: activeIndex * pageHeight, animated });
  }, [activeIndex, pageHeight, reducedMotion]);

  const pages = Array.from({ length: pageCount }, (_, index) => index);

  return (
    <View style={styles.container} onLayout={onLayout} testID="for-you-feed-list">
      {size ? (
        <FlatList
          ref={listRef}
          testID="for-you-feed-scroller"
          data={pages}
          keyExtractor={keyForPage}
          renderItem={({ item: index }) => renderPage(index, size.width, size.height)}
          extraData={activeIndex}
          getItemLayout={(_, index) => ({ length: size.height, offset: size.height * index, index })}
          initialScrollIndex={initialIndex > 0 && initialIndex < pageCount ? initialIndex : undefined}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={5}
          removeClippedSubviews
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FOR_YOU_COLORS.stage,
  },
});
