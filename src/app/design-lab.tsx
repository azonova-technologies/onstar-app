import { Redirect } from 'expo-router';

import { ROUTES } from '@/constants/routes';
import { DesignLabScreen } from '@/features/design-lab/DesignLabScreen';

/** Development-only design review route; production builds go Home. */
export default function DesignLabRoute() {
  if (!__DEV__) return <Redirect href={ROUTES.home} />;
  return <DesignLabScreen />;
}
