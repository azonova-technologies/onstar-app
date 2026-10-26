import { StyleSheet, View } from 'react-native';

import { FOR_YOU_COLORS, FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';

type FeedProgressBarProps = {
  /** 0–1. */
  progress: number;
};

/** Display-only playback position (scrubbing arrives with the Player, 3.2). */
export function FeedProgressBar({ progress }: FeedProgressBarProps) {
  const percent = Math.round(Math.min(Math.max(progress, 0), 1) * 100);
  return (
    <View
      accessible
      role="progressbar"
      aria-label={FOR_YOU_COPY.progressLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      testID="feed-progress"
      style={[styles.track, { backgroundColor: FOR_YOU_COLORS.track }]}>
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: FOR_YOU_COLORS.fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: FOR_YOU_LAYOUT.progressHeight,
    borderRadius: FOR_YOU_LAYOUT.progressHeight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
