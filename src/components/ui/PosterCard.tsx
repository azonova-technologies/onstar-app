import { Image } from 'expo-image';
import { Eye, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { RankBadge } from '@/components/ui/RankBadge';
import { Colors, Glass, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { HOVER_TRANSITION, PRESS_SCALE, useMouseHover } from '@/hooks/use-mouse-hover';

/** Posters narrower than this draw their placeholder title in smaller type. */
const NARROW_POSTER = 120;

export type PosterBadge = 'Hot' | 'New';

export type PosterCardProps = {
  id: string;
  title: string;
  /** Remote artwork. Null, or an image that fails to load, shows the generated gradient poster. */
  imageUrl?: string | null;
  views?: number;
  badge?: PosterBadge;
  /** Trending position: draws the shared rank badge on the thumbnail. */
  rank?: number;
  width: number;
  /** Home: a Save bookmark in the top-right corner (same store and icon as Series and the Player). */
  showSave?: boolean;
  /** Desktop: Harbor Play chip on hover. */
  showHoverPlay?: boolean;
  onPress: () => void;
};

/** "1.2M", "48K", "950". */
export function formatViews(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(count);
}

/** Bookmark over the poster's corner — glass disc, outside the card link. */
function PosterSave({ id, title }: { id: string; title: string }) {
  const save = useSeriesSave(id);
  return (
    <View style={styles.saveHit}>
      <GlassIconButton label={`Save ${title} to My List`} onPress={save.toggle} size={32} pressed={save.isSaved}>
        <SaveIcon saved={save.isSaved} size={16} />
      </GlassIconButton>
    </View>
  );
}

/** 2:3 poster — image covers the card; hover zooms the photo inside (not the card chrome). */
export function PosterCard({ id, title, imageUrl, views, badge, rank, width, showSave = false, showHoverPlay = false, onPress }: PosterCardProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !failed;
  const gradient = pickGradient(Gradients.poster, id);
  const { moving, canMove, hoverProps } = useMouseHover();
  const label = [title, rank === undefined ? null : `Number ${rank}`, badge, views !== undefined ? `${formatViews(views)} views` : null].filter(Boolean).join(', ');

  return (
    <View {...hoverProps} style={{ width }}>
      <Pressable
        role="link"
        aria-label={label}
        onPress={onPress}
        style={({ pressed }) => [
          { width, opacity: pressed ? 0.9 : 1 },
          HOVER_TRANSITION,
          pressed && canMove ? { transform: [{ scale: PRESS_SCALE }] } : null,
        ]}>
        <View style={[styles.poster, { width, height: width / Layout.posterAspectRatio }]}>
          {showImage ? (
            <View style={[StyleSheet.absoluteFill, HOVER_TRANSITION, { transform: [{ scale: moving ? 1.1 : 1.04 }] }]}>
              <Image
                source={{ uri: imageUrl! }}
                style={styles.coverImage}
                contentFit="cover"
                onError={() => setFailed(true)}
                accessibilityIgnoresInvertColors
              />
            </View>
          ) : (
            <GradientBox gradient={gradient} direction="diagonal" style={styles.fillCenter}>
              <Text aria-hidden numberOfLines={width < NARROW_POSTER ? 3 : 4} style={[Type.title3, styles.placeholderTitle, width < NARROW_POSTER ? styles.placeholderTitleNarrow : null]}>
                {title}
              </Text>
            </GradientBox>
          )}
          {badge ? (
            <View style={[styles.badge, badge === 'Hot' ? styles.badgeHot : styles.badgeNew]}>
              <Text style={[Type.micro, { color: badge === 'Hot' ? Colors.dark.onLight : Colors.dark.onAccent }]}>{badge.toUpperCase()}</Text>
            </View>
          ) : null}
          {rank === undefined ? null : <RankBadge rank={rank} />}
          {views !== undefined ? (
            <View style={styles.views}>
              <Eye size={12} color={Colors.dark.onVideo} aria-hidden />
              <Text style={[Type.micro, { color: Colors.dark.onVideo }]}>{formatViews(views)}</Text>
            </View>
          ) : null}
          {showHoverPlay && moving ? (
            <View pointerEvents="none" style={styles.hoverPlay} aria-hidden>
              <View style={styles.hoverPlayChip}>
                <Play size={14} color={Colors.dark.onAccent} fill={Colors.dark.onAccent} />
                <Text style={styles.hoverPlayLabel}>Play Now</Text>
              </View>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={2} style={[Type.caption, styles.title]}>
          {title}
        </Text>
      </Pressable>
      {showSave ? <PosterSave id={id} title={title} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { borderRadius: Radius.poster, overflow: 'hidden', backgroundColor: Colors.dark.backgroundElement },
  coverImage: { width: '100%', height: '100%' },
  fillCenter: { flex: 1, justifyContent: 'flex-start', padding: Spacing.two },
  placeholderTitle: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  // Narrow rail posters (≈ 97 px at 375): 17 px type broke "Return" mid-word; titles sit below the badge / save row.
  placeholderTitleNarrow: { fontSize: 13, lineHeight: 17, paddingTop: 34 },
  badge: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  badgeHot: { backgroundColor: Colors.dark.warning },
  badgeNew: { backgroundColor: Colors.dark.accent },
  views: {
    position: 'absolute',
    right: Spacing.two,
    bottom: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Glass.disc,
  },
  title: { color: Colors.dark.text, marginTop: Spacing.two },
  saveHit: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  hoverPlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(22, 24, 26, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoverPlayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    backgroundColor: Colors.dark.accent,
  },
  hoverPlayLabel: {
    ...Type.caption,
    color: Colors.dark.onAccent,
    fontWeight: '700',
  },
});
