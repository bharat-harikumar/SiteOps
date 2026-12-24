'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { can } from '@/lib/auth/capabilities';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { requestJson } from '@/lib/http/client';
import { useNavRouter } from '@/lib/nav/useNavRouter';
import { confirmDialog } from '@/lib/ui/confirm';
import { notifyError } from '@/lib/ui/toast';

import { EditSiteModal } from './EditSiteModal';
import { SiteProgressCard } from './SiteProgressCard';
import { TodayList } from './TodayList';
import { WeekCrew } from './WeekCrew';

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
}: {
  siteId: string;
  initialSite: Site;
  initialSummary: SiteOperationSummary;
  trackedSpend: string;
  role: 'Admin' | 'Supervisor';
  supervisors: Supervisor[];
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
      message: `Archive "${site.name}". It moves to Archived Sites on Home (restorable), and the name becomes available for reuse.`,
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
    <div className="grid gap-card lg:grid-cols-2 lg:items-start lg:gap-5">
      <SiteProgressCard
        site={site}
        trackedSpend={trackedSpend}
        archiving={deletingSite}
        onEdit={canEditSite ? () => setEditOpen(true) : undefined}
        onArchive={canDeleteSite ? () => void handleDeleteSite() : undefined}
      />
      <div className="grid gap-card">
        <TodayList siteId={siteId} initialSummary={initialSummary} />
        <WeekCrew siteId={siteId} />
      </div>
      {canEditSite && (
        <EditSiteModal open={editOpen} onClose={() => setEditOpen(false)} site={site} supervisors={supervisors} />
      )}
    </div>
  );
}
