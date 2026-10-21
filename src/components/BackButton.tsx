import { Pressable, StyleSheet, View } from 'react-native';

import { BACK_BUTTON_LAYOUT } from '@/constants/navigation';
import { ONBOARDING_INTERACTION } from '@/constants/onboarding';
import { useTheme } from '@/hooks/use-theme';
import type { PressableInteractionState } from '@/types/onboarding';

type BackButtonProps = {
  label: string;
  onPress: () => void;
};

/** Chevron drawn with borders — no icon font or native module, identical on iOS, Android and web. */
export function BackButton({ label, onPress }: BackButtonProps) {
  const theme = useTheme();

  const opacityFor = ({ pressed, hovered }: PressableInteractionState) => {
    if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
    if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
    return 1;
  };

  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={(state: PressableInteractionState) => [styles.hitArea, { opacity: opacityFor(state) }]}>
      <View aria-hidden style={[styles.chevron, { borderColor: theme.text }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    width: BACK_BUTTON_LAYOUT.hitSize,
    height: BACK_BUTTON_LAYOUT.hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {
    width: BACK_BUTTON_LAYOUT.chevronSize,
    height: BACK_BUTTON_LAYOUT.chevronSize,
    borderLeftWidth: BACK_BUTTON_LAYOUT.chevronStrokeWidth,
    borderBottomWidth: BACK_BUTTON_LAYOUT.chevronStrokeWidth,
    transform: [{ translateX: BACK_BUTTON_LAYOUT.chevronOffsetX }, { rotate: BACK_BUTTON_LAYOUT.chevronRotation }],
  },
});
