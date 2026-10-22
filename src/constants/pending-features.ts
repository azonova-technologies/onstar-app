/** Copy for routes that are reachable before their features are built. */
export const PENDING_FEATURE_COPY = {
  forYou: { title: 'For You', body: 'Wireframe 2.2 · built in a later feature.' },
  myList: { title: 'My List', body: 'Built in a later feature.' },
  rewards: { title: 'Rewards', body: 'Built in a later feature.' },
  profile: { title: 'Profile', body: 'Built in a later feature.' },
  search: { title: 'Search', body: 'Wireframe 2.3 · built in a later feature.' },
  series: { title: 'Series', body: 'Wireframe 3.1 · built in a later feature.' },
  genre: { title: 'Genre', body: 'Wireframe 2.5 · built in a later feature.' },
  collection: { title: 'See all', body: 'Wireframe 2.5 layout · built in a later feature.' },
  about: { title: 'About', body: 'Built in a later feature.' },
  help: { title: 'Help', body: 'Built in a later feature.' },
  refundPolicy: { title: 'Refund policy', body: 'Published before launch.' },
  contact: { title: 'Contact', body: 'Built in a later feature.' },
} as const;

export const PENDING_FEATURE_COPY_BACK = 'Back';

export const PENDING_FEATURE_LAYOUT = {
  titleFontSize: 24,
  bodyFontSize: 14,
} as const;
