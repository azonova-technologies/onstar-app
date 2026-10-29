import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type View } from 'react-native';

import { ONBOARDING_INTERACTION, ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { OnboardingButtonVariant, PressableInteractionState } from '@/types/onboarding';

type OnboardingButtonProps = {
  label: string;
  variant: OnboardingButtonVariant;
  onPress: () => void;
  disabled?: boolean;
  /** Announces an in-flight action to assistive tech (aria-busy). */
  busy?: boolean;
  /** Focus target, e.g. Profile's Sign in after Back (6.1-M). */
  buttonRef?: Ref<View>;
};

export function OnboardingButton({ label, variant, onPress, disabled = false, busy = false, buttonRef }: OnboardingButtonProps) {
  const theme = useTheme();

  // Primary inverts the theme (dark fill in light mode, light fill in dark mode).
  const variantStyle = {
    primary: { backgroundColor: theme.text, borderColor: theme.text },
    secondary: { backgroundColor: theme.background, borderColor: theme.text },
    text: { backgroundColor: 'transparent', borderColor: 'transparent' },
  }[variant];
  const labelColor = variant === 'primary' ? theme.background : theme.text;

  const opacityFor = ({ pressed, hovered }: PressableInteractionState) => {
    if (disabled) return ONBOARDING_INTERACTION.disabledOpacity;
    if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
    if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
    return 1;
  };

  return (
    <Pressable
      ref={buttonRef}
      role="button"
      onPress={onPress}
      disabled={disabled}
      aria-disabled={disabled}
      aria-busy={busy}
      style={(state: PressableInteractionState) => [
        variant === 'text' ? styles.textButton : styles.blockButton,
        variantStyle,
        { opacity: opacityFor(state) },
      ]}>
      <Text style={[variant === 'text' ? styles.textLabel : styles.blockLabel, { color: labelColor }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blockButton: {
    minHeight: ONBOARDING_LAYOUT.buttonMinHeight,
    borderRadius: ONBOARDING_LAYOUT.buttonRadius,
    borderWidth: ONBOARDING_LAYOUT.buttonBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  textButton: {
    minWidth: ONBOARDING_LAYOUT.skipMinSize,
    minHeight: ONBOARDING_LAYOUT.skipMinSize,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  blockLabel: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.buttonFontSize,
    fontWeight: '700',
  },
  textLabel: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.buttonFontSize,
    fontWeight: '600',
  },
});
