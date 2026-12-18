/**
 * A genre slug (lowercase), as stored in `series.genre` and `profiles.genres`. Any slug the admin
 * publishes is valid, so a new genre appears with no code change; `GENRES` in constants only
 * supplies the preferred order and labels for the well-known ones.
 */
export type GenreId = string;

/** Stored in `profiles.languages` as these lowercase slugs. Kept in sync with the admin's language list. */
export type LanguageId = 'hindi' | 'english' | 'tamil' | 'telugu' | 'kannada' | 'bengali' | 'malayalam' | 'marathi';

export type TasteOption<Id extends string> = {
  id: Id;
  label: string;
};

export type TastePreferences = {
  genres: readonly GenreId[];
  /** Empty means "no language filter" — Home shows every language. */
  languages: readonly LanguageId[];
};

export type SavedTastePreferences = {
  userId: string;
  preferences: TastePreferences;
};

/** `onboarding` (1.5) ends on Home; `edit` (6.1-C, from Profile's Language row) starts from the saved picks and returns. */
export type TastePickerMode = 'onboarding' | 'edit';

/** `all` (1.5, 6.1-C): genres and languages. `languages` (6.2-H): Settings' Content languages row, languages only. */
export type TastePickerSection = 'all' | 'languages';

export type TastePickerOptions = {
  mode?: TastePickerMode;
  /** Edit mode only. */
  section?: TastePickerSection;
  /** Edit mode's starting picks (the saved ones). */
  initial?: TastePreferences;
};

export type TastePickerState = {
  selectedGenres: readonly GenreId[];
  selectedLanguages: readonly LanguageId[];
  toggleGenre: (id: GenreId) => void;
  toggleLanguage: (id: LanguageId) => void;
  /** Enough genres picked and nothing in flight. */
  canContinue: boolean;
  isSaving: boolean;
  /** Chips lock once Continue is pressed — the save (or the redirect after a failed save) is under way. */
  isLocked: boolean;
  /** User-facing save failure message, or null. */
  errorMessage: string | null;
  submit: () => void;
  /** Onboarding: Skip → Home. Edit: Back → Profile without saving. */
  skip: () => void;
  isEdit: boolean;
  /** Languages only (6.2-H): no genres, no minimum. */
  languagesOnly: boolean;
};

/** react-native-web passes `onKeyDown` through to the DOM, but React Native's types don't declare it. */
export type WebKeyEvent = {
  key: string;
  preventDefault: () => void;
};

export type WebKeyboardProps = {
  onKeyDown?: (event: WebKeyEvent) => void;
};
