import { ListRow } from '@/components/ui/ListRow';
import { SiteStatus, type SiteStatusValue } from '@/components/ui/SiteStatus';
import { ago } from '@/lib/ui/ago';

export type SiteRowData = {
  id: string;
  name: string;
  location: string;
  status: SiteStatusValue;
  currentProgress: number | null;
  updatedAt: string | Date;
};

export function SiteRow({ site }: { site: SiteRowData }) {
  return (
    <ListRow
      href={`/app/sites/${site.id}`}
      title={site.name}
      subtitle={<span suppressHydrationWarning>{[site.location, ago(site.updatedAt)].filter(Boolean).join(', ')}</span>}
      value={`${Math.round(site.currentProgress ?? 0)}%`}
      status={<SiteStatus status={site.status} />}
    />
  );
}
