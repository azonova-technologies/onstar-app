import { GENRES } from '@/constants/taste-picker';
import { GenreScreen } from '@/features/genre/GenreScreen';

/** Static web: one page per genre, so a direct load or refresh of `/genre/romance` works (decision M). */
export function generateStaticParams(): Record<string, string>[] {
  return GENRES.map((genre) => ({ id: genre.id }));
}

export default function GenreRoute() {
  return <GenreScreen />;
}
