export const APP_NAME = 'OnStar TV';

const STATIC_TITLES: Record<string, string> = {
  '/': APP_NAME,
  '/onboarding': 'Welcome',
  '/sign-in': 'Sign in',
  '/sign-in-phone': 'Sign in',
  '/sign-in-otp': 'Sign in',
  '/auth/callback': 'Signing in',
  '/taste-picker': 'Pick your tastes',
  '/terms': 'Terms',
  '/privacy': 'Privacy',
  '/home': 'Home',
  '/for-you': 'For You',
  '/my-list': 'My List',
  '/rewards': 'Rewards',
  '/subscription': 'Subscription',
  '/profile': 'Profile',
  '/search': 'Search',
  '/categories': 'Categories',
  '/about': 'About',
  '/help': 'Help',
  '/refund-policy': 'Refund policy',
  '/contact': 'Contact',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
  '/legal': 'Legal',
  '/delete-account': 'Delete account',
  '/edit-profile': 'Edit profile',
  '/feedback': 'Feedback',
  '/design-lab': 'Design lab',
};

/** "Home · OnStar TV". The splash route is just "OnStar TV". */
export function pageTitle(page: string | null | undefined): string {
  return page && page !== APP_NAME ? `${page} · ${APP_NAME}` : APP_NAME;
}

/** The browser-tab title for a URL path; screens with a better name (a series title) override it. */
export function titleForPathname(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const exact = STATIC_TITLES[path];
  if (exact) return pageTitle(exact);
  if (path.startsWith('/series/')) return pageTitle('Series');
  if (path.startsWith('/genre/')) return pageTitle('Genre');
  if (path.startsWith('/collection/')) return pageTitle('Collection');
  if (path.startsWith('/player/') || path.startsWith('/watch/')) return pageTitle('Watch');
  return pageTitle('Page not found');
}
