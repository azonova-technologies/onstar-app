import { StyleSheet, type ViewStyle } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { Gradients, Motion } from '@/constants/theme';
import { HOVER_TRANSITION } from '@/hooks/use-mouse-hover';

/**
 * Hover light sweep (audit H2-C): a soft white band crosses its parent once. On leave it jumps back
 * with no transition, unseen outside the parent, so the parent needs `overflow: 'hidden'`.
 */
export function Sheen({ active }: { active: boolean }) {
  return (
    <GradientBox
      gradient={Gradients.sheen}
      direction="diagonal"
      style={[
        styles.band,
        HOVER_TRANSITION,
        // Percentages are of the band (60 % of the parent): -100 % is just off the left edge, 170 % past the right.
        { transitionDuration: active ? `${Motion.slow}ms` : '0ms', transform: [{ translateX: active ? '170%' : '-100%' }] } as ViewStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '60%', pointerEvents: 'none' },
});
