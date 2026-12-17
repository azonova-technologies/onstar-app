import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { applyInert } from '@/components/InactiveTabGuard';
import { Button } from '@/components/ui/Button';
import { GenreBadge } from '@/components/ui/Genre';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import type { HeroSlide } from '@/components/ui/HeroBanner';
import { HERO_AUTOSCROLL_MS } from '@/constants/config';
import { HERO_CAROUSEL } from '@/constants/home';
import { Colors, Glass, Gradients, Layout, Motion, Radius, Spacing, Type } from '@/constants/theme';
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
 * Advances every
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

  const paused = still || count < 2 || reduced !== false || hovered || focused || !pageVisible;
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), HERO_AUTOSCROLL_MS);
    return () => clearTimeout(timer);
  }, [paused, index, count]);

  const textMaxWidth = width * 0.45;
  const hoverProps = Platform.OS === 'web' ? ({ onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) } as object) : {};

  const go = (dir: 1 | -1) => setIndex((index + dir + count) % count);

  /** Trackpad / wheel: horizontal deltas page the slides; vertical scroll passes through to the page. */
  const wheelAcc = useRef(0);
  const onWheel = (event: { deltaX: number; deltaY: number; preventDefault: () => void }) => {
    if (count < 2 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    wheelAcc.current += event.deltaX;
    if (Math.abs(wheelAcc.current) < 56) return;
    go(wheelAcc.current > 0 ? 1 : -1);
    wheelAcc.current = 0;
  };

  /** Drag: a ≥ 48 px horizontal swipe pages once; the click at the end of a drag must not open the slide. */
  const dragX = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const scrollProps =
    Platform.OS === 'web'
      ? ({
          onWheel,
          onMouseDown: (event: { clientX: number; preventDefault: () => void }) => {
            // Stops the browser's native image drag so the gesture pages the slides.
            event.preventDefault();
            dragX.current = event.clientX;
          },
          onMouseUp: (event: { clientX: number }) => {
            if (dragX.current === null) return;
            const dx = event.clientX - dragX.current;
            dragX.current = null;
            if (Math.abs(dx) < 48) return;
            suppressClick.current = true;
            go(dx < 0 ? 1 : -1);
          },
          onClickCapture: (event: { stopPropagation: () => void; preventDefault: () => void }) => {
            if (!suppressClick.current) return;
            suppressClick.current = false;
            event.stopPropagation();
            event.preventDefault();
          },
        } as object)
      : {};

  return (
    <View
      role="region"
      aria-label="Featured series"
      testID="hero-wide"
      style={{ width, height, paddingTop: topInset, overflow: 'hidden' }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...hoverProps}
      {...scrollProps}>
      {slides.map((slide, i) => (
        <WideSlide key={slide.id} slide={slide} active={i === index} first={i === 0} animate={reduced === false} textMaxWidth={textMaxWidth} />
      ))}
      {count > 1 ? (
        <>
          <Pressable role="button" aria-label="Previous featured" onPress={() => go(-1)} style={[styles.arrowHit, styles.arrowLeft]}>
            <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
              <ChevronLeft size={22} color={Colors.dark.onVideo} aria-hidden />
            </GlassSurface>
          </Pressable>
          <Pressable role="button" aria-label="Next featured" onPress={() => go(1)} style={[styles.arrowHit, styles.arrowRight]}>
            <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
              <ChevronRight size={22} color={Colors.dark.onVideo} aria-hidden />
            </GlassSurface>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

type WideSlideProps = { slide: HeroSlide; active: boolean; first: boolean; animate: boolean; textMaxWidth: number };

function WideSlide({ slide, active, first, animate, textMaxWidth }: WideSlideProps) {
  // The genre has its own badge, so the plain tags skip it.
  const tags = slide.genre ? slide.tags.filter((tag) => tag !== slide.genre?.label) : slide.tags;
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
      <Pressable role="link" aria-label={`Open ${slide.title}`} onPress={slide.onOpen} style={StyleSheet.absoluteFill} tabIndex={active ? 0 : -1} />
      <View pointerEvents="box-none" style={[styles.text, { maxWidth: textMaxWidth }]}>
        <View pointerEvents="none" style={styles.titleBlock}>
          <Animated.View style={[styles.titleBlock, titleStyle]}>
            <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.display, styles.title]}>
              {slide.title}
            </Text>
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
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  tags: { color: Colors.dark.textSecondary, flexShrink: 1 },
  arrowHit: { position: 'absolute', top: '50%', marginTop: -22, zIndex: 2 },
  arrowLeft: { left: Spacing.five },
  arrowRight: { right: Spacing.five },
  arrow: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
});
