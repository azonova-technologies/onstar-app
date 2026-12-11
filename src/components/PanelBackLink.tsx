import { Pressable, StyleSheet, Text } from 'react-native';

import { ChevronIcon } from '@/components/icons/ChevronIcon';
import { PANEL_BACK_COPY, PANEL_BACK_LAYOUT } from '@/constants/app-nav';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type PanelBackLinkProps = {
  /** Where it goes: "Profile", "Settings"; or just "Back" when the page can be reached from several places. */
  label: string;
  onPress: () => void;
};

/** "‹ Profile" at the top-left of a desktop panel one level below Profile: says where Back goes. */
export function PanelBackLink({ label, onPress }: PanelBackLinkProps) {
  return (
    <Pressable
      role="button"
      aria-label={label === PANEL_BACK_COPY.back ? label : `Back to ${label}`}
      testID="panel-back"
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.pill,
        state.hovered ? styles.pillHover : null,
        { opacity: pressableOpacity(state) },
      ]}>
      <ChevronIcon direction="left" color={Colors.dark.text} size={16} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: PANEL_BACK_LAYOUT.height,
    paddingLeft: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: PANEL_BACK_LAYOUT.height / 2,
    backgroundColor: Colors.dark.backgroundElement,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  pillHover: { backgroundColor: Colors.dark.backgroundSelected },
  label: { fontFamily: Fonts.sans, fontSize: PANEL_BACK_LAYOUT.fontSize, fontWeight: '700', color: Colors.dark.text },
});
