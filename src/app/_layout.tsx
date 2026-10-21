import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as NativeSplash from 'expo-splash-screen';
import { useEffect } from 'react';

import { SPLASH_TIMING } from '@/constants/splash';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

// WHY: hold the native splash until React has painted, then fade into the JS splash (same background) with no white flash.
NativeSplash.preventAutoHideAsync();
NativeSplash.setOptions({ fade: true, duration: SPLASH_TIMING.nativeSplashFadeMs });

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    NativeSplash.hide();
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade' }} />
    </ThemeProvider>
  );
}
