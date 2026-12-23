import '@/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import Head from 'expo-router/head';
import * as NativeSplash from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { SPLASH_COPY, SPLASH_TIMING } from '@/constants/splash';
import { Colors } from '@/constants/theme';
import { ProfileAvatarProvider } from '@/features/profile/ProfileAvatarProvider';
import { useOpenSearchShortcut } from '@/features/search/use-search-shortcuts';
import { useSettingsSync } from '@/features/settings/use-settings-sync';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { APP_FONTS } from '@/lib/fonts';
import { createQueryClient } from '@/lib/query-client';
import { useAccountSync } from '@/features/sync/use-account-sync';
import { subscribeToAuthChanges } from '@/store/auth';

// WHY: hold the native splash until React has painted, then fade into the JS splash (same background) with no white flash.
NativeSplash.preventAutoHideAsync();
NativeSplash.setOptions({ fade: true, duration: SPLASH_TIMING.nativeSplashFadeMs });

/** React Navigation's dark theme, recoloured with OnStar's tokens so transitions and headers match. */
const NAV_THEME: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.accent,
    background: Colors.dark.background,
    card: Colors.dark.backgroundElement,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.accent,
  },
};

export default function RootLayout() {
  const reducedMotion = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const fontsReady = fontsLoaded || fontError !== null;
  // One client per app instance (and per static-render pass on web), never shared at module scope.
  const [queryClient] = useState(createQueryClient);

  // Keep the native splash (dark, same background) until the fonts are in, so text never swaps.
  useEffect(() => {
    if (fontsReady) NativeSplash.hide();
  }, [fontsReady]);

  useEffect(() => subscribeToAuthChanges(), []);

  // W3: My List, likes and progress follow the account (live catalogue + a session only).
  useAccountSync(queryClient);

  // Web: "/" on any page opens Search (2.3 decision J).
  useOpenSearchShortcut();

  if (!fontsReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
      {/* Web: Expo Router leaves the tab title empty unless it's set here. */}
      {Platform.OS === 'web' && (
        <Head>
          <title>{SPLASH_COPY.appName}</title>
        </Head>
      )}
      <StatusBar style="light" />
      <NavigationBar style="light" />
      <SettingsSync />
      <ProfileAvatarProvider>
        <ThemeProvider value={NAV_THEME}>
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
