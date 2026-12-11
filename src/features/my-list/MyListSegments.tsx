import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Colors, Fonts, Motion } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { MyListTab } from '@/types/my-list';
import type { PressableInteractionState } from '@/types/onboarding';

type MyListSegmentsProps = {
  active: MyListTab;
  onChange: (tab: MyListTab) => void;
  maxWidth?: number;
  /** Desktop: taller tabs, larger labels. */
  large?: boolean;
};

const TABS: readonly { id: MyListTab; label: string }[] = [
  { id: 'saved', label: MY_LIST_COPY.saved },
  { id: 'liked', label: MY_LIST_COPY.liked },
  { id: 'history', label: MY_LIST_COPY.history },
];

const BORDER = MY_LIST_LAYOUT.segmentBorderWidth;

/** Segmented control: Saved | Liked | History. One accent pill slides to the active tab. */
export function MyListSegments({ active, onChange, maxWidth, large = false }: MyListSegmentsProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, TABS.findIndex((tab) => tab.id === active));
  const [slide] = useState(() => new Animated.Value(index));
  const segmentWidth = width > 0 ? (width - BORDER * 2) / TABS.length : 0;

  useEffect(() => {
    // Reduced motion: the pill jumps. Web has no native driver.
    Animated.timing(slide, {
      toValue: index,
      duration: reduced === false ? Motion.base : 0,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [index, reduced, slide]);

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View
      role="tablist"
      aria-label={MY_LIST_COPY.tabsLabel}
      onLayout={onLayout}
      style={[styles.row, { borderColor: Colors.dark.border, backgroundColor: Colors.dark.backgroundElement, maxWidth }]}>
      {segmentWidth > 0 ? (
        <Animated.View
          aria-hidden
          style={[styles.pill, { width: segmentWidth, transform: [{ translateX: Animated.multiply(slide, segmentWidth) }] }]}
        />
      ) : null}
      {TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <Pressable
            key={tab.id}
            testID={`my-list-tab-${tab.id}`}
            role="tab"
            aria-selected={selected}
            onPress={() => onChange(tab.id)}
            style={(state: PressableInteractionState) => [styles.segment, large && styles.segmentLarge, { opacity: pressableOpacity(state) }]}>
            <Text style={[styles.label, large && styles.labelLarge, { color: selected ? Colors.dark.onAccent : theme.textSecondary }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    borderWidth: BORDER,
    borderRadius: MY_LIST_LAYOUT.segmentRadius,
    overflow: 'hidden',
  },
  pill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: MY_LIST_LAYOUT.segmentRadius,
    backgroundColor: Colors.dark.accent,
  },
  segment: {
    flex: 1,
    minHeight: MY_LIST_LAYOUT.segmentHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLarge: { minHeight: MY_LIST_LAYOUT.wideSegmentHeight },
  labelLarge: { fontSize: MY_LIST_LAYOUT.wideSegmentFontSize },
  label: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.segmentFontSize,
    fontWeight: '700',
  },
});
