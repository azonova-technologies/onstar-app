# OnStar — Feature 1.1 Splash Screen

Implementation report for **wireframe 1.1 (Splash)** of the OnStar demo. The source of truth is the code in this repository; every code block below is copied verbatim from it.

- **Stack:** Expo SDK 58 · Expo Router · React Native 0.88 · TypeScript (strict)
- **Status:** 16/16 tests pass, lint and typecheck have zero errors, and `expo export -p web` builds. It was checked in the browser at 375px and 1440px in light and dark mode. It has **not** been run on a physical iOS or Android device yet.

---

## Step 1 — Understanding and decisions

**What the splash does (wireframe 1.1 + PRD §Onboarding / runtime flow 1)**
- Centred placeholder logo, the name "OnStar" and a tagline. The wireframe draws no buttons and no background image.
- It is a transitional screen, shown while the app works out where to send the user. A returning user goes to **Home**; a first launch goes to **Onboarding (1.2)**.
- The "first launch" flag is an AsyncStorage boolean, not a database field.

**Decisions confirmed by the product owner**

| # | Question | Decision |
|---|---|---|
| 1 | The brief asks for CTA buttons, but the wireframe puts them on 1.2 Onboarding | **1A:** build 1.1 as drawn, with no CTAs. Tagline: *"A Vertical short-drama app"* |
| 2 | Real Supabase session restore, or a local flag only | **2B:** route on the AsyncStorage flag only. Supabase plugs in later via `resolveLaunchRoute()` |
| 3 | Timing and native splash | Show for at least **1.2 s** (never more than 3 s). Hold the native splash via `expo-splash-screen` and cross-fade into the JS splash |
| 4 | Brand assets | Text placeholders in system fonts: an "OS" monogram tile |
| 5 | Repo | Scaffold the Expo app in this folder |
| 7 | Tests | `jest-expo` + `@testing-library/react-native` |
| — | Graphify Labs | Make the code readable by [graphify](https://github.com/Graphify-Labs/graphify), which parses code locally into a knowledge graph. Done with a `.graphifyignore`, explicit imports and no barrel files, and `// WHY:` / `// NOTE:` comments, which Graphify captures as nodes |

---

## Step 2 — File structure

| File | Purpose |
|---|---|
| `src/constants/splash.ts` | Copy, timing, animation and layout values for the splash |
| `src/constants/routes.ts` | Route paths |
| `src/constants/storage-keys.ts` | AsyncStorage key for the "first launch" flag |
| `src/constants/pending-features.ts` | Copy for the two placeholder destination screens |
| `src/types/launch.ts` | `LaunchRoute` and `OnboardingFlagReader` types |
| `src/lib/onboarding-flag.ts` (+ `.test.ts`) | Reads and writes the first-launch flag |
| `src/hooks/use-reduced-motion.ts` | Reduced-motion setting from iOS, Android or the browser |
| `src/hooks/use-color-scheme.web.ts` | Template file, rewritten to fix a lint error |
| `src/features/splash/resolve-launch-route.ts` (+ test) | Decides Onboarding vs. Home; Supabase plugs in here later |
| `src/features/splash/use-entrance-animation.ts` | Entrance animation (opacity and transform only) |
| `src/features/splash/use-launch-redirect.ts` | Shows the splash for at least 1.2s and at most 3s, then redirects |
| `src/features/splash/BrandMark.tsx` (+ test) | Text placeholder logo |
| `src/features/splash/SplashScreen.tsx` (+ test) | The screen itself |
| `src/components/PendingFeatureScreen.tsx` | Minimal screen used for `/onboarding` and `/home` until those features exist |
| `src/app/_layout.tsx`, `index.tsx`, `onboarding.tsx`, `home.tsx` | Router integration |
| `.graphifyignore` | Keeps generated and binary files out of Graphify's graph |
| `app.json`, `package.json`, `tsconfig.json`, `.gitignore`, `README.md` | Configuration and docs |

---

## Step 3 — Types and constants

**`src/constants/splash.ts`**

```ts
// src/constants/splash.ts
export const SPLASH_COPY = {
  appName: 'OnStar',
  tagline: 'A Vertical short-drama app',
  logoMonogram: 'OS',
} as const;

export const SPLASH_TIMING = {
  // WHY: long enough for the entrance animation to land, short enough to stay under the 3 s budget.
  minDisplayMs: 1200,
  // Hard ceiling: if launch-route resolution hangs, we route to the fallback instead of trapping the user.
  maxDisplayMs: 3000,
  entranceDurationMs: 600,
  nativeSplashFadeMs: 300,
} as const;

export const SPLASH_ANIMATION = {
  logoStartScale: 0.9,
  textStartOffsetY: 8,
  // Text starts fading in once the logo is 30% through its entrance — a stagger without a second timer.
  textFadeStartProgress: 0.3,
} as const;

export const SPLASH_LAYOUT = {
  logoSize: 96,
  logoRadius: 24,
  monogramFontSize: 36,
  appNameFontSize: 32,
  taglineFontSize: 16,
} as const;
```

**`src/constants/routes.ts`**

```ts
// src/constants/routes.ts
export const ROUTES = {
  splash: '/',
  onboarding: '/onboarding',
  home: '/home',
} as const;
```

**`src/constants/storage-keys.ts`**

```ts
// src/constants/storage-keys.ts
export const STORAGE_KEYS = {
  hasSeenOnboarding: 'onstar.hasSeenOnboarding',
} as const;

export const STORAGE_FLAG_TRUE = 'true';
```

**`src/constants/pending-features.ts`**

```ts
// src/constants/pending-features.ts
/** Copy for routes the splash can hand off to before their features are built. */
export const PENDING_FEATURE_COPY = {
  onboarding: {
    title: 'Onboarding',
    body: 'Wireframe 1.2 · built in Feature #2.',
  },
  home: {
    title: 'Home',
    body: 'Wireframe 2.1 · built in a later feature.',
  },
} as const;

export const PENDING_FEATURE_LAYOUT = {
  titleFontSize: 24,
  bodyFontSize: 14,
} as const;
```

**`src/types/launch.ts`**

```ts
// src/types/launch.ts
import type { ROUTES } from '@/constants/routes';

/** Every screen the splash is allowed to hand off to. */
export type LaunchRoute = typeof ROUTES.onboarding | typeof ROUTES.home;

export type OnboardingFlagReader = () => Promise<boolean>;
```

---

## Step 4 — Implementation (smallest pieces first)

**`src/lib/onboarding-flag.ts`**

```ts
// src/lib/onboarding-flag.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';

export async function readHasSeenOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding);
    return value === STORAGE_FLAG_TRUE;
  } catch {
    // WHY: unreadable storage is treated as a first launch — showing onboarding twice is harmless, skipping it is not.
    return false;
  }
}

/** Called by the Onboarding feature once the user leaves the slides. */
export async function markOnboardingSeen(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, STORAGE_FLAG_TRUE);
}
```

**`src/features/splash/resolve-launch-route.ts`**

```ts
// src/features/splash/resolve-launch-route.ts
import { ROUTES } from '@/constants/routes';
import { readHasSeenOnboarding } from '@/lib/onboarding-flag';
import type { LaunchRoute, OnboardingFlagReader } from '@/types/launch';

export const FALLBACK_LAUNCH_ROUTE: LaunchRoute = ROUTES.onboarding;

// NOTE: the Auth feature extends this with supabase.auth.getSession() (PRD runtime flow 1).
// The splash only depends on the returned route, so that change stays inside this file.
export async function resolveLaunchRoute(
  readFlag: OnboardingFlagReader = readHasSeenOnboarding,
): Promise<LaunchRoute> {
  try {
    const hasSeenOnboarding = await readFlag();
    return hasSeenOnboarding ? ROUTES.home : ROUTES.onboarding;
  } catch {
    return FALLBACK_LAUNCH_ROUTE;
  }
}
```

**`src/hooks/use-reduced-motion.ts`**

```ts
// src/hooks/use-reduced-motion.ts
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * `null` until the OS answers, so callers can hold the first frame instead of
 * starting an animation and then snapping it. On web this reads `prefers-reduced-motion`.
 */
export function useReducedMotion(): boolean | null {
  const [isReduced, setIsReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let isActive = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (isActive) setIsReduced(value);
      })
      .catch(() => {
        // WHY: if we can't tell, the static presentation is the safe choice.
        if (isActive) setIsReduced(true);
      });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced);

    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  return isReduced;
}
```

**`src/hooks/use-color-scheme.web.ts`**

```ts
// src/hooks/use-color-scheme.web.ts
import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribeToNothing = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Static rendering has no access to the user's scheme, so the server and the first
 * hydration pass both render 'light'; React then re-renders with the real value.
 */
export function useColorScheme() {
  const isHydrated = useSyncExternalStore(subscribeToNothing, getClientSnapshot, getServerSnapshot);
  const colorScheme = useRNColorScheme();

  return isHydrated ? colorScheme : 'light';
}
```

**`src/features/splash/use-entrance-animation.ts`**

```ts
// src/features/splash/use-entrance-animation.ts
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { SPLASH_TIMING } from '@/constants/splash';

// The native driver doesn't exist on web; there react-native-web animates via CSS-compatible style updates.
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * One 0→1 progress value drives every entrance style (opacity / transform only).
 * Stays at 0 until reduced-motion is known; jumps straight to 1 when motion is reduced.
 */
export function useEntranceAnimation(reducedMotion: boolean | null): Animated.Value {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion === null) return;

    if (reducedMotion) {
      progress.setValue(1);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: SPLASH_TIMING.entranceDurationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    animation.start();

    return () => animation.stop();
  }, [progress, reducedMotion]);

  return progress;
}
```

**`src/features/splash/use-launch-redirect.ts`**

```ts
// src/features/splash/use-launch-redirect.ts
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
```

**`src/features/splash/BrandMark.tsx`**

```tsx
// src/features/splash/BrandMark.tsx
import { StyleSheet, Text, View } from 'react-native';

import { SPLASH_COPY, SPLASH_LAYOUT } from '@/constants/splash';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Typographic placeholder logo. Decorative — the app name next to it carries the meaning. */
export function BrandMark() {
  const theme = useTheme();

  return (
    <View
      testID="brand-mark"
      aria-hidden
      style={[styles.tile, { backgroundColor: theme.text }]}>
      <Text style={[styles.monogram, { color: theme.background }]}>{SPLASH_COPY.logoMonogram}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: SPLASH_LAYOUT.logoSize,
    height: SPLASH_LAYOUT.logoSize,
    borderRadius: SPLASH_LAYOUT.logoRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.monogramFontSize,
    fontWeight: '800',
    letterSpacing: -1,
  },
});
```

**`src/features/splash/SplashScreen.tsx`**

```tsx
// src/features/splash/SplashScreen.tsx
import { Animated, StyleSheet, Text, View } from 'react-native';

import { SPLASH_ANIMATION, SPLASH_COPY, SPLASH_LAYOUT } from '@/constants/splash';
import { Fonts, Spacing } from '@/constants/theme';
import { BrandMark } from '@/features/splash/BrandMark';
import { useEntranceAnimation } from '@/features/splash/use-entrance-animation';
import { useLaunchRedirect } from '@/features/splash/use-launch-redirect';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** Wireframe 1.1 — shown while the launch route resolves, then hands off automatically. */
export function SplashScreen() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useEntranceAnimation(reducedMotion);
  useLaunchRedirect();

  const logoScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [SPLASH_ANIMATION.logoStartScale, 1],
  });
  const textOpacity = progress.interpolate({
    inputRange: [SPLASH_ANIMATION.textFadeStartProgress, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const textOffsetY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [SPLASH_ANIMATION.textStartOffsetY, 0],
  });

  return (
    <View testID="splash-screen" aria-busy style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={{ opacity: progress, transform: [{ scale: logoScale }] }}>
        <BrandMark />
      </Animated.View>

      <Animated.View
        testID="splash-text"
        style={[styles.textBlock, { opacity: textOpacity, transform: [{ translateY: textOffsetY }] }]}>
        <Text role="heading" aria-level={1} style={[styles.appName, { color: theme.text }]}>
          {SPLASH_COPY.appName}
        </Text>
        <Text style={[styles.tagline, { color: theme.textSecondary }]}>
          {SPLASH_COPY.tagline}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  textBlock: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  appName: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.appNameFontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  tagline: {
    fontFamily: Fonts.sans,
    fontSize: SPLASH_LAYOUT.taglineFontSize,
    textAlign: 'center',
  },
});
```

**`src/components/PendingFeatureScreen.tsx`**

```tsx
// src/components/PendingFeatureScreen.tsx
import { StyleSheet, Text, View } from 'react-native';

import { PENDING_FEATURE_LAYOUT } from '@/constants/pending-features';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PendingFeatureScreenProps = {
  title: string;
  body: string;
};

/** Minimal destination so splash routing is verifiable before the target feature exists. */
export function PendingFeatureScreen({ title, body }: PendingFeatureScreenProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
        {title}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: PENDING_FEATURE_LAYOUT.titleFontSize,
    fontWeight: '700',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: PENDING_FEATURE_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
});
```

---

## Step 5 — Router integration

**`src/app/_layout.tsx`**

```tsx
// src/app/_layout.tsx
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
```

**`src/app/index.tsx`**

```tsx
// src/app/index.tsx
import { SplashScreen } from '@/features/splash/SplashScreen';

// Expo Router requires a default export per route file; screens themselves stay named exports.
export default SplashScreen;
```

**`src/app/onboarding.tsx`**

```tsx
// src/app/onboarding.tsx
import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function OnboardingRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.onboarding} />;
}
```

**`src/app/home.tsx`**

```tsx
// src/app/home.tsx
import { PendingFeatureScreen } from '@/components/PendingFeatureScreen';
import { PENDING_FEATURE_COPY } from '@/constants/pending-features';

export default function HomeRoute() {
  return <PendingFeatureScreen {...PENDING_FEATURE_COPY.home} />;
}
```

### Configuration

**`app.json`**

```json
{
  "expo": {
    "name": "OnStar",
    "slug": "onstar",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "onstar",
    "userInterfaceStyle": "automatic",
    "ios": {
      "icon": "./assets/expo.icon"
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
    "web": {
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "backgroundColor": "#ffffff",
          "dark": {
            "backgroundColor": "#000000"
          }
        }
      ],
      "expo-font",
      "expo-image",
      "expo-status-bar",
      "expo-web-browser"
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    }
  }
}
```

**`package.json`**

```json
{
  "name": "onstar",
  "version": "1.0.0",
  "main": "expo-router/entry",
  "dependencies": {
    "@expo/ui": "~58.0.20",
    "@react-native-async-storage/async-storage": "2.2.0",
    "expo": "~58.0.14",
    "expo-constants": "~58.0.12",
    "expo-device": "~58.0.5",
    "expo-font": "~58.0.8",
    "expo-glass-effect": "~58.0.4",
    "expo-image": "~58.0.15",
    "expo-linking": "~58.0.13",
    "expo-router": "~58.0.23",
    "expo-splash-screen": "~58.0.10",
    "expo-status-bar": "~58.0.3",
    "expo-symbols": "~58.0.4",
    "expo-system-ui": "~58.0.6",
    "expo-web-browser": "~58.0.6",
    "react": "19.3.0",
    "react-dom": "19.3.0",
    "react-native": "0.88.0",
    "react-native-gesture-handler": "~3.3.0",
    "react-native-reanimated": "4.7.1",
    "react-native-safe-area-context": "~5.10.1",
    "react-native-screens": "~4.30.0",
    "react-native-web": "~0.21.4",
    "react-native-worklets": "0.13.0"
  },
  "devDependencies": {
    "@testing-library/react-native": "^14.1.0",
    "@types/jest": "30.0.0",
    "@types/react": "~19.3.0",
    "eslint": "^9.0.0",
    "eslint-config-expo": "~58.0.4",
    "jest": "~30.5.2",
    "jest-expo": "~58.0.11",
    "typescript": "~6.0.3"
  },
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "web": "expo start --web",
    "lint": "expo lint",
    "test": "jest",
    "test:watch": "jest --watchAll",
    "typecheck": "tsc --noEmit"
  },
  "private": true,
  "jest": {
    "preset": "jest-expo",
    "moduleNameMapper": {
      "^@react-native-async-storage/async-storage$": "@react-native-async-storage/async-storage/jest/async-storage-mock"
    },
    "testTimeout": 20000
  }
}
```

**`tsconfig.json`**

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@/*": [
        "./src/*"
      ],
      "@/assets/*": [
        "./assets/*"
      ]
    },
    "types": [
      "jest"
    ]
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

**`.graphifyignore`**

```gitignore
# .graphifyignore
# Generated, vendored or binary content — keep the graph to source code.
node_modules/
.expo/
dist/
web-build/
coverage/
ios/
android/
assets/
.claude/
package-lock.json
```

---

## Step 6 — Tests

**`src/lib/onboarding-flag.test.ts`**

```ts
// src/lib/onboarding-flag.test.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';
import { markOnboardingSeen, readHasSeenOnboarding } from '@/lib/onboarding-flag';

describe('onboarding flag', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
  });

  it('is false on a fresh install', async () => {
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });

  it('is true after markOnboardingSeen', async () => {
    await markOnboardingSeen();
    await expect(AsyncStorage.getItem(STORAGE_KEYS.hasSeenOnboarding)).resolves.toBe(STORAGE_FLAG_TRUE);
    await expect(readHasSeenOnboarding()).resolves.toBe(true);
  });

  it('treats an unexpected stored value as not seen', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, 'yes');
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });

  it('falls back to not seen when storage throws', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage unavailable'));
    await expect(readHasSeenOnboarding()).resolves.toBe(false);
  });
});
```

**`src/features/splash/resolve-launch-route.test.ts`**

```ts
// src/features/splash/resolve-launch-route.test.ts
import { ROUTES } from '@/constants/routes';
import { FALLBACK_LAUNCH_ROUTE, resolveLaunchRoute } from '@/features/splash/resolve-launch-route';

describe('resolveLaunchRoute', () => {
  it('sends a first launch to onboarding', async () => {
    await expect(resolveLaunchRoute(async () => false)).resolves.toBe(ROUTES.onboarding);
  });

  it('sends a returning user to home', async () => {
    await expect(resolveLaunchRoute(async () => true)).resolves.toBe(ROUTES.home);
  });

  it('uses the fallback route when the reader rejects', async () => {
    await expect(
      resolveLaunchRoute(() => Promise.reject(new Error('boom'))),
    ).resolves.toBe(FALLBACK_LAUNCH_ROUTE);
  });
});
```

**`src/features/splash/BrandMark.test.tsx`**

```tsx
// src/features/splash/BrandMark.test.tsx
import { render, screen } from '@testing-library/react-native';

import { SPLASH_COPY } from '@/constants/splash';
import { BrandMark } from '@/features/splash/BrandMark';

describe('BrandMark', () => {
  it('renders the monogram', async () => {
    await render(<BrandMark />);
    expect(screen.getByText(SPLASH_COPY.logoMonogram, { includeHiddenElements: true })).toBeTruthy();
  });

  it('is hidden from assistive tech (decorative)', async () => {
    await render(<BrandMark />);
    expect(screen.queryByText(SPLASH_COPY.logoMonogram)).toBeNull();
    expect(screen.getByTestId('brand-mark', { includeHiddenElements: true })).toBeTruthy();
  });
});
```

**`src/features/splash/SplashScreen.test.tsx`**

```tsx
// src/features/splash/SplashScreen.test.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ROUTES } from '@/constants/routes';
import { SPLASH_COPY, SPLASH_TIMING } from '@/constants/splash';
import { STORAGE_FLAG_TRUE, STORAGE_KEYS } from '@/constants/storage-keys';
import { SplashScreen } from '@/features/splash/SplashScreen';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

describe('SplashScreen', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.restoreAllMocks();
    mockReplace.mockClear();
    await AsyncStorage.clear();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders the app name as a heading and the tagline', async () => {
    await render(<SplashScreen />);
    expect(screen.getByRole('heading', { name: SPLASH_COPY.appName })).toBeTruthy();
    expect(screen.getByText(SPLASH_COPY.tagline)).toBeTruthy();
  });

  it('marks itself busy for assistive tech while loading', async () => {
    await render(<SplashScreen />);
    expect(screen.getByTestId('splash-screen').props['aria-busy']).toBe(true);
  });

  it('holds for the minimum display time, then routes a first launch to onboarding', async () => {
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.minDisplayMs - 1);
    expect(mockReplace).not.toHaveBeenCalled();

    await advance(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.onboarding);
  });

  it('routes a returning user to home', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.hasSeenOnboarding, STORAGE_FLAG_TRUE);
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.minDisplayMs);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.home);
  });

  it('routes to the fallback at the max display time if storage hangs', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockImplementation(() => new Promise<string | null>(() => {}));
    await render(<SplashScreen />);

    await advance(SPLASH_TIMING.maxDisplayMs - 1);
    expect(mockReplace).not.toHaveBeenCalled();

    await advance(1);
    expect(mockReplace).toHaveBeenCalledWith(ROUTES.onboarding);
  });

  it('does not navigate after unmount', async () => {
    const { unmount } = await render(<SplashScreen />);
    await unmount();

    await advance(SPLASH_TIMING.maxDisplayMs);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows content fully visible immediately when reduced motion is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<SplashScreen />);
    await advance(0);

    expect(screen.getByTestId('splash-text')).toHaveStyle({ opacity: 1 });
  });
});
```

---

## Step 7 — Usage

From the project folder:

```bash
npm install
npm test           # 16 tests
npm run typecheck
npm run lint
npm start          # Expo Go: scan the QR code
npm run web        # http://localhost:8081
```

What to check manually:
- **First launch:** the logo fades and scales in, the name and tagline follow, and after about 1.2 s you land on the Onboarding placeholder. The back button must not return to the splash.
- **Returning user:** web only for now, since no feature writes the flag on a phone yet. In browser devtools, run `localStorage.setItem('onstar.hasSeenOnboarding','true')` and reload; you should land on Home.
- **Reduced motion:** turn it on (iOS Settings → Accessibility → Motion; Android → Remove animations; or devtools rendering emulation) and confirm the splash appears with no animation.
- **Dark mode:** toggle the system theme and confirm the colours flip.

---

## Verification performed

| Check | Result |
|---|---|
| Component renders on first mount | ✅ Tests and browser |
| Interactive states | N/A: no interactive elements per 1A, so no focus trap is needed |
| Reduced motion | ✅ Test; skips straight to the final frame |
| Dark / light mode | ✅ Browser screenshots, both modes |
| 375 px / 1440 px | ✅ Centred, no horizontal scroll at 1440 px |
| Hydration (static web render) | ✅ The colour scheme uses a server snapshot; storage is read only in effects; the initial opacity is the same on server and client |
| Accessibility | ✅ "OnStar" is the `h1`, the logo is `aria-hidden`, the screen is `aria-busy` while loading |
| Navigation | ✅ `router.replace` (history length 2); 3 s cap if storage hangs; no navigation after unmount |
| Lint / typecheck / tests | ✅ 0 / 0 / 16 passed (also from a cleared Jest cache) |
| Static web export | ✅ `/`, `/onboarding`, `/home` |

---

## Summary

### ✅ What was built
- **App:** Expo SDK 58 app scaffolded in this folder, with the template demo screens removed.
- **Splash 1.1, as drawn in the wireframe:**
  - Placeholder logo, "OnStar" and the tagline, entering with an opacity and transform animation. The animation is skipped when reduced motion is on.
  - It always stays up for at least 1.2s and never longer than 3s, then replaces itself with `/onboarding` or `/home` based on the AsyncStorage flag.
  - The native splash holds until the app is drawn, then fades into the JS splash.
- **Placeholder destinations** for `/onboarding` and `/home`, so routing can be checked end to end.
- **Graphify:** `.graphifyignore` added, explicit imports with no barrel files, and `// WHY:` / `// NOTE:` comments.

### ⚠️ Assumptions and deviations
- **Default exports:** Expo Router requires them in `src/app/*`. Those four files are the only exception to "named exports only", and each just re-exports a named component.
- **Supabase not wired** (decision 2B). `resolveLaunchRoute()` is the single place `getSession()` gets added later.
- **Web output changed from `server` to `static`.** That matches the PRD's Cloudflare Pages deployment.
- **Template file rewritten:** `use-color-scheme.web.ts` failed the template's own lint rule (`set-state-in-effect`), so it now uses `useSyncExternalStore` and stays hydration-safe.
- **Template CSS import moved:** the `global.css` import moved from `theme.ts` to `_layout.tsx`, because importing CSS in a constants file broke Jest and `tsc`.
- **Jest timeout:** `testTimeout` is raised to 20 s because the first run on a cold cache spends several seconds transforming React Native.
- **Template dependencies left alone:** `expo-device`, `@expo/ui`, `expo-symbols` and `expo-glass-effect` are unused now, but weren't removed so the scaffold stays unchanged.
- **Unexplained warning:** during the web check the console showed a `useNativeDriver` warning. The splash sets `useNativeDriver: false` on web, so the Stack's fade transition is the likely source, but this wasn't confirmed.
- **Environment:** Node 24.20 LTS was installed with winget. The folder is **not a git repo yet**.

### 🔲 Follow-up tasks
- Feature #2, Onboarding: call `markOnboardingSeen()` when the user leaves the slides.
- Auth feature: add `getSession()` and the anonymous sign-in for returning guests inside `resolveLaunchRoute()`.
- Run on a physical iOS and Android device. Expo Go doesn't fully reproduce the native splash, so check the fade in a release build.
- Replace the "OS" text logo and the native splash with real brand assets when they exist.
- Optionally remove the unused template dependencies.
- Push to GitHub: `git init`, commit, add the remote, push.
