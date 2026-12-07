import { Outlet } from 'react-router-dom';

import { SideNav } from './SideNav';

/** Desktop-only layout (designed for 1280 px and up). */
export function AdminShell() {
  return (
    <div className="flex min-h-screen min-w-[1280px] bg-surface text-ink">
      <SideNav />
      <main className="min-w-0 flex-1 overflow-y-auto px-10 py-8">
        <Outlet />
      </main>
    </div>
  );
}
