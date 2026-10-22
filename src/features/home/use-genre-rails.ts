import { selectGenreRails } from '@/features/home/home-feed';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useAuthStore } from '@/store/auth';
import type { GenreFilter, HomeRail, Series } from '@/types/home';

type GenreRailsState = {
  rails: HomeRail[];
  /** True while the session is being restored or the saved picks are being fetched. */
  isLoading: boolean;
};

/**
 * Genre rails driven by the saved taste picks. No session, no picks, or a failed read all
 * fall back to every genre — Home never blocks on preferences.
 */
export function useGenreRails(catalogue: readonly Series[], filter: GenreFilter): GenreRailsState {
  const isRestoringSession = useAuthStore((state) => state.status === 'restoring');
  const preferences = useProfilePreferences();

  const rails = selectGenreRails({
    catalogue,
    pickedGenres: preferences.data?.genres ?? [],
    languages: preferences.data?.languages ?? [],
    filter,
  });

  return { rails, isLoading: isRestoringSession || preferences.isLoading };
}
