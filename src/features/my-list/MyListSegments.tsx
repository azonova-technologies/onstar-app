import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Colors, Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { MyListTab } from '@/types/my-list';
import type { PressableInteractionState } from '@/types/onboarding';

type MyListSegmentsProps = {
  active: MyListTab;
  onChange: (tab: MyListTab) => void;
  maxWidth?: number;
};

const TABS: readonly { id: MyListTab; label: string }[] = [
  { id: 'saved', label: MY_LIST_COPY.saved },
  { id: 'liked', label: MY_LIST_COPY.liked },
];

/** Wireframe 5.1 segmented control: Saved | Liked (R20). */
export function MyListSegments({ active, onChange, maxWidth }: MyListSegmentsProps) {
  const theme = useTheme();
  return (
    <View
      role="tablist"
      aria-label={MY_LIST_COPY.tabsLabel}
      style={[styles.row, { borderColor: Colors.dark.borderStrong, maxWidth }]}>
      {TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <Pressable
            key={tab.id}
            testID={`my-list-tab-${tab.id}`}
            role="tab"
            aria-selected={selected}
            onPress={() => onChange(tab.id)}
            style={(state: PressableInteractionState) => [
              styles.segment,
              { backgroundColor: selected ? Colors.dark.accent : 'transparent', opacity: pressableOpacity(state) },
            ]}>
            <Text style={[styles.label, { color: selected ? Colors.dark.onAccent : theme.text }]}>{tab.label}</Text>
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
    borderWidth: MY_LIST_LAYOUT.segmentBorderWidth,
    borderRadius: MY_LIST_LAYOUT.segmentRadius,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: MY_LIST_LAYOUT.segmentHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.segmentFontSize,
    fontWeight: '700',
  },
});
