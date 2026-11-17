export type CatalogueSource = 'live' | 'mock';

/**
 * Where the catalogue (series, episodes, posters, videos) comes from.
 * - `live`: Supabase `series` / `episodes` published from the admin site, videos from Cloudflare Stream.
 * - `mock`: the bundled sample data (`src/data/mock-*.ts`) and the local reference clips.
 *
 * `EXPO_PUBLIC_CATALOGUE_SOURCE` picks one. Unset: Jest runs on the sample data, everything else is live.
 * Expo inlines `EXPO_PUBLIC_*` at build time, so it must be read as a literal `process.env.…`.
 */
export function catalogueSource(configured: string | undefined = process.env.EXPO_PUBLIC_CATALOGUE_SOURCE): CatalogueSource {
  const value = configured?.trim().toLowerCase();
  if (value === 'live' || value === 'mock') return value;
  return process.env.NODE_ENV === 'test' ? 'mock' : 'live';
}
