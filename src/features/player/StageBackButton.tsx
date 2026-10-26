import { Pressable, StyleSheet, View } from 'react-native';

import { PLAYER_COLORS, SERIES_LAYOUT } from '@/constants/series';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type StageBackButtonProps = {
  label: string;
  onPress: () => void;
};

/** Back chevron for the dark player stage: white in both themes (BackButton follows the theme). */
export function StageBackButton({ label, onPress }: StageBackButtonProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={(state: PressableInteractionState) => [styles.hitArea, { opacity: pressableOpacity(state) }]}>
      <View aria-hidden style={styles.chevron} />
    </Pressable>
  );
}

const CHEVRON = 12;

const styles = StyleSheet.create({
  hitArea: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {
    width: CHEVRON,
    height: CHEVRON,
    marginLeft: CHEVRON / 3,
    borderColor: PLAYER_COLORS.text,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
});
