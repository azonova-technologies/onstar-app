import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { HOME_LAYOUT } from '@/constants/home';
import { Colors, FontFamily, Glass, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { HOVER_TRANSITION } from '@/hooks/use-mouse-hover';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type ContentRailProps<T> = {
  title: string;
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Shows "View all" when given. */
  onViewAll?: () => void;
  gutter?: number;
  gap?: number;
  /** Desktop web: arrow buttons at both ends. */
  arrows?: boolean;
  /**
   * @deprecated Rail hover blooms removed — kept optional so call sites compile until cleaned.
   */
  tint?: unknown;
};

/** Titled horizontal rail. No section hover gradient / title bar accent. */
export function ContentRail<T>({ title, items, keyOf, renderItem, onViewAll, gutter = Spacing.three, gap = HOME_LAYOUT.cardGap, arrows = false }: ContentRailProps<T>) {
  const listRef = useRef<FlatList<T>>(null);
  const offset = useRef(0);
  const reduced = useReducedMotion();
  const { isWide } = useLayoutMetrics();
  const [viewport, setViewport] = useState(0);
  const page = (dir: 1 | -1) => {
    const next = Math.max(0, offset.current + dir * viewport * 0.8);
    listRef.current?.scrollToOffset({ offset: next, animated: reduced === false });
  };
  return (
    <View role="region" aria-label={title} style={styles.rail}>
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <Text role="heading" aria-level={2} style={[Type.title2, styles.title, isWide ? styles.titleWide : null]}>
          {title}
        </Text>
        {onViewAll ? (
          <Pressable role="link" aria-label={`View all: ${title}`} onPress={onViewAll} hitSlop={8} style={styles.viewAll}>
            <Text style={[Type.caption, styles.viewAllText]}>View all</Text>
            <ChevronRight size={16} color={Colors.dark.accentText} aria-hidden />
          </Pressable>
        ) : null}
      </View>
      <View onLayout={(e) => setViewport(e.nativeEvent.layout.width)}>
        {arrows ? (
          <>
            <Pressable role="button" aria-label={`Scroll ${title} left`} onPress={() => page(-1)} style={[styles.arrowHit, styles.arrowLeft, HOVER_TRANSITION]}>
              <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
                <ChevronLeft size={22} color={Colors.dark.onVideo} aria-hidden />
              </GlassSurface>
            </Pressable>
            <Pressable role="button" aria-label={`Scroll ${title} right`} onPress={() => page(1)} style={[styles.arrowHit, styles.arrowRight, HOVER_TRANSITION]}>
              <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
                <ChevronRight size={22} color={Colors.dark.onVideo} aria-hidden />
              </GlassSurface>
            </Pressable>
          </>
        ) : null}
        <FlatList
          ref={listRef}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.x;
          }}
          scrollEventThrottle={32}
          horizontal
          data={items}
          keyExtractor={keyOf}
          renderItem={({ item, index }) => <>{renderItem(item, index)}</>}
          showsHorizontalScrollIndicator={false}
          style={arrows ? styles.liftRoom : undefined}
          contentContainerStyle={[{ paddingHorizontal: gutter, gap }, arrows ? styles.liftRoomInner : null]}
          initialNumToRender={6}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  arrowHit: {
    position: 'absolute',
    top: '35%',
    zIndex: 2,
  },
  arrow: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 8 },
  arrowRight: { right: 8 },
  rail: { gap: Spacing.three },
  liftRoom: { marginVertical: -Spacing.three },
  liftRoomInner: { paddingVertical: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Colors.dark.text, flexShrink: 1, fontFamily: FontFamily.textBold },
  titleWide: {
    fontSize: HOME_LAYOUT.wideRailTitleFontSize,
    lineHeight: HOME_LAYOUT.wideRailTitleLineHeight,
    fontFamily: FontFamily.textBold,
  },
  viewAll: { flexDirection: 'row', alignItems: 'center', minHeight: Layout.minTouchTarget, paddingLeft: Spacing.two },
  viewAllText: { color: Colors.dark.accentText },
});
