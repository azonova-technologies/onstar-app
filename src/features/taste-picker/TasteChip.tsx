import type { ReactNode, Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GradientBox, pickGradient } from '@/components/ui/gradient';

import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import { TASTE_PICKER_LAYOUT } from '@/constants/taste-picker';
import { Colors, Fonts, Gradients, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

type TasteChipProps = {
  label: string;
  selected: boolean;
  onToggle: () => void;
  disabled?: boolean;
  /** `radio` for single-choice groups such as Feedback's Topic (6.4-C); `checkbox` by default. */
  role?: 'checkbox' | 'radio';
  chipRef?: Ref<View>;
  testID?: string;
  /** Receives the colour to draw in; used for the genre icon (R4). */
  renderIcon?: (color: string) => ReactNode;
  /** Seeds the gradient shown when selected (the option id). */
  gradientKey?: string;
};

/** Pill toggle for a genre or language: outlined when off, filled when on. */
export function TasteChip({
  label,
  selected,
  onToggle,
  disabled = false,
  role = 'checkbox',
  chipRef,
  testID,
  renderIcon,
  gradientKey,
}: TasteChipProps) {
  const theme = useTheme();

  // react-native-web presses on Enter for every role but on Space only for buttons,
  // so a checkbox needs Space wired up by hand (and the page must not scroll).
  const webKeyboardProps: WebKeyboardProps =
    Platform.OS === 'web'
      ? {
          onKeyDown: (event) => {
            if (event.key !== ' ' || disabled) return;
            event.preventDefault();
            onToggle();
          },
        }
      : {};

  const opacityFor = ({ pressed, hovered }: PressableInteractionState) => {
    if (disabled) return ONBOARDING_INTERACTION.disabledOpacity;
    if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
    if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
    return 1;
  };

  return (
    <Pressable
      {...webKeyboardProps}
      ref={chipRef}
      testID={testID}
      role={role}
      aria-checked={selected}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onToggle}
      style={(state: PressableInteractionState) => [
        styles.chip,
        {
          backgroundColor: selected ? 'transparent' : Colors.dark.backgroundElement,
          borderColor: selected ? 'transparent' : Colors.dark.border,
          opacity: opacityFor(state),
        },
      ]}>
      {selected ? (
        <GradientBox
          gradient={pickGradient(Gradients.genre, gradientKey ?? label)}
          direction="diagonal"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={styles.content}>
        {renderIcon ? renderIcon(selected ? Colors.dark.onVideo : Colors.dark.accentText) : null}
        <Text style={[styles.label, { color: selected ? Colors.dark.onVideo : theme.text }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TASTE_PICKER_LAYOUT.chipMinHeight,
    borderRadius: TASTE_PICKER_LAYOUT.chipRadius,
    borderWidth: TASTE_PICKER_LAYOUT.chipBorderWidth,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: {
    fontFamily: Fonts.sans,
    fontSize: TASTE_PICKER_LAYOUT.chipFontSize,
    fontWeight: '600',
  },
});
