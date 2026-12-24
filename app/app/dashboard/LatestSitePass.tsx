'use client';

import Link from 'next/link';

import { Amount } from '@/components/ui/Amount';
import { TapeScale } from '@/components/ui/marks/TapeScale';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { useLocalToday } from '@/lib/ui/useLocalToday';
import { compactRupees } from '@/lib/ui/money';
import { timeAgo } from '@/lib/utils/formatDate';

import { passFacts } from './homeView';
import type { SiteRowData } from './SiteRow';

/** The site someone touched last, one tap away. */
export function LatestSitePass({ site }: { site: SiteRowData & { budget: string | null } }) {
  const today = useLocalToday();
  // A failed or offline request just leaves the facts out; the pass still opens the site.
  const { data } = useApiQuery<SiteOperationSummary>(
    today && `/api/sites/${site.id}/operation-summary?date=${today}`,
  );
  const facts = data && passFacts(data, site.budget);
  const progress = Math.round(site.currentProgress ?? 0);

  return (
    <Link href={`/app/sites/${site.id}`} className="pass raised pressable rounded-card text-left">
      <span className="min-w-0 p-card">
        <span className="block text-sm text-ink-muted" suppressHydrationWarning>
          Last updated {timeAgo(site.updatedAt)}
        </span>
        <span className="mt-1 line-clamp-2 text-[1.4375rem] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
          {site.name}
        </span>
        <span className="block truncate text-sm text-ink-muted">{site.location}</span>
        <span className="mt-4 flex min-h-11 flex-wrap gap-x-4 gap-y-2 text-xs text-ink-muted">
          {facts && (
            <>
              <Fact value={facts.entriesToday} label="logs today" />
              <Fact value={<Amount mask="₹ **">₹{compactRupees(facts.spentToday)}</Amount>} label="spent today" />
              {facts.budgetUsed !== null && <Fact value={`${Math.round(facts.budgetUsed)}%`} label="of budget" />}
            </>
          )}
        </span>
      </span>
      <span className="pass-stub flex flex-col justify-between gap-2.5 p-card">
        <span className="text-sm">Built</span>
        <span className="num text-4xl font-semibold leading-none tracking-tight">{progress}%</span>
        <TapeScale percent={progress} label={`${progress}% built`} />
      </span>
    </Link>
  );
}

function Fact({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <span>
      <span className="num mb-1 block text-lg font-semibold leading-none text-ink">{value}</span>
      {label}
    </span>
  );
}
