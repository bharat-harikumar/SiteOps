'use client';

import { Bell, ChevronLeft, Search, User } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useApiQuery } from '@/lib/http/useApiQuery';
import { UNREAD_BADGE_KEY } from '@/lib/http/notificationsKeys';
import { IconButton } from '@/components/ui/Button';
import { GlobalSearchOverlay } from '@/components/search/GlobalSearchOverlay';
import { logicalParent } from '@/lib/nav/logicalParent';
import { parentIsBehind, readStack } from '@/lib/nav/navStack';
import { useNavStack } from '@/lib/nav/useNavStack';

type Props = {
  // Server-seeded unread count so the badge renders instantly on first paint
  // (no cold client fetch); SWR revalidates in the background.
  initialUnread?: number;
};

// The screens the menu opens. They have nothing above them, so no back button.
const TOP_LEVEL = ['/app/dashboard', '/app/requests/resource', '/app/transfers/new', '/app/admin/approvals'];

type UnreadResponse = { total: number };

export function AppHeader({ initialUnread = 0 }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const isDashboard = pathname === '/app/dashboard';
  const onProfile = pathname === '/app/profile';

  // Records the route stack the chevron reads below.
  useNavStack(pathname);

  // Unread badge via the shared SWR cache. `fallbackData` renders the
  // server-seeded count immediately; SWR revalidates on mount/focus and after a
  // mark-as-read (the notifications page mutates UNREAD_BADGE_KEY directly), so
  // no per-navigation forced revalidation is needed.
  const { data } = useApiQuery<UnreadResponse>(UNREAD_BADGE_KEY, {
    fallbackData: { total: initialUnread },
  });
  const unread = data ? Number(data.total ?? 0) : 0;

  // Global remarks search overlay.
  const [searchOpen, setSearchOpen] = useState(false);

  // Cmd/Ctrl-K toggles the overlay (desktop convenience).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close the overlay whenever the route changes (e.g. after a deep-link).
  useEffect(() => {
    setSearchOpen(false);
  }, [pathname]);

  function goUp() {
    // The chevron means "up one level", not "back". Its destination is always
    // the route's logical parent, so the arrow reads the same on every screen no
    // matter how the user arrived — and it can never walk out of the app the way
    // honouring raw history could (a tab that had visited another site first
    // reports history.length > 1 even on a deep-linked arrival).
    //
    // Going up is still done with back() when the entry behind us really is that
    // parent, because only back() restores the parent list's scroll position.
    // Same destination either way.
    const parent = logicalParent(pathname);
    if (parentIsBehind(readStack(window.sessionStorage), parent)) {
      router.back();
    } else {
      // Going up from an entry form keeps the site already chosen.
      const siteId = parent === '/app/logs/new' && new URLSearchParams(window.location.search).get('siteId');
      router.push(siteId ? `${parent}?siteId=${encodeURIComponent(siteId)}` : parent);
    }
  }

  return (
    // The page's own PageHeading sits over the empty middle; app/styles/shell.css.
    <header className="app-header fixed inset-x-0 top-0 z-50 h-(--header-h) bg-page pl-(--sal) pr-(--sar) pt-(--header-top) lg:left-28 lg:pl-0">
      <div className="shell-row flex min-h-[51px] items-center gap-2.5" data-home={isDashboard ? '' : undefined}>
        {!TOP_LEVEL.includes(pathname) && <IconButton label="Go back" icon={ChevronLeft} onClick={goUp} data-up="" />}
        <span className="flex-1" />
        <IconButton label="Search remarks" icon={Search} onClick={() => setSearchOpen(true)} />
        <IconButton
          label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
          icon={Bell}
          badge={unread > 0}
          onClick={() => router.push('/app/notifications')}
        />
        <IconButton
          label="Profile"
          icon={User}
          aria-current={onProfile ? 'page' : undefined}
          // On phones Home carries it, and a supervisor's menu does too.
          className={isDashboard ? '' : 'max-lg:hidden'}
          onClick={() => router.push('/app/profile')}
        />
      </div>

      <GlobalSearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
