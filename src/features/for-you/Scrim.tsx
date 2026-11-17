import { Platform, View, type ViewStyle } from 'react-native';

type ScrimProps = {
  /** CSS-style stops in `direction` order, e.g. `['transparent', 'rgba(0,0,0,0.7)']`. */
  colors: readonly string[];
  style: ViewStyle;
  /** Defaults to top → bottom. */
  direction?: 'to bottom' | 'to right';
};

/**
 * Smooth dark gradient so white text stays readable on any video frame.
 * Native: React Native's `experimental_backgroundImage`; web: the CSS `background-image` it maps to.
 */
export function Scrim({ colors, style, direction = 'to bottom' }: ScrimProps) {
  const gradient = `linear-gradient(${direction}, ${colors.join(', ')})`;
  const fill = (Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }) as ViewStyle;
  return <View aria-hidden style={[style, fill, { pointerEvents: 'none' }]} />;
}
