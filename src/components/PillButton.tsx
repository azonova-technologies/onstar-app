import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

type PillButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * `radio`: one choice of a group (Home genre filter) — `selected` drives aria-checked.
   * `link`: navigates (Browse by genre).
   */
  role: 'radio' | 'link';
  selected?: boolean;
};

/** Outlined pill; filled (inverted) when selected — same look as the taste-picker chips. */
export function PillButton({ label, onPress, role, selected = false }: PillButtonProps) {
  const theme = useTheme();

  // react-native-web presses on Space only for role="button", so a radio wires Space itself.
  const webKeyboardProps: WebKeyboardProps =
    Platform.OS === 'web' && role === 'radio'
      ? {
          onKeyDown: (event) => {
            if (event.key !== ' ') return;
            event.preventDefault();
            onPress();
          },
        }
      : {};

  return (
    <Pressable
      {...webKeyboardProps}
      role={role}
      aria-checked={role === 'radio' ? selected : undefined}
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.pill,
        {
          backgroundColor: selected ? theme.text : 'transparent',
          borderColor: theme.text,
          opacity: pressableOpacity(state),
        },
      ]}>
      <Text style={[styles.label, { color: selected ? theme.background : theme.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: HOME_LAYOUT.pillMinHeight,
    borderRadius: HOME_LAYOUT.pillRadius,
    borderWidth: HOME_LAYOUT.pillBorderWidth,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: HOME_LAYOUT.pillFontSize,
    fontWeight: '600',
  },
});
