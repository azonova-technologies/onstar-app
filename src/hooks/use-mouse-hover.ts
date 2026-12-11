import { useState } from 'react';
import { Platform, type PointerEvent, type ViewStyle } from 'react-native';

import { Motion } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** Lift sizes for hover (2026-12-11 audit H1, H2, H4). */
export const HOVER = { lift: -6, scale: 1.03, thumbLift: -4 } as const;

/** M3 (2026-12-11): a pressed card or button sinks slightly, on phones and the web alike. */
export const PRESS_SCALE = 0.97;

/**
 * A CSS transition that react-native-web passes through; native has no hover and ignores it.
 * Only transform and opacity change, so it stays on the compositor.
 */
export const HOVER_TRANSITION = (
  Platform.OS === 'web'
    ? { transitionProperty: 'transform, opacity', transitionDuration: `${Motion.hover}ms`, transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    : {}
) as ViewStyle;

/**
 * Mouse hover on the web. Touch and pen never count, so phones and tablets get no hover states.
 * `moving` is false under reduced motion: lifts and slides stop, rings and fades stay.
 * `canMove` (every platform) says whether press feedback may scale.
 */
export function useMouseHover() {
  const [hovered, setHovered] = useState(false);
  const reduced = useReducedMotion();
  const canMove = reduced === false;
  if (Platform.OS !== 'web') return { hovered: false, moving: false, canMove, hoverProps: {} };
  return {
    hovered,
    canMove,
    moving: hovered && reduced === false,
    hoverProps: {
      onPointerEnter: (event: PointerEvent) => {
        if (event.nativeEvent.pointerType === 'mouse') setHovered(true);
      },
      onPointerLeave: () => setHovered(false),
    },
  };
}

/** Press scale (M3), else the hover lift: one transform, since a pressed card is also hovered. */
export function cardTransform(pressed: boolean, canMove: boolean, moving: boolean, lift: number = HOVER.lift, scale: number = HOVER.scale): ViewStyle {
  return canMove && pressed ? { transform: [{ translateY: 0 }, { scale: PRESS_SCALE }] } : liftStyle(moving, lift, scale);
}

/** `translateY` + `scale` for a hovered card, or none. */
export function liftStyle(moving: boolean, lift: number = HOVER.lift, scale: number = HOVER.scale): ViewStyle {
  return { transform: moving ? [{ translateY: lift }, { scale }] : [{ translateY: 0 }, { scale: 1 }] };
}
