import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { PRESS_SCALE } from '@/hooks/use-mouse-hover';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  /** Fill the width of the parent. */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Pill button. Primary is the blue gradient with white text (5 : 1 or more); secondary is an
 * outline. The label is always visible, the target is at least 44pt (iOS) / 48dp (Android).
 */
export function Button({ label, onPress, variant = 'primary', icon, busy, disabled, block, style, testID }: ButtonProps) {
  const reduced = useReducedMotion();
  const inactive = disabled || busy;
  const content = (
    <View style={styles.row}>
      {busy ? <ActivityIndicator color={Colors.dark.onAccent} /> : icon}
      <Text numberOfLines={1} style={[Type.button, { color: variant === 'primary' ? Colors.dark.onAccent : Colors.dark.text }]}>
        {label}
      </Text>
    </View>
  );

  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={label}
      aria-disabled={inactive || undefined}
      aria-busy={busy || undefined}
      onPress={inactive ? undefined : onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.base,
        block ? styles.block : null,
        variant === 'secondary' ? styles.secondary : null,
        { opacity: inactive ? 0.5 : pressed ? 0.85 : hovered ? 0.92 : 1 },
        // M3: a press sinks the button slightly (not under reduced motion).
        pressed && !inactive && reduced === false ? { transform: [{ scale: PRESS_SCALE }] } : null,
        style,
      ]}>
      {variant === 'primary' ? (
        <GradientBox gradient={Gradients.accent} direction="diagonal" style={styles.fill}>
          {content}
        </GradientBox>
      ) : (
        <View style={styles.fill}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: Layout.minTouchTarget + 4, borderRadius: Radius.pill, overflow: 'hidden' },
  block: { alignSelf: 'stretch' },
  secondary: { borderWidth: 1.5, borderColor: Colors.dark.borderStrong, backgroundColor: Colors.dark.pressedOverlay },
  fill: { flex: 1, minHeight: Layout.minTouchTarget + 4, justifyContent: 'center', paddingHorizontal: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
});
