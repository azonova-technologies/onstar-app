import { Play } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Button } from '@/components/ui/Button';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { HERO_AUTOSCROLL_MS } from '@/constants/config';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export type HeroSlide = {
  id: string;
  title: string;
  tags: readonly string[];
  imageUrl?: string | null;
  /** The Play button. */
  onPlay: () => void;
  /** Tapping anywhere else on the banner. */
  onOpen: () => void;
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

/** After the last scroll event, how long to wait before treating the scroll as finished. Works the same on iOS, Android and web. */
const SETTLE_MS = 140;

/**
 * Full-bleed hero: artwork (or generated gradient), bottom scrim, title, tags, one large Play
 * button and page dots. Advances every HERO_AUTOSCROLL_MS and loops: the strip is [last, ...slides, first],
 * and when a scroll comes to rest on a copy it jumps (without animation) to the real slide, so the
 * wrap never rewinds. The timer stops while a finger is dragging, while the pointer is over it (web), while focus is inside, and always
 * with reduced motion on. The slide width is measured, not taken from the window: on web the
 * container can be narrower than the window, and paging then lands between slides.
 */
export function HeroBanner({ slides, width, height, wide = false, topInset = 0 }: HeroBannerProps) {
  const reduced = useReducedMotion();
  const ref = useRef<ScrollView>(null);
  const count = slides.length;
  const loop = count > 1;
  const items = useMemo(() => (loop ? [slides[count - 1], ...slides, slides[0]] : slides), [slides, count, loop]);
  const [w, setW] = useState(width);
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  // WCAG 2.2.2: moving content pauses while the pointer rests on it (web only; touch has no hover).
  const [hovered, setHovered] = useState(false);
  const offset = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = loop ? 1 : 0;
  // react-native-web reports ANY scroll (including our own animated one) as a drag, which kept pausing the timer;
  // there only real touches count. Native reports finger drags only.
  const dragProps =
    Platform.OS === 'web'
      ? { onTouchStart: () => setDragging(true), onTouchEnd: () => setDragging(false), onTouchCancel: () => setDragging(false) }
      : { onScrollBeginDrag: () => setDragging(true), onScrollEndDrag: () => setDragging(false) };

  const scrollToSlot = useCallback((slot: number, animated: boolean) => ref.current?.scrollTo({ x: slot * w, y: 0, animated }), [w]);
  const goTo = useCallback((i: number) => scrollToSlot(i + first, reduced === false), [scrollToSlot, first, reduced]);

  // Start on the first real slide, and stay on the same slide when the width changes.
  useEffect(() => {
    scrollToSlot(index + first, false);
    // Only re-seat on a width or length change, never on every index change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, first]);

  useEffect(() => {
    if (!loop || reduced !== false || dragging || focused || hovered) return;
    const timer = setInterval(() => scrollToSlot(Math.round(offset.current / w) + 1, true), HERO_AUTOSCROLL_MS);
    return () => clearInterval(timer);
  }, [loop, reduced, dragging, focused, hovered, scrollToSlot, w]);

  useEffect(() => () => { if (settleTimer.current) clearTimeout(settleTimer.current); }, []);

  const settle = useCallback(() => {
    const slot = Math.round(offset.current / w);
    if (loop && slot === 0) scrollToSlot(count, false);
    else if (loop && slot === count + 1) scrollToSlot(1, false);
  }, [loop, count, w, scrollToSlot]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.x;
    const slot = Math.round(offset.current / w);
    const real = loop ? (slot - 1 + count) % count : slot;
    if (real >= 0 && real < count && real !== index) setIndex(real);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(settle, SETTLE_MS);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next > 0 && next !== w) setW(next);
  };

  return (
    <View
      role="region"
      aria-label="Featured series"
      onLayout={onLayout}
      style={{ width, height, paddingTop: topInset }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(Platform.OS === 'web' ? ({ onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) } as object) : {})}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        {...dragProps}
        scrollEventThrottle={16}
        style={StyleSheet.absoluteFill}>
        {items.map((slide, i) => {
          // The two copies at the ends exist only for the seamless wrap; assistive tech skips them.
          const copy = loop && (i === 0 || i === items.length - 1);
          return (
            <View key={`${slide.id}-${i}`} aria-hidden={copy} style={{ width: w, height }}>
              {slide.imageUrl ? (
                <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
              ) : (
                <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
              )}
              <GradientBox gradient={Gradients.bannerScrim} style={StyleSheet.absoluteFill} />
              {/* One tap area for the whole banner; the text block lets taps through and Play sits on top. */}
              <Pressable role="link" aria-label={`Open ${slide.title}`} onPress={slide.onOpen} style={StyleSheet.absoluteFill} tabIndex={copy ? -1 : 0} />
              <View pointerEvents="box-none" style={[styles.text, wide ? styles.textWide : null, wide ? { bottom: Spacing.six } : null]}>
                <View pointerEvents="none" style={styles.titleBlock}>
                  <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.display, { color: Colors.dark.text }]}>
                    {slide.title}
                  </Text>
                  <Text numberOfLines={1} style={[Type.caption, { color: Colors.dark.textSecondary }]}>
                    {slide.tags.join('  ·  ')}
                  </Text>
                </View>
                <Button label="Play" icon={<Play size={18} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />} onPress={slide.onPlay} style={styles.play} />
              </View>
            </View>
          );
        })}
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
  titleBlock: { gap: Spacing.two },
  text: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.six - 8, gap: Spacing.two },
  textWide: { right: undefined, left: Spacing.six, maxWidth: '45%', gap: Spacing.three },
  thumbs: { position: 'absolute', right: Spacing.six, bottom: Spacing.six, flexDirection: 'row', gap: Spacing.two + 4 },
  thumb: { width: 72, height: 108, borderRadius: Radius.md, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', opacity: 0.75 },
  thumbOn: { borderColor: Colors.dark.onVideo, opacity: 1 },
  play: { alignSelf: 'flex-start', minWidth: 160, marginTop: Spacing.two, minHeight: Layout.minTouchTarget + 8 },
  dots: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  // The dot is small; its target is a full touch-target high and wide enough to stay clear of its neighbours.
  dotHit: { minWidth: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.dark.borderStrong },
  dotOn: { width: 20, backgroundColor: Colors.dark.onVideo },
});
