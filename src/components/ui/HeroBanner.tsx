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
  /** Android / iOS cards: shown beside the genre. */
  language?: string;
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

/** Android / iOS card sizes for a given screen width. `height` includes the dot row under the cards. */
export function heroCardLayout(width: number) {
  const cardWidth = Math.min(HERO_CAROUSEL.cardMaxWidth, Math.round(width * HERO_CAROUSEL.cardWidthFraction));
  const cardHeight = Math.round(cardWidth / Layout.posterAspectRatio);
  const gap = Math.round(width * HERO_CAROUSEL.cardGapFraction);
  return { cardWidth, cardHeight, gap, step: cardWidth + gap, side: (width - cardWidth) / 2, height: cardHeight + Layout.minTouchTarget };
}

/** Desktop (≥ 1024 px) cross-fades on its own; phones and tablets swipe. */
export function HeroBanner(props: HeroBannerProps) {
  return props.wide ? <HeroWide slides={props.slides} width={props.width} height={props.height} topInset={props.topInset ?? 0} still={props.still} /> : <HeroScroll {...props} />;
}

/**
 * Swipeable hero with page dots that loops without rewinding.
 * - Android / iOS: a centred poster card with its neighbours peeking in (title, genre, language and
 *   PLAY on the card). Height follows the width (`heroCardLayout`), so `height` is not used.
 * - Web (phone widths): full-bleed artwork, one slide per screen, `height` tall.
 * The strip carries copies of the far-end slides (two each side for cards, so a neighbour always
 * peeks; one for full-bleed), and when a scroll comes to rest on a copy it jumps (without animation)
 * to the real slide. Advances every HERO_AUTOSCROLL_PHONE_MS (HERO_AUTOSCROLL_MS on web). The timer
 * stops while a finger is dragging, while the pointer is over it (web), while focus is inside, and
 * always with reduced motion on. The width is measured, not taken from the window: on web the
 * container can be narrower than the window, and paging then lands between slides.
 */
function HeroScroll({ slides, width, height, topInset = 0, still = false }: HeroBannerProps) {
  const reduced = useReducedMotion();
  const ref = useRef<ScrollView>(null);
  const count = slides.length;
  // Many featured series: shrink each dot's touch width so the row still fits the screen (down to 14 px).
  const dotHitWidth = Math.max(14, Math.min(Layout.minTouchTarget, Math.floor((width - 32) / Math.max(1, count))));
  const loop = count > 1;
  const cards = Platform.OS !== 'web';
  // Copies at each end of the strip.
  const copies = loop ? (cards ? 2 : 1) : 0;
  const items = useMemo(
    () => Array.from({ length: count + copies * 2 }, (_, i) => slides[(i - copies + count) % count]),
    [slides, count, copies],
  );
  const [w, setW] = useState(width);
  const card = heroCardLayout(w);
  // Distance between two resting positions.
  const step = cards ? card.step : w;
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  // WCAG 2.2.2: moving content pauses while the pointer rests on it (web only; touch has no hover).
  const [hovered, setHovered] = useState(false);
  const offset = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A finger is down: never jump from a copy to the real slide under it.
  const held = useRef(false);
  // react-native-web reports ANY scroll (including our own animated one) as a drag, which kept pausing the timer;
  // there only real touches count. Native reports finger drags only.
  const dragProps =
    Platform.OS === 'web'
      ? { onTouchStart: () => setDragging(true), onTouchEnd: () => setDragging(false), onTouchCancel: () => setDragging(false) }
      : {
          onScrollBeginDrag: () => {
            held.current = true;
            setDragging(true);
          },
          onScrollEndDrag: () => {
            held.current = false;
            setDragging(false);
            scheduleSettle();
          },
        };

  const scrollToSlot = useCallback(
    (slot: number, animated: boolean) => {
      // An unanimated jump has arrived at once; don't wait for a scroll event to learn where we are.
      if (!animated) offset.current = slot * step;
      ref.current?.scrollTo({ x: slot * step, y: 0, animated });
    },
    [step],
  );
  const goTo = useCallback((i: number) => scrollToSlot(i + copies, reduced === false), [scrollToSlot, copies, reduced]);
  // Phones keep the agreed 1.75 s pace; web (the desktop theater hero's shared constant) stays slower.
  const autoscrollMs = Platform.OS === 'web' ? HERO_AUTOSCROLL_MS : HERO_AUTOSCROLL_PHONE_MS;

  // Start on the first real slide, and stay on the same slide when the width changes.
  useEffect(() => {
    scrollToSlot(index + copies, false);
    // Only re-seat on a width or length change, never on every index change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, copies, count]);

  useEffect(() => {
    if (still || !loop || reduced !== false || dragging || focused || hovered) return;
    const timer = setInterval(() => scrollToSlot(Math.round(offset.current / step) + 1, true), autoscrollMs);
    return () => clearInterval(timer);
  }, [still, loop, reduced, dragging, focused, hovered, scrollToSlot, step, autoscrollMs]);

  useEffect(() => () => { if (settleTimer.current) clearTimeout(settleTimer.current); }, []);

  const settle = useCallback(() => {
    if (!loop || held.current) return;
    const slot = Math.round(offset.current / step);
    if (slot < copies || slot >= copies + count) scrollToSlot(((slot - copies + count) % count) + copies, false);
  }, [loop, copies, count, step, scrollToSlot]);

  const scheduleSettle = () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(settle, SETTLE_MS);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.x;
    const real = (Math.round(offset.current / step) - copies + count) % count;
    if (real >= 0 && real < count && real !== index) setIndex(real);
    scheduleSettle();
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next > 0 && next !== w) setW(next);
  };

  const dots = (
    <View role="tablist" aria-label="Choose featured series" style={cards ? styles.cardDots : styles.dots}>
      {slides.map((slide, i) => (
        <Pressable key={slide.id} role="tab" aria-selected={i === index} aria-label={`Featured ${i + 1} of ${slides.length}`} onPress={() => goTo(i)} style={[styles.dotHit, { minWidth: dotHitWidth }]}>
          <View style={[styles.dot, i === index ? styles.dotOn : null]} />
        </Pressable>
      ))}
    </View>
  );

  // The copies exist only for the seamless wrap; assistive tech skips them.
  const isCopy = (i: number) => i < copies || i >= copies + count;
  const realOf = (i: number) => (i - copies + count) % count;

  const renderCard = (slide: HeroSlide, i: number) => {
    const copy = isCopy(i);
    const active = realOf(i) === index;
    return (
      <View key={`${slide.id}-${i}`} aria-hidden={copy} style={[styles.card, { width: card.cardWidth, height: card.cardHeight }]}>
        <GradientBox gradient={pickGradient(Gradients.poster, slide.id)} direction="diagonal" style={StyleSheet.absoluteFill} />
        {slide.imageUrl ? (
          <Image source={{ uri: slide.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={Motion.base} accessibilityIgnoresInvertColors />
        ) : null}
        {active ? <GradientBox gradient={Gradients.bannerScrim} style={styles.cardScrim} /> : null}
        {/* The centre card opens the series; a peeking card scrolls to the centre first. */}
        <Pressable
          role="link"
          aria-label={`${active ? 'Open' : 'Show'} ${slide.title}`}
          onPress={active ? slide.onOpen : () => scrollToSlot(i, reduced === false)}
          style={StyleSheet.absoluteFill}
        />
        <SlideText active={active} animate={reduced === false}>
          {(rise) => (
            // A peeking card's text is invisible, so it must not take taps either.
            <View pointerEvents={active ? 'box-none' : 'none'} aria-hidden={!active} style={styles.cardText}>
              <View pointerEvents="none">
                <Animated.View style={rise[0]}>
                  <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.title2, styles.cardTitle]}>
                    {slide.title}
                  </Text>
                </Animated.View>
                <Animated.View style={[styles.metaRow, rise[1]]}>
                  {slide.genre ? <Text numberOfLines={1} style={[Type.caption, styles.genre]}>{slide.genre.label}</Text> : null}
                  {slide.language ? <Text numberOfLines={1} style={[Type.caption, styles.language]}>{slide.language}</Text> : null}
                </Animated.View>
              </View>
              <Animated.View style={rise[2]}>
                <Pressable role="button" aria-label="Play" onPress={slide.onPlay} style={({ pressed }) => [styles.pill, { opacity: pressed ? 0.85 : 1 }]}>
                  <Text style={[Type.button, styles.pillLabel]}>PLAY</Text>
                  <View style={styles.pillIcon}>
                    <Play size={14} color={Colors.dark.accent} fill={Colors.dark.accent} aria-hidden />
                  </View>
                </Pressable>
              </Animated.View>
            </View>
          )}
        </SlideText>
      </View>
    );
  };

  const renderFull = (slide: HeroSlide, i: number) => {
    const copy = isCopy(i);
    const real = realOf(i);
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
  };

  return (
    <View
      role="region"
      aria-label="Featured series"
      onLayout={onLayout}
      style={{ width, height: cards ? undefined : height, paddingTop: topInset }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(Platform.OS === 'web' ? ({ onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) } as object) : {})}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled={!cards}
        {...(cards
          ? {
              snapToInterval: step,
              decelerationRate: 'fast' as const,
              disableIntervalMomentum: true,
              contentContainerStyle: { paddingHorizontal: card.side, gap: card.gap },
              // The first real slide is in place from the first frame.
              contentOffset: { x: copies * step, y: 0 },
              onContentSizeChange: () => scrollToSlot(index + copies, false),
            }
          : null)}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        {...dragProps}
        scrollEventThrottle={16}
        style={cards ? { height: card.cardHeight, flexGrow: 0 } : StyleSheet.absoluteFill}>
        {items.map(cards ? renderCard : renderFull)}
      </ScrollView>
      {dots}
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
  cardDots: { flexDirection: 'row', justifyContent: 'center' },
  card: { borderRadius: Radius.sm, overflow: 'hidden' },
  cardScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  cardText: { position: 'absolute', left: Spacing.three, right: Spacing.three, bottom: Spacing.three, gap: Spacing.two },
  cardTitle: { color: Colors.dark.text },
  genre: { color: Colors.dark.accentText, flexShrink: 1 },
  language: { color: Colors.dark.text, flexShrink: 1 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    height: Layout.minTouchTarget,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two - 2,
    borderRadius: Radius.pill,
    backgroundColor: Colors.dark.accent,
  },
  pillLabel: { color: Colors.dark.onAccent },
  pillIcon: { width: 32, height: 32, borderRadius: Radius.pill, backgroundColor: Colors.dark.onAccent, alignItems: 'center', justifyContent: 'center' },
  // The dot is small; its target is a full touch-target high and wide enough to stay clear of its neighbours.
  dotHit: { minWidth: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: Radius.pill, backgroundColor: Colors.dark.borderStrong },
  dotOn: { width: 20, backgroundColor: Colors.dark.onVideo },
});
