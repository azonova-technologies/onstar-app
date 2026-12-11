import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { HOME_LAYOUT } from '@/constants/home';
import { GradientBox } from '@/components/ui/gradient';
import { Colors, Layout, Radius, Spacing, Type, type Gradient } from '@/constants/theme';
import { HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** The genre colour stays a tint behind the posters, never a fill. */
const RAIL_BLOOM_OPACITY = 0.22;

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
  /** That rail's gradient: on desktop it blooms behind the section on mouse hover (H3); on phones only the bar after the title shows, always (M4). */
  tint?: Gradient;
};

/** Titled horizontal rail. Cards are sized by the caller (about 3 visible on phones) so the next one peeks in. */
export function ContentRail<T>({ title, items, keyOf, renderItem, onViewAll, gutter = Spacing.three, gap = Spacing.two + 4, arrows = false, tint }: ContentRailProps<T>) {
  const { hovered, moving, hoverProps } = useMouseHover();
  const bloom = tint !== undefined && hovered;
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
    <View role="region" aria-label={title} {...(tint ? hoverProps : null)} style={styles.rail}>
      {tint ? (
        <GradientBox
          gradient={{ colors: [tint.colors[0], tint.colors[1], Colors.dark.background], locations: [0, 0.35, 0.85] }}
          direction="right"
          style={[styles.bloom, HOVER_TRANSITION, { opacity: bloom ? RAIL_BLOOM_OPACITY : 0 }]}
        />
      ) : null}
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <View style={styles.titleRow}>
          <Text role="heading" aria-level={2} style={[Type.title2, styles.title, isWide ? styles.titleWide : null]}>
            {title}
          </Text>
          {tint ? (
            <GradientBox
              gradient={tint}
              direction="right"
              style={[styles.titleBar, HOVER_TRANSITION, { opacity: bloom || !isWide ? 1 : 0, transform: [{ translateX: moving || !isWide ? 0 : -Spacing.two }] }]}
            />
          ) : null}
        </View>
        {onViewAll ? (
          <Pressable
            role="link"
            aria-label={`View all: ${title}`}
            onPress={onViewAll}
            hitSlop={8}
            style={[styles.viewAll, HOVER_TRANSITION, { transform: [{ translateX: moving && tint ? Spacing.one : 0 }] }]}>
            <Text style={[Type.caption, styles.viewAllText]}>View all</Text>
            <ChevronRight size={16} color={Colors.dark.accentText} aria-hidden />
          </Pressable>
        ) : null}
      </View>
      <View onLayout={(e) => setViewport(e.nativeEvent.layout.width)}>
      {arrows ? (
        <>
          <Pressable role="button" aria-label={`Scroll ${title} left`} onPress={() => page(-1)} style={[styles.arrow, styles.arrowLeft]}>
            <ChevronLeft size={22} color={Colors.dark.onVideo} aria-hidden />
          </Pressable>
          <Pressable role="button" aria-label={`Scroll ${title} right`} onPress={() => page(1)} style={[styles.arrow, styles.arrowRight]}>
            <ChevronRight size={22} color={Colors.dark.onVideo} aria-hidden />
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
        // Desktop: room above and below so a hovered poster's lift isn't clipped, with no change to the layout.
        style={arrows ? styles.liftRoom : undefined}
        contentContainerStyle={[{ paddingHorizontal: gutter, gap }, arrows ? styles.liftRoomInner : null]}
        initialNumToRender={6}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', top: '35%', zIndex: 2, width: Layout.minTouchTarget, height: Layout.minTouchTarget, borderRadius: Layout.minTouchTarget / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.dark.videoControlBg, borderWidth: 1, borderColor: Colors.dark.border },
  arrowLeft: { left: 8 },
  arrowRight: { right: 8 },
  rail: { gap: Spacing.three },
  bloom: { position: 'absolute', top: -Spacing.three, bottom: -Spacing.three, left: 0, right: 0, borderRadius: Radius.lg, pointerEvents: 'none' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, flexShrink: 1 },
  titleBar: { width: 40, height: 4, borderRadius: Radius.pill },
  liftRoom: { marginVertical: -Spacing.three },
  liftRoomInner: { paddingVertical: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Colors.dark.text, flexShrink: 1 },
  titleWide: { fontSize: HOME_LAYOUT.wideRailTitleFontSize, lineHeight: HOME_LAYOUT.wideRailTitleLineHeight },
  viewAll: { flexDirection: 'row', alignItems: 'center', minHeight: Layout.minTouchTarget, paddingLeft: Spacing.two },
  viewAllText: { color: Colors.dark.accentText },
});
