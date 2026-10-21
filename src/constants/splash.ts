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
