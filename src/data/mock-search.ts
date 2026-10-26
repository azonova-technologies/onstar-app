/**
 * Static stand-in for the future trending-searches API. Only `fetchTrendingSearches()` reads it.
 * Every query finds at least one sample series, so tapping one never lands on "No results".
 */
export const MOCK_TRENDING_SEARCHES: readonly string[] = [
  'ceo romance',
  'revenge',
  'naagin',
  'cold case',
  'saas bahu',
];
