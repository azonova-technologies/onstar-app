import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { FOR_YOU_COLORS, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts, Glass, Spacing } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';

type StageButtonProps = {
  label: string;
  /** `solid`: Paper fill (Watch full series). `outline`: frosted glass. */
  variant: 'solid' | 'outline';
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

/** Button for the dark video stage — glass or solid Paper, no stroked border. */
export function StageButton({ label, variant, onPress, accessibilityLabel, testID }: StageButtonProps) {
  const isSolid = variant === 'solid';
  const body = (
    <Text style={[styles.label, { color: isSolid ? FOR_YOU_COLORS.primaryButtonText : FOR_YOU_COLORS.text }]}>{label}</Text>
  );

  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={(state) => [styles.hit, { opacity: pressableOpacity(state) }]}>
      {isSolid ? <View style={[styles.button, styles.solid]}>{body}</View> : (
        <GlassSurface intensity={Glass.blurSoft} style={[styles.button, styles.glass]}>
          {body}
        </GlassSurface>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { alignSelf: 'flex-start' },
  button: {
    minHeight: FOR_YOU_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: FOR_YOU_LAYOUT.buttonRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: {
    backgroundColor: FOR_YOU_COLORS.primaryButton,
  },
  glass: {
    borderRadius: FOR_YOU_LAYOUT.buttonRadius,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    fontWeight: '700',
  },
});
