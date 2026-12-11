import { Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Colors, Radius } from '@/constants/theme';
import { HOVER_TRANSITION } from '@/hooks/use-mouse-hover';

const DISC = 44;

/**
 * Hover layer over a poster (audit H1-C): a blue ring and a Play disc fade in. Decoration only: the
 * card itself is the link, so this is hidden from screen readers and lets clicks through.
 */
export function PosterHover({ hovered, radius = Radius.md }: { hovered: boolean; radius?: number }) {
  return (
    <View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, HOVER_TRANSITION, { opacity: hovered ? 1 : 0 }]}>
      <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: radius }]} />
      <View style={styles.disc}>
        <Play size={20} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: Colors.dark.accent },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.dark.accent, paddingLeft: 2 },
});
