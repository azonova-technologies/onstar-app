import type { Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { LockIcon } from '@/components/icons/LockIcon';
import { DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { SAMPLE_EPISODE_PRICE, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { SeriesButton } from '@/features/series/SeriesButton';
import { HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';
import { useTheme } from '@/hooks/use-theme';

type LockedEpisodeCardProps = {
  episode: number;
  /** Every part of the card shows "Subscription feature is coming soon" (3.1-D). */
  onComingSoon: () => void;
  /** Desktop moves focus here when playback reaches a locked episode (3.1-H). */
  cardRef?: Ref<View>;
};

/** Focusable by script only (no extra Tab stop): `tabIndex={-1}` on web. */
const FOCUS_TARGET_PROPS = (Platform.OS === 'web' ? { tabIndex: -1 } : {}) as object;

/**
 * Page 8 "EP 13 is locked" card. Looks exactly like the wireframe; payments are production-only,
 * so the card, **Get coins & unlock** and **Go VIP** only show the toast.
 */
export function LockedEpisodeCard({ episode, onComingSoon, cardRef }: LockedEpisodeCardProps) {
  const theme = useTheme();
  const title = SERIES_COPY.lockedTitle(episode);
  const body = SERIES_COPY.lockedBody(SAMPLE_EPISODE_PRICE, DUMMY_COIN_BALANCE);

  // P4 (2026-12-11): mouse hover turns the card's border accent blue.
  const { hovered, hoverProps } = useMouseHover();
  return (
    <View
      ref={cardRef}
      testID="locked-card"
      role="group"
      aria-label={`${title}. ${body}`}
      {...FOCUS_TARGET_PROPS}
      {...hoverProps}
      style={[styles.card, HOVER_TRANSITION, { borderColor: hovered ? theme.accent : theme.border, backgroundColor: theme.backgroundElement }]}>
      {/* The card's own surface: a mouse / touch target only, its buttons carry the keyboard path. */}
      <Pressable
        testID="locked-card-surface"
        onPress={onComingSoon}
        {...(Platform.OS === 'web'
          ? { focusable: false, tabIndex: -1 as const, 'aria-hidden': true }
          : { accessible: false })}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={[styles.lockCircle, { borderColor: theme.textSecondary }]}>
        <LockIcon color={theme.text} size={18} />
      </View>
      <View pointerEvents="none" style={styles.text}>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
      </View>
      <View style={styles.actions}>
        <SeriesButton label={SERIES_COPY.getCoinsAndUnlock} variant="primary" sheen onPress={onComingSoon} />
        <SeriesButton label={SERIES_COPY.goVip} variant="outline" onPress={onComingSoon} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderWidth: 1.5,
    borderRadius: SERIES_LAYOUT.buttonRadius + 2,
  },
  lockCircle: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.minTouchTarget / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    minWidth: 140,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize + 1,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
