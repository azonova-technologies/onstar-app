import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export function BlurView({
  children,
  style,
  testID,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  intensity?: number;
  tint?: string;
}) {
  return (
    <View testID={testID} style={style}>
      {children}
    </View>
  );
}

export function BlurTargetView({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}
