import { useRouter } from 'expo-router';

import { OverlayPanel } from '@/components/OverlayPanel';
import { ROUTES } from '@/constants/routes';
import { FOR_YOU_COPY } from '@/constants/for-you';
import { ForYouScreen } from '@/features/for-you/ForYouScreen';

/** Desktop: a pop-up over Home; closing always lands on Home. Phones: the full-screen feed. */
export default function ForYouRoute() {
  const router = useRouter();
  return (
    <OverlayPanel title={FOR_YOU_COPY.title} onClose={() => router.navigate(ROUTES.home)} size="forYou" anchor="for-you">
      <ForYouScreen />
    </OverlayPanel>
  );
}
