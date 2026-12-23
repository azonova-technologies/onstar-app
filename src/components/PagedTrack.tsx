import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { FOR_YOU_TIMING } from '@/constants/for-you';
import { wheelStep } from '@/features/for-you/feed-navigation';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useSwipePaging } from '@/hooks/use-swipe-paging';

/** The phone pager's feel: a long, soft deceleration (same curve as iOS sheets). */
const SLIDE_MS = 420;
const SLIDE_EASE = Easing.bezier(0.32, 0.72, 0, 1);
const SCRUBBER = '[data-testid="player-scrubber"]';

type PagedTrackProps = {
  /** The current page. Change it and the track slides there. */
  index: number;
  width: number;
  height: number;
  /** Wheel / trackpad listening (web). Off while a dialog is open or the screen is hidden. */
  enabled: boolean;
  /** One wheel notch or trackpad swipe: -1 up (previous), 1 down (next). The parent moves `index`. */
  onStep: (step: -1 | 1) => void;
  /** Wheel events that start inside these elements scroll them instead (a details panel). */
  ignoreWheelIn?: string;
  /** Only the current page and, mid-slide, the one it replaces are drawn. */
  renderPage: (index: number, active: boolean) => ReactElement;
  testID?: string;
};

/**
 * Desktop web version of the phone's vertical pager: pages stack top to bottom and the whole
 * stack slides, so the video you leave moves out as the next one moves in. Wheel and trackpad
 * scrolling, or a vertical swipe, step one page at a time (the stage itself never scrolls).
 */
export function PagedTrack({ index, width, height, enabled, onStep, ignoreWheelIn, renderPage, testID }: PagedTrackProps) {
  const reduced = useReducedMotion();
  const offset = useSharedValue(-index * height);
  const [from, setFrom] = useState<number | null>(null);
  const previous = useRef(index);
  const token = useRef(0);
  const [node, setNode] = useState<EventTarget | null>(null);
  const step = useRef(onStep);
  const lastStepAt = useRef(-Infinity);

  useEffect(() => {
    step.current = onStep;
  });

  const settle = useCallback((mine: number) => {
    if (mine === token.current) setFrom(null);
  }, []);

  // Slide to the new page; the page it leaves stays drawn until it is out of sight. A resize only re-pins.
  useEffect(() => {
    const target = -index * height;
    const came = previous.current;
    previous.current = index;
    if (came === index || reduced !== false) {
      offset.value = target;
      return;
    }
    const mine = ++token.current;
    setFrom(came);
    offset.value = withTiming(target, { duration: SLIDE_MS, easing: SLIDE_EASE }, (finished) => {
      if (finished) runOnJS(settle)(mine);
    });
  }, [index, height, reduced, settle, offset]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || !node) return;
    const listener = (event: Event) => {
      const target = event.target as Element | null;
      if (ignoreWheelIn && target?.closest?.(ignoreWheelIn)) return;
      event.preventDefault();
      const next = wheelStep((event as Event & { deltaY: number }).deltaY);
      const now = Date.now();
      // A trackpad swipe sends dozens of events: one step, then quiet until the slide is over.
      if (next === 0 || now - lastStepAt.current < FOR_YOU_TIMING.wheelCooldownMs) return;
      lastStepAt.current = now;
      step.current(next);
    };
    node.addEventListener('wheel', listener, { passive: false });
    return () => node.removeEventListener('wheel', listener);
  }, [enabled, node, ignoreWheelIn]);

  // Touch, pen and mouse swipes: up is the next page, down the previous one. A drag on the scrub bar seeks.
  useSwipePaging(Platform.OS === 'web' ? node : null, { axis: 'y', enabled, ignoreIn: ignoreWheelIn ? `${ignoreWheelIn}, ${SCRUBBER}` : SCRUBBER, onStep });

  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const lo = from === null ? index : Math.min(from, index);
  const hi = from === null ? index : Math.max(from, index);
  const shown = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

  return (
    <View ref={(ref) => setNode(ref as unknown as EventTarget | null)} testID={testID} style={{ width, height, overflow: 'hidden' }}>
      <Animated.View style={[styles.track, { width, height }, slide]}>
        {shown.map((page) => (
          <View key={page} aria-hidden={page !== index} style={[styles.page, { width, height, top: page * height }]}>
            {renderPage(page, page === index)}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { position: 'absolute', top: 0, left: 0 },
  page: { position: 'absolute', left: 0 },
});
