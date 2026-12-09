import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { SeriesPoster } from '@/components/SeriesPoster';
import { HISTORY_COLORS, HISTORY_COPY, HISTORY_LAYOUT, HISTORY_TIMING } from '@/constants/history';
import { Fonts, Spacing } from '@/constants/theme';
import {
  clampSwipeOffset,
  historyKeyAction,
  metaLine,
  rowName,
  shouldStartSwipe,
  swipeOutcome,
} from '@/features/history/history';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { HistoryItem } from '@/types/history';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

type HistoryRowProps = {
  item: HistoryItem;
  now: Date;
  /** The whole row, separator included (full width on phones, ≤ 720 px on desktop). */
  width: number;
  wide: boolean;
  /** Left / right padding inside the row. */
  padding: number;
  isOpen: boolean;
  /** Swipe settled open / closed (one row open at a time is the hook's job). */
  onOpenChange: (seriesId: string, open: boolean) => void;
  /** A drag started on this row: any other open row closes. */
  onSwipeStart: (seriesId: string) => void;
  onOpen: (item: HistoryItem) => void;
  onRemove: (seriesId: string) => void;
  reducedMotion: boolean;
  /** Focus target after Remove / Undo. */
  rowRef: (seriesId: string, node: unknown) => void;
};

const isWeb = Platform.OS === 'web';
const SWIPE_ACTIONS = [{ name: 'remove', label: HISTORY_COPY.removeAction }] as const;

/**
 * Wireframe 5.2 row: 9:16 thumbnail · title / "EP 12 · 2 h ago" / bar · ▶. One accessible element
 * (the row) with a "Remove from history" custom action. Swipe left reveals Remove; a long swipe
 * removes (5.2-E). Web adds a Remove button on hover / focus and Delete / Backspace (5.2-F).
 */
export const HistoryRow = memo(function HistoryRow({
  item,
  now,
  width,
  wide,
  padding,
  isOpen,
  onOpenChange,
  onSwipeStart,
  onOpen,
  onRemove,
  reducedMotion,
  rowRef,
}: HistoryRowProps) {
  const theme = useTheme();
  const { series } = item;
  const height = wide ? HISTORY_LAYOUT.wideRowHeight : HISTORY_LAYOUT.rowHeight;
  const thumbWidth = wide ? HISTORY_LAYOUT.wideThumbWidth : HISTORY_LAYOUT.thumbWidth;
  const thumbHeight = wide ? HISTORY_LAYOUT.wideThumbHeight : HISTORY_LAYOUT.thumbHeight;
  const name = rowName(item, now);

  const translate = useRef(new Animated.Value(0)).current;
  // 0 at rest, 1 once the row has moved a pixel.
  const revealed = useMemo(
    () => translate.interpolate({ inputRange: [-1, 0], outputRange: [1, 0], extrapolate: 'clamp' }),
    [translate],
  );
  /** Where the row rests: 0 closed, −88 open. */
  const resting = useRef(0);
  const dragging = useRef(false);
  const removing = useRef(false);
  /** When the last swipe ended: web still fires a click on what the drag started on. */
  const swipeEndedAt = useRef(0);
  const latest = useRef({ id: series.id, width, isOpen, reducedMotion, onOpenChange, onSwipeStart, onRemove });
  useEffect(() => {
    latest.current = { id: series.id, width, isOpen, reducedMotion, onOpenChange, onSwipeStart, onRemove };
  });

  const [hover, setHover] = useState({ row: false, button: false });
  const [focus, setFocus] = useState({ row: false, button: false });

  const pan = useMemo(() => {
    const settle = (to: number, then?: () => void) => {
      resting.current = to;
      if (latest.current.reducedMotion) {
        translate.setValue(to);
        then?.();
        return;
      }
      Animated.timing(translate, {
        toValue: to,
        duration: HISTORY_TIMING.snapMs,
        useNativeDriver: !isWeb,
      }).start(({ finished }) => {
        if (finished) then?.();
      });
    };
    const startSwipe = (dx: number, dy: number) => !removing.current && shouldStartSwipe(dx, dy, latest.current.isOpen);
    return {
      settle,
      responder: PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => startSwipe(gesture.dx, gesture.dy),
        // Capture too, so the row's Pressable (which took the touch) hands the drag over.
        onMoveShouldSetPanResponderCapture: (_, gesture) => startSwipe(gesture.dx, gesture.dy),
        onPanResponderGrant: () => {
          dragging.current = true;
          translate.stopAnimation();
          // Another open row closes as soon as this one moves.
          latest.current.onSwipeStart(latest.current.id);
        },
        onPanResponderMove: (_, gesture) =>
          translate.setValue(clampSwipeOffset(resting.current + gesture.dx, latest.current.width)),
        // The list mustn't take a swipe that has started over as a scroll.
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, gesture) => {
          dragging.current = false;
          swipeEndedAt.current = Date.now();
          const { id, width: rowWidth } = latest.current;
          const offset = clampSwipeOffset(resting.current + gesture.dx, rowWidth);
          const outcome = swipeOutcome(offset, gesture.vx, rowWidth);
          if (outcome === 'remove') {
            removing.current = true;
            settle(-rowWidth, () => latest.current.onRemove(id));
            return;
          }
          const open = outcome === 'open';
          settle(open ? -HISTORY_LAYOUT.actionWidth : 0);
          latest.current.onOpenChange(id, open);
        },
        onPanResponderTerminate: () => {
          dragging.current = false;
          swipeEndedAt.current = Date.now();
          settle(resting.current);
        },
      }),
    };
  }, [translate]);

  // Follow the hook: another row opened, the list scrolled, Escape, Back, a segment switch.
  useEffect(() => {
    const target = isOpen ? -HISTORY_LAYOUT.actionWidth : 0;
    if (!dragging.current && !removing.current && resting.current !== target) pan.settle(target);
  }, [isOpen, pan]);

  /** A press that is really the end of a swipe does nothing. */
  const unlessSwiped = (action: () => void) => () => {
    if (dragging.current || Date.now() - swipeEndedAt.current < HISTORY_TIMING.swipeClickGuardMs) return;
    action();
  };
  const remove = () => onRemove(series.id);
  const openItem = unlessSwiped(() => onOpen(item));
  const removeByPress = unlessSwiped(remove);

  const webKeyboardProps: WebKeyboardProps = isWeb
    ? {
        onKeyDown: (event) => {
          if (historyKeyAction(event.key, false) !== 'remove') return;
          event.preventDefault();
          remove();
        },
      }
    : {};

  const highlighted = hover.row || hover.button;
  // Web: the Remove button shows while the pointer is on the row or focus is in it (5.2-F).
  const showRemoveButton = highlighted || focus.row || focus.button;

  return (
    <View
      testID={`history-row-${series.id}`}
      style={[styles.container, { width, height, borderBottomColor: theme.backgroundSelected }]}>
      {/* Behind the row: red, with Remove under the first 88 px a swipe reveals. Invisible at rest,
          so no red shows through the hairline separator. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.behind, { opacity: revealed }]}>
        <Pressable
          role="button"
          testID={`history-swipe-remove-${series.id}`}
          aria-label={HISTORY_COPY.removeButtonLabel(series.title)}
          aria-hidden={!isOpen}
          // Only reachable while revealed (`focusable` for native, `tabIndex` for web).
          focusable={isOpen}
          tabIndex={isOpen ? 0 : -1}
          onPress={removeByPress}
          style={(state: PressableInteractionState) => [styles.swipeAction, { opacity: pressableOpacity(state) }]}>
          <Text style={styles.swipeActionLabel}>{HISTORY_COPY.remove}</Text>
        </Pressable>
      </Animated.View>

      <Animated.View
        testID={`history-row-slide-${series.id}`}
        {...pan.responder.panHandlers}
        style={[
          styles.slide,
          {
            paddingHorizontal: padding,
            backgroundColor: highlighted ? theme.backgroundElement : theme.background,
            transform: [{ translateX: translate }],
          },
        ]}>
        <Pressable
          ref={(node) => rowRef(series.id, node)}
          testID={`history-row-open-${series.id}`}
          role="link"
          aria-label={name}
          accessibilityActions={SWIPE_ACTIONS}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'remove') remove();
          }}
          {...webKeyboardProps}
          onPress={openItem}
          onHoverIn={() => setHover((state) => ({ ...state, row: true }))}
          onHoverOut={() => setHover((state) => ({ ...state, row: false }))}
          onFocus={() => setFocus((state) => ({ ...state, row: true }))}
          onBlur={() => setFocus((state) => ({ ...state, row: false }))}
          style={(state: PressableInteractionState) => [styles.main, { opacity: pressableOpacity(state) }]}>
          <SeriesPoster posterUrl={series.posterUrl} width={thumbWidth} height={thumbHeight} />
          <View aria-hidden style={styles.text}>
            <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
              {series.title}
            </Text>
            <Text numberOfLines={1} style={[styles.meta, { color: theme.textSecondary }]}>
              {metaLine(item, now)}
            </Text>
            <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
              <View
                testID="history-row-progress"
                style={[styles.fill, { width: `${Math.round(item.progress * 100)}%`, backgroundColor: theme.text }]}
              />
            </View>
          </View>
        </Pressable>

        {isWeb ? (
          <Pressable
            role="button"
            testID={`history-remove-${series.id}`}
            aria-label={HISTORY_COPY.removeButtonLabel(series.title)}
            onPress={removeByPress}
            onHoverIn={() => setHover((state) => ({ ...state, button: true }))}
            onHoverOut={() => setHover((state) => ({ ...state, button: false }))}
            onFocus={() => setFocus((state) => ({ ...state, button: true }))}
            onBlur={() => setFocus((state) => ({ ...state, button: false }))}
            style={(state: PressableInteractionState) => [
              styles.iconButton,
              { opacity: showRemoveButton ? pressableOpacity(state) : 0 },
            ]}>
            <CloseIcon color={theme.textSecondary} size={HISTORY_LAYOUT.removeIconSize} />
          </Pressable>
        ) : null}

        {/* ▶ does what the row does (5.2-D); the row carries the name, so this is hidden from screen readers. */}
        <Pressable
          aria-hidden
          focusable={false}
          tabIndex={-1}
          testID={`history-play-${series.id}`}
          onPress={openItem}
          style={(state: PressableInteractionState) => [styles.iconButton, { opacity: pressableOpacity(state) }]}>
          <View style={[styles.playGlyph, { borderLeftColor: theme.text }]} />
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  behind: {
    backgroundColor: HISTORY_COLORS.remove,
    alignItems: 'flex-end',
  },
  swipeAction: {
    width: HISTORY_LAYOUT.actionWidth,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeActionLabel: {
    color: HISTORY_COLORS.removeText,
    fontFamily: Fonts.sans,
    fontSize: HISTORY_LAYOUT.titleFontSize - 1,
    fontWeight: '700',
  },
  slide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  main: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: HISTORY_LAYOUT.rowGap,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: HISTORY_LAYOUT.titleFontSize,
    fontWeight: '700',
  },
  meta: {
    fontFamily: Fonts.sans,
    fontSize: HISTORY_LAYOUT.metaFontSize,
  },
  track: {
    marginTop: Spacing.one,
    height: HISTORY_LAYOUT.barHeight,
    borderRadius: HISTORY_LAYOUT.barHeight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  iconButton: {
    width: HISTORY_LAYOUT.playTarget,
    height: HISTORY_LAYOUT.playTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A filled triangle (border trick), as drawn in the wireframe.
  playGlyph: {
    width: 0,
    height: 0,
    marginLeft: HISTORY_LAYOUT.playGlyph * 0.2,
    borderTopWidth: HISTORY_LAYOUT.playGlyph * 0.6,
    borderBottomWidth: HISTORY_LAYOUT.playGlyph * 0.6,
    borderLeftWidth: HISTORY_LAYOUT.playGlyph,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
});
