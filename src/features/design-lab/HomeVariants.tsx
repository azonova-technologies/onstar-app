import { Crown, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { ContentRail } from '@/components/ui/ContentRail';
import { ContinueBar } from '@/components/ui/ContinueBar';
import { GenreChip } from '@/components/ui/Genre';
import { GradientBox } from '@/components/ui/gradient';
import { HeroBanner, type HeroSlide } from '@/components/ui/HeroBanner';
import { PosterCard } from '@/components/ui/PosterCard';
import { RankCard } from '@/components/ui/RankCard';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { LAB_GENRES, LAB_SERIES } from '@/features/design-lab/sample-data';

export type HomeVariantId = 'A' | 'B' | 'C';

const noop = () => {};
const SLIDES: readonly HeroSlide[] = LAB_SERIES.slice(0, 4).map((s) => ({ id: s.id, title: s.title, tags: s.tags, onPlay: noop }));

/** Wordmark stand-in until the logo file arrives. */
function Wordmark({ size = 24 }: { size?: number }) {
  return (
    <Text role="heading" aria-level={1} style={[Type.title1, { fontSize: size, color: Colors.dark.text }]}>
      On<Text style={{ color: Colors.dark.accentText }}>Star</Text>
    </Text>
  );
}

/** Transparent over the hero, solid once the page has scrolled past it. */
function useSolidHeader(threshold: number) {
  const [solid, setSolid] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setSolid(e.nativeEvent.contentOffset.y > threshold);
  return { solid, onScroll };
}

function HeaderActions() {
  return (
    <View style={styles.actions}>
      <Pressable role="button" aria-label="Search" style={styles.iconBtn}>
        <Search size={22} color={Colors.dark.text} aria-hidden />
      </Pressable>
      <Pressable role="button" aria-label="VIP subscriptions" style={styles.iconBtn}>
        <GradientBox gradient={Gradients.vip} direction="diagonal" style={styles.vipDot}>
          <Crown size={16} color={Colors.dark.onLight} aria-hidden />
        </GradientBox>
      </Pressable>
    </View>
  );
}

function WordmarkFooter({ width }: { width: number }) {
  return (
    <GradientBox gradient={Gradients.wordmark} style={[styles.footer, { width }]}>
      <Text aria-hidden style={[Type.display, styles.footerWord]}>
        OnStar
      </Text>
      <Text style={[Type.caption, { color: Colors.dark.textSecondary }]}>Short dramas. Big feelings.</Text>
    </GradientBox>
  );
}

type Props = { width: number };

function Rails({ width, rankCards, gutter = Spacing.three }: Props & { rankCards: number; gutter?: number }) {
  const gap = Spacing.two + 4;
  const rankW = Math.round((width - gutter * 2 - gap * (rankCards - 1)) / (rankCards + 0.5) * 0.9);
  const posterW = Math.round((width - gutter * 2 - gap * 2) / Layout.phoneRailCards);
  return (
    <>
      <ContentRail title="Trending now" items={LAB_SERIES.slice(0, 6)} keyOf={(s) => s.id} onViewAll={noop} gutter={gutter}
        renderItem={(s, i) => <RankCard rank={i + 1} id={s.id} title={s.title} views={s.views} width={rankW} onPress={noop} />} />
      <ContentRail title="New releases" items={[...LAB_SERIES].reverse()} keyOf={(s) => s.id} onViewAll={noop} gutter={gutter}
        renderItem={(s) => <PosterCard id={s.id} title={s.title} views={s.views} badge={s.badge} width={posterW} onPress={noop} />} />
    </>
  );
}

/** A: full-bleed tall hero under a transparent header. */
function VariantA({ width }: Props) {
  const { solid, onScroll } = useSolidHeader(width * 1.2);
  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.scroll} onScroll={onScroll} scrollEventThrottle={64}>
        <HeroBanner slides={SLIDES} width={width} height={Math.round(width * 1.45)} />
        <Rails width={width} rankCards={2} />
        <WordmarkFooter width={width} />
      </ScrollView>
      <View style={[styles.floatHeader, solid ? styles.headerSolid : null]}>
        <Wordmark />
        <HeaderActions />
      </View>
      <View style={styles.dock}><ContinueBar seriesTitle="Last Train Vow" episode={7} progress={0.42} onPress={noop} /></View>
    </View>
  );
}

/** B: solid header, genre chips first, inset rounded hero. */
function VariantB({ width }: Props) {
  const [genre, setGenre] = useState<string>('All');
  return (
    <View style={styles.fill}>
      <View style={styles.solidHeader}>
        <Wordmark />
        <HeaderActions />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} role="radiogroup" aria-label="Genres">
          {LAB_GENRES.map((g) => (
            <GenreChip key={g} label={g} selected={g === genre} onPress={() => setGenre(g)} />
          ))}
        </ScrollView>
        <View style={{ paddingHorizontal: Spacing.three }}>
          <View style={{ borderRadius: Radius.xl, overflow: 'hidden' }}>
            <HeroBanner slides={SLIDES} width={width - Spacing.three * 2} height={Math.round((width - Spacing.three * 2) * 1.05)} />
          </View>
        </View>
        <Rails width={width} rankCards={3} />
        <WordmarkFooter width={width} />
      </ScrollView>
      <View style={styles.dock}><ContinueBar seriesTitle="Last Train Vow" episode={7} progress={0.42} onPress={noop} /></View>
    </View>
  );
}

/** C: shorter hero with the first rail rising over its scrim; bigger rank numbers. */
function VariantC({ width }: Props) {
  const { solid, onScroll } = useSolidHeader(width * 0.8);
  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.scroll} onScroll={onScroll} scrollEventThrottle={64}>
        <HeroBanner slides={SLIDES} width={width} height={Math.round(width * 1.0)} />
        <View style={{ marginTop: -Spacing.five }}>
          <Rails width={width} rankCards={1.6} />
        </View>
        <WordmarkFooter width={width} />
      </ScrollView>
      <View style={[styles.floatHeader, solid ? styles.headerSolid : null]}>
        <Wordmark />
        <HeaderActions />
      </View>
      <View style={styles.dock}><ContinueBar seriesTitle="Last Train Vow" episode={7} progress={0.42} onPress={noop} /></View>
    </View>
  );
}

export function HomeVariant({ id, width }: { id: HomeVariantId; width: number }) {
  if (width <= 0) return null;
  return id === 'A' ? <VariantA width={width} /> : id === 'B' ? <VariantB width={width} /> : <VariantC width={width} />;
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: Spacing.two, right: Spacing.two, bottom: Spacing.two },
  fill: { flex: 1, backgroundColor: Colors.dark.background },
  scroll: { gap: Spacing.four, paddingBottom: 96 },
  floatHeader: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.three, paddingTop: Spacing.three, paddingBottom: Spacing.two },
  headerSolid: { backgroundColor: Colors.dark.background, borderBottomWidth: 1, borderBottomColor: Colors.dark.border },
  solidHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, backgroundColor: Colors.dark.background },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  vipDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.three },
  footer: { height: 220, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  footerWord: { fontSize: 64, lineHeight: 72, color: Colors.dark.text, letterSpacing: -2 },
});
