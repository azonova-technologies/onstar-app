export type CatalogueSource = 'live' | 'mock';

/**
 * Where the catalogue (series, episodes, posters, videos) comes from.
 * - `live`: Supabase `series` / `episodes` published from the admin site, videos from Cloudflare Stream.
 * - `mock`: the bundled sample data (`src/data/mock-*.ts`) and the local reference clips.
 *
 * `EXPO_PUBLIC_CATALOGUE_SOURCE` picks one; unset means live. Jest always runs on the sample data, even when
 * the variable is set (CI sets it to `live` for the web build), unless a test passes a value explicitly.
 * Expo inlines `EXPO_PUBLIC_*` at build time, so it must be read as a literal `process.env.…`.
 */
export function catalogueSource(configured?: string): CatalogueSource {
  if (configured === undefined) {
    if (process.env.NODE_ENV === 'test') return 'mock';
    configured = process.env.EXPO_PUBLIC_CATALOGUE_SOURCE;
  }
  const value = configured?.trim().toLowerCase();
  if (value === 'live' || value === 'mock') return value;
  return process.env.NODE_ENV === 'test' ? 'mock' : 'live';
}
