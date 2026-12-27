'use client';

import Link from 'next/link';

import { useWeekCrew } from '@/components/operations/useWeekCrew';
import { Amount } from '@/components/ui/Amount';
import { siteStatusLabel } from '@/components/ui/SiteStatus';
import { TapeScale } from '@/components/ui/marks/TapeScale';
import { useSiteTools } from '@/lib/client/tools';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { ago } from '@/lib/ui/ago';
import { useLocalToday } from '@/lib/ui/useLocalToday';

import { budgetUsed } from './homeView';
import type { SiteRowData } from './SiteRow';

/** The site someone touched last, one tap away. */
export function LatestSitePass({
  site,
}: {
  site: SiteRowData & { budget: string | null };
}) {
  const today = useLocalToday();
  // Loaded after the page. A fact that fails, or cannot be right, is left out;
  // the pass still opens the site.
  const crew = useWeekCrew(site.id);
  const { data: tools } = useSiteTools(site.id);
  const { data: summary } = useApiQuery<SiteOperationSummary>(
    today && `/api/sites/${site.id}/operation-summary?date=${today}`,
  );
  const people = crew?.at(-1)?.people;
  const used = summary ? budgetUsed(summary, site.budget) : null;

  return (
    <Link href={`/app/sites/${site.id}`} className="pass raised pressable rounded-card text-left">
      <span className="min-w-0 p-card">
        <span className="block text-sm text-ink-muted" suppressHydrationWarning>
          Last updated, {ago(site.updatedAt)}
        </span>
        <span className="mt-0.75 line-clamp-2 text-[1.4375rem] font-medium leading-tight tracking-tight [overflow-wrap:anywhere]">
          {site.name}
        </span>
        <span className="block truncate text-sm text-ink-muted">{site.location}</span>
        <span className="mt-4.5 flex min-h-11 flex-wrap gap-x-3 gap-y-2 whitespace-nowrap text-[0.84375rem] text-ink-muted">
          {people !== undefined && <Fact value={people} emoji="👷" label="people" />}
          {tools?.ok && <Fact value={tools.data.itemCount} emoji="🧰" label="tools" />}
          {used !== null && <Fact value={<Amount mask="**%">{`${used}%`}</Amount>} emoji="💰" label="budget" />}
        </span>
      </span>
      <span className="pass-stub flex flex-col justify-between gap-2.5 p-card">
        <span className="text-sm">Progress</span>
        {site.progress === null ? (
          <span className="text-xl font-medium leading-tight tracking-tight">{siteStatusLabel(site.status)}</span>
        ) : (
          <>
            <span className="num text-4xl font-medium leading-none tracking-tight">{site.progress}%</span>
            <TapeScale percent={site.progress} label={`${site.progress}% finished`} />
          </>
        )}
      </span>
    </Link>
  );
}

function Fact({ value, emoji, label }: { value: React.ReactNode; emoji: string; label: string }) {
  return (
    <span>
      <span className="num mb-1 block text-lg font-medium leading-none tracking-tight text-ink">{value}</span>
      <span aria-hidden="true">{emoji}</span> {label}
    </span>
  );
}
