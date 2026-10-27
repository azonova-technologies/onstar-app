import { HOME_RAIL_IDS } from '@/constants/home';
import { CollectionScreen } from '@/features/genre/CollectionScreen';

/** Static web: one page per Home rail with "See all" (decision M). */
export function generateStaticParams(): Record<string, string>[] {
  return Object.values(HOME_RAIL_IDS).map((id) => ({ id }));
}

export default function CollectionRoute() {
  return <CollectionScreen />;
}
