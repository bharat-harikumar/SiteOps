'use client';

import type { ReactNode } from 'react';
import { AppFooterNav } from '@/components/app-shell/AppFooterNav';
import { AppHeader } from '@/components/app-shell/AppHeader';

export default function AppShell({
  children,
  role,
  initialUnread = 0,
}: {
  children: ReactNode;
  role: 'Admin' | 'Supervisor';
  initialUnread?: number;
}) {
  return (
    <div
      // Hide-values blur applies only inside this scope, so a supervisor never
      // inherits an admin's per-device demo setting (lib/ui/privacy.ts).
      data-privacy-scope={role === 'Admin' ? '' : undefined}
      className="flex min-h-dvh flex-col pl-(--sal) pr-(--sar) lg:pl-28"
    >
      <AppHeader initialUnread={initialUnread} />
      <main
        // Room for the fixed header above and, on phones, the dock below.
        className="page-main mx-auto w-full max-w-7xl flex-1"
      >
        {children}
      </main>
      <AppFooterNav role={role} />
    </div>
  );
}
