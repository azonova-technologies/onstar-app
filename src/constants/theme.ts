/**
 * OnStar design tokens: the single source for colour, gradient, spacing, radius, type and motion.
 * The app is dark only. Screens read colours through `useTheme()` / `Colors`, never as literals.
 * Accent: logo blue (retuned from violet, 2026-12-07). Contrast ratios are in DESIGN.md.
 */

import { Platform } from 'react-native';

/** Near-black layers, darkest to lightest, plus text and the one brand accent. */
export const Colors = {
  dark: {
    // Legacy keys (kept so existing screens keep working): background layers and text.
    text: '#F5F5FA',
    background: '#0A0A10',
    backgroundElement: '#13131C',
    backgroundSelected: '#1D1D29',
    textSecondary: '#A9A9BC',

    // Extra layers and text.
    surfaceRaised: '#262634',
    textTertiary: '#9494AB',
    textDisabled: '#5E5E73',
    border: '#2B2B3A',
    borderStrong: '#3D3D52',
    /** Boundary of text fields: 3.6 : 1 on the surface layer (WCAG 1.4.11 needs 3 : 1). */
    inputBorder: '#6B6B85',
    overlay: 'rgba(5, 5, 9, 0.72)',
    scrim: 'rgba(5, 5, 9, 0.55)',
    /** Over Home while a desktop overlay panel (For You, Search, My List, Profile) is open. */
    overlayScrim: 'rgba(0, 0, 0, 0.66)',
    pressedOverlay: 'rgba(255, 255, 255, 0.08)',

    // Brand accent (blue, from the OnStar logo).
    accent: '#1F6FEB',
    accentPressed: '#1A5FD0',
    /** Accent for text and icons on the dark layers (the base accent is too dim for small text). */
    accentText: '#6CB0FF',
    accentSoft: 'rgba(31, 111, 235, 0.16)',
    onAccent: '#FFFFFF',

    // Status.
    success: '#3DDC97',
    warning: '#F5B83D',
    danger: '#FF7A8A',
    /** Fill behind white text for destructive buttons and the bell badge (white on it is 5.9 : 1). */
    dangerFill: '#C62A2F',
    /** Heart when liked. Pink, deliberately not the red-on-black look. */
    like: '#FF5C8A',
    dangerSoft: 'rgba(255, 122, 138, 0.14)',
    onLight: '#0A0A10',

    // Fixed light-on-dark pairs for video overlays (player, For You), which sit on moving imagery.
    onVideo: '#FFFFFF',
    onVideoMuted: 'rgba(255, 255, 255, 0.78)',
    videoControlBg: 'rgba(10, 10, 16, 0.55)',
    videoTrack: 'rgba(255, 255, 255, 0.3)',
    videoBorder: 'rgba(255, 255, 255, 0.7)',
    toast: 'rgba(19, 19, 28, 0.94)',
    textShadow: 'rgba(0, 0, 0, 0.6)',
    transparent: 'transparent',
  },
} as const;

export type ThemeColor = keyof typeof Colors.dark;

type GradientStops = readonly [string, string, ...string[]];
export type Gradient = { colors: GradientStops; locations?: readonly [number, number, ...number[]] };

/** Scrim stops over video and artwork, top to bottom, so light text stays readable on bright frames. */
export const Scrims = {
  videoBottom: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.6)', 'rgba(0,0,0,0.78)'],
  videoTop: ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'],
  heroPhone: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.8)'],
} as const;

/** Gradients. Directions are set by the component that draws them. */
export const Gradients = {
  /** Page background: near-black with a faint blue bloom. */
  screen: { colors: ['#0A0A10', '#0B1424'] },
  /** Desktop page bloom: the accent blue fading out from the top-right corner, over `screen`. */
  screenBloom: { colors: ['rgba(31, 111, 235, 0.2)', 'rgba(31, 111, 235, 0)'], locations: [0, 0.6] },
  /** Desktop hero: dark from the left edge so the title and synopsis read over any artwork. */
  heroSideScrim: {
    colors: ['rgba(10, 10, 16, 0.92)', 'rgba(10, 10, 16, 0.55)', 'rgba(10, 10, 16, 0)'],
    locations: [0, 0.38, 0.7],
  },
  /** Bottom scrim over hero artwork, fades into the page background. */
  bannerScrim: {
    colors: ['rgba(10, 10, 16, 0)', 'rgba(10, 10, 16, 0.72)', '#0A0A10'],
    locations: [0, 0.6, 1],
  },
  /** Soft dark foot under the rank number on a thumbnail, so it reads on snow, cloud and sunset. */
  rankScrim: { colors: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.62)'], locations: [0, 1] },
  /** VIP: icon, plan cards, badges. Gold, so it never reads as the brand accent. */
  vip: { colors: ['#FFE7A3', '#F5B83D', '#B9791A'], locations: [0, 0.5, 1] },
  /** Over the Continue-watching preview: dark under the text on the left, easing off to the right so the video shows. */
  /** Genre-tile hover sweep: a soft band of the tiles' white label colour. */
  sheen: { colors: ['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0)'] },
  /** Primary button and active states. */
  accent: { colors: ['#1F6FEB', '#1A5FD0'] },
  /** Closing "OnStar" wordmark block on Home. */
  wordmark: { colors: ['#0A0A10', '#0F2347', '#1F5BC4'], locations: [0, 0.55, 1] },
  /** Poster placeholders and onboarding art. Each pair is used as a diagonal gradient. */
  poster: [
    { colors: ['#1F5BC4', '#13131C'] },
    { colors: ['#B33F8C', '#1A0F24'] },
    { colors: ['#1F6F8B', '#0E1A24'] },
    { colors: ['#B9791A', '#1D1508'] },
    { colors: ['#2E8B6A', '#0C1D17'] },
    { colors: ['#2B4FA8', '#0B1020'] },
  ],
  /** Genre tiles and taste-picker choices, assigned by a stable hash of the genre id. */
  genre: [
    { colors: ['#1F6FEB', '#12356E'] },
    { colors: ['#C23A82', '#6E1D4A'] },
    { colors: ['#1B7F9E', '#124A5E'] },
    { colors: ['#A8660B', '#5A3507'] },
    { colors: ['#177A53', '#12513B'] },
    { colors: ['#4A5FD6', '#1E2A7A'] },
    { colors: ['#B84F1F', '#7A2F12'] },
    { colors: ['#3F6FD8', '#1D3E86'] },
  ],
} as const satisfies Record<string, Gradient | readonly Gradient[]>;

/** Hover bloom of Home's fixed rails, from colours they already wear: Trending the amber of its HOT badges, New releases the blue of NEW. */
export const RailTints = { trending: Gradients.genre[3], newReleases: Gradients.accent } as const;

export const Fonts = Platform.select({
  ios: {
    /** System font: used by screens that have not moved to the type scale yet. */
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * Bundled families (SIL OFL): Plus Jakarta Sans for display, Inter for text. One family name per
 * weight, because React Native does not pick weights inside a custom family on Android.
 * Names match the `@expo-google-fonts` exports loaded in `src/lib/fonts.ts`.
 */
export const FontFamily = {
  displayBold: 'PlusJakartaSans_700Bold',
  displayExtraBold: 'PlusJakartaSans_800ExtraBold',
  textRegular: 'Inter_400Regular',
  textMedium: 'Inter_500Medium',
  textSemiBold: 'Inter_600SemiBold',
  textBold: 'Inter_700Bold',
} as const;

/** Type scale. Sizes are in dp/pt; line heights are absolute. Use with `<Text style={Type.body}>`. */
export const Type = {
  display: { fontFamily: FontFamily.displayExtraBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  title1: { fontFamily: FontFamily.displayBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  title2: { fontFamily: FontFamily.displayBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  title3: { fontFamily: FontFamily.textSemiBold, fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  body: { fontFamily: FontFamily.textRegular, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontFamily: FontFamily.textSemiBold, fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  caption: { fontFamily: FontFamily.textMedium, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  micro: { fontFamily: FontFamily.textSemiBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.3 },
  button: { fontFamily: FontFamily.textSemiBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.1 },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Motion durations in ms. Components pass 0 when reduced motion is on. */
export const Motion = {
  instant: 90,
  fast: 160,
  base: 240,
  slow: 380,
  /** Mouse-hover lifts, rings and reveals (desktop web). */
  hover: 200,
  /** Hero and onboarding auto-advance interval. */
  carouselInterval: 5000,
} as const;

/** Sizes shared by several components. Touch targets: 44pt on iOS, 48dp on Android. */
export const Layout = {
  minTouchTarget: Platform.OS === 'android' ? 48 : 44,
  posterAspectRatio: 2 / 3,
  /** Window widths (dp/px). Phone layout below `tablet`; desktop layout from `tablet` up. */
  breakpoints: { tablet: 768, desktop: 1024 },
  /** Poster rails show about this many cards on a phone, so the next one peeks in. */
  phoneRailCards: 3.3,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
