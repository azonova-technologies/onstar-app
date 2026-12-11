export const ROUTES = {
  splash: '/',
  onboarding: '/onboarding',
  signIn: '/sign-in',
  signInPhone: '/sign-in-phone',
  signInOtp: '/sign-in-otp',
  authCallback: '/auth/callback',
  tastePicker: '/taste-picker',
  terms: '/terms',
  privacy: '/privacy',
  // Bottom tabs (2.1). The `(tabs)` group folder doesn't appear in the URL.
  home: '/home',
  forYou: '/for-you',
  myList: '/my-list',
  rewards: '/rewards',
  subscription: '/subscription',
  profile: '/profile',
  search: '/search',
  /** Desktop top bar's Categories: Browse genres + every series (a panel over Home). */
  categories: '/categories',
  about: '/about',
  help: '/help',
  refundPolicy: '/refund-policy',
  contact: '/contact',
  /** Notifications (5.3), opened from the bell on Profile. */
  notifications: '/notifications',
  /** Settings (6.2), opened from Profile's Settings icon and the Player's ⋯ menu. */
  settings: '/settings',
  /** Settings' ABOUT row: Terms, Privacy Policy and Refund policy (6.2-I). */
  legal: '/legal',
  /**
   * Delete account (6.5), opened from Settings' Delete account row. Also the web page for Google
   * Play's "account deletion URL" (6.5-O).
   */
  deleteAccount: '/delete-account',
  /** Edit profile (6.3), opened from Profile's Edit button. */
  editProfile: '/edit-profile',
  /** Feedback (6.4), opened from Profile's Feedback row. */
  feedback: '/feedback',
} as const;

/** Sign in opened from Profile's guest card: returns to Profile and hides Skip (6.1-J). */
export const SIGN_IN_FROM_PROFILE = 'profile';
export const signInFromProfileHref = { pathname: '/sign-in', params: { from: SIGN_IN_FROM_PROFILE } } as const;
/** Sign in opened from Settings' guest Sign in row: returns to Settings and hides Skip (6.2-J). */
export const SIGN_IN_FROM_SETTINGS = 'settings';
export const signInFromSettingsHref = { pathname: '/sign-in', params: { from: SIGN_IN_FROM_SETTINGS } } as const;
/** Sign in opened from Edit profile's guest card: returns to Edit profile and hides Skip (6.3-G). */
export const SIGN_IN_FROM_EDIT_PROFILE = 'edit-profile';
export const signInFromEditProfileHref = { pathname: '/sign-in', params: { from: SIGN_IN_FROM_EDIT_PROFILE } } as const;
/** Sign in opened from Feedback's guest card: returns to Feedback and hides Skip (6.4-H). */
export const SIGN_IN_FROM_FEEDBACK = 'feedback';
export const signInFromFeedbackHref = { pathname: '/sign-in', params: { from: SIGN_IN_FROM_FEEDBACK } } as const;
/** Sign in opened from Delete account's guest card or its "session expired" message: returns there, no Skip (6.5-G). */
export const SIGN_IN_FROM_DELETE_ACCOUNT = 'delete-account';
export const signInFromDeleteAccountHref = {
  pathname: '/sign-in',
  params: { from: SIGN_IN_FROM_DELETE_ACCOUNT },
} as const;
/** Taste picker in edit mode, from Profile's Language row (6.1-C). */
export const TASTE_PICKER_EDIT = 'edit';
export const tastePickerEditHref = { pathname: '/taste-picker', params: { mode: TASTE_PICKER_EDIT } } as const;
/** Languages only, from Settings' Content languages row (6.2-H). */
export const TASTE_PICKER_LANGUAGES = 'languages';
export const languagesEditHref = {
  pathname: '/taste-picker',
  params: { mode: TASTE_PICKER_EDIT, section: TASTE_PICKER_LANGUAGES },
} as const;

/** Dynamic routes, as typed-route objects: `router.push(seriesHref(id))`. */
export const seriesHref = (id: string) => ({ pathname: '/series/[id]', params: { id } }) as const;
export const genreHref = (id: string) => ({ pathname: '/genre/[id]', params: { id } }) as const;
/** Player at an episode: `/player/[id]?ep=12` (3.1-J; the old `/watch/[seriesId]?episode=` redirects here). */
export const playerHref = (seriesId: string, episode: number) =>
  ({ pathname: '/player/[id]', params: { id: seriesId, ep: String(episode) } }) as const;
/** Player without an episode: resumes the saved episode and second (Continue watching, 3.2-H). */
export const resumeHref = (seriesId: string) => ({ pathname: '/player/[id]', params: { id: seriesId } }) as const;
/** Series page at an episode (desktop now-playing): `/series/[id]?ep=12`. */
export const seriesEpisodeHref = (id: string, episode: number) =>
  ({ pathname: '/series/[id]', params: { id, ep: String(episode) } }) as const;
export const collectionHref = (id: string) => ({ pathname: '/collection/[id]', params: { id } }) as const;
