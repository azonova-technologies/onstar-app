export const ROUTES = {
  splash: '/',
  onboarding: '/onboarding',
  signIn: '/sign-in',
  authCallback: '/auth/callback',
  tastePicker: '/taste-picker',
  terms: '/terms',
  privacy: '/privacy',
  // Bottom tabs (2.1). The `(tabs)` group folder doesn't appear in the URL.
  home: '/home',
  forYou: '/for-you',
  myList: '/my-list',
  rewards: '/rewards',
  profile: '/profile',
  search: '/search',
  about: '/about',
  help: '/help',
  refundPolicy: '/refund-policy',
  contact: '/contact',
  /** Notifications (5.3), opened from the bell on Profile. */
  notifications: '/notifications',
  /** Stubs opened from Profile (6.1-D) until 6.2 Settings, 6.3 Edit profile and 6.4 Feedback fill them in. */
  settings: '/settings',
  editProfile: '/edit-profile',
  feedback: '/feedback',
} as const;

/** Sign in opened from Profile's guest card: returns to Profile and hides Skip (6.1-J). */
export const SIGN_IN_FROM_PROFILE = 'profile';
export const signInFromProfileHref = { pathname: '/sign-in', params: { from: SIGN_IN_FROM_PROFILE } } as const;
/** Taste picker in edit mode, from Profile's Language row (6.1-C). */
export const TASTE_PICKER_EDIT = 'edit';
export const tastePickerEditHref = { pathname: '/taste-picker', params: { mode: TASTE_PICKER_EDIT } } as const;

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
