import { Layout } from '@/constants/theme';

import type { OnboardingSlideContent } from '@/types/onboarding';

/** Wireframe 1.2 — short episodes · free first episodes · coins & VIP. */
export const ONBOARDING_SLIDES: readonly OnboardingSlideContent[] = [
  {
    id: 'short-episodes',
    headline: 'Full dramas, two minutes an episode',
    supportingLine: 'Every episode is 1–3 minutes. Finish a whole story on your commute.',
  },
  {
    id: 'free-episodes',
    headline: 'Start any series free and see if you’re hooked.',
    supportingLine: 'The first episodes of every series cost nothing.',
  },
  {
    id: 'coins-vip',
    headline: 'Use coins to keep watching, VIP is coming soon.',
    supportingLine: 'Unlock the next episode in a tap, right when the story grips you.',
  },
];

export const ONBOARDING_COPY = {
  skip: 'Skip',
  getStarted: 'Get started',
  haveAccount: 'I already have an account',
  goToSlideLabel: (slideNumber: number, total: number) => `Go to slide ${slideNumber} of ${total}`,
} as const;

export const ONBOARDING_LAYOUT = {
  // Content column width on tablets / desktop web; phones use the full window width.
  maxContentWidth: 480,
  artRadius: 16,
  // Art slot width ÷ height above which the poster is centred with faded sides (Home-banner style)
  // instead of anchored at the top. Phones (≈0.75) stay portrait; desktop web (≈1.3–2) is wide.
  maxPortraitAspectRatio: 1,
  // How far (% of the slot width) each side fades from the page background into the poster.
  wideSideFade: 18,
  headlineFontSize: 26,
  supportingFontSize: 15,
  dotSize: 6,
  activeDotWidth: 20,
  // Full platform touch target (44pt iOS / 48dp Android) around the otherwise tiny dots.
  dotHitSize: Layout.minTouchTarget,
  buttonMinHeight: 52,
  buttonRadius: 10,
  buttonBorderWidth: 1.5,
  buttonFontSize: 16,
  skipMinSize: Layout.minTouchTarget,
} as const;

export const ONBOARDING_INTERACTION = {
  pressedOpacity: 0.7,
  hoveredOpacity: 0.85,
  disabledOpacity: 0.5,
  scrollEventThrottleMs: 16,
} as const;
