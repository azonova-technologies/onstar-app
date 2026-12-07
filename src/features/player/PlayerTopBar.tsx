import { ChevronLeft } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PLAYER_COLORS, SERIES_COPY } from '@/constants/series';
import { Colors, Layout, Spacing } from '@/constants/theme';

type PlayerTopBarProps = {
  /** Read by screen readers only (the video has no top bar): `[Series title] · EP 12`. */
  title: string;
  topInset: number;
  onBack: () => void;
};

/** R15–R16: no top bar. A floating round back button over the video, plus a hidden level-1 heading. */
export function PlayerTopBar({ title, topInset, onBack }: PlayerTopBarProps) {
  return (
    <View testID="player-top-bar" pointerEvents="box-none" style={[styles.wrap, { top: topInset + Spacing.two }]}>
      <Text role="heading" aria-level={1} style={styles.hidden}>
        {title}
      </Text>
      <Pressable
        role="button"
        aria-label={SERIES_COPY.back}
        onPress={onBack}
        style={({ pressed }) => [styles.back, { opacity: pressed ? 0.7 : 1 }]}>
        <ChevronLeft size={24} color={PLAYER_COLORS.text} aria-hidden />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.two },
  back: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    borderRadius: Layout.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.videoControlBg,
  },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
