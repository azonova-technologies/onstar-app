import type { PosterBadge } from '@/components/ui/PosterCard';

/** Invented titles for design review only. No real titles, people or artwork. */
export type LabSeries = { id: string; title: string; tags: readonly string[]; views: number; badge?: PosterBadge };

export const LAB_SERIES: readonly LabSeries[] = [
  { id: 'glass-monsoon', title: 'The Glass Monsoon', tags: ['Romance', 'Drama'], views: 2_400_000, badge: 'Hot' },
  { id: 'last-train-vow', title: 'Last Train Vow', tags: ['Thriller', 'Revenge'], views: 1_100_000 },
  { id: 'saffron-ledger', title: 'The Saffron Ledger', tags: ['Family', 'Crime'], views: 860_000, badge: 'New' },
  { id: 'copper-crown', title: 'Copper Crown', tags: ['Historical', 'Fantasy'], views: 540_000 },
  { id: 'two-weddings-one-lie', title: 'Two Weddings, One Lie', tags: ['Comedy', 'Romance'], views: 3_800_000, badge: 'Hot' },
  { id: 'harbour-lights', title: 'Harbour Lights After Dark', tags: ['Crime', 'Thriller'], views: 210_000, badge: 'New' },
  { id: 'paper-lanterns', title: 'Paper Lanterns', tags: ['Fantasy', 'Romance'], views: 98_000 },
  { id: 'the-quiet-heir', title: 'The Quiet Heir Who Returned Home', tags: ['Family', 'Revenge'], views: 1_700_000 },
];

export const LAB_GENRES = ['All', 'Romance', 'Revenge', 'Family', 'Thriller', 'Fantasy', 'Comedy', 'Crime', 'Historical'] as const;
