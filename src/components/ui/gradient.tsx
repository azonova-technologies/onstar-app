import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { Gradients, type Gradient } from '@/constants/theme';

type Direction = 'down' | 'up' | 'diagonal' | 'right' | 'fromTopRight' | 'fromBottomLeft';

const POINTS: Record<Direction, { start: { x: number; y: number }; end: { x: number; y: number } }> = {
  down: { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } },
  up: { start: { x: 0.5, y: 1 }, end: { x: 0.5, y: 0 } },
  diagonal: { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
  right: { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } },
  fromTopRight: { start: { x: 1, y: 0 }, end: { x: 0, y: 1 } },
  fromBottomLeft: { start: { x: 0, y: 1 }, end: { x: 1, y: 0 } },
};

type GradientBoxProps = {
  gradient: Gradient;
  direction?: Direction;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** A box filled with one of the theme gradients. Decorative: hidden from screen readers. */
export function GradientBox({ gradient, direction = 'down', style, children }: GradientBoxProps) {
  return (
    <LinearGradient
      aria-hidden={children ? undefined : true}
      colors={gradient.colors}
      locations={gradient.locations}
      {...POINTS[direction]}
      style={style}>
      {children}
    </LinearGradient>
  );
}

/** Stable pick from a gradient list: the same id always gets the same colours. */
export function pickGradient<T>(list: readonly T[], id: string): T {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return list[hash % list.length];
}

export const SCREEN_GRADIENT = Gradients.screen;
