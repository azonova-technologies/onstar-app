import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type HostInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { PLAYER_LAYOUT, PLAYER_TIMING, SHEET_COPY } from '@/constants/player';
import { SERIES_LAYOUT } from '@/constants/series';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { pressableOpacity } from '@/lib/pressable-opacity';

const IS_WEB = Platform.OS === 'web';

type Focusable = { focus?: () => void };

/** A vertical drag down past 80 px closes a phone sheet (3.2 §1.3). */
export function isSheetDismissDrag({ dx, dy }: { dx: number; dy: number }): boolean {
  return dy > PLAYER_TIMING.sheetDismissDistance && Math.abs(dy) > Math.abs(dx);
}

function moveFocus(node: unknown) {
  if (!node) return;
  if (IS_WEB) (node as Focusable).focus?.();
  else AccessibilityInfo.sendAccessibilityEvent(node as HostInstance, 'focus');
}

export type BottomSheetProps = {
  visible: boolean;
  /** `sheet`: phones, from the bottom. `dialog`: desktop, centred (3.2 §1.3). */
  presentation: 'sheet' | 'dialog';
  reducedMotion: boolean | null;
  /** The dialog's name: the text of its heading. */
  label: string;
  /** Prefix for `-modal`, `-root`, `-backdrop` and `-sheet` test ids. */
  testID: string;
  onClose: () => void;
  /** The screen's toast, drawn inside the modal so it isn't hidden behind it (3.2-O). */
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  /** Gets focus on open, so the dialog's name is read first. */
  headingRef: RefObject<Text | null>;
  /**
   * Gets focus after closing. Without it, the element that opened the modal gets focus back
   * (react-native-web does this on its own).
   */
  returnFocusRef?: RefObject<View | null>;
  panelStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** How long to wait for a focus target that isn't drawn yet (e.g. the rail of a page just paged to). */
const FOCUS_RETRIES = 10;
const FOCUS_RETRY_MS = 50;

/**
 * The shared modal shell of the Unlock sheet (3.2) and the Episodes sheet (3.3): backdrop, panel,
 * grab handle, swipe-down, focus in and back, the toast inside.
 *
 * Accessible modal: `role="dialog"` + `aria-modal` and a focus trap come from react-native-web's
 * `Modal` (which also closes on Escape and gives focus back to the trigger); Android back closes
 * through `onRequestClose`; iOS hides the screen behind with `accessibilityViewIsModal`.
 */
export function BottomSheet({
  visible,
  presentation,
  reducedMotion,
  label,
  testID,
  onClose,
  toast,
  headingRef,
  returnFocusRef,
  panelStyle,
  children,
}: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [panelHeight, setPanelHeight] = useState(0);
  const [drag] = useState(() => new Animated.Value(0));
  const isSheet = presentation === 'sheet';

  // Focus moves into the dialog on open: its heading, so the name is read first.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => moveFocus(headingRef.current), 0);
    return () => clearTimeout(timer);
  }, [visible, headingRef]);

  // Focus goes to the caller's target after closing. The target is remembered while open, because
  // the caller may drop it in the same update that closes the sheet. It may not be drawn yet (the
  // Player pages to another episode as the Episodes sheet closes), so it is retried briefly.
  const wasVisible = useRef(visible);
  const target = useRef(returnFocusRef);
  useEffect(() => {
    const closing = wasVisible.current && !visible;
    wasVisible.current = visible;
    if (visible) {
      target.current = returnFocusRef;
      return;
    }
    const ref = target.current;
    target.current = undefined;
    if (!closing || !ref) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      if (ref.current || tries >= FOCUS_RETRIES) {
        moveFocus(ref.current);
        return;
      }
      tries += 1;
      timer = setTimeout(attempt, FOCUS_RETRY_MS);
    };
    timer = setTimeout(attempt, 0);
    return () => clearTimeout(timer);
  }, [visible, returnFocusRef]);

  // Swipe down on the sheet closes it (3.2 §1.3). Taps on its buttons never start a drag (> 8 px).
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_, gesture) => {
          if (isSheetDismissDrag(gesture)) onClose();
          drag.setValue(0);
        },
        onPanResponderTerminate: () => drag.setValue(0),
      }),
    [drag, onClose],
  );

  // Web: no animation. react-native-web only makes the modal active (role="dialog", Escape, focus
  // trap) when its CSS `animationend` fires, which never happens while animations are paused
  // (e.g. a background tab) — the sheet then stayed off screen (3.2-N). Reduce Motion: none either.
  const animation = IS_WEB || reducedMotion !== false ? 'none' : isSheet ? 'slide' : 'fade';

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animation}
      onRequestClose={onClose}
      statusBarTranslucent
      // react-native-web gives these to the element with role="dialog".
      {...({ 'aria-label': label, testID: `${testID}-modal` } as object)}>
      {/* iOS: the modal flag sits on this wrapper so the toast's live region beside the panel stays readable. */}
      <View
        testID={`${testID}-root`}
        {...(IS_WEB ? null : { accessibilityViewIsModal: true })}
        style={[styles.root, isSheet ? styles.rootSheet : styles.rootDialog]}>
        <Pressable
          testID={`${testID}-backdrop`}
          onPress={onClose}
          {...(IS_WEB
            ? { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
            : { accessible: false, importantForAccessibility: 'no' as const })}
          style={styles.backdrop}
        />
        <Animated.View
          testID={`${testID}-sheet`}
          {...(IS_WEB ? null : { role: 'dialog' as const, 'aria-label': label })}
          {...(isSheet ? pan.panHandlers : null)}
          onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
          style={[
            styles.panel,
            isSheet ? [styles.sheet, { paddingBottom: insets.bottom + Spacing.four }] : styles.dialog,
            { backgroundColor: theme.background, borderColor: theme.text },
            isSheet ? { transform: [{ translateY: drag }] } : null,
            panelStyle,
          ]}>
          {isSheet ? (
            <View
              aria-hidden
              style={[styles.handle, { backgroundColor: theme.textSecondary }]}
              accessibilityLabel={SHEET_COPY.handle}
            />
          ) : null}
          {children}
        </Animated.View>
        <ComingSoonToast toast={toast} bottomInset={isSheet ? panelHeight : insets.bottom} />
      </View>
    </Modal>
  );
}

type SheetCloseButtonProps = { testID: string; onPress: () => void };

/** The × in a sheet's header: 44 × 44, named "Close". */
export function SheetCloseButton({ testID, onPress }: SheetCloseButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={SHEET_COPY.close}
      onPress={onPress}
      style={(state) => [styles.close, { opacity: pressableOpacity(state) }]}>
      <Text aria-hidden style={[styles.closeGlyph, { color: theme.text }]}>
        ×
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootSheet: {
    justifyContent: 'flex-end',
  },
  rootDialog: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  panel: {
    gap: Spacing.three,
    padding: Spacing.four,
  },
  sheet: {
    borderTopLeftRadius: PLAYER_LAYOUT.sheetRadius,
    borderTopRightRadius: PLAYER_LAYOUT.sheetRadius,
    paddingTop: Spacing.two,
  },
  dialog: {
    width: '100%',
    maxWidth: PLAYER_LAYOUT.dialogMaxWidth,
    borderRadius: PLAYER_LAYOUT.sheetRadius,
    borderWidth: 1.5,
  },
  handle: {
    alignSelf: 'center',
    width: PLAYER_LAYOUT.sheetHandleWidth,
    height: PLAYER_LAYOUT.sheetHandleHeight,
    borderRadius: PLAYER_LAYOUT.sheetHandleHeight,
    opacity: 0.5,
  },
  close: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '400',
  },
});
