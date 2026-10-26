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
} as const;

/** Dynamic routes, as typed-route objects: `router.push(seriesHref(id))`. */
export const seriesHref = (id: string) => ({ pathname: '/series/[id]', params: { id } }) as const;
export const genreHref = (id: string) => ({ pathname: '/genre/[id]', params: { id } }) as const;
/** Player (3.2) at an episode: `/watch/[seriesId]?episode=1`. */
export const playerHref = (seriesId: string, episode: number) =>
  ({ pathname: '/watch/[seriesId]', params: { seriesId, episode: String(episode) } }) as const;
export const collectionHref = (id: string) => ({ pathname: '/collection/[id]', params: { id } }) as const;
