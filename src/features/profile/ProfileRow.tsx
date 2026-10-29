import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronIcon } from '@/components/icons/ChevronIcon';
import { PROFILE_LAYOUT } from '@/constants/profile-screen';
import { Fonts, Spacing } from '@/constants/theme';
import { profileRowName, profileRowRole } from '@/features/profile/profile';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { ProfileRow as ProfileRowData, ProfileRowId } from '@/types/profile';

type ProfileRowProps = {
  row: ProfileRowData;
  /** Shown at the right before the chevron (Language: "Hindi, English"). */
  value?: string | null;
  /** Left / right padding inside the row (16 phone, 12 desktop). */
  padding: number;
  onPress: (row: ProfileRowData) => void;
  rowRef: (id: ProfileRowId, node: View | null) => void;
};

/**
 * Wireframe 6.1 row: label · value › with a hairline below. One accessible element whose name
 * carries the value or "coming soon" (6.1-G). Coming-soon rows look and behave like the others.
 */
export const ProfileRow = memo(function ProfileRow({ row, value = null, padding, onPress, rowRef }: ProfileRowProps) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      ref={(node) => rowRef(row.id, node)}
      testID={`profile-row-${row.id}`}
      role={profileRowRole(row)}
      aria-label={profileRowName(row, value)}
      onPress={() => onPress(row)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={(state: PressableInteractionState) => [
        styles.row,
        {
          paddingHorizontal: padding,
          borderBottomColor: theme.backgroundSelected,
          backgroundColor: hovered ? theme.backgroundElement : theme.background,
          opacity: pressableOpacity(state),
        },
      ]}>
      <Text aria-hidden numberOfLines={1} style={[styles.label, { color: theme.text }]}>
        {row.label}
      </Text>
      <View aria-hidden style={styles.end}>
        {value ? (
          <Text testID={`profile-row-value-${row.id}`} numberOfLines={1} style={[styles.value, { color: theme.textSecondary }]}>
            {value}
          </Text>
        ) : null}
        <ChevronIcon color={theme.textSecondary} size={PROFILE_LAYOUT.chevronSize} direction="right" />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: PROFILE_LAYOUT.rowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flexShrink: 0,
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.rowFontSize,
  },
  end: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.one,
  },
  value: {
    flexShrink: 1,
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.rowValueFontSize,
  },
});
