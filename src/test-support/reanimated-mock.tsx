import { View } from 'react-native';

/** Minimal stand-in for react-native-reanimated: values apply at once, nothing animates. */
const useSharedValue = <T,>(initial: T) => {
  const box = { value: initial, get: () => box.value, set: (next: T) => void (box.value = next) };
  return box;
};

const passthrough = <T,>(value: T) => value;

export default { View };
export {
  useSharedValue,
  passthrough as withTiming,
  passthrough as withSpring,
  passthrough as withRepeat,
};
export const withSequence = (...values: unknown[]) => values[values.length - 1];
export const withDelay = (_delayMs: number, value: unknown) => value;
export const useAnimatedStyle = (factory: () => object) => factory();
export const cancelAnimation = () => {};
export const runOnJS = <A extends unknown[]>(fn: (...args: A) => void) => fn;
const curve = () => (t: number) => t;
export const Easing = { linear: (t: number) => t, quad: (t: number) => t, cubic: (t: number) => t, out: curve, in: curve, inOut: curve, bezier: () => (t: number) => t };
