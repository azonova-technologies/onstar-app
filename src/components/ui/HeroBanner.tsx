import { Play } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Button } from '@/components/ui/Button';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { Colors, Gradients, Layout, Motion, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export type HeroSlide = {
  id: string;
  title: string;
  tags: readonly string[];
  imageUrl?: string | null;
  onPlay: () => void;
};

type HeroBannerProps = { slides: readonly HeroSlide[]; width: number; height: number };

/**
 * Full-bleed hero: artwork (or generated gradient), bottom scrim, title, tags, one large Play
 * button and page dots. Auto-advances; pauses while touched, hovered or focused; never moves with
 * reduced motion on.
 */
export function HeroBanner({ slides, width, height }: HeroBannerProps) {
  const reduced = useReducedMotion();
  const ref = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const goTo = useCallback(
    (next: number) => {
      setIndex(next);
      ref.current?.scrollTo({ x: next * width, animated: reduced === false });
    },
    [width, reduced],
  );

  useEffect(() => {
    if (reduced !== false || paused || slides.length < 2) return;
    // Restarts after every change (swipe, dot, auto), so a manual pick gets a full interval.
    const timer = setTimeout(() => goTo((index + 1) % slides.length), Motion.carouselInterval);
    return () => clearTimeout(timer);
  }, [reduced, paused, slides.length, goTo, index]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index && next >= 0 && next < slides.length) setIndex(next);
  };

  return (
    <View
      role="region"
      aria-label="Featured series"
      style={{ width, height }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} style={StyleSheet.absoluteFill}>
        {slides.map((slide) => (
          <View key={slide.id} style={{ width, height }}>
            {slide.imageUrl ? (
              <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
            ) : (
              <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
            )}
            <GradientBox gradient={Gradients.bannerScrim} style={StyleSheet.absoluteFill} />
            <View style={styles.text}>
              <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.display, { color: Colors.dark.text }]}>
                {slide.title}
              </Text>
              <Text numberOfLines={1} style={[Type.caption, { color: Colors.dark.textSecondary }]}>
                {slide.tags.join('  ·  ')}
              </Text>
              <Button label="Play" icon={<Play size={18} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />} onPress={slide.onPlay} style={styles.play} />
            </View>
          </View>
        ))}
      </ScrollView>
      <View role="tablist" aria-label="Choose featured series" style={styles.dots}>
        {slides.map((slide, i) => (
          <Pressable key={slide.id} role="tab" aria-selected={i === index} aria-label={`Featured ${i + 1} of ${slides.length}`} onPress={() => goTo(i)} hitSlop={{ top: 14, bottom: 14, left: 6, right: 6 }} style={[styles.dot, i === index ? styles.dotOn : null]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.six - 8, gap: Spacing.two },
  play: { alignSelf: 'flex-start', minWidth: 160, marginTop: Spacing.two, minHeight: Layout.minTouchTarget + 8 },
  dots: { position: 'absolute', bottom: Spacing.three, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.dark.borderStrong },
  dotOn: { width: 20, backgroundColor: Colors.dark.onVideo },
});
