import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { PLAYER_COLORS, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type MyListUndoToastProps = {
  /** "2 series removed" (5.1) · "Removed from history" (5.2). */
  message: string;
  /** The button's full name, e.g. "Undo, put 2 series back". */
  undoLabel: string;
  onUndo: () => void;
  /** True while Undo has focus or the pointer is over it (the 5 s wait). */
  onHold: (held: boolean) => void;
  bottom: number;
};

/**
 * "2 series removed · Undo" for 5 s after Remove (5.1-H); History's Remove / Clear reuse it (5.2-E, G). Looks like the shared toast; the text is
 * read by the screen's live region instead, so it isn't heard twice. Undo is a real button.
 */
export function MyListUndoToast({ message, undoLabel, onUndo, onHold, bottom }: MyListUndoToastProps) {
  return (
    <View pointerEvents="box-none" style={[styles.row, { bottom }]}>
      <View testID="my-list-undo-toast" style={styles.toast}>
        <Text aria-hidden style={styles.message}>
          {message}
        </Text>
        <Pressable
          role="button"
          testID="my-list-undo"
          aria-label={undoLabel}
          onPress={onUndo}
          onFocus={() => onHold(true)}
          onBlur={() => onHold(false)}
          onHoverIn={() => onHold(true)}
          onHoverOut={() => onHold(false)}
          style={(state: PressableInteractionState) => [styles.undo, { opacity: pressableOpacity(state) }]}>
          <Text style={styles.undoLabel}>{MY_LIST_COPY.undo}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    alignItems: 'center',
  },
  toast: {
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
    borderRadius: 999,
    backgroundColor: PLAYER_COLORS.toast,
  },
  message: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '600',
  },
  undo: {
    minHeight: MY_LIST_LAYOUT.minTouchTarget,
    minWidth: MY_LIST_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoLabel: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
