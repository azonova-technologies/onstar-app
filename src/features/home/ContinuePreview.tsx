import { useIsFocused } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CONTINUE_PREVIEW_CLIP_MS } from '@/constants/config';
import { Colors } from '@/constants/theme';
import { FeedVideo } from '@/features/for-you/FeedVideo';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useSettingsStore } from '@/features/settings/settings-store';
import type { EpisodeVideoSource } from '@/types/for-you';

const NOOP = () => {};

/**
 * Muted loop of a series' first episodes, behind the Continue-watching bar. One video at a time (one
 * player, its source swapped every CONTINUE_PREVIEW_CLIP_MS). Stops, and shows the poster, when the
 * app is in the background, Home is not the focused screen, Data saver is on, or the video fails.
 */
export function ContinuePreview({ posterUrl, sources }: { posterUrl?: string | null; sources: readonly EpisodeVideoSource[] }) {
  const focused = useIsFocused();
  // Autoplaying video is motion: with reduced motion on (or still unknown) the poster stays.
  const reducedMotion = useReducedMotion();
  const dataSaver = useSettingsStore((state) => state.values.dataSaver);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [failed, setFailed] = useState(false);
  const [clip, setClip] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const playing = reducedMotion === false && focused && appActive && !dataSaver && !failed && sources.length > 0;

  useEffect(() => {
    if (!playing || sources.length < 2) return;
    const timer = setInterval(() => {
      setReady(false);
      setClip((current) => (current + 1) % sources.length);
    }, CONTINUE_PREVIEW_CLIP_MS);
    return () => clearInterval(timer);
  }, [playing, sources.length]);

  const source = sources[clip % Math.max(1, sources.length)];
  return (
    <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* The poster is always underneath: it is the frame while the video loads, and the fallback. */}
      {posterUrl ? <Image source={{ uri: posterUrl }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.dark.backgroundElement }]} />}
      {source && playing ? (
        <View style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}>
          <FeedVideo
            key={clip}
            source={source}
            isActive
            shouldPlay
            muted
            onFirstFrame={() => setReady(true)}
            onProgress={NOOP}
            onPlayingChange={NOOP}
            onAutoplayBlocked={NOOP}
            onError={() => setFailed(true)}
          />
        </View>
      ) : null}
    </View>
  );
}
