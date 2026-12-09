import { useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { PosterCard } from '@/components/ui/PosterCard';
import { HOME_LAYOUT } from '@/constants/home';
import { MY_LIST_COPY } from '@/constants/my-list';
import { ROUTES, seriesHref } from '@/constants/routes';
import { Colors, Spacing } from '@/constants/theme';
import { useLikesStore } from '@/features/for-you/use-series-likes';
import { ListEmptyState } from '@/features/my-list/ListEmptyState';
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
        <ListEmptyState
          testID="liked-empty"
          icon={<Heart size={40} color={Colors.dark.accentText} aria-hidden />}
          title={MY_LIST_COPY.likedEmptyTitle}
          body={MY_LIST_COPY.likedEmptyBody}
          actionLabel={MY_LIST_COPY.goHome}
          onAction={() => router.navigate(ROUTES.home)}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six, paddingHorizontal: Spacing.four },
});
