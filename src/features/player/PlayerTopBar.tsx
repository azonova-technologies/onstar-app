import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PHONE_PLAYER_COPY, PLAYER_LAYOUT, PLAYER_MENU_COPY } from '@/constants/player';
import { PLAYER_COLORS, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { StageBackButton } from '@/features/player/StageBackButton';
import { pressableOpacity } from '@/lib/pressable-opacity';

const IS_WEB = Platform.OS === 'web';

type PlayerTopBarProps = {
  title: string;
  topInset: number;
  onBack: () => void;
  onGoToSeries: () => void;
  /** "Autoplay settings" opens Settings (6.2-C). */
  onOpenSettings: () => void;
  onComingSoon: (message: string) => void;
  /** The ⋯ menu opened or closed (holds the Up next countdown, 3.5-F). */
  onMenuOpenChange?: (open: boolean) => void;
};

/** Wireframe 3.2 top bar: ‹ Back, `[Series title] · EP 12` (level 1), ⋯ menu. */
export function PlayerTopBar({
  title,
  topInset,
  onBack,
  onGoToSeries,
  onOpenSettings,
  onComingSoon,
  onMenuOpenChange,
}: PlayerTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const onMenuChange = useRef(onMenuOpenChange);
  useEffect(() => {
    onMenuChange.current = onMenuOpenChange;
  });
  useEffect(() => {
    onMenuChange.current?.(menuOpen);
  }, [menuOpen]);
  const close = () => setMenuOpen(false);
  const pick = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <View testID="player-top-bar" style={[styles.bar, { paddingTop: topInset + Spacing.one }]}>
      <StageBackButton label={SERIES_COPY.back} onPress={onBack} />
      <Text role="heading" aria-level={1} numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <Pressable
        testID="player-more"
        role="button"
        aria-label={PHONE_PLAYER_COPY.more}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onPress={() => setMenuOpen(true)}
        style={(state) => [styles.more, { opacity: pressableOpacity(state) }]}>
        <Text aria-hidden style={styles.moreGlyph}>
          ⋯
        </Text>
      </Pressable>

      <Modal visible={menuOpen} transparent animationType="none" onRequestClose={close} {...({ 'aria-label': PLAYER_MENU_COPY.label } as object)}>
        <Pressable
          testID="player-menu-backdrop"
          onPress={close}
          {...(IS_WEB ? { focusable: false, tabIndex: -1 as const, 'aria-hidden': true } : { accessible: false })}
          style={styles.backdrop}
        />
        <View
          testID="player-menu"
          role="menu"
          aria-label={PLAYER_MENU_COPY.label}
          style={[styles.menu, { top: topInset + Spacing.one + SERIES_LAYOUT.minTouchTarget }]}>
          <MenuItem label={PLAYER_MENU_COPY.goToSeries} onPress={pick(onGoToSeries)} />
          <MenuItem label={PLAYER_MENU_COPY.autoplaySettings} onPress={pick(onOpenSettings)} />
          <MenuItem label={PLAYER_MENU_COPY.report} onPress={pick(() => onComingSoon(PLAYER_MENU_COPY.reportSoon))} />
          <MenuItem label={PLAYER_MENU_COPY.close} onPress={close} />
        </View>
      </Modal>
    </View>
  );
}

function MenuItem({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      role="menuitem"
      aria-label={label}
      onPress={onPress}
      style={(state) => [styles.item, { opacity: pressableOpacity(state) }]}>
      <Text style={styles.itemText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingBottom: Spacing.two,
    backgroundColor: PLAYER_COLORS.bar,
  },
  title: {
    flex: 1,
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize + 1,
    fontWeight: '700',
  },
  more: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreGlyph: {
    color: PLAYER_COLORS.text,
    fontSize: 24,
    fontWeight: '700',
  },
  backdrop: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
  },
  menu: {
    position: 'absolute',
    right: Spacing.two,
    width: PLAYER_LAYOUT.menuWidth,
    paddingVertical: Spacing.one,
    borderRadius: 12,
    backgroundColor: PLAYER_COLORS.toast,
    borderWidth: 1,
    borderColor: PLAYER_COLORS.track,
  },
  item: {
    minHeight: SERIES_LAYOUT.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  itemText: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '600',
  },
});
