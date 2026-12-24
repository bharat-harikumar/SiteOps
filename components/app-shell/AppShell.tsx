'use client';

import type { ReactNode } from 'react';
import { AppFooterNav } from '@/components/app-shell/AppFooterNav';
import { AppHeader } from '@/components/app-shell/AppHeader';

export default function AppShell({
  children,
  role,
  email = '',
  initialUnread = 0,
}: {
  children: ReactNode;
  role: 'Admin' | 'Supervisor';
  email?: string;
  initialUnread?: number;
}) {
  return (
    <div
      // Hide-values blur applies only inside this scope, so a supervisor never
      // inherits an admin's per-device demo setting (lib/ui/privacy.ts).
      data-privacy-scope={role === 'Admin' ? '' : undefined}
      className="flex min-h-dvh flex-col pl-(--sal) pr-(--sar) lg:pl-24"
    >
      <AppHeader role={role} email={email} initialUnread={initialUnread} />
      <main
        // Room for the fixed header above and, on phones, the dock below.
        className="mx-auto w-full max-w-7xl flex-1 px-5 pb-[calc(env(safe-area-inset-bottom)+7.5rem)] pt-[calc(env(safe-area-inset-top)+4.75rem)] lg:px-8 lg:pb-10"
      >
        {children}
      </main>
      <AppFooterNav role={role} />
    </div>
  );
}
