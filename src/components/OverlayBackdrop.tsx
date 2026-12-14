import { StyleSheet, View } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Colors, Gradients } from '@/constants/theme';

/**
 * Static dimmed charcoal stage behind desktop overlay panels.
 * Never remounts Home / never refetches the feed — that was causing the featured banner flash.
 */
export function OverlayBackdrop() {
  return (
    <View testID="overlay-backdrop-stage" style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <GradientBox gradient={Gradients.footer} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    backgroundColor: Colors.dark.overlayScrim,
  },
});
