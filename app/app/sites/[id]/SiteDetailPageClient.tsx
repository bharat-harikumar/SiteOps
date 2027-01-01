'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { PeopleThisWeek } from '@/components/operations/PeopleThisWeek';
import { SiteToolsCard } from '@/components/tools/SiteToolsCard';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/page-primitives';
import { can } from '@/lib/auth/capabilities';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { refreshHome } from '@/lib/client/home';
import { requestJson } from '@/lib/http/client';
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { confirmDialog } from '@/lib/ui/confirm';
import { notifyError } from '@/lib/ui/toast';

import { EditSiteModal } from './EditSiteModal';
import { SiteProgressCard } from './SiteProgressCard';
import { TodayList } from './TodayList';

export type Site = {
  id: number;
  siteId: string;
  name: string;
  location: string;
  status: 'In Progress' | 'Blocked' | 'Completed';
  budget: string | null;
  currentProgress: number | null;
  currentPhase: string | null;
  supervisorId: string;
};

export type Supervisor = { userId: string; displayName: string };

export default function SiteDetailPageClient({
  siteId,
  initialSite: site,
  initialSummary,
  trackedSpend,
  role,
  supervisors,
  stageCosts,
}: {
  siteId: string;
  initialSite: Site;
  initialSummary: SiteOperationSummary;
  trackedSpend: string;
  role: 'Admin' | 'Supervisor';
  supervisors: Supervisor[];
  /** Streamed in by the page, so it never holds the rest back. */
  stageCosts: ReactNode;
}) {
  const router = useNavRouter();
  const [deletingSite, setDeletingSite] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const canDeleteSite = can(role, 'site:delete');
  const canEditSite = can(role, 'site:update');

  async function handleDeleteSite() {
    if (!canDeleteSite) return;
    const confirmed = await confirmDialog({
      title: 'Archive site?',
      message: `Archive "${site.name}". It moves to Archived sites on Home (restorable), and the name becomes available for reuse.`,
      confirmLabel: 'Archive',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeletingSite(true);
    const res = await requestJson<null>(`/api/sites/${siteId}`, { method: 'DELETE' });
    if (res.ok) await refreshHome(); // Home opens next, without this site.
    setDeletingSite(false);
    if (!res.ok) {
      notifyError(res);
      return;
    }
    toast.success('Site archived');
    router.replace('/app/dashboard');
  }

  return (
    <>
      <PageHeading title={site.name} subtitle={site.location} />
      <div className="cols cols-even">
        <div>
          <SiteProgressCard
            site={site}
            trackedSpend={trackedSpend}
            onEdit={canEditSite ? () => setEditOpen(true) : undefined}
          />
          <PeopleThisWeek siteId={siteId} siteName={site.name} className="max-lg:order-2" />
        </div>
        <div>
          <TodayList siteId={siteId} initialSummary={initialSummary} className="max-lg:order-1" />
          <div className="grid gap-card max-lg:order-3">
            {stageCosts}
            <SiteToolsCard siteId={siteId} />
            {canDeleteSite && (
              <Button variant="link" className="text-danger" loading={deletingSite} onClick={() => void handleDeleteSite()}>
                Archive site
              </Button>
            )}
          </div>
        </div>
      </div>
      {canEditSite && (
        <EditSiteModal open={editOpen} onClose={() => setEditOpen(false)} site={site} supervisors={supervisors} />
      )}
    </>
  );
}
