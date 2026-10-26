import { useIsFocused } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

type InactiveTabGuardProps = {
  children: ReactNode;
};

type InertTarget = { inert?: boolean } | null;

/** Web only: a hidden tab is `inert` (no focus, no accessibility tree); the showing tab isn't. */
export function applyInert(node: InertTarget, isFocused: boolean, platform: string = Platform.OS): void {
  if (platform !== 'web' || !node) return;
  node.inert = !isFocused;
}

/**
 * Web: tab screens that aren't showing stay mounted (hidden with `aria-hidden` and moved off
 * screen), but their buttons were still reachable with Tab. `inert` takes the whole hidden
 * screen out of the focus order and the accessibility tree. react-native-web doesn't pass
 * `inert` through as a prop, so it is set on the DOM node.
 */
export function InactiveTabGuard({ children }: InactiveTabGuardProps) {
  const isFocused = useIsFocused();
  const ref = useRef<View>(null);

  useEffect(() => {
    applyInert(ref.current as unknown as InertTarget, isFocused);
  }, [isFocused]);

  return (
    <View ref={ref} style={styles.fill} testID="inactive-tab-guard">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
