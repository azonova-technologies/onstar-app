import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { HOME_LAYOUT } from '@/constants/home';
import { Colors, Layout, Spacing, Type } from '@/constants/theme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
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
};

/** Titled horizontal rail. Cards are sized by the caller (about 3 visible on phones) so the next one peeks in. */
export function ContentRail<T>({ title, items, keyOf, renderItem, onViewAll, gutter = Spacing.three, gap = Spacing.two + 4, arrows = false }: ContentRailProps<T>) {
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
        contentContainerStyle={{ paddingHorizontal: gutter, gap }}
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Colors.dark.text, flexShrink: 1 },
  titleWide: { fontSize: HOME_LAYOUT.wideRailTitleFontSize, lineHeight: HOME_LAYOUT.wideRailTitleLineHeight },
  viewAll: { flexDirection: 'row', alignItems: 'center', minHeight: Layout.minTouchTarget, paddingLeft: Spacing.two },
  viewAllText: { color: Colors.dark.accentText },
});
