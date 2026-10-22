import { useLocalSearchParams } from 'expo-router';

import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';
import { GENRES } from '@/constants/taste-picker';

export default function GenreRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const genre = GENRES.find((option) => option.id === id);

  return <PendingFeatureScreen title={genre?.label ?? PENDING_FEATURE_COPY.genre.title} body={PENDING_FEATURE_COPY.genre.body} showBack />;
}
