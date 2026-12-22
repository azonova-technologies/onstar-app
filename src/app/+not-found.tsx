import { PageTitle } from '@/components/PageTitle';
import { GridNotFound } from '@/features/genre/GridNotFound';
import { useSeriesNavigation } from '@/features/series/use-series-navigation';

/** Any unmatched URL: the same branded not-found as an unknown series or genre, with a way back Home. */
export default function NotFoundRoute() {
  const nav = useSeriesNavigation();
  return (
    <>
      <PageTitle page="Page not found" />
      <GridNotFound
        title="Page not found"
        activeNav={null}
        onBack={nav.back}
        onSearch={nav.openSearch}
        onHome={nav.goHome}
      />
    </>
  );
}
