import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { HOME_LAYOUT } from '@/constants/home';
import { Spacing } from '@/constants/theme';

type MyListSkeletonProps = { columns: number; cardWidth: number; contentWidth: number; gutter: number; label: string };

/** Loading state for the poster grid: two rows of poster-shaped blocks, same size and gaps as the real cards. */
export function MyListSkeleton({ columns, cardWidth, contentWidth, gutter, label }: MyListSkeletonProps) {
  const rows = 2;
  return (
    <View aria-busy aria-label={label} testID="my-list-skeleton" style={[styles.grid, { width: contentWidth, paddingHorizontal: gutter }]}>
      {Array.from({ length: rows * columns }, (_, i) => (
        <View key={i} style={{ width: cardWidth, gap: Spacing.two }}>
          <Skeleton width={cardWidth} height={cardWidth / HOME_LAYOUT.posterAspectRatio} radius={HOME_LAYOUT.posterRadius} />
          <Skeleton width="80%" height={14} />
          <Skeleton width="45%" height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: HOME_LAYOUT.cardGap, rowGap: 20, alignSelf: 'center' },
});
