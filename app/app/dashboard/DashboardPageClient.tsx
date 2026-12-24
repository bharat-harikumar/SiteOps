'use client';

import type { DashboardData } from '@/lib/services/dashboard';

import { ToolSummaryTile } from '@/components/tools/ToolSummaryTile';
import { can } from '@/lib/auth/capabilities';

import { ArchivedSites } from './ArchivedSites';
import { DailySpendTile } from './DailySpendTile';
import { LatestSitePass } from './LatestSitePass';
import { SitesCard } from './SitesCard';
import type { SiteRowData } from './SiteRow';

export function DashboardPageClient({ data, showToolTile = false }: { data: DashboardData; showToolTile?: boolean }) {
  const sites: SiteRowData[] = data.sites.map((s) => ({
    id: s.siteId,
    name: s.name,
    location: s.location,
    status: s.status,
    currentProgress: s.currentProgress,
    updatedAt: s.updatedAt,
  }));
  const archivedSites = data.archivedSites.map((s) => ({ siteId: s.siteId, name: s.name, location: s.location }));

  // Newest first (lib/services/dashboard.ts).
  const latest = data.sites[0];

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <div className="grid gap-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start lg:gap-5">
        {latest && (
          <div className="grid gap-card">
            <DailySpendTile />
            <LatestSitePass site={{ ...latest, id: latest.siteId }} />
          </div>
        )}
        <div className={`grid gap-card ${latest ? '' : 'lg:col-span-2'}`}>
          <SitesCard sites={sites} canCreate={can(data.role, 'site:create')} />
          {showToolTile ? <ToolSummaryTile /> : null}
          <ArchivedSites sites={archivedSites} />
        </div>
      </div>
    </>
  );
}
