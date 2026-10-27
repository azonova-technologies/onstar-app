import { StyleSheet, Text, View } from 'react-native';

import { PLAYER_COLORS, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import type { Toast } from '@/hooks/use-toast';

type ComingSoonToastProps = {
  /** From `useToast()`; an empty message hides the bubble but keeps the live region mounted. */
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  /** Distance from the bottom of the screen (e.g. the safe-area inset). */
  bottomInset?: number;
  /**
   * False while a modal (the Unlock sheet, 3.2) shows its own copy of this toast: only one live
   * region may read a message, or it's heard twice. The bubble still draws.
   */
  announce?: boolean;
};

/**
 * Shared toast (3.1-E): "Subscription feature is coming soon" and friends.
 * The live region is always mounted so screen readers hear every new message; the visible
 * bubble is hidden from them so the message isn't read twice.
 */
export function ComingSoonToast({ toast, bottomInset = 0, announce = true }: ComingSoonToastProps) {
  const { message, id, silent } = toast;
  return (
    <>
      <View aria-live="polite" accessibilityLiveRegion="polite" style={styles.visuallyHidden}>
        {announce ? <Text key={id} testID="toast-live-region">{message}</Text> : null}
      </View>
      {message && !silent ? (
        <View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.row, { bottom: bottomInset + SERIES_LAYOUT.toastBottom }]}>
          <Text testID="toast" style={styles.toast}>
            {message}
          </Text>
        </View>
      ) : null}
    </>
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
    overflow: 'hidden',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: 999,
    backgroundColor: PLAYER_COLORS.toast,
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '600',
    textAlign: 'center',
  },
  visuallyHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
