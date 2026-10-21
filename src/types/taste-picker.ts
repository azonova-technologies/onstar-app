/** Stored in `profiles.genres` as these lowercase slugs; labels live in constants. */
export type GenreId =
  | 'romance'
  | 'revenge'
  | 'family'
  | 'thriller'
  | 'fantasy'
  | 'comedy'
  | 'crime'
  | 'historical';

/** Stored in `profiles.languages` as these lowercase slugs. */
export type LanguageId = 'hindi' | 'english' | 'tamil' | 'telugu' | 'kannada' | 'bengali' | 'marathi';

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
  skip: () => void;
};

/** react-native-web passes `onKeyDown` through to the DOM, but React Native's types don't declare it. */
export type WebKeyEvent = {
  key: string;
  preventDefault: () => void;
};

export type WebKeyboardProps = {
  onKeyDown?: (event: WebKeyEvent) => void;
};
