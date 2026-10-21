import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { SPLASH_TIMING } from '@/constants/splash';
import { FALLBACK_LAUNCH_ROUTE, resolveLaunchRoute } from '@/features/splash/resolve-launch-route';
import type { LaunchRoute } from '@/types/launch';

/**
 * Waits for BOTH the launch route and the minimum display time, then replaces the splash
 * (replace, not push — back must never return here). Capped at maxDisplayMs.
 */
export function useLaunchRedirect(): void {
  const router = useRouter();

  useEffect(() => {
    let isActive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(setTimeout(resolve, ms));
      });

    const route = Promise.race<LaunchRoute>([
      resolveLaunchRoute(),
      wait(SPLASH_TIMING.maxDisplayMs).then(() => FALLBACK_LAUNCH_ROUTE),
    ]);

    Promise.all([route, wait(SPLASH_TIMING.minDisplayMs)]).then(([target]) => {
      if (isActive) router.replace(target);
    });

    return () => {
      isActive = false;
      timers.forEach(clearTimeout);
    };
  }, [router]);
}
