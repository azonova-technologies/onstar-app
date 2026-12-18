import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';

import { SideNav } from './SideNav';

/** Desktop-only layout (designed for 1280 px and up). */
export function AdminShell() {
  // The browser's default for a dropped file outside a drop zone is to navigate to it,
  // which would leave the page and lose unsaved state. Swallow it window-wide; real
  // drop zones handle the event on their own element first (MDN file-drop pattern).
  useEffect(() => {
    const swallow = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', swallow);
    window.addEventListener('drop', swallow);
    return () => {
      window.removeEventListener('dragover', swallow);
      window.removeEventListener('drop', swallow);
    };
  }, []);

  return (
    <div className="flex min-h-screen min-w-[1280px] bg-surface text-ink">
      <SideNav />
      <main className="min-w-0 flex-1 overflow-y-auto px-10 py-8">
        <Outlet />
      </main>
    </div>
  );
}
