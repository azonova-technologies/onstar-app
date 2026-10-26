import { Pressable, StyleSheet, Text } from 'react-native';

import { FOR_YOU_COLORS, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts, Spacing } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';

type StageButtonProps = {
  label: string;
  /** `solid`: white fill (Watch full series). `outline`: white border. */
  variant: 'solid' | 'outline';
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

/** Button for the dark video stage: same colours in light and dark themes. */
export function StageButton({ label, variant, onPress, accessibilityLabel, testID }: StageButtonProps) {
  const isSolid = variant === 'solid';
  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      onPress={onPress}
      testID={testID}
      style={(state) => [
        styles.button,
        isSolid ? styles.solid : styles.outline,
        { opacity: pressableOpacity(state) },
      ]}>
      <Text style={[styles.label, { color: isSolid ? FOR_YOU_COLORS.primaryButtonText : FOR_YOU_COLORS.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: FOR_YOU_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: FOR_YOU_LAYOUT.buttonRadius,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: {
    backgroundColor: FOR_YOU_COLORS.primaryButton,
    borderColor: FOR_YOU_COLORS.primaryButton,
  },
  outline: {
    backgroundColor: 'transparent',
    borderColor: FOR_YOU_COLORS.text,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hookFontSize,
    fontWeight: '700',
  },
});
