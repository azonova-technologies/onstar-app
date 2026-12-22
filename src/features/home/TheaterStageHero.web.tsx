import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight, Play, Share2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { GlassSurface } from '@/components/ui/GlassSurface';
import type { HeroSlide } from '@/components/ui/HeroBanner';
import { HeroBanner } from '@/components/ui/HeroBanner';
import { HERO_AUTOSCROLL_MS } from '@/constants/config';
import { Colors, FontFamily, Glass, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

import type { TheaterStageHeroProps } from './TheaterStageHero';

/** NetShort-style cover-flow: center + two on each side. */
const VISIBLE_RADIUS = 2;

/** Opaque cards; charcoal veil darkens sides (stage never shows through). */
function darkenStrength(abs: number): number {
  if (abs === 0) return 0;
  if (abs === 1) return 0.24;
  return 0.4;
}

function ringOffset(i: number, active: number, count: number): number {
  let o = i - active;
  while (o > count / 2) o -= count;
  while (o < -count / 2) o += count;
  return o;
}

/**
 * Desktop theater filmstrip — NetShort layout: five overlapping posters, mild 3D,
 * titles under center + neighbours, curved pagination track.
 */
export function TheaterStageHero({ slides, width, height, topInset, still = false, wide }: TheaterStageHeroProps) {
  if (!wide || width < Layout.breakpoints.desktop || slides.length === 0) {
    return <HeroBanner slides={slides} width={width} height={height} wide={wide} topInset={topInset} still={still} />;
  }
  return <FilmstripStage slides={slides} width={width} height={height} topInset={topInset} still={still} />;
}

function FilmstripStage({
  slides,
  width,
  height,
  topInset,
  still,
}: {
  slides: readonly HeroSlide[];
  width: number;
  height: number;
  topInset: number;
  still: boolean;
}) {
  const reduced = useReducedMotion();
  const count = slides.length;
  /** `prev` is the last index: a card whose ring offset changed by more than a step wrapped around the ring. */
  const [pos, setPos] = useState({ index: 0, prev: 0 });
  const [paused, setPaused] = useState(false);
  const [activeHovered, setActiveHovered] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = pos.index % count;
  const animateMs = reduced === false ? 680 : 0;

  const clearLeave = () => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
  };

  const go = useCallback(
    (dir: 1 | -1) => {
      clearLeave();
      setActiveHovered(false);
      setPos((p) => ({ index: (p.index + dir + count * 10) % count, prev: p.index }));
    },
    [count],
  );

  const select = (i: number) => setPos((p) => ({ index: i, prev: p.index }));

  useEffect(() => () => clearLeave(), []);

  useEffect(() => {
    if (still || count < 2 || reduced !== false || paused || activeHovered) return;
    const t = setInterval(() => go(1), HERO_AUTOSCROLL_MS);
    return () => clearInterval(t);
  }, [still, count, reduced, paused, activeHovered, go]);

  // Larger posters; ~90% of each side card stays visible (only ~10% tucked behind).
  const cardW = Math.min(300, Math.round(width * 0.185));
  const cardH = Math.round(cardW / Layout.posterAspectRatio);
  const scaleAt = (abs: number) => (abs === 0 ? 1.12 : abs === 1 ? 0.92 : 0.8);
  /** Center-to-center X so the rear card keeps ~90% showing past the one in front. */
  const cardX = (offset: number) => {
    const sign = Math.sign(offset) || 1;
    const abs = Math.abs(offset);
    let x = 0;
    for (let a = 0; a < abs; a++) {
      const front = scaleAt(a);
      const back = scaleAt(a + 1);
      x += (front * cardW) / 2 + (back * cardW) / 2 - 0.1 * back * cardW;
    }
    return sign * x;
  };
  const depthZ = cardW * 0.42;

  const setHover = (on: boolean) => {
    clearLeave();
    if (on) {
      setActiveHovered(true);
      return;
    }
    leaveTimer.current = setTimeout(() => setActiveHovered(false), 140);
  };

  /** Trackpad / wheel: horizontal deltas page the filmstrip; vertical scroll passes through to the page. */
  const wheelAcc = useRef(0);
  const onWheel = (event: { deltaX: number; deltaY: number; preventDefault: () => void }) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    wheelAcc.current += event.deltaX;
    if (Math.abs(wheelAcc.current) < 56) return;
    go(wheelAcc.current > 0 ? 1 : -1);
    wheelAcc.current = 0;
  };

  /** Drag: a ≥ 48 px horizontal swipe pages once; the click at the end of a drag must not open a card. */
  const dragX = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const onDragStart = (event: { clientX: number; preventDefault: () => void }) => {
    // Stops the browser's native image drag so the gesture reaches the filmstrip.
    event.preventDefault();
    dragX.current = event.clientX;
  };
  const onDragEnd = (event: { clientX: number }) => {
    if (dragX.current === null) return;
    const dx = event.clientX - dragX.current;
    dragX.current = null;
    if (Math.abs(dx) < 48) return;
    suppressClick.current = true;
    go(dx < 0 ? 1 : -1);
  };
  const onClickCapture = (event: { stopPropagation: () => void; preventDefault: () => void }) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  return (
    <View
      role="region"
      aria-label="Featured series"
      testID="theater-stage-hero"
      style={[styles.stage, { width, minHeight: height, paddingTop: Math.max(topInset, Spacing.two) }]}
      // @ts-expect-error web
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        setHover(false);
        dragX.current = null;
      }}
      onWheel={onWheel}
      onMouseDown={onDragStart}
      onMouseUp={onDragEnd}
      onClickCapture={onClickCapture}>
      <View style={styles.rail}>
        <Pressable role="button" aria-label="Previous featured" onPress={() => go(-1)} style={[styles.arrowHit, styles.arrowLeft]}>
          <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
            <ChevronLeft size={26} color={Colors.dark.onVideo} aria-hidden />
          </GlassSurface>
        </Pressable>

        <View style={[styles.deck, { height: cardH + 56, width: Math.min(cardW * 5.4, width - 120) }]}>
          <View pointerEvents="none" aria-hidden style={styles.depthGlow} />

          {slides.map((item, i) => {
            const offset = ringOffset(i, active, count);
            const abs = Math.abs(offset);
            if (abs > VISIBLE_RADIUS) return null;

            // A wrap-around (offset changed by more than a step between two visible positions) snaps instead of animating.
            const previous = ringOffset(i, pos.prev, count);
            const jumped = pos.prev !== active && Math.abs(offset - previous) > 1.01 && Math.abs(previous) <= VISIBLE_RADIUS;

            const tx = cardX(offset);
            const tz = -abs * depthZ;
            const ty = abs === 0 ? -12 : abs * 5;
            const scale = scaleAt(abs);
            const rotateY = -offset * 12;
            const z = 40 - abs;
            const isActive = offset === 0;
            const showChrome = isActive && activeHovered;
            const showTitle = abs <= 1;
            const art = item.imageUrl || item.bannerUrl;
            const veil = darkenStrength(abs);
            const duration = jumped || reduced !== false ? 0 : animateMs;

            return (
              <View
                key={item.id}
                style={[
                  styles.cardSlot,
                  {
                    width: cardW,
                    height: cardH + 34,
                    zIndex: z,
                    transitionDuration: `${duration}ms`,
                    transform: [
                      { perspective: 1400 },
                      { translateX: tx },
                      { translateY: ty },
                      { translateZ: tz },
                      { rotateY: `${rotateY}deg` },
                      { scale },
                    ],
                  } as object,
                ]}>
                <View
                  // @ts-expect-error web
                  onMouseEnter={() => {
                    if (isActive) setHover(true);
                  }}
                  onMouseLeave={() => {
                    if (isActive) setHover(false);
                  }}
                  style={[styles.card, isActive ? styles.cardActive : null, { width: cardW, height: cardH }]}>
                  {art ? (
                    <Image source={{ uri: art }} style={styles.cardImage} contentFit="cover" accessibilityIgnoresInvertColors />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: Colors.dark.backgroundSelected }]} />
                  )}

                  {veil > 0 ? (
                    <View pointerEvents="none" aria-hidden style={[styles.darken, { backgroundColor: `rgba(22, 24, 26, ${veil})` }]} />
                  ) : null}

                  <Pressable
                    role="button"
                    aria-label={item.title}
                    aria-current={isActive || undefined}
                    onPress={() => (isActive ? item.onOpen() : select(i))}
                    style={StyleSheet.absoluteFill}
                    pointerEvents={showChrome ? 'none' : 'auto'}
                  />

                  {isActive ? (
                    <View
                      pointerEvents={showChrome ? 'box-none' : 'none'}
                      style={[styles.cardOverlay, showChrome ? styles.cardOverlayOn : styles.cardOverlayOff]}
                      aria-hidden={!showChrome}>
                      {item.synopsis ? (
                        <Text numberOfLines={2} style={styles.cardSynopsis}>
                          {item.synopsis}
                        </Text>
                      ) : null}
                      <View style={styles.cardActions}>
                        <Pressable
                          role="button"
                          aria-label={`Play ${item.title}`}
                          onPress={item.onPlay}
                          // @ts-expect-error web
                          onMouseEnter={() => setHover(true)}
                          style={({ pressed }) => [styles.playBtn, { opacity: pressed ? 0.85 : 1 }]}>
                          <Play size={16} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} aria-hidden />
                          <Text style={styles.playLabel}>Play Now</Text>
                        </Pressable>
                        <Pressable
                          role="button"
                          aria-label="Share"
                          onPress={item.onOpen}
                          // @ts-expect-error web
                          onMouseEnter={() => setHover(true)}
                          style={styles.shareHit}>
                          <GlassSurface intensity={Glass.blurSoft} style={styles.share}>
                            <Share2 size={16} color={Colors.dark.onVideo} aria-hidden />
                          </GlassSurface>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>

                {showTitle ? (
                  <Text numberOfLines={1} style={[styles.underTitle, isActive ? styles.underTitleActive : null]}>
                    {item.title}
                  </Text>
                ) : (
                  <View style={styles.underTitleSpacer} />
                )}
              </View>
            );
          })}
        </View>

        <Pressable role="button" aria-label="Next featured" onPress={() => go(1)} style={[styles.arrowHit, styles.arrowRight]}>
          <GlassSurface intensity={Glass.blurSoft} style={styles.arrow}>
            <ChevronRight size={26} color={Colors.dark.onVideo} aria-hidden />
          </GlassSurface>
        </Pressable>
      </View>

      <CurvedDots count={count} active={active} onSelect={select} />
    </View>
  );
}

/** NetShort-style frown track with position dots. */
function CurvedDots({ count, active, onSelect }: { count: number; active: number; onSelect: (i: number) => void }) {
  const trackW = Math.min(320, 48 + count * 28);
  return (
    <View role="tablist" aria-label="Featured position" style={[styles.dots, { width: trackW }]}>
      <View pointerEvents="none" aria-hidden style={styles.curveTrack}>
        <Svg width="100%" height={28} viewBox="0 0 320 28" preserveAspectRatio="none">
          <Path d="M 12 6 Q 160 26 308 6" fill="none" stroke="rgba(242,239,231,0.4)" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      <View style={styles.dotRow}>
        {Array.from({ length: count }, (_, i) => (
          <Pressable
            key={i}
            role="tab"
            aria-selected={i === active}
            aria-label={`Featured ${i + 1} of ${count}`}
            onPress={() => onSelect(i)}
            style={styles.dotHit}>
            <View style={[styles.dot, i === active ? styles.dotOn : null]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    overflow: 'visible',
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: Colors.dark.transparent,
    paddingBottom: Spacing.three,
    // A horizontal swipe at the strip's end must not become the browser's back gesture.
    ...({ overscrollBehavior: 'contain', cursor: 'grab' } as object),
  },
  rail: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: Spacing.two,
    marginTop: Spacing.four,
  },
  deck: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...({ transformStyle: 'preserve-3d' } as object),
  },
  depthGlow: {
    position: 'absolute',
    width: '62%',
    height: '72%',
    borderRadius: 999,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage: 'radial-gradient(ellipse at center, rgba(242,239,231,0.12) 0%, rgba(22,24,26,0.3) 48%, rgba(22,24,26,0) 72%)',
          filter: 'blur(26px)',
        } as object)
      : { backgroundColor: 'rgba(242, 239, 231, 0.08)' }),
  },
  cardSlot: {
    position: 'absolute',
    alignItems: 'center',
    ...({
      transitionProperty: 'transform',
      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      willChange: 'transform',
      transformStyle: 'preserve-3d',
    } as object),
  },
  card: {
    borderRadius: Radius.poster,
    overflow: 'hidden',
    backgroundColor: Colors.dark.backgroundElement,
    ...({
      boxShadow: '0 14px 32px rgba(0,0,0,0.7), 0 4px 10px rgba(0,0,0,0.45)',
    } as object),
  },
  cardActive: {
    ...({
      boxShadow: '0 26px 56px rgba(0,0,0,0.85), 0 8px 18px rgba(0,0,0,0.55)',
    } as object),
  },
  cardImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    transform: [{ scale: 1.04 }],
  },
  darken: {
    ...StyleSheet.absoluteFill,
  },
  cardOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    paddingTop: Spacing.six,
    gap: Spacing.one,
    justifyContent: 'flex-end',
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage: 'linear-gradient(180deg, rgba(22,24,26,0) 0%, rgba(22,24,26,0.72) 42%, rgba(22,24,26,0.94) 100%)',
        } as object)
      : { backgroundColor: 'rgba(22, 24, 26, 0.72)' }),
  },
  cardOverlayOn: { opacity: 1 },
  cardOverlayOff: { opacity: 0 },
  cardSynopsis: {
    ...Type.caption,
    color: Colors.dark.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: Layout.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Colors.dark.accent,
  },
  playLabel: {
    ...Type.caption,
    color: Colors.dark.onAccent,
    fontFamily: FontFamily.textSemiBold,
  },
  shareHit: {},
  share: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  underTitle: {
    ...Type.caption,
    color: 'rgba(242, 239, 231, 0.78)',
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.one,
    textAlign: 'center',
    width: '100%',
    fontSize: 13,
  },
  underTitleActive: {
    color: Colors.dark.text,
    fontFamily: FontFamily.textSemiBold,
  },
  underTitleSpacer: { height: 22, marginTop: Spacing.two },
  arrowHit: { zIndex: 50, marginHorizontal: -8 },
  arrowLeft: { marginRight: -4 },
  arrowRight: { marginLeft: -4 },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    alignItems: 'center',
    marginTop: Spacing.one,
    marginBottom: Spacing.two,
    position: 'relative',
    height: 40,
    justifyContent: 'center',
  },
  curveTrack: {
    ...StyleSheet.absoluteFill,
    top: 4,
    height: 28,
  },
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dotHit: {
    minWidth: 28,
    height: Layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(242, 239, 231, 0.35)',
  },
  dotOn: {
    width: 11,
    height: 11,
    backgroundColor: Colors.dark.onVideo,
  },
});
