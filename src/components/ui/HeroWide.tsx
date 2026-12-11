import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { applyInert } from '@/components/InactiveTabGuard';
import { Button } from '@/components/ui/Button';
import { GenreBadge } from '@/components/ui/Genre';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import type { HeroSlide } from '@/components/ui/HeroBanner';
import { HERO_AUTOSCROLL_MS } from '@/constants/config';
import { HERO_CAROUSEL } from '@/constants/home';
import { Colors, Gradients, Layout, Motion, Radius, Spacing, Type } from '@/constants/theme';
import { HOVER, HOVER_TRANSITION, liftStyle, useMouseHover } from '@/hooks/use-mouse-hover';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type HeroWideProps = { slides: readonly HeroSlide[]; width: number; height: number; topInset: number; still?: boolean };

const EASE = Easing.out(Easing.cubic);
/** Transition B: a strong ease-in-out, so the new slide neither jolts in nor snaps to a stop. */
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
export const TEXT_TOTAL_MS = HERO_CAROUSEL.textInMs + 2 * HERO_CAROUSEL.textStaggerMs;

/** One staggered text piece (0 title, 1 tags and synopsis, 2 Play): rises 12 px and fades in, ease-out. */
export function textPiece(textIn: number, textOut: number, index: number) {
  'worklet';
  const local = Math.min(1, Math.max(0, (textIn * TEXT_TOTAL_MS - index * HERO_CAROUSEL.textStaggerMs) / HERO_CAROUSEL.textInMs));
  const eased = 1 - (1 - local) ** 3;
  return { opacity: eased * textOut, transform: [{ translateY: (1 - eased) * HERO_CAROUSEL.textRise }] };
}
/** The genre colour stays a tint over the artwork, never a fill. */
const HERO_BLOOM_OPACITY = 0.35;
const ARROW = Layout.minTouchTarget;

/** First poster of the strip window that keeps `active` in view, moving the window as little as possible. */
export function stripStartFor(active: number, start: number, visible: number, count: number): number {
  const maxStart = Math.max(0, count - visible);
  if (active < start) return active;
  if (active >= start + visible) return Math.min(maxStart, active - visible + 1);
  return Math.min(start, maxStart);
}

/** False while the browser tab (or the app) is in the background. */
function usePageVisible(): boolean {
  const [visible, setVisible] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setVisible(state === 'active'));
    return () => subscription.remove();
  }, []);
  return visible;
}

/**
 * Desktop hero (≥ 1024 px): slides stacked and cross-faded rather than scrolled, so there is no
 * loop seam to hide. The active artwork drifts in (Ken Burns 1 → 1.04) and its text rises 12 px.
 * Lower right, a strip of at most 5 posters with ‹ › to page through more. Advances every
 * HERO_AUTOSCROLL_MS; pauses on hover, while focus is inside, while the tab is hidden, and always
 * with reduced motion on (which also drops the animation).
 */
export function HeroWide({ slides, width, height, topInset, still = false }: HeroWideProps) {
  const reduced = useReducedMotion();
  const pageVisible = usePageVisible();
  const count = slides.length;
  const [picked, setIndex] = useState(0);
  // The featured list can shrink under us (refetch): never point past its end.
  const index = picked < count ? picked : 0;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const visible = Math.min(count, width >= HERO_CAROUSEL.stripFullWidth ? HERO_CAROUSEL.stripVisible : HERO_CAROUSEL.stripNarrowVisible);
  const [start, setStart] = useState(0);
  // Arrows may page away from the active poster; the next move pulls the strip back (see `show`).
  const windowStart = Math.min(start, Math.max(0, count - visible));
  // Every move (auto-advance or a click) also pulls the strip onto the active poster.
  const show = (next: number) => {
    setIndex(next);
    setStart((current) => stripStartFor(next, current, visible, count));
  };

  const paused = still || count < 2 || reduced !== false || hovered || focused || !pageVisible;
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % count;
      setIndex(next);
      setStart((current) => stripStartFor(next, current, visible, count));
    }, HERO_AUTOSCROLL_MS);
    return () => clearTimeout(timer);
  }, [paused, index, count, visible]);

  const page = (dir: -1 | 1) => setStart(Math.max(0, Math.min(count - visible, windowStart + dir * visible)));
  const stripWidth = visible * HERO_CAROUSEL.thumbWidth + (visible - 1) * HERO_CAROUSEL.thumbGap + (count > visible ? 2 * (ARROW + Spacing.two) : 0);
  const textMaxWidth = Math.min(width * 0.45, width - stripWidth - Spacing.six * 3);
  const hoverProps = Platform.OS === 'web' ? ({ onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) } as object) : {};

  return (
    <View
      role="region"
      aria-label="Featured series"
      testID="hero-wide"
      style={{ width, height, paddingTop: topInset, overflow: 'hidden' }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hoverProps}>
      {slides.map((slide, i) => (
        <WideSlide key={slide.id} slide={slide} active={i === index} first={i === 0} animate={reduced === false} textMaxWidth={textMaxWidth} hovered={hovered} />
      ))}

      <View style={styles.strip}>
        {windowStart > 0 ? <StripArrow dir={-1} onPress={() => page(-1)} /> : count > visible ? <View style={styles.arrowSpace} /> : null}
        <View role="tablist" aria-label="Choose featured series" style={styles.thumbs}>
          {slides.slice(windowStart, windowStart + visible).map((slide, offset) => {
            const i = windowStart + offset;
            return (
              <HeroThumb
                key={slide.id}
                testID={`hero-thumb-${i}`}
                selected={i === index}
                label={`${slide.title}, featured ${i + 1} of ${count}`}
                onPress={() => show(i)}>
                {/* The poster gradient shows until the artwork arrives, so the thumb is never an empty outline. */}
                <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
                {slide.imageUrl ? (
                  <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={Motion.fast} accessibilityIgnoresInvertColors />
                ) : null}
              </HeroThumb>
            );
          })}
        </View>
        {windowStart + visible < count ? <StripArrow dir={1} onPress={() => page(1)} /> : count > visible ? <View style={styles.arrowSpace} /> : null}
      </View>
    </View>
  );
}

/** A hero thumbnail; on mouse hover it lifts and shows the blue ring (audit H4). */
function HeroThumb({ testID, selected, label, onPress, children }: { testID: string; selected: boolean; label: string; onPress: () => void; children: ReactNode }) {
  const { hovered, moving, hoverProps } = useMouseHover();
  return (
    <Pressable
      role="tab"
      testID={testID}
      aria-selected={selected}
      aria-label={label}
      onPress={onPress}
      {...hoverProps}
      style={[styles.thumb, selected ? styles.thumbOn : null, hovered && !selected ? styles.thumbHover : null, HOVER_TRANSITION, liftStyle(moving, HOVER.thumbLift, 1)]}>
      {children}
    </Pressable>
  );
}

function StripArrow({ dir, onPress }: { dir: -1 | 1; onPress: () => void }) {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight;
  return (
    <Pressable
      role="button"
      testID={dir < 0 ? 'hero-strip-prev' : 'hero-strip-next'}
      aria-label={dir < 0 ? 'Previous featured series' : 'More featured series'}
      onPress={onPress}
      style={({ hovered }: { hovered?: boolean }) => [styles.arrow, hovered ? styles.arrowHover : null]}>
      <Icon size={24} color={Colors.dark.onVideo} aria-hidden />
    </Pressable>
  );
}

type WideSlideProps = { slide: HeroSlide; active: boolean; first: boolean; animate: boolean; textMaxWidth: number; hovered: boolean };

function WideSlide({ slide, active, first, animate, textMaxWidth, hovered }: WideSlideProps) {
  const tint = pickGradient(Gradients.genre, slide.genre?.id ?? slide.id);
  // The genre has its own badge, so the plain tags skip it.
  const tags = slide.genre ? slide.tags.filter((tag) => tag !== slide.genre?.label) : slide.tags;
  const glow = hovered && active;
  const layerRef = useRef<View>(null);
  // Web: a faded-out slide's Play button must leave the Tab order, not only the accessibility tree.
  useEffect(() => applyInert(layerRef.current as unknown as { inert?: boolean } | null, active), [active]);
  const shown = useSharedValue(active ? 1 : 0);
  const zoom = useSharedValue(1);
  // Text in: 0 → 1 across the staggered entrance. Text out: 1, or 0 once the slide has been left.
  const textIn = useSharedValue(1);
  const textOut = useSharedValue(active ? 1 : 0);
  const firstRun = useRef(true);
  useEffect(() => {
    const isFirst = firstRun.current;
    firstRun.current = false;
    const fade = animate ? HERO_CAROUSEL.fadeMs : 0;
    if (active) {
      // On top of the slide it replaces, which stays fully shown underneath: no dark dip mid-way.
      shown.value = withTiming(1, { duration: fade, easing: EASE_IN_OUT });
      textOut.value = 1;
      if (!isFirst && animate) {
        textIn.value = 0;
        textIn.value = withDelay(HERO_CAROUSEL.textDelayMs, withTiming(1, { duration: TEXT_TOTAL_MS, easing: Easing.linear }));
      } else textIn.value = 1;
      zoom.value = 1;
      if (animate) zoom.value = withTiming(HERO_CAROUSEL.kenBurnsScale, { duration: HERO_AUTOSCROLL_MS + fade, easing: Easing.out(Easing.quad) });
    } else {
      // Hidden only once the new slide covers it.
      shown.value = withDelay(fade, withTiming(0, { duration: 0 }));
      textOut.value = withTiming(0, { duration: animate ? HERO_CAROUSEL.textOutMs : 0, easing: EASE });
    }
  }, [active, animate, shown, zoom, textIn, textOut]);

  const layerStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const imageStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const titleStyle = useAnimatedStyle(() => textPiece(textIn.value, textOut.value, 0));
  const metaStyle = useAnimatedStyle(() => textPiece(textIn.value, textOut.value, 1));
  const playStyle = useAnimatedStyle(() => textPiece(textIn.value, textOut.value, 2));

  return (
    <Animated.View ref={layerRef} aria-hidden={!active} pointerEvents={active ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: active ? 1 : 0 }, layerStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
        {/* The poster gradient shows while the artwork loads (no black hero), then the image fades in over it. */}
        <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
        {(slide.bannerUrl ?? slide.imageUrl) ? (
          <Image
            source={{ uri: slide.bannerUrl ?? slide.imageUrl ?? undefined }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            priority={first ? 'high' : 'normal'}
            transition={Motion.base}
            accessibilityIgnoresInvertColors
          />
        ) : null}
      </Animated.View>
      <GradientBox gradient={Gradients.heroSideScrim} direction="right" style={StyleSheet.absoluteFill} />
      <GradientBox gradient={Gradients.bannerScrim} style={StyleSheet.absoluteFill} />
      {/* Hover (like Home's genre rails): the series' genre colour blooms up from behind the text. */}
      <GradientBox
        gradient={{ colors: [tint.colors[0], tint.colors[1], Colors.dark.transparent], locations: [0, 0.3, 0.75] }}
        direction="fromBottomLeft"
        style={[styles.bloom, HOVER_TRANSITION, { opacity: glow ? HERO_BLOOM_OPACITY : 0 }]}
      />
      <Pressable role="link" aria-label={`Open ${slide.title}`} onPress={slide.onOpen} style={StyleSheet.absoluteFill} tabIndex={active ? 0 : -1} />
      <View pointerEvents="box-none" style={[styles.text, { maxWidth: textMaxWidth }]}>
        <View pointerEvents="none" style={styles.titleBlock}>
          <Animated.View style={[styles.titleBlock, titleStyle]}>
            <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.display, styles.title]}>
              {slide.title}
            </Text>
            <GradientBox
              gradient={tint}
              direction="right"
              style={[styles.titleBar, HOVER_TRANSITION, { opacity: glow ? 1 : 0, transform: [{ translateX: glow && animate ? 0 : -Spacing.two }] }]}
            />
          </Animated.View>
          <Animated.View style={[styles.titleBlock, metaStyle]}>
          <View style={styles.metaRow}>
            {slide.genre ? <GenreBadge id={slide.genre.id} label={slide.genre.label} /> : null}
            <Text numberOfLines={1} style={[Type.bodyStrong, styles.tags]}>
              {tags.join('  ·  ')}
            </Text>
          </View>
          {slide.synopsis ? (
            <Text numberOfLines={2} style={[Type.body, { color: Colors.dark.text }]}>
              {slide.synopsis}
            </Text>
          ) : null}
          </Animated.View>
        </View>
        <Animated.View style={playStyle}>
          <Button
            label="Play"
            icon={<Play size={20} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />}
            onPress={slide.onPlay}
            style={styles.play}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  text: { position: 'absolute', left: Spacing.six, bottom: Spacing.six, gap: Spacing.four },
  titleBlock: { gap: Spacing.three - Spacing.one },
  title: { color: Colors.dark.text, fontSize: HERO_CAROUSEL.wideTitleFontSize, lineHeight: HERO_CAROUSEL.wideTitleLineHeight },
  play: { alignSelf: 'flex-start', minWidth: 180, minHeight: Layout.minTouchTarget + Spacing.three },
  strip: { position: 'absolute', right: Spacing.six, bottom: Spacing.six, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, zIndex: 2 },
  thumbs: { flexDirection: 'row', gap: HERO_CAROUSEL.thumbGap },
  thumb: {
    width: HERO_CAROUSEL.thumbWidth,
    height: HERO_CAROUSEL.thumbHeight,
    borderRadius: Radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.6,
  },
  thumbOn: { borderColor: Colors.dark.onVideo, opacity: 1 },
  thumbHover: { borderColor: Colors.dark.accent, opacity: 1 },
  // Full-bleed and fading to clear: a part-size box ending in a solid colour showed its edges over the artwork.
  bloom: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  titleBar: { width: 56, height: 4, borderRadius: Radius.pill },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  tags: { color: Colors.dark.textSecondary, flexShrink: 1 },
  arrow: {
    width: ARROW,
    height: ARROW,
    borderRadius: ARROW / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.videoControlBg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  arrowHover: { borderColor: Colors.dark.borderStrong },
  arrowSpace: { width: ARROW },
});
