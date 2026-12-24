'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { CheckCircle, Users, Receipt, BarChart3, Radio, ListTree, Database } from 'lucide-react';

const tabs = [
  { label: 'Approvals', href: '/app/admin/approvals', icon: CheckCircle },
  { label: 'Users', href: '/app/admin/users', icon: Users },
  { label: 'Catalog', href: '/app/admin/catalog', icon: ListTree },
  { label: 'Expenses', href: '/app/admin/expenses', icon: Receipt },
  { label: 'Analytics', href: '/app/admin/analytics', icon: BarChart3 },
  { label: 'Live Feed', href: '/app/admin/live-feed', icon: Radio },
  { label: 'Data', href: '/app/admin/data', icon: Database },
];

export function AdminTabNav() {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Seven tabs do not fit a phone, so bring the open one into sight.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  return (
    <nav aria-label="Admin sections" className="sunken scrollbar-none mb-5 flex gap-1 overflow-x-auto rounded-control p-1">
      {tabs.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            ref={active ? activeRef : undefined}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`pressable inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md px-3.5 text-sm ${
              active ? 'raised-sm font-semibold text-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <tab.icon className="size-4.5 shrink-0" strokeWidth={1.7} aria-hidden />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
