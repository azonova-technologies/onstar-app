import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

import { badgeLabel, initials } from '../../lib/format';
import { signOut, useAuthStore } from '../../features/auth/auth-store';
import { useOpenFeedbackCount } from './use-open-feedback-count';

const itemBase = 'flex items-center justify-between rounded-lg px-3 py-2 text-sm';

function NavItem({ to, end, children, trailing }: { to: string; end?: boolean; children: ReactNode; trailing?: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `${itemBase} ${isActive ? 'bg-accent font-semibold text-white' : 'text-neutral-800 hover:bg-neutral-100'}`
      }
    >
      <span>{children}</span>
      {trailing}
    </NavLink>
  );
}

function Soon() {
  return <span className="rounded border border-neutral-400 px-1.5 text-[10px] font-semibold tracking-wide text-neutral-500">SOON</span>;
}

function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pb-1 pt-4 text-[11px] font-semibold tracking-widest text-neutral-500">{children}</p>;
}

function SupportBadge() {
  const { data, isError } = useOpenFeedbackCount();
  if (isError || data === undefined || data === 0) return null;
  return (
    <span
      aria-label={`${data} open`}
      className="min-w-5 rounded-full bg-red-700 px-1.5 text-center text-[11px] font-bold text-white"
    >
      {badgeLabel(data)}
    </span>
  );
}

export function SideNav() {
  const session = useAuthStore((state) => state.session);
  const meta = session?.user.user_metadata as { full_name?: string; name?: string } | undefined;
  const name = meta?.full_name ?? meta?.name ?? session?.user.email ?? 'Admin';

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r-2 border-line bg-surface px-3 py-4">
      <div className="flex items-center gap-2 px-3 pb-4">
        <img src="/logo.png" alt="" width={28} height={28} className="rounded-md" />
        <span className="text-lg font-extrabold">
          On<span className="text-wordmark">StarTV</span> Admin
        </span>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto">
        <NavItem to="/" end>
          Series &amp; episodes
        </NavItem>
        <NavItem to="/home-rails">
          Home rails &amp; banners
        </NavItem>
        <GroupLabel>CONTENT</GroupLabel>
        <NavItem to="/soon/genres-tags" trailing={<Soon />}>
          Genres &amp; tags
        </NavItem>
        <GroupLabel>MONEY</GroupLabel>
        <NavItem to="/soon/payments" trailing={<Soon />}>
          Payments
        </NavItem>
        <NavItem to="/soon/coin-packs-vip" trailing={<Soon />}>
          Coin packs &amp; VIP
        </NavItem>
        <NavItem to="/soon/rewards" trailing={<Soon />}>
          Rewards
        </NavItem>
        <GroupLabel>PEOPLE</GroupLabel>
        <NavItem to="/soon/users" trailing={<Soon />}>
          Users
        </NavItem>
        <NavItem to="/support-tickets" trailing={<SupportBadge />}>
          Support tickets
        </NavItem>
        <NavItem to="/soon/admins-roles" trailing={<Soon />}>
          Admins &amp; roles
        </NavItem>
      </nav>
      <div className="flex items-center gap-3 border-t border-neutral-300 px-3 pt-4">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white"
        >
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-neutral-500">Admin · Google sign-in</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-md border border-neutral-400 px-2 py-1 text-xs font-semibold hover:bg-neutral-100"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
