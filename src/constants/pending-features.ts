/** Copy for routes that are reachable before their features are built. */
export const PENDING_FEATURE_COPY = {
  tastePicker: {
    title: 'What do you like to watch?',
    body: 'Wireframe 1.5 · built in a later feature.',
  },
  home: {
    title: 'Home',
    body: 'Wireframe 2.1 · built in a later feature.',
  },
} as const;

export const PENDING_FEATURE_LAYOUT = {
  titleFontSize: 24,
  bodyFontSize: 14,
} as const;
