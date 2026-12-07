import { Eye } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GradientBox, pickGradient } from '@/components/ui/gradient';
import { Colors, Gradients, Layout, Radius, Spacing, Type } from '@/constants/theme';

export type PosterBadge = 'Hot' | 'New';

export type PosterCardProps = {
  id: string;
  title: string;
  /** Remote artwork. Null, or an image that fails to load, shows the generated gradient poster. */
  imageUrl?: string | null;
  views?: number;
  badge?: PosterBadge;
  width: number;
  onPress: () => void;
};

/** "1.2M", "48K", "950". */
export function formatViews(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(count >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(count);
}

/** 2:3 poster with optional view count and Hot / New badge. A failed image falls back to the gradient. */
export function PosterCard({ id, title, imageUrl, views, badge, width, onPress }: PosterCardProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !failed;
  const gradient = pickGradient(Gradients.poster, id);
  const label = [title, badge, views !== undefined ? `${formatViews(views)} views` : null].filter(Boolean).join(', ');

  return (
    <Pressable role="link" aria-label={label} onPress={onPress} style={({ pressed }) => [{ width, opacity: pressed ? 0.85 : 1 }]}>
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
        {views !== undefined ? (
          <View style={styles.views}>
            <Eye size={12} color={Colors.dark.onVideo} aria-hidden />
            <Text style={[Type.micro, { color: Colors.dark.onVideo }]}>{formatViews(views)}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={2} style={[Type.caption, styles.title]}>
        {title}
      </Text>
    </Pressable>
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
});
