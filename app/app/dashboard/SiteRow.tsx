import { Building2 } from 'lucide-react';

import { ListRow } from '@/components/ui/ListRow';
import { StatusTag, type StatusTone } from '@/components/ui/StatusTag';
import { IconTile } from '@/components/ui/Surface';
import { timeAgo } from '@/lib/utils/formatDate';

export type SiteRowData = {
  id: string;
  name: string;
  location: string;
  status: 'In Progress' | 'Blocked' | 'Completed';
  currentProgress: number | null;
  updatedAt: string | Date;
};

const TONES: Record<SiteRowData['status'], StatusTone> = {
  'In Progress': 'active',
  Blocked: 'blocked',
  Completed: 'done',
};

export function SiteRow({ site }: { site: SiteRowData }) {
  const updated = timeAgo(site.updatedAt);
  return (
    <ListRow
      href={`/app/sites/${site.id}`}
      leading={<IconTile icon={Building2} />}
      title={site.name}
      subtitle={<span suppressHydrationWarning>{[site.location, updated].filter(Boolean).join(' · ')}</span>}
      value={`${Math.round(site.currentProgress ?? 0)}%`}
      status={<StatusTag tone={TONES[site.status] ?? 'active'}>{site.status}</StatusTag>}
    />
  );
}
