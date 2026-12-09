import { useRef, useState, type RefObject } from 'react';
import { StyleSheet, Text, View, Platform } from 'react-native';

import { LockIcon } from '@/components/icons/LockIcon';
import { DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { SAMPLE_EPISODE_PRICE, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { BottomSheet, SheetCloseButton } from '@/features/player/BottomSheet';
import { SeriesButton } from '@/features/series/SeriesButton';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';

export { isSheetDismissDrag } from '@/features/player/BottomSheet';

const IS_WEB = Platform.OS === 'web';

export type UnlockSheetProps = {
  /** The locked episode, or null when the sheet is closed. */
  episode: number | null;
  /** `sheet`: phones, from the bottom. `dialog`: desktop, centred (3.2 §1.3). */
  presentation: 'sheet' | 'dialog';
  reducedMotion: boolean | null;
  onClose: () => void;
  /** Both buttons: "Subscription feature is coming soon" — payments are production-only. */
  onComingSoon: () => void;
  /** The screen's toast, drawn inside the modal so it isn't hidden behind it. */
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  /**
   * Where focus goes after closing when nothing was pressed to open it (desktop end of episode →
   * the locked card). Otherwise the element that opened it gets focus back.
   */
  returnFocusRef?: RefObject<View | null>;
};

/**
 * The Unlock sheet (wireframe 3.2 rule 2), one component for phones (bottom sheet) and desktop
 * (centred dialog), on the shared `BottomSheet` shell (3.3). A placeholder: both buttons only show
 * the toast; nothing is unlocked and no coins change (3.2 §1.3).
 */
export function UnlockSheet({
  episode,
  presentation,
  reducedMotion,
  onClose,
  onComingSoon,
  toast,
  returnFocusRef,
}: UnlockSheetProps) {
  const theme = useTheme();
  const headingRef = useRef<Text | null>(null);
  const [shown, setShown] = useState<number | null>(episode);

  // Keep the last episode on screen while the closing animation runs.
  if (episode !== null && episode !== shown) setShown(episode);

  const number = episode ?? shown ?? 0;
  const title = SERIES_COPY.lockedTitle(number);
  const body = SERIES_COPY.lockedBody(SAMPLE_EPISODE_PRICE, DUMMY_COIN_BALANCE);

  return (
    <BottomSheet
      visible={episode !== null}
      presentation={presentation}
      reducedMotion={reducedMotion}
      label={title}
      testID="unlock"
      onClose={onClose}
      toast={toast}
      headingRef={headingRef}
      returnFocusRef={returnFocusRef}>
      <View style={styles.header}>
        <View style={[styles.lockCircle, { borderColor: theme.textSecondary }]}>
          <LockIcon color={theme.text} size={20} />
        </View>
        <View style={styles.titleBlock}>
          <Text
            ref={headingRef}
            role="heading"
            aria-level={2}
            {...(IS_WEB ? { tabIndex: -1 } : null)}
            style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
        </View>
        <SheetCloseButton testID="unlock-close" onPress={onClose} />
      </View>
      <View style={styles.actions}>
        <SeriesButton
          testID="unlock-get-coins"
          label={SERIES_COPY.getCoinsAndUnlock}
          variant="primary"
          grow
          onPress={onComingSoon}
        />
        <SeriesButton testID="unlock-go-vip" label={SERIES_COPY.goVip} variant="outline" grow onPress={onComingSoon} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  lockCircle: {
    width: SERIES_LAYOUT.minTouchTarget,
    height: SERIES_LAYOUT.minTouchTarget,
    borderRadius: SERIES_LAYOUT.minTouchTarget / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.smallFontSize + 1,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
