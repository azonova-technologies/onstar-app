import { Layout } from '@/constants/theme';

import type { GenreId, LanguageId, TasteOption } from '@/types/taste-picker';

/** Wireframe 1.5 order. Home's genre pills (2.1) and Search's "Browse genres" (2.3) reuse this list. */
export const GENRES: readonly TasteOption<GenreId>[] = [
  { id: 'romance', label: 'Romance' },
  { id: 'revenge', label: 'Revenge' },
  { id: 'family', label: 'Family' },
  { id: 'thriller', label: 'Thriller' },
  { id: 'fantasy', label: 'Fantasy' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'crime', label: 'Crime' },
  { id: 'historical', label: 'Historical' },
];

export const LANGUAGES: readonly TasteOption<LanguageId>[] = [
  { id: 'hindi', label: 'Hindi' },
  { id: 'english', label: 'English' },
  { id: 'tamil', label: 'Tamil' },
  { id: 'telugu', label: 'Telugu' },
  { id: 'kannada', label: 'Kannada' },
  { id: 'bengali', label: 'Bengali' },
  { id: 'malayalam', label: 'Malayalam' },
  { id: 'marathi', label: 'Marathi' },
];

/** The wireframe shows Hindi and English already selected. */
export const DEFAULT_LANGUAGE_IDS: readonly LanguageId[] = ['hindi', 'english'];

export const MIN_GENRE_SELECTION = 3;

/** How long the save-failure message stays on screen before we continue to Home anyway. */
export const SAVE_ERROR_REDIRECT_DELAY_MS = 2500;

export const TASTE_PICKER_COPY = {
  skip: 'Skip',
  /** Desktop panel name (edit mode) and the "‹" link back to where it opened from. */
  panelTitle: 'Language',
  backToProfile: 'Profile',
  backToSettings: 'Settings',
  title: 'What do you like to watch?',
  subtitle: 'Pick 3 or more. We’ll tune your feed.',
  // No visible label in the wireframe; still named for screen readers.
  genresGroupLabel: 'Genres',
  languagesLabel: 'Languages',
  continue: 'Continue',
  saving: 'Saving…',
  saveError: 'We couldn’t save your preferences. You can update them later in Settings.',
  // Edit mode (6.1-C), opened from Profile's Language row.
  back: 'Go back',
  save: 'Save',
  editSaveError: 'We couldn’t save your changes. Please try again.',
  loadingSaved: 'Loading your picks',
  // Languages only (6.2-H), from Settings' Content languages row.
  languagesTitle: 'Content languages',
  languagesSubtitle: 'Pick the languages you watch in. Pick none to see every language.',
} as const;

export const TASTE_PICKER_LAYOUT = {
  // Same column width as Onboarding / Sign in so the fade transition doesn't jump on desktop.
  maxContentWidth: 480,
  titleFontSize: 28,
  subtitleFontSize: 15,
  sectionLabelFontSize: 17,
  errorFontSize: 14,
  // WCAG 2.2 AA comfortable target; matches the Skip button.
  chipMinHeight: Layout.minTouchTarget,
  chipBorderWidth: 1.5,
  chipFontSize: 15,
  chipGap: 10,
  // Large value guarantees a full pill whatever the chip height.
  chipRadius: 999,
  /** Desktop panel: the same 720 px content column as the other profile pages. */
  panelMaxWidth: 720,
  /** Categories-style tile grid in the desktop panel. */
  panelTileColumns: 4,
} as const;
