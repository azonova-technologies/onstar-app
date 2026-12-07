import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Layout, Spacing, Type } from '@/constants/theme';

type ContentRailProps<T> = {
  title: string;
  items: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Shows "View all" when given. */
  onViewAll?: () => void;
  gutter?: number;
  gap?: number;
};

/** Titled horizontal rail. Cards are sized by the caller (about 3 visible on phones) so the next one peeks in. */
export function ContentRail<T>({ title, items, keyOf, renderItem, onViewAll, gutter = Spacing.three, gap = Spacing.two + 4 }: ContentRailProps<T>) {
  return (
    <View role="region" aria-label={title} style={styles.rail}>
      <View style={[styles.header, { paddingHorizontal: gutter }]}>
        <Text role="heading" aria-level={2} style={[Type.title2, styles.title]}>
          {title}
        </Text>
        {onViewAll ? (
          <Pressable role="link" aria-label={`View all: ${title}`} onPress={onViewAll} hitSlop={8} style={styles.viewAll}>
            <Text style={[Type.caption, styles.viewAllText]}>View all</Text>
            <ChevronRight size={16} color={Colors.dark.accentText} aria-hidden />
          </Pressable>
        ) : null}
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <>{renderItem(item, index)}</>}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap }}
        initialNumToRender={6}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { gap: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: Colors.dark.text, flexShrink: 1 },
  viewAll: { flexDirection: 'row', alignItems: 'center', minHeight: Layout.minTouchTarget, paddingLeft: Spacing.two },
  viewAllText: { color: Colors.dark.accentText },
});
