import { Route, Routes } from 'react-router-dom';

import { LoginPage } from './features/auth/LoginPage';
import { RouteGuard } from './features/auth/RouteGuard';
import { SeriesListPage } from './features/series-list/SeriesListPage';
import { AdminShell } from './components/layout/AdminShell';
import { ComingSoonPage } from './components/layout/ComingSoonPage';
import { SeriesPlaceholder } from './components/layout/SeriesPlaceholder';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RouteGuard />}>
        <Route element={<AdminShell />}>
          <Route index element={<SeriesListPage />} />
          <Route path="series/new" element={<SeriesPlaceholder />} />
          <Route path="series/:id" element={<SeriesPlaceholder />} />
          <Route path="soon/:section" element={<ComingSoonPage />} />
          <Route path="*" element={<ComingSoonPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
