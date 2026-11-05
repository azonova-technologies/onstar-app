import { Route, Routes } from 'react-router-dom';

import { LoginPage } from './features/auth/LoginPage';
import { RouteGuard } from './features/auth/RouteGuard';
import { SeriesListPage } from './features/series-list/SeriesListPage';
import { AdminShell } from './components/layout/AdminShell';
import { ComingSoonPage } from './components/layout/ComingSoonPage';
import { SeriesEditorRoute } from './features/series-editor/SeriesEditorPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RouteGuard />}>
        <Route element={<AdminShell />}>
          <Route index element={<SeriesListPage />} />
          <Route path="series/new" element={<SeriesEditorRoute />} />
          <Route path="series/:id" element={<SeriesEditorRoute />} />
          <Route path="soon/:section" element={<ComingSoonPage />} />
          <Route path="*" element={<ComingSoonPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
