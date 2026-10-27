import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { LockIcon } from '@/components/icons/LockIcon';
import { DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { PLAYER_LAYOUT, PLAYER_TIMING, UNLOCK_COPY } from '@/constants/player';
import { SAMPLE_EPISODE_PRICE, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { SeriesButton } from '@/features/series/SeriesButton';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { pressableOpacity } from '@/lib/pressable-opacity';

const IS_WEB = Platform.OS === 'web';

type Focusable = { focus?: () => void };

export type UnlockSheetProps = {
  /** The locked episode, or null when the sheet is closed. */
  episode: number | null;
  /** `sheet`: phones, from the bottom. `dialog`: desktop, centred (3.2 §1.3). */
  presentation: 'sheet' | 'dialog';
  reducedMotion: boolean | null;
  onClose: () => void;
  /** Both buttons: "Subscription feature is coming soon" — payments are production-only. */
  onComingSoon: () => void;
  /** The screen's toast, drawn inside the modal so it isn't hidden behind it. */
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  /**
   * Where focus goes after closing when nothing was pressed to open it (desktop end of episode →
   * the locked card). Otherwise the element that opened it gets focus back.
   */
  returnFocusRef?: RefObject<View | null>;
};

/** A vertical drag down past 80 px closes the phone sheet (3.2 §1.3). */
export function isSheetDismissDrag({ dx, dy }: { dx: number; dy: number }): boolean {
  return dy > PLAYER_TIMING.sheetDismissDistance && Math.abs(dy) > Math.abs(dx);
}

function moveFocus(node: unknown) {
  if (!node) return;
  if (IS_WEB) (node as Focusable).focus?.();
  else AccessibilityInfo.sendAccessibilityEvent(node as HostInstance, 'focus');
}

/**
 * The Unlock sheet (wireframe 3.2 rule 2, 3.3 "Tap a locked episode → Unlock sheet"), one
 * component for phones (bottom sheet) and desktop (centred dialog). A placeholder: both buttons
 * only show the toast; nothing is unlocked and no coins change (3.2 §1.3).
 *
 * Accessible modal: `role="dialog"` + `aria-modal` and a focus trap come from react-native-web's
 * `Modal` (which also closes on Escape and gives focus back to the trigger); Android back closes
 * through `onRequestClose`; iOS hides the screen behind with `accessibilityViewIsModal`.
 */
export function UnlockSheet({
  episode,
  presentation,
  reducedMotion,
  onClose,
  onComingSoon,
  toast,
  returnFocusRef,
}: UnlockSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const headingRef = useRef<Text | null>(null);
  const [shown, setShown] = useState<number | null>(episode);
  const [panelHeight, setPanelHeight] = useState(0);
  const [drag] = useState(() => new Animated.Value(0));
  const isSheet = presentation === 'sheet';
  const visible = episode !== null;

  // Keep the last episode on screen while the closing animation runs.
  if (episode !== null && episode !== shown) setShown(episode);

  // Focus moves into the dialog on open: its heading, so the name is read first.
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => moveFocus(headingRef.current), 0);
    return () => clearTimeout(timer);
  }, [visible]);

  // Opened by the end of an episode: focus goes to the caller's target after closing. The target is
  // remembered while open, because the caller may drop it in the same update that closes the sheet.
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
    const timer = setTimeout(() => moveFocus(ref.current), 0);
    return () => clearTimeout(timer);
  }, [visible, returnFocusRef]);

  // Swipe down on the sheet closes it (3.2 §1.3).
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

  const number = episode ?? shown ?? 0;
  const title = SERIES_COPY.lockedTitle(number);
  const body = SERIES_COPY.lockedBody(SAMPLE_EPISODE_PRICE, DUMMY_COIN_BALANCE);
  // Web: no animation. react-native-web only makes the modal active (role="dialog", Escape, focus
  // trap) when its CSS `animationend` fires, which never happens while animations are paused
  // (e.g. a background tab) — the sheet then stayed off screen (found in the 3.2 browser check).
  const animation = IS_WEB || reducedMotion !== false ? 'none' : isSheet ? 'slide' : 'fade';

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animation}
      onRequestClose={onClose}
      statusBarTranslucent
      // react-native-web gives these to the element with role="dialog".
      {...({ 'aria-label': title, testID: 'unlock-modal' } as object)}>
      {/* iOS: the modal flag sits on this wrapper so the toast's live region beside the panel stays readable. */}
      <View
        testID="unlock-root"
        {...(IS_WEB ? null : { accessibilityViewIsModal: true })}
        style={[styles.root, isSheet ? styles.rootSheet : styles.rootDialog]}>
        <Pressable
          testID="unlock-backdrop"
          onPress={onClose}
          {...(IS_WEB
            ? { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
            : { accessible: false, importantForAccessibility: 'no' as const })}
          style={styles.backdrop}
        />
        <Animated.View
          testID="unlock-sheet"
          {...(IS_WEB ? null : { role: 'dialog' as const, 'aria-label': title })}
          {...(isSheet ? pan.panHandlers : null)}
          onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
          style={[
            styles.panel,
            isSheet ? [styles.sheet, { paddingBottom: insets.bottom + Spacing.four }] : styles.dialog,
            { backgroundColor: theme.background, borderColor: theme.text },
            isSheet ? { transform: [{ translateY: drag }] } : null,
          ]}>
          {isSheet ? (
            <View
              aria-hidden
              style={[styles.handle, { backgroundColor: theme.textSecondary }]}
              accessibilityLabel={UNLOCK_COPY.sheetHandle}
            />
          ) : null}
          <View style={styles.header}>
            <View style={[styles.lockCircle, { borderColor: theme.text }]}>
              <LockIcon color={theme.text} size={20} />
            </View>
            <View style={styles.titleBlock}>
              <Text
                ref={headingRef}
                role="heading"
                aria-level={2}
                {...(IS_WEB ? { tabIndex: -1 } : null)}
                style={[styles.title, { color: theme.text }]}>
                {title}
              </Text>
              <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
            </View>
            <Pressable
              testID="unlock-close"
              role="button"
              aria-label={UNLOCK_COPY.close}
              onPress={onClose}
              style={(state) => [styles.close, { opacity: pressableOpacity(state) }]}>
              <Text aria-hidden style={[styles.closeGlyph, { color: theme.text }]}>
                ×
              </Text>
            </Pressable>
          </View>
          <View style={styles.actions}>
            <SeriesButton
              testID="unlock-get-coins"
              label={SERIES_COPY.getCoinsAndUnlock}
              variant="primary"
              grow
              onPress={onComingSoon}
            />
            <SeriesButton testID="unlock-go-vip" label={SERIES_COPY.goVip} variant="outline" grow onPress={onComingSoon} />
          </View>
        </Animated.View>
        <ComingSoonToast toast={toast} bottomInset={isSheet ? panelHeight : insets.bottom} />
      </View>
    </Modal>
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
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  lockCircle: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.minTouchTarget / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize + 1,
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
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
