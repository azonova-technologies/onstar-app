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
