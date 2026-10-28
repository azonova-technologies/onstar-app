import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type MyListEditBarProps = {
  count: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onRemove: () => void;
  gutter: number;
  /** Desktop: buttons keep their size at the right instead of stretching across 960 px (5.1-L). */
  wide?: boolean;
};

/** Edit mode bar above the tab bar (5.1-H): Select all / Deselect all · Remove (N). */
export function MyListEditBar({ count, allSelected, onToggleAll, onRemove, gutter, wide = false }: MyListEditBarProps) {
  const theme = useTheme();
  const disabled = count === 0;
  return (
    <View
      testID="my-list-edit-bar"
      style={[styles.bar, wide && styles.barWide, { paddingHorizontal: gutter, borderTopColor: theme.backgroundSelected, backgroundColor: theme.background }]}>
      <Pressable
        role="button"
        testID="my-list-select-all"
        onPress={onToggleAll}
        style={(state: PressableInteractionState) => [
          styles.button,
          wide && styles.buttonWide,
          { borderColor: theme.text, opacity: pressableOpacity(state) },
        ]}>
        <Text style={[styles.label, { color: theme.text }]}>
          {allSelected ? MY_LIST_COPY.deselectAll : MY_LIST_COPY.selectAll}
        </Text>
      </Pressable>
      <Pressable
        role="button"
        testID="my-list-remove"
        aria-label={MY_LIST_COPY.removeLabel(count)}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={onRemove}
        style={(state: PressableInteractionState) => [
          styles.button,
          wide && styles.buttonWide,
          { backgroundColor: theme.text, borderColor: theme.text, opacity: pressableOpacity(state, disabled) },
        ]}>
        <Text style={[styles.label, { color: theme.background }]}>{MY_LIST_COPY.remove(count)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: MY_LIST_LAYOUT.editBarPadding,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barWide: {
    justifyContent: 'flex-end',
  },
  button: {
    flex: 1,
    minHeight: MY_LIST_LAYOUT.buttonHeight,
    borderRadius: MY_LIST_LAYOUT.buttonRadius,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  buttonWide: {
    flex: 0,
    minWidth: MY_LIST_LAYOUT.wideEditButtonWidth,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: MY_LIST_LAYOUT.buttonFontSize,
    fontWeight: '700',
  },
});
