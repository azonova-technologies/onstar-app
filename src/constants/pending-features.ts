/** Copy for routes that are reachable before their features are built. */
export const PENDING_FEATURE_COPY = {
  subscription: { title: 'Subscription', body: 'We’re getting this ready. Check back soon.' },
  myList: { title: 'My List', body: 'We’re getting this ready. Check back soon.' },
  rewards: { title: 'Rewards', body: 'We’re getting this ready. Check back soon.' },
  about: { title: 'About', body: 'We’re getting this ready. Check back soon.' },
  help: { title: 'Help', body: 'We’re getting this ready. Check back soon.' },
  refundPolicy: { title: 'Refund policy', body: 'Published before launch.' },
  contact: { title: 'Contact', body: 'We’re getting this ready. Check back soon.' },
} as const;

/** The badge on every not-yet-built screen. */
export const COMING_SOON_LABEL = 'Coming soon';

export const PENDING_FEATURE_COPY_BACK = 'Back';

export const PENDING_FEATURE_LAYOUT = {
  titleFontSize: 24,
  bodyFontSize: 14,
} as const;
