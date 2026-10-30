import '@/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { SPLASH_TIMING } from '@/constants/splash';
import { ProfileAvatarProvider } from '@/features/profile/ProfileAvatarProvider';
import { useOpenSearchShortcut } from '@/features/search/use-search-shortcuts';
import { useSettingsSync } from '@/features/settings/use-settings-sync';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { createQueryClient } from '@/lib/query-client';
import { subscribeToAuthChanges } from '@/store/auth';

// WHY: hold the native splash until React has painted, then fade into the JS splash (same background) with no white flash.
NativeSplash.preventAutoHideAsync();
NativeSplash.setOptions({ fade: true, duration: SPLASH_TIMING.nativeSplashFadeMs });

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  // One client per app instance (and per static-render pass on web), never shared at module scope.
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    NativeSplash.hide();
  }, []);

  useEffect(() => subscribeToAuthChanges(), []);

  // Web: "/" on any page opens Search (2.3 decision J).
  useOpenSearchShortcut();

  return (
    <QueryClientProvider client={queryClient}>
      <SettingsSync />
      <ProfileAvatarProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade' }} />
        </ThemeProvider>
      </ProfileAvatarProvider>
    </QueryClientProvider>
  );
}

/** Copies the profile's settings into the device store whenever they're read (6.2-A). Draws nothing. */
function SettingsSync() {
  useSettingsSync();
  return null;
}
