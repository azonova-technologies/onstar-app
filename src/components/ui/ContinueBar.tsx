import { Play, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassSurface } from '@/components/ui/GlassSurface';
import { CONTINUE_BAR, HOME_COPY } from '@/constants/home';
import { Colors, Glass, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { HOVER_TRANSITION, useMouseHover } from '@/hooks/use-mouse-hover';

type ContinueBarProps = {
  seriesTitle: string;
  episode: number;
  /** 0 to 1. */
  progress: number;
  onPress: () => void;
  /** Renders a small × at the top-right. It is a sibling of the bar's button, so it never triggers `onPress`. */
  onDismiss?: () => void;
  /** Fills the vertical rectangle behind the play button: the muted preview loop (or poster). */
  thumb?: ReactNode;
};

/**
 * "Continue watching" bar. The caller docks it (above the tabs, or the bottom of the window on web) and
 * renders nothing when there is nothing to resume. Only the play button's background is video: a
 * vertical rectangle that plays the series' free episodes; the rest is a plain surface.
 */
export function ContinueBar({ seriesTitle, episode, progress, onPress, onDismiss, thumb }: ContinueBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <View style={styles.wrap}>
    <Pressable
      role="button"
      aria-label={`Continue watching ${seriesTitle}, episode ${episode}, ${pct} percent watched`}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1, alignSelf: 'stretch' as const }]}>
      <GlassSurface intensity={Glass.blurSoft} style={styles.bar}>
        {/* The preview stays clean: the play affordance sits at the bar's right end, where the › used to be. */}
        <View style={styles.thumb}>{thumb}</View>
        <View style={styles.text}>
          <Text numberOfLines={1} style={[Type.bodyStrong, { color: Colors.dark.text }]}>
            {seriesTitle}
          </Text>
          <Text numberOfLines={1} style={[Type.caption, { color: Colors.dark.textSecondary }]}>
            Episode {episode} · Continue
          </Text>
        </View>
        <View style={styles.play} aria-hidden>
          <Play size={14} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} />
        </View>
        <View aria-hidden style={styles.track}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
      </GlassSurface>
    </Pressable>
    {onDismiss ? <DismissButton onPress={onDismiss} /> : null}
    </View>
  );
}

function DismissButton({ onPress }: { onPress: () => void }) {
  const { hovered, hoverProps } = useMouseHover();
  const [focused, setFocused] = useState(false);
  const lit = hovered || focused;
  return (
    <Pressable
      role="button"
      aria-label={HOME_COPY.dismissContinue}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hoverProps}
      style={[styles.dismissHit, HOVER_TRANSITION]}>
      <View style={[styles.dismissDisc, lit && styles.dismissDiscLit, focused && styles.dismissDiscFocus]}>
        <X size={14} color={lit ? Colors.dark.text : Colors.dark.textSecondary} aria-hidden />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  // A 44px+ hit area (Layout.minTouchTarget) with a small disc inside; it overhangs the bar's top edge to stay off the play button.
  dismissHit: {
    position: 'absolute',
    top: -CONTINUE_BAR.dismissOverhang,
    right: 0,
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  dismissDisc: {
    width: CONTINUE_BAR.dismissDisc,
    height: CONTINUE_BAR.dismissDisc,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dismissDiscLit: { backgroundColor: 'rgba(0,0,0,0.75)' },
  dismissDiscFocus: { borderWidth: 2, borderColor: Colors.dark.accentText },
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
