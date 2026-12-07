import { ChevronRight, Play } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Layout, Radius, Spacing, Type } from '@/constants/theme';

type ContinueBarProps = {
  seriesTitle: string;
  episode: number;
  /** 0 to 1. */
  progress: number;
  onPress: () => void;
  /** Distance from the bottom of the screen, e.g. the tab bar height. */
  bottomOffset?: number;
};

/** Slim "Continue watching" bar docked above the tabs (bottom of the window on web). Render nothing when there is nothing to resume. */
export function ContinueBar({ seriesTitle, episode, progress, onPress, bottomOffset = 0 }: ContinueBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <Pressable
      role="button"
      aria-label={`Continue watching ${seriesTitle}, episode ${episode}, ${pct} percent watched`}
      onPress={onPress}
      style={({ pressed }) => [styles.bar, { bottom: bottomOffset, opacity: pressed ? 0.9 : 1 }]}>
      <View style={styles.play}>
        <Play size={16} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />
      </View>
      <View style={styles.text}>
        <Text numberOfLines={1} style={[Type.bodyStrong, { color: Colors.dark.text }]}>
          {seriesTitle}
        </Text>
        <Text numberOfLines={1} style={[Type.caption, { color: Colors.dark.textSecondary }]}>
          Episode {episode} · Continue
        </Text>
      </View>
      <ChevronRight size={18} color={Colors.dark.textSecondary} aria-hidden />
      <View aria-hidden style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: Spacing.two, right: Spacing.two, minHeight: Layout.minTouchTarget + 12, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, borderRadius: Radius.lg, backgroundColor: Colors.dark.surfaceRaised, borderWidth: 1, borderColor: Colors.dark.border, overflow: 'hidden' },
  play: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.dark.accent, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: Colors.dark.border },
  fill: { height: 3, backgroundColor: Colors.dark.accentText },
});
