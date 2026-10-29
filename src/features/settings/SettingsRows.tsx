import { memo, useState, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronIcon } from '@/components/icons/ChevronIcon';
import { SETTINGS_COLORS, SETTINGS_LAYOUT } from '@/constants/settings';
import { Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

type SectionProps = { title: string; testID: string; padding: number; children: ReactNode };

/** "PLAYBACK": a level-2 heading drawn in small caps (read as "Playback"), then its rows. */
export function SettingsSection({ title, testID, padding, children }: SectionProps) {
  const theme = useTheme();
  return (
    <View testID={testID}>
      <Text
        role="heading"
        aria-level={2}
        style={[styles.section, { color: theme.textSecondary, paddingHorizontal: padding }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Row background, hairline and hover tint shared by both kinds of row. */
function useRowStyle(padding: number) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  return {
    hoverProps: { onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false) },
    style: (state: PressableInteractionState) => [
      styles.row,
      {
        paddingHorizontal: padding,
        borderBottomColor: theme.backgroundSelected,
        backgroundColor: hovered ? theme.backgroundElement : theme.background,
        opacity: pressableOpacity(state),
      },
    ],
  };
}

type RowProps = {
  testID: string;
  label: string;
  /** Read after the label: "Video quality, Auto". */
  accessibleName?: string;
  value?: string | null;
  role: 'button' | 'link';
  padding: number;
  chevron?: boolean;
  /** Delete account (6.2-K). */
  danger?: boolean;
  onPress: () => void;
  rowRef?: Ref<View>;
};

/** Label · value › with a hairline below (as Profile rows, 6.1). One accessible element. */
export const SettingsRow = memo(function SettingsRow({
  testID,
  label,
  accessibleName,
  value = null,
  role,
  padding,
  chevron = true,
  danger = false,
  onPress,
  rowRef,
}: RowProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { hoverProps, style } = useRowStyle(padding);
  const labelColor = danger ? (scheme === 'dark' ? SETTINGS_COLORS.dangerDark : SETTINGS_COLORS.dangerLight) : theme.text;

  return (
    <Pressable
      ref={rowRef}
      testID={testID}
      role={role}
      aria-label={accessibleName ?? (value ? `${label}, ${value}` : label)}
      onPress={onPress}
      {...hoverProps}
      style={style}>
      <Text aria-hidden numberOfLines={1} style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
      <View aria-hidden style={styles.end}>
        {value ? (
          <Text testID={`${testID}-value`} numberOfLines={1} style={[styles.value, { color: theme.textSecondary }]}>
            {value}
          </Text>
        ) : null}
        {chevron ? (
          <ChevronIcon color={theme.textSecondary} size={SETTINGS_LAYOUT.chevronSize} direction="right" />
        ) : null}
      </View>
    </Pressable>
  );
});

type ToggleRowProps = {
  testID: string;
  label: string;
  checked: boolean;
  padding: number;
  onToggle: () => void;
};

/**
 * An on / off row (6.2-B): drawn as the wireframe's checkbox, exposed as a switch, because the
 * change applies at once. The whole row is the target; Space and Enter flip it on the web.
 */
export const SettingsToggleRow = memo(function SettingsToggleRow({
  testID,
  label,
  checked,
  padding,
  onToggle,
}: ToggleRowProps) {
  const theme = useTheme();
  const { hoverProps, style } = useRowStyle(padding);

  // react-native-web presses on Enter for every role but on Space only for buttons (as TasteChip, 1.5).
  const webKeyboardProps: WebKeyboardProps =
    Platform.OS === 'web'
      ? {
          onKeyDown: (event) => {
            if (event.key !== ' ') return;
            event.preventDefault();
            onToggle();
          },
        }
      : {};

  return (
    <Pressable
      {...webKeyboardProps}
      testID={testID}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onPress={onToggle}
      {...hoverProps}
      style={style}>
      <Text aria-hidden numberOfLines={1} style={[styles.label, styles.toggleLabel, { color: theme.text }]}>
        {label}
      </Text>
      <View
        aria-hidden
        testID={`${testID}-box`}
        style={[
          styles.box,
          { borderColor: theme.text, backgroundColor: checked ? theme.text : 'transparent' },
        ]}>
        {checked ? <View style={[styles.tick, { borderColor: theme.background }]} /> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  section: {
    fontFamily: Fonts.mono,
    fontSize: SETTINGS_LAYOUT.sectionFontSize,
    fontWeight: '700',
    letterSpacing: SETTINGS_LAYOUT.sectionLetterSpacing,
    textTransform: 'uppercase',
    paddingTop: SETTINGS_LAYOUT.sectionPaddingTop,
    paddingBottom: SETTINGS_LAYOUT.sectionPaddingBottom,
  },
  row: {
    minHeight: SETTINGS_LAYOUT.rowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flexShrink: 0,
    fontFamily: Fonts.sans,
    fontSize: SETTINGS_LAYOUT.rowFontSize,
  },
  toggleLabel: {
    flex: 1,
    flexShrink: 1,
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
    fontSize: SETTINGS_LAYOUT.rowValueFontSize,
  },
  box: {
    width: SETTINGS_LAYOUT.checkboxSize,
    height: SETTINGS_LAYOUT.checkboxSize,
    borderRadius: SETTINGS_LAYOUT.checkboxRadius,
    borderWidth: SETTINGS_LAYOUT.checkboxBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A tick drawn as two borders of a turned rectangle.
  tick: {
    width: 7,
    height: 12,
    marginTop: -2,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    transform: [{ rotate: '45deg' }],
  },
});
