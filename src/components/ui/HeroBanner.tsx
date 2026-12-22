import { Image } from 'expo-image';
import { Play } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { GenreBadge } from '@/components/ui/Genre';
import { HeroWide, TEXT_TOTAL_MS, textPiece } from '@/components/ui/HeroWide';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { HERO_AUTOSCROLL_MS, HERO_AUTOSCROLL_PHONE_MS } from '@/constants/config';
import { HERO_CAROUSEL } from '@/constants/home';
import { Colors, Gradients, Layout, Motion, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export type HeroSlide = {
  id: string;
  title: string;
  tags: readonly string[];
  /** Desktop only: two lines under the tags. */
  synopsis?: string;
  /** Drawn as a genre badge before the other tags. */
  genre?: { id: string; label: string };
  imageUrl?: string | null;
  /** Wide artwork for the desktop hero background; the poster is the fallback. */
  bannerUrl?: string | null;
  /** The Play button. */
  onPlay: () => void;
  /** Tapping anywhere else on the banner. */
  onOpen: () => void;
};

type HeroBannerProps = {
  slides: readonly HeroSlide[];
  width: number;
  height: number;
  /** Desktop: details on the left over full-bleed artwork (HeroWide). */
  wide?: boolean;
  /** Top padding so a transparent header can sit over the artwork. */
  topInset?: number;
  /** Desktop: no auto-advance (Home drawn behind an overlay panel). */
  still?: boolean;
};

/** After the last scroll event, how long to wait before treating the scroll as finished. Works the same on iOS, Android and web. */
const SETTLE_MS = 140;

/** Desktop (≥ 1024 px) cross-fades on its own; phones and tablets swipe. */
export function HeroBanner(props: HeroBannerProps) {
  return props.wide ? <HeroWide slides={props.slides} width={props.width} height={props.height} topInset={props.topInset ?? 0} still={props.still} /> : <HeroScroll {...props} />;
}

/**
 * Full-bleed hero: artwork (or generated gradient), bottom scrim, title, tags, one large Play
 * button and page dots. Advances every HERO_AUTOSCROLL_PHONE_MS (HERO_AUTOSCROLL_MS on web) and
 * loops: the strip is [last, ...slides, first],
 * and when a scroll comes to rest on a copy it jumps (without animation) to the real slide, so the
 * wrap never rewinds. The timer stops while a finger is dragging, while the pointer is over it (web), while focus is inside, and always
 * with reduced motion on. The slide width is measured, not taken from the window: on web the
 * container can be narrower than the window, and paging then lands between slides.
 */
function HeroScroll({ slides, width, height, topInset = 0, still = false }: HeroBannerProps) {
  const reduced = useReducedMotion();
  const ref = useRef<ScrollView>(null);
  const count = slides.length;
  // Many featured series: shrink each dot's touch width so the row still fits the screen (down to 14 px).
  const dotHitWidth = Math.max(14, Math.min(Layout.minTouchTarget, Math.floor((width - 32) / Math.max(1, count))));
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
  // Phones keep the agreed 1.5 s pace; web (the desktop theater hero's shared constant) stays slower.
  const autoscrollMs = Platform.OS === 'web' ? HERO_AUTOSCROLL_MS : HERO_AUTOSCROLL_PHONE_MS;

  // Start on the first real slide, and stay on the same slide when the width changes.
  useEffect(() => {
    scrollToSlot(index + first, false);
    // Only re-seat on a width or length change, never on every index change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, first]);

  useEffect(() => {
    if (still || !loop || reduced !== false || dragging || focused || hovered) return;
    const timer = setInterval(() => scrollToSlot(Math.round(offset.current / w) + 1, true), autoscrollMs);
    return () => clearInterval(timer);
  }, [still, loop, reduced, dragging, focused, hovered, scrollToSlot, w, autoscrollMs]);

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
          const real = loop ? (i - 1 + count) % count : i;
          return (
            <View key={`${slide.id}-${i}`} aria-hidden={copy} style={{ width: w, height }}>
              {/* M1: the poster gradient shows until the artwork arrives, so the hero is never black. */}
              <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
              {slide.imageUrl ? (
                <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={Motion.base} accessibilityIgnoresInvertColors />
              ) : null}
              <GradientBox gradient={Gradients.bannerScrim} style={StyleSheet.absoluteFill} />
              {/* One tap area for the whole banner; the text block lets taps through and Play sits on top. */}
              <Pressable role="link" aria-label={`Open ${slide.title}`} onPress={slide.onOpen} style={StyleSheet.absoluteFill} tabIndex={copy ? -1 : 0} />
              <SlideText active={real === index} animate={reduced === false}>
                {(rise) => (
              <View pointerEvents="box-none" style={styles.text}>
                <View pointerEvents="none" style={styles.titleBlock}>
                  <Animated.View style={rise[0]}>
                  <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.display, { color: Colors.dark.text }]}>
                    {slide.title}
                  </Text>
                  </Animated.View>
                  {/* M2: the genre as its Categories badge, then the other tags. */}
                  <Animated.View style={[styles.metaRow, rise[1]]}>
                    {slide.genre ? <GenreBadge id={slide.genre.id} label={slide.genre.label} /> : null}
                    <Text numberOfLines={1} style={[Type.caption, styles.tags]}>
                      {(slide.genre ? slide.tags.filter((tag) => tag !== slide.genre?.label) : slide.tags).join('  ·  ')}
                    </Text>
                  </Animated.View>
                </View>
                <Animated.View style={rise[2]}>
                  <Button label="Play" icon={<Play size={18} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />} onPress={slide.onPlay} style={styles.play} />
                </Animated.View>
              </View>
                )}
              </SlideText>
            </View>
          );
        })}
      </ScrollView>
        <View role="tablist" aria-label="Choose featured series" style={styles.dots}>
          {slides.map((slide, i) => (
            <Pressable key={slide.id} role="tab" aria-selected={i === index} aria-label={`Featured ${i + 1} of ${slides.length}`} onPress={() => goTo(i)} style={[styles.dotHit, { minWidth: dotHitWidth }]}>
              <View style={[styles.dot, i === index ? styles.dotOn : null]} />
            </Pressable>
          ))}
        </View>
    </View>
  );
}

/**
 * M6 (2026-12-11): when a slide becomes the current one, its title, tags and Play rise in one after
 * another, as on the desktop hero. A slide that has been left hides its text once off screen, so it
 * rises again next time. Reduced motion: always shown, no movement.
 */
function SlideText({ active, animate, children }: { active: boolean; animate: boolean; children: (rise: readonly [object, object, object]) => ReactNode }) {
  const progress = useSharedValue(active || !animate ? 1 : 0);
  useEffect(() => {
    if (!animate) progress.value = 1;
    else if (active) progress.value = withDelay(HERO_CAROUSEL.textDelayMs, withTiming(1, { duration: TEXT_TOTAL_MS, easing: Easing.linear }));
    // Hidden only once it has slid away, so a slide leaving the screen keeps its text on the way out.
    else progress.value = withDelay(HERO_CAROUSEL.fadeMs, withTiming(0, { duration: 0 }));
  }, [active, animate, progress]);
  const title = useAnimatedStyle(() => textPiece(progress.value, 1, 0));
  const meta = useAnimatedStyle(() => textPiece(progress.value, 1, 1));
  const play = useAnimatedStyle(() => textPiece(progress.value, 1, 2));
  return <>{children([title, meta, play])}</>;
}

const styles = StyleSheet.create({
  titleBlock: { gap: Spacing.two },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tags: { color: Colors.dark.textSecondary, flexShrink: 1 },
  text: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.six - 8, gap: Spacing.two },
  play: { alignSelf: 'flex-start', minWidth: 160, marginTop: Spacing.two, minHeight: Layout.minTouchTarget + 8 },
  dots: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  // The dot is small; its target is a full touch-target high and wide enough to stay clear of its neighbours.
  dotHit: { minWidth: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.dark.borderStrong },
  dotOn: { width: 20, backgroundColor: Colors.dark.onVideo },
});
