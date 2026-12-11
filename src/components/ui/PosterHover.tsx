import { StyleSheet, View } from 'react-native';

import { Colors, Radius } from '@/constants/theme';
import { HOVER_TRANSITION } from '@/hooks/use-mouse-hover';

/**
 * Hover layer over a poster (audit H1-C): a blue ring fades in (no Play disc, by request 2026-12-11). Decoration only: the
 * card itself is the link, so this is hidden from screen readers and lets clicks through.
 */
export function PosterHover({ hovered, radius = Radius.md }: { hovered: boolean; radius?: number }) {
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, HOVER_TRANSITION, { opacity: hovered ? 1 : 0 }]}>
      <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: radius }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2, borderColor: Colors.dark.accent },
});
