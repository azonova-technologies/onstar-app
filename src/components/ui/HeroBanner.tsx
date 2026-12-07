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

type HeroBannerProps = {
  slides: readonly HeroSlide[];
  width: number;
  height: number;
  /** Desktop: details on the left, a thumbnail selector on the lower right. */
  wide?: boolean;
  /** Top padding so a transparent header can sit over the artwork. */
  topInset?: number;
};

/**
 * Full-bleed hero: artwork (or generated gradient), bottom scrim, title, tags, one large Play
 * button and page dots. Auto-advances; pauses while touched, hovered or focused; never moves with
 * reduced motion on.
 */
export function HeroBanner({ slides, width, height, wide = false, topInset = 0 }: HeroBannerProps) {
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
      style={{ width, height, paddingTop: topInset }}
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
            <View style={[styles.text, wide ? styles.textWide : null, wide ? { bottom: Spacing.six } : null]}>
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
      {wide ? (
        <View role="tablist" aria-label="Choose featured series" style={styles.thumbs}>
          {slides.map((slide, i) => (
            <Pressable key={slide.id} role="tab" aria-selected={i === index} aria-label={`${slide.title}, featured ${i + 1} of ${slides.length}`} onPress={() => goTo(i)} style={[styles.thumb, i === index ? styles.thumbOn : null]}>
              {slide.imageUrl ? (
                <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
              ) : (
                <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
              )}
            </Pressable>
          ))}
        </View>
      ) : (
        <View role="tablist" aria-label="Choose featured series" style={styles.dots}>
          {slides.map((slide, i) => (
            <Pressable key={slide.id} role="tab" aria-selected={i === index} aria-label={`Featured ${i + 1} of ${slides.length}`} onPress={() => goTo(i)} style={styles.dotHit}>
              <View style={[styles.dot, i === index ? styles.dotOn : null]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.six - 8, gap: Spacing.two },
  textWide: { right: undefined, left: Spacing.six, maxWidth: '45%', gap: Spacing.three },
  thumbs: { position: 'absolute', right: Spacing.six, bottom: Spacing.six, flexDirection: 'row', gap: Spacing.two + 4 },
  thumb: { width: 72, height: 108, borderRadius: Radius.md, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', opacity: 0.75 },
  thumbOn: { borderColor: Colors.dark.onVideo, opacity: 1 },
  play: { alignSelf: 'flex-start', minWidth: 160, marginTop: Spacing.two, minHeight: Layout.minTouchTarget + 8 },
  dots: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  // The dot is small; its target is a full touch-target high and wide enough to stay clear of its neighbours.
  dotHit: { minWidth: Layout.minTouchTarget * 0.6, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.dark.borderStrong },
  dotOn: { width: 20, backgroundColor: Colors.dark.onVideo },
});
