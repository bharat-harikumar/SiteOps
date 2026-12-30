'use client';

import { ArrowRightLeft, BarChart3, FileText, Home, Plus, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';

import { can } from '@/lib/auth/capabilities';
import type { Role } from '@/lib/auth/roles';
import { newLogHref } from '@/lib/nav/siteFromPath';

// Pages opened from Home keep it lit. A supervisor has Profile in the menu itself.
const isUnderHome = (pathname: string, isAdmin: boolean) =>
  /^\/app\/(dashboard|sites|tools)\b/.test(pathname) || (isAdmin && pathname === '/app/profile');

export function AppFooterNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const isAdmin = can(role, 'resource:manage_all');

  const navItems = [
    { label: 'Home', icon: Home, href: '/app/dashboard', active: isUnderHome(pathname, isAdmin) },
    { label: 'Requests', icon: FileText, href: '/app/requests/resource', active: pathname.startsWith('/app/requests') },
    { label: 'New log', icon: Plus, href: newLogHref(pathname), active: pathname.startsWith('/app/logs'), primary: true },
    { label: 'Transfers', icon: ArrowRightLeft, href: '/app/transfers/new', active: pathname.startsWith('/app/transfers') },
    ...(isAdmin
      ? [{ label: 'Admin', icon: BarChart3, href: '/app/admin/approvals', active: pathname.startsWith('/app/admin') }]
      : [{ label: 'Profile', icon: User, href: '/app/profile', active: pathname === '/app/profile' }]),
  ];

  const tabs = navItems.filter((item) => !item.primary);
  const activeTab = tabs.findIndex((item) => item.active);

  // Links, not router.push buttons: they prefetch the tab (faster switches) and
  // keep long-press / open-in-new-tab working.
  // One nav for both layouts, moved by CSS: a dock on phones, a rail from 1024px.
  return (
    <nav
      aria-label="Primary app nav"
      className="app-nav dock fixed inset-x-4 bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))] z-50 mx-auto flex h-18.5 max-w-md items-center rounded-dock px-2 lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:h-auto lg:w-28 lg:flex-col lg:gap-2 lg:rounded-none lg:px-4 lg:py-5.5"
    >
      <p className="hidden lg:-order-2 pb-2 pt-1 text-[1.0625rem] font-medium lg:block" aria-hidden>
        SiteOps
      </p>
      <span
        aria-hidden
        className="dock-marker"
        data-on={activeTab >= 0 ? '' : undefined}
        // The big button sits after the second tab.
        style={{ '--tab': Math.max(activeTab, 0), '--past-button': activeTab > 1 ? 1 : 0 } as CSSProperties}
      />
      {navItems.map((item) =>
        item.primary ? (
          <Link
            key={item.label}
            href={item.href}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            className="solid pressable mx-1 -mt-7.5 grid size-17.5 shrink-0 place-items-center rounded-full lg:-order-1 lg:mx-0 lg:mb-2 lg:mt-0 lg:h-16 lg:w-full lg:rounded-field"
          >
            <item.icon className="size-7" strokeWidth={1.9} aria-hidden />
          </Link>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={`pressable relative grid min-h-14 min-w-0 flex-1 content-center justify-items-center gap-1.5 rounded-control text-xs leading-none lg:h-16 lg:w-full lg:flex-none ${
              item.active ? 'font-semibold text-accent-text' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <item.icon className="size-5.5" strokeWidth={1.7} aria-hidden />
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
}
