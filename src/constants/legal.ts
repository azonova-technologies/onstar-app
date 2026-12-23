import type { LegalPageContent } from '@/types/legal';

/** Static legal pages linked from Sign in. Final text comes from legal before launch. */
export const LEGAL_PAGES = {
  terms: {
    title: 'Terms of Service',
    paragraphs: [
      'These Terms govern your use of OnStar TV.',
      'The full Terms of Service will be published on this page before OnStar TV launches.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'This Privacy Policy explains what OnStar TV collects and how it is used.',
      'The full Privacy Policy will be published on this page before OnStar TV launches.',
    ],
  },
} as const satisfies Record<string, LegalPageContent>;

export const LEGAL_LAYOUT = {
  maxContentWidth: 640,
  titleFontSize: 28,
  bodyFontSize: 16,
  bodyLineHeight: 24,
} as const;
