/** Copy for routes that are reachable before their features are built. */
export const PENDING_FEATURE_COPY = {
  myList: { title: 'My List', body: 'Built in a later feature.' },
  rewards: { title: 'Rewards', body: 'Built in a later feature.' },
  // Opened from Profile (6.1-D); 6.3 and 6.4 fill these in.
  editProfile: { title: 'Edit profile', body: 'Built in a later feature.' },
  feedback: { title: 'Feedback', body: 'Built in a later feature.' },
  // Opened from Settings (6.2-K); 6.5 fills it in.
  deleteAccount: { title: 'Delete account', body: 'Built in a later feature.' },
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
