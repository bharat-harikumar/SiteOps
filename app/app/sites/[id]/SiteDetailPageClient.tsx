'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { PeopleThisWeek } from '@/components/operations/PeopleThisWeek';
import { SiteToolsCard } from '@/components/tools/SiteToolsCard';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/page-primitives';
import { can } from '@/lib/auth/capabilities';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { requestJson } from '@/lib/http/client';
import { useNavRouter } from '@/lib/nav/useNavRouter';
import type { SiteStages } from '@/lib/stages/progress';
import { confirmDialog } from '@/lib/ui/confirm';
import { notifyError } from '@/lib/ui/toast';

import { EditSiteModal } from './EditSiteModal';
import { SiteProgressCard } from './SiteProgressCard';
import { TodayList } from './TodayList';
import { ChooseStagesSheet } from './stages/ChooseStagesSheet';
import { SetUpStagesCard } from './stages/SetUpStagesCard';

export type Site = {
  id: number;
  siteId: string;
  name: string;
  location: string;
  status: 'In Progress' | 'Blocked' | 'Completed';
  budget: string | null;
  noStages: boolean;
  supervisorId: string;
};

export type Supervisor = { userId: string; displayName: string };

export default function SiteDetailPageClient({
  siteId,
  initialSite: site,
  initialSummary,
  trackedSpend,
  stages,
  role,
  supervisors,
  stageCosts,
}: {
  siteId: string;
  initialSite: Site;
  initialSummary: SiteOperationSummary;
  trackedSpend: string;
  stages: SiteStages;
  role: 'Admin' | 'Supervisor';
  supervisors: Supervisor[];
  /** Drawn on the server. */
  stageCosts: ReactNode;
}) {
  const router = useNavRouter();
  const [deletingSite, setDeletingSite] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [later, setLater] = useState(false); // Until the site is next opened.
  const canDeleteSite = can(role, 'site:delete');
  const canEditSite = can(role, 'site:update');
  const unsettled = stages.listed.length === 0 && !site.noStages && site.status !== 'Completed';
  const askAdmin = unsettled && canEditSite && !later;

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
      {askAdmin && <SetUpStagesCard siteId={siteId} onChoose={() => setChoosing(true)} onLater={() => setLater(true)} />}
      <div className="cols cols-even">
        <div>
          <SiteProgressCard
            site={site}
            trackedSpend={trackedSpend}
            stages={stages}
            onChooseStages={unsettled && !askAdmin ? () => setChoosing(true) : undefined}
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
      <ChooseStagesSheet open={choosing} onClose={() => setChoosing(false)} siteId={siteId} stages={stages} />
      {canEditSite && (
        <EditSiteModal open={editOpen} onClose={() => setEditOpen(false)} site={site} supervisors={supervisors} />
      )}
    </>
  );
}
