import { SPLASH_DURATION_MS } from '@/constants/config';

export const SPLASH_COPY = {
  appName: 'OnStar TV',
  tagline: 'Short dramas. Big feelings.',
  logoLabel: 'OnStar TV logo',
} as const;

export const SPLASH_TIMING = {
  // The animation is the minimum display time; the app opens when it AND the session restore are done.
  minDisplayMs: SPLASH_DURATION_MS,
  // Hard ceiling: if launch-route resolution hangs, we route to the fallback instead of trapping the user.
  maxDisplayMs: 3000,
  /** Reduced motion: a plain fade, nothing moves. */
  reducedFadeMs: 240,
  nativeSplashFadeMs: 200,
} as const;

/** Segments of the 0 to 1 timeline: [start, end]. Mark, star glow, light sweep, wordmark. */
export const SPLASH_STEPS = {
  mark: [0, 0.32],
  star: [0.3, 0.56],
  sweep: [0.5, 0.78],
  text: [0.68, 1],
} as const;

export const SPLASH_ANIMATION = {
  markStartScale: 0.85,
  textStartOffsetY: 8,
  sweepAngleDeg: 20,
  sweepWidthRatio: 0.22,
} as const;

/** Where the star sits in `assets/brand/onstar-mark.png`, as fractions of the image (from scripts/make-icons.mjs). */
export const SPLASH_STAR = { x: 0.4839, y: 0.5386, r: 0.12 } as const;

export const SPLASH_LAYOUT = {
  markMaxSize: 240,
  markWidthRatio: 0.55,
  appNameFontSize: 32,
  taglineFontSize: 16,
} as const;
