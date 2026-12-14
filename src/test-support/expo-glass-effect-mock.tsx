import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export function GlassView({
  children,
  style,
  testID,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  glassEffectStyle?: string;
  tintColor?: string;
}) {
  return (
    <View testID={testID} style={style}>
      {children}
    </View>
  );
}

export function GlassContainer({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}

export function isLiquidGlassAvailable() {
  return false;
}

export function isGlassEffectAPIAvailable() {
  return false;
}
