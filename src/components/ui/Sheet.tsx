import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect } from 'react';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { Colors, Glass, Motion, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Share of the window height, 0 to 1. Default 0.6 (the Episodes sheet). */
  heightFraction?: number;
  children: ReactNode;
};

/**
 * Bottom sheet over the current screen (never a new screen). Drag the handle down or tap the
 * backdrop to close; Android Back closes it. Slides with a timing curve, instantly when reduced motion is on.
 */
export function Sheet({ visible, onClose, title, heightFraction = 0.6, children }: SheetProps) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const sheetHeight = Math.round(height * heightFraction);
  const y = useSharedValue(sheetHeight);
  const duration = reduced === false ? Motion.base : 0;

  useEffect(() => {
    y.set(withTiming(visible ? 0 : sheetHeight, { duration }));
  }, [visible, sheetHeight, duration, y]);

  const drag = Gesture.Pan()
    .onChange((e) => {
      y.set(Math.max(0, y.get() + e.changeY));
    })
    .onEnd((e) => {
      if (y.get() > sheetHeight * 0.3 || e.velocityY > 900) runOnJS(onClose)();
      else y.set(withTiming(0, { duration }));
    });

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        <Pressable aria-label="Close" role="button" onPress={onClose} style={styles.backdrop} />
        <Animated.View style={[{ height: sheetHeight }, panelStyle]}>
          <GlassSurface
            strong
            intensity={Glass.blur}
            style={[styles.panel, { height: sheetHeight, paddingBottom: insets.bottom + Spacing.three }]}>
            <View role="dialog" aria-modal aria-label={title} style={styles.panelInner}>
              <GestureDetector gesture={drag}>
                <View style={styles.handleArea}>
                  <View aria-hidden style={styles.handle} />
                  <Text role="heading" aria-level={2} style={[Type.title3, { color: Colors.dark.text }]}>
                    {title}
                  </Text>
                </View>
              </GestureDetector>
              <View style={styles.body}>{children}</View>
            </View>
          </GlassSurface>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: Colors.dark.overlay },
  panel: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  panelInner: { flex: 1 },
  handleArea: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two, paddingBottom: Spacing.three, minHeight: 48 },
  handle: { width: 44, height: 5, borderRadius: Radius.pill, backgroundColor: Colors.dark.accentText },
  body: { flex: 1, paddingHorizontal: Spacing.three },
});
