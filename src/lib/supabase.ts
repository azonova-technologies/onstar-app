import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// Must be read as literal `process.env.EXPO_PUBLIC_*` so Expo can inline them at build time.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Add both to .env.local and restart `npx expo start`.',
  );
}

// WHY: web uses static rendering, so this module also runs in Node during `expo export`.
// There is no storage there and an auto-refresh timer would keep the export process alive.
const isServer = typeof window === 'undefined';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    persistSession: !isServer,
    autoRefreshToken: !isServer,
    // We exchange the OAuth code ourselves (see sign-in-with-google.ts); never parse window.location.
    detectSessionInUrl: false,
    // PKCE: the redirect carries a one-time code instead of tokens in the URL.
    flowType: 'pkce',
  },
});

// Native apps have no tab-visibility events, so refresh only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
