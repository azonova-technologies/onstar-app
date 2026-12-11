/** Categories (desktop top bar): Browse genres on top, every series below. */
export const CATEGORIES_COPY = {
  title: 'Categories',
  allSeries: 'All series',
  emptyCatalogue: 'No series yet. Check back soon.',
  goHome: 'Go to Home',
} as const;

export const CATEGORIES_LAYOUT = {
  /** Genre tiles shrink to fit one row where they can; never narrower than this. */
  minGenreTileWidth: 136,
  minGenreColumns: 4,
} as const;
