import { ForYouScreen } from '@/features/for-you/ForYouScreen';
import { ForYouDesktop } from '@/features/for-you/ForYouDesktop';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';

/**
 * Desktop: its own page, the Series player page with a feed of series that scrolls. Phones: the
 * full-screen swipe feed.
 */
export default function ForYouRoute() {
  const { isWide } = useLayoutMetrics();
  return isWide ? <ForYouDesktop /> : <ForYouScreen />;
}
