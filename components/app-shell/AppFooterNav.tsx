'use client';

import { ArrowRightLeft, BarChart3, FileText, Home, Plus, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { can } from '@/lib/auth/capabilities';
import type { Role } from '@/lib/auth/roles';
import { newLogHref } from '@/lib/nav/siteFromPath';

export function AppFooterNav({ role }: { role: Role }) {
  const pathname = usePathname();

  const navItems = [
    { label: 'Home', icon: Home, href: '/app/dashboard', active: pathname === '/app/dashboard' || pathname.startsWith('/app/tools') },
    { label: 'Requests', icon: FileText, href: '/app/requests/resource', active: pathname.startsWith('/app/requests') },
    { label: 'New Log', icon: Plus, href: newLogHref(pathname), active: pathname.startsWith('/app/logs'), primary: true },
    { label: 'Transfers', icon: ArrowRightLeft, href: '/app/transfers/new', active: pathname.startsWith('/app/transfers') },
    ...(can(role, 'resource:manage_all')
      ? [{ label: 'Admin', icon: BarChart3, href: '/app/admin/approvals', active: pathname.startsWith('/app/admin') }]
      : [{ label: 'Profile', icon: User, href: '/app/profile', active: pathname === '/app/profile' }]),
  ];

  // Links, not router.push buttons: they prefetch the tab (faster switches) and
  // keep long-press / open-in-new-tab working.
  // One nav for both layouts, moved by CSS: a dock on phones, a rail from 1024px.
  return (
    <nav
      aria-label="Primary app nav"
      className="app-nav raised fixed inset-x-4 bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))] z-50 mx-auto flex h-18 max-w-md items-center rounded-[calc(var(--radius-card)+8px)] px-1.5 lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:h-auto lg:w-24 lg:flex-col lg:gap-2 lg:rounded-none lg:px-3 lg:pb-6 lg:pt-20"
    >
      {navItems.map((item) =>
        item.primary ? (
          <Link
            key={item.label}
            href={item.href}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            className="solid pressable mx-1 -mt-7 grid size-17 shrink-0 place-items-center rounded-full lg:order-first lg:mx-0 lg:mb-3 lg:mt-0 lg:size-15"
          >
            <item.icon className="size-7" strokeWidth={1.9} aria-hidden />
          </Link>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={`pressable grid min-h-14 min-w-0 flex-1 content-center justify-items-center gap-1.5 rounded-control text-xs leading-none lg:w-full lg:flex-none lg:py-2.5 ${
              item.active ? 'font-semibold text-accent-text lg:bg-accent-soft' : 'text-ink-muted hover:text-ink'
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
