import { Eye } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { PosterHover } from '@/components/ui/PosterHover';
import { RankBadge } from '@/components/ui/RankBadge';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { useSeriesSave } from '@/features/for-you/use-series-saves';
import { cardTransform, HOVER_TRANSITION, liftStyle, useMouseHover } from '@/hooks/use-mouse-hover';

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
  onPress: () => void;
};

/** "1.2M", "48K", "950". */
export function formatViews(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(count);
}

/** Bookmark over the poster's corner. Its own button beside the card link, never inside it. The target is 44pt; the disc is smaller. */
function PosterSave({ id, title }: { id: string; title: string }) {
  const save = useSeriesSave(id);
  return (
    <Pressable
      role="button"
      aria-label={`Save ${title} to My List`}
      aria-pressed={save.isSaved}
      onPress={save.toggle}
      style={({ pressed }) => [styles.saveHit, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={styles.saveDisc}>
        <SaveIcon saved={save.isSaved} size={16} />
      </View>
    </Pressable>
  );
}

/** 2:3 poster with optional view count and Hot / New badge. A failed image falls back to the gradient. */
export function PosterCard({ id, title, imageUrl, views, badge, rank, width, showSave = false, onPress }: PosterCardProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !failed;
  const gradient = pickGradient(Gradients.poster, id);
  const { hovered, moving, canMove, hoverProps } = useMouseHover();
  const label = [title, rank === undefined ? null : `Number ${rank}`, badge, views !== undefined ? `${formatViews(views)} views` : null].filter(Boolean).join(', ');

  return (
    <View {...hoverProps} style={[{ width }, HOVER_TRANSITION, liftStyle(moving)]}>
    <Pressable role="link" aria-label={label} onPress={onPress} style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : 1 }, HOVER_TRANSITION, cardTransform(pressed, canMove, false)]}>
      <View style={[styles.poster, { width, height: width / Layout.posterAspectRatio }]}>
        {showImage ? (
          <Image source={{ uri: imageUrl! }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
        ) : (
          <GradientBox gradient={gradient} direction="diagonal" style={styles.fillCenter}>
            <Text aria-hidden numberOfLines={4} style={[Type.title3, styles.placeholderTitle]}>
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
        <PosterHover hovered={hovered} />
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
  poster: { borderRadius: Radius.md, overflow: 'hidden', backgroundColor: Colors.dark.backgroundElement },
  fillCenter: { flex: 1, justifyContent: 'flex-start', padding: Spacing.two },
  placeholderTitle: { color: Colors.dark.onVideo, textShadowColor: Colors.dark.textShadow, textShadowRadius: 6 },
  badge: { position: 'absolute', top: Spacing.two, left: Spacing.two, paddingHorizontal: Spacing.two, paddingVertical: 3, borderRadius: Radius.sm },
  badgeHot: { backgroundColor: Colors.dark.warning },
  badgeNew: { backgroundColor: Colors.dark.accent },
  views: { position: 'absolute', right: Spacing.two, bottom: Spacing.two, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: Radius.sm, backgroundColor: Colors.dark.videoControlBg },
  title: { color: Colors.dark.text, marginTop: Spacing.two },
  saveHit: { position: 'absolute', top: 0, right: 0, width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  saveDisc: { width: 28, height: 28, borderRadius: Radius.pill, backgroundColor: Colors.dark.videoControlBg, alignItems: 'center', justifyContent: 'center' },
});
