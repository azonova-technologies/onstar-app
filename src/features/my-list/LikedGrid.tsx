import { useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import { PosterCard } from '@/components/ui/PosterCard';
import { HOME_LAYOUT } from '@/constants/home';
import { MY_LIST_COPY } from '@/constants/my-list';
import { seriesHref } from '@/constants/routes';
import { Colors, Spacing, Type } from '@/constants/theme';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { useHomeFeed } from '@/features/home/use-home-feed';

type LikedGridProps = { columns: number; cardWidth: number; contentWidth: number; gutter: number };

/** R20 "Liked" tab: every series this viewer hearted, newest catalogue order. */
export function LikedGrid({ columns, cardWidth, contentWidth, gutter }: LikedGridProps) {
  const router = useRouter();
  const { data } = useHomeFeed();
  const likedIds = useLikesStore((state) => state.likedIds);
  const items = useMemo(() => (data?.catalogue ?? []).filter((series) => likedIds[series.id]), [data, likedIds]);

  if (!data) {
    return (
      <View style={styles.empty}>
        <ActivityIndicator aria-label={MY_LIST_COPY.loading} color={Colors.dark.text} />
      </View>
    );
  }
  return (
    <FlatList
      key={`liked-${columns}`}
      testID="liked-grid"
      contentContainerStyle={{ width: contentWidth, paddingHorizontal: gutter, paddingBottom: Spacing.five }}
      data={items}
      numColumns={columns}
      keyExtractor={(series) => series.id}
      columnWrapperStyle={columns > 1 ? { gap: HOME_LAYOUT.cardGap } : undefined}
      ItemSeparatorComponent={() => <View style={{ height: HOME_LAYOUT.cardGap }} />}
      renderItem={({ item }) => (
        <PosterCard id={item.id} title={item.title} imageUrl={item.posterUrl} width={cardWidth} onPress={() => router.push(seriesHref(item.id))} />
      )}
      ListEmptyComponent={
        <View testID="liked-empty" style={styles.empty}>
          <Heart size={40} color={Colors.dark.textSecondary} aria-hidden />
          <Text role="heading" aria-level={2} style={[Type.title3, styles.title]}>
            {MY_LIST_COPY.likedEmptyTitle}
          </Text>
          <Text style={[Type.body, styles.body]}>{MY_LIST_COPY.likedEmptyBody}</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six, paddingHorizontal: Spacing.four },
  title: { color: Colors.dark.text },
  body: { color: Colors.dark.textSecondary, textAlign: 'center' },
});
