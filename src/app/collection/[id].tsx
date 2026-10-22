import { useLocalSearchParams } from 'expo-router';

import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { HOME_RAIL_TITLES } from '@/constants/home';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function CollectionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <PendingFeatureScreen
      title={HOME_RAIL_TITLES[id] ?? PENDING_FEATURE_COPY.collection.title}
      body={PENDING_FEATURE_COPY.collection.body}
      showBack
    />
  );
}
