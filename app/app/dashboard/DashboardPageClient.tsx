'use client';

import { Plus } from 'lucide-react';

import type { DashboardData } from '@/lib/services/dashboard';

import { PeopleThisWeek } from '@/components/operations/PeopleThisWeek';
import { ToolSummaryTile } from '@/components/tools/ToolSummaryTile';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorNotice, PageHeading } from '@/components/ui/page-primitives';
import { can } from '@/lib/auth/capabilities';
import { useLeaveWhenSignedOut } from '@/lib/client/signedOut';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { parseDateValue } from '@/lib/ui/localDate';
import { useLocalToday } from '@/lib/ui/useLocalToday';

import { ArchivedSites } from './ArchivedSites';
import { DailySpendTile } from './DailySpendTile';
import { LatestSitePass } from './LatestSitePass';
import { SitesList } from './SitesList';
import type { SiteRowData } from './SiteRow';

export function DashboardPageClient({ data: initial, showToolTile = false }: { data: DashboardData; showToolTile?: boolean }) {
  const today = useLocalToday();
  // The page may be a copy from the last visit; this brings it up to date.
  const { data = initial, error, mutate } = useApiQuery<DashboardData>('/api/dashboard', { fallbackData: initial });
  useLeaveWhenSignedOut(error);
  const sites: SiteRowData[] = data.sites.map((s) => ({
    id: s.siteId,
    name: s.name,
    location: s.location,
    status: s.status,
    currentProgress: s.currentProgress,
    updatedAt: s.updatedAt,
  }));
  const archivedSites = data.archivedSites.map((s) => ({ siteId: s.siteId, name: s.name, location: s.location }));
  const canCreate = can(data.role, 'site:create');

  // Newest first (lib/services/dashboard.ts).
  const latest = data.sites[0];

  return (
    <>
      <PageHeading
        title="Sites"
        // The phone's own date; a space until it is known, so nothing moves.
        subtitle={
          today
            ? parseDateValue(today).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^(\w+) /, '$1, ')
            : '\u00a0'
        }
      />
      <div className="cols">
        <div>
          {error && <ErrorNotice message="This page may be out of date." onRetry={() => void mutate()} />}
          {latest && <DailySpendTile />}
          {latest && <LatestSitePass site={{ ...latest, id: latest.siteId }} />}
          {/* A single site is on the pass already: nothing to list or search. */}
          {sites.length !== 1 && <SitesList sites={sites} latestId={latest?.siteId} canCreate={canCreate} />}
        </div>
        <div>
          {showToolTile && <ToolSummaryTile />}
          {latest && (
            // Larger screens only; hidden, it never loads.
            <div className="hidden lg:block">
              <PeopleThisWeek siteId={latest.siteId} siteName={latest.name} />
            </div>
          )}
          {canCreate && latest && (
            <ButtonLink href="/app/sites/new" variant="raised" icon={Plus}>
              Add site
            </ButtonLink>
          )}
          <ArchivedSites sites={archivedSites} />
        </div>
      </div>
    </>
  );
}
