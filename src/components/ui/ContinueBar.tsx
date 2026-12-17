import { ChevronRight, Play } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { CONTINUE_BAR } from '@/constants/home';
import { Colors, Glass, Radius, Spacing, Type } from '@/constants/theme';

type ContinueBarProps = {
  seriesTitle: string;
  episode: number;
  /** 0 to 1. */
  progress: number;
  onPress: () => void;
  /** Fills the vertical rectangle behind the play button: the muted preview loop (or poster). */
  thumb?: ReactNode;
};

/**
 * "Continue watching" bar. The caller docks it (above the tabs, or the bottom of the window on web) and
 * renders nothing when there is nothing to resume. Only the play button's background is video: a
 * vertical rectangle that plays the series' free episodes; the rest is a plain surface.
 */
export function ContinueBar({ seriesTitle, episode, progress, onPress, thumb }: ContinueBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <Pressable
      role="button"
      aria-label={`Continue watching ${seriesTitle}, episode ${episode}, ${pct} percent watched`}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1, alignSelf: 'stretch' as const }]}>
      <GlassSurface intensity={Glass.blurSoft} style={styles.bar}>
        <View style={styles.thumb}>
          {thumb}
          {/* Web: the play affordance sits at the bar's right end instead of over the preview. */}
          {Platform.OS === 'web' ? null : (
            <View style={styles.play}>
              <Play size={14} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />
            </View>
          )}
        </View>
        <View style={styles.text}>
          <Text numberOfLines={1} style={[Type.bodyStrong, { color: Colors.dark.text }]}>
            {seriesTitle}
          </Text>
          <Text numberOfLines={1} style={[Type.caption, { color: Colors.dark.textSecondary }]}>
            Episode {episode} · Continue
          </Text>
        </View>
        {Platform.OS === 'web' ? (
          <View style={styles.play} aria-hidden>
            <Play size={14} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} />
          </View>
        ) : (
          <ChevronRight size={18} color={Colors.dark.textSecondary} aria-hidden />
        )}
        <View aria-hidden style={styles.track}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: CONTINUE_BAR.height,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.xl,
  },
  // Portrait, like a poster: 9:16 inside the bar's padding.
  thumb: {
    width: 36,
    height: 56,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.dark.backgroundElement,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: Colors.dark.videoTrack },
  fill: { height: 3, backgroundColor: Colors.dark.accentText },
});
