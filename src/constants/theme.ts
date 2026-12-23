/**
 * OnStar design tokens — single source for colour, gradient, spacing, radius, type and motion.
 * Brand package: `brand/` (context, identity, guidelines). Dark only. Screens use `useTheme()` /
 * `Colors`, never hex literals. Palette locked 2026-12-14 from logo + brand skills.
 */

import { Platform } from 'react-native';

/** Near-black layers + brand blues/cream. Names in brand/brand.yaml (Charcoal, Harbor, Glacier…). */
export const Colors = {
  dark: {
    // Legacy keys (kept so existing screens keep working): background layers and text.
    text: '#F2EFE7', // Paper
    background: '#16181A', // Charcoal
    /** Raised charcoal — not navy (page chrome stays grey, not blue). */
    backgroundElement: '#1A1C1E',
    backgroundSelected: '#222528',
    textSecondary: '#C8DFDB', // Seafoam

    // Extra layers and text.
    surfaceRaised: '#2A2E32',
    textTertiary: '#5B6B7A', // slate
    textDisabled: '#5B6B7A',
    border: '#2A2E32',
    borderStrong: '#3368A0', // Harbor
    /** Boundary of text fields: needs ≥ 3 : 1 on the surface layer (WCAG 1.4.11). */
    inputBorder: '#66A3BF', // Glacier
    overlay: 'rgba(22, 24, 26, 0.72)',
    scrim: 'rgba(22, 24, 26, 0.55)',
    /** Over Home while a desktop overlay panel (For You, Search, My List, Profile) is open. */
    overlayScrim: 'rgba(0, 0, 0, 0.66)',
    pressedOverlay: 'rgba(242, 239, 231, 0.08)',

    // Brand accent — Harbor / Glacier from the logo blues.
    accent: '#3368A0', // Harbor
    accentPressed: '#1E4370',
    /** Accent for text and icons on dark layers (Harbor is too dim for small text). */
    accentText: '#66A3BF', // Glacier
    /** Wordmark "OnStar TV": one colour per logo band (cream bar, royal-blue wedge, sky-blue band). */
    wordmarkOn: '#F2EFE7', // Paper, the logo's cream bar
    wordmarkStar: '#3A7FD0', // the logo's royal blue, lifted to ~4.4:1 on Charcoal (raw #1158A2 is 2.5:1)
    wordmarkTv: '#6CB2D0', // the logo's sky-blue band
    accentSoft: 'rgba(51, 104, 160, 0.16)',
    onAccent: '#F2EFE7', // Paper

    // Teal support (extended family — not primary CTAs).
    teal: '#4A9E9F',
    tealSoft: '#93C7C3',
    /** Search field fill — Seafoam wash so the box reads on charcoal without a Harbor border flash. */
    searchField: 'rgba(200, 223, 219, 0.14)',

    // Status — semantic tag mids.
    success: '#4EA682', // sage mid
    warning: '#C7A557', // honey mid
    danger: '#C76257', // coral mid
    /** Fill behind light text for destructive buttons and the bell badge. */
    dangerFill: '#6B342E', // coral dark
    /** Heart when liked — rose mid. */
    like: '#C75785',
    dangerSoft: 'rgba(199, 98, 87, 0.14)',
    onLight: '#16181A',

    // Fixed light-on-dark pairs for video overlays (player, For You).
    onVideo: '#FFFFFF',
    onVideoMuted: 'rgba(242, 239, 231, 0.78)',
    videoControlBg: 'rgba(22, 24, 26, 0.55)',
    videoTrack: 'rgba(242, 239, 231, 0.3)',
    videoBorder: 'rgba(242, 239, 231, 0.7)',
    toast: 'rgba(22, 24, 26, 0.94)',
    textShadow: 'rgba(0, 0, 0, 0.6)',
    transparent: 'transparent',
  },
} as const;

/** Genre / status tag triads — dark bg, mid icon, light text. See brand/identity.md. */
export const TagColors = {
  coral: { dark: '#6B342E', mid: '#C76257', light: '#EACFCC' },
  terracotta: { dark: '#6B462E', mid: '#C78457', light: '#EAD8CC' },
  honey: { dark: '#6B592E', mid: '#C7A557', light: '#EAE1CC' },
  sage: { dark: '#2C5E49', mid: '#4EA682', light: '#CDE5DB' },
  lavender: { dark: '#43346F', mid: '#846EC4', light: '#D8D1EA' },
  rose: { dark: '#6B2E47', mid: '#C75785', light: '#EACCD9' },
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
  /** Page background — Charcoal only (no blue wash on phone or web). */
  screen: { colors: ['#16181A', '#16181A'] },
  /** Soft charcoal depth (footer / closing brand). No Harbor blue. */
  footer: { colors: ['#16181A', '#1C1E20', '#16181A'], locations: [0, 0.55, 1] },
  /** Desktop hero: dark from the left edge so the title and synopsis read over any artwork. */
  heroSideScrim: {
    colors: ['rgba(22, 24, 26, 0.92)', 'rgba(22, 24, 26, 0.55)', 'rgba(22, 24, 26, 0)'],
    locations: [0, 0.38, 0.7],
  },
  /** Bottom scrim over hero artwork, fades into the page background. */
  bannerScrim: {
    colors: ['rgba(22, 24, 26, 0)', 'rgba(22, 24, 26, 0.72)', '#16181A'],
    locations: [0, 0.6, 1],
  },
  /** Soft dark foot under the rank number on a thumbnail. */
  rankScrim: { colors: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.62)'], locations: [0, 1] },
  /** VIP: icon, plan cards, badges. Honey gold only — never Harbor blue. */
  vip: { colors: ['#EAE1CC', '#D9A76A', '#6B592E'], locations: [0, 0.5, 1] },
  /** Genre-tile hover sweep: soft band of Paper. */
  sheen: { colors: ['rgba(242, 239, 231, 0)', 'rgba(242, 239, 231, 0.22)', 'rgba(242, 239, 231, 0)'] },
  /** Primary button and active states — Harbor. */
  accent: { colors: ['#3368A0', '#1E4370'] },
  /** Closing brand block — charcoal depth only. */
  wordmark: { colors: ['#16181A', '#1C1E20', '#16181A'], locations: [0, 0.55, 1] },
  /** Poster placeholders and onboarding art. */
  poster: [
    { colors: ['#3368A0', '#0A1A2F'] },
    { colors: ['#C75785', '#6B2E47'] },
    { colors: ['#4A9E9F', '#0A1A2F'] },
    { colors: ['#D9A76A', '#6B592E'] },
    { colors: ['#4EA682', '#2C5E49'] },
    { colors: ['#1E4370', '#16181A'] },
  ],
  /** Genre tiles and taste-picker choices — brand blues + semantic family mids. */
  genre: [
    { colors: ['#3368A0', '#12294A'] },
    { colors: ['#C75785', '#6B2E47'] },
    { colors: ['#4A9E9F', '#12294A'] },
    { colors: ['#C7A557', '#6B592E'] },
    { colors: ['#4EA682', '#2C5E49'] },
    { colors: ['#846EC4', '#43346F'] },
    { colors: ['#C78457', '#6B462E'] },
    { colors: ['#66A3BF', '#1E4370'] },
  ],
} as const satisfies Record<string, Gradient | readonly Gradient[]>;

/** Hover bloom of Home's fixed rails. */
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
    sans: 'var(--font-ui)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * Bundled families (SIL OFL): Noto Serif Display for display, Quicksand for UI.
 * One family name per weight (Android). Names match `@expo-google-fonts` exports in `src/lib/fonts.ts`.
 */
export const FontFamily = {
  displayBold: 'NotoSerifDisplay_700Bold',
  displayExtraBold: 'NotoSerifDisplay_800ExtraBold',
  textRegular: 'Quicksand_400Regular',
  textMedium: 'Quicksand_500Medium',
  textSemiBold: 'Quicksand_600SemiBold',
  textBold: 'Quicksand_700Bold',
  serifRegular: 'NotoSerif_400Regular',
  serifSemiBold: 'NotoSerif_600SemiBold',
  marketingItalic: 'Castoro_400Regular_Italic',
  marketingBold: 'Castoro_700Bold',
} as const;

/**
 * Type scale — Quicksand only for product UI (nav, headings, body, buttons).
 * Noto Serif / Castoro stay available for legal / marketing essays outside the app shell.
 */
export const Type = {
  display: { fontFamily: FontFamily.textBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.4 },
  title1: { fontFamily: FontFamily.textBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.2 },
  title2: { fontFamily: FontFamily.textBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.1 },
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
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  /** Floating glass chrome (tab bar capsule, search field). */
  glass: 32,
  /** Soft poster / thumbnail corners. */
  poster: 22,
  pill: 999,
} as const;

/**
 * Liquid-glass chrome tokens (Apple HIG materials on the functional layer only).
 * Surfaces use `GlassSurface`; content cards stay opaque. No borders — depth from fill/blur only.
 */
export const Glass = {
  /** BlurView intensity (iOS / web). */
  blur: 72,
  blurSoft: 48,
  /** Frosted fill when blur is unavailable (Android fallback / reduce transparency). */
  fill: 'rgba(22, 24, 26, 0.72)',
  fillStrong: 'rgba(26, 28, 30, 0.88)',
  /** Soft top highlight on floating chrome (never a stroked border). */
  highlight: 'rgba(242, 239, 231, 0.08)',
  /** Circular glass discs behind For You / player actions. */
  disc: 'rgba(22, 24, 26, 0.55)',
} as const;

/** Motion durations in ms. Components pass 0 when reduced motion is on. */
export const Motion = {
  instant: 90,
  fast: 160,
  base: 240,
  slow: 380,
  /** Mouse-hover lifts, rings and reveals (desktop web). */
  hover: 320,
  /** Hero and onboarding auto-advance interval. */
  carouselInterval: 5000,
} as const;

/**
 * Reanimated spring presets (Apple WWDC fluid interfaces → damping ratio + response).
 * Prefer these over ad-hoc springs so panels, sheets, and press feedback feel one family.
 */
export const Springs = {
  /** Critically damped UI settle (menus, overlays). */
  ui: { damping: 28, stiffness: 280, mass: 1 },
  /** Slightly snappier press / chip. */
  snappy: { damping: 24, stiffness: 380, mass: 0.9 },
  /** Momentum release (flick / drawer) — mild bounce. */
  momentum: { damping: 18, stiffness: 220, mass: 1 },
} as const;

/** Sizes shared by several components. Touch targets: 44pt on iOS, 48dp on Android. */
export const Layout = {
  minTouchTarget: Platform.OS === 'android' ? 48 : 44,
  /** Width ÷ height — slightly shorter than classic 2:3 for a film / book-cover feel. */
  posterAspectRatio: 3 / 4,
  /** Window widths (dp/px). Phone layout below `tablet`; desktop layout from `tablet` up. */
  breakpoints: { tablet: 768, desktop: 1024 },
  /** Poster rails show about this many cards on a phone, so the next one peeks in. */
  phoneRailCards: 3.3,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
