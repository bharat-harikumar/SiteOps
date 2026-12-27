'use client';

import { needsLocalSummary } from '@/components/operations/weekCrew';
import { Amount } from '@/components/ui/Amount';
import { ListRow } from '@/components/ui/ListRow';
import { TypeIcon } from '@/components/ui/TypeIcon';
import { SectionHeading } from '@/components/ui/page-primitives';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { useLocalToday } from '@/lib/ui/useLocalToday';
import { formatRupees, shortRupees } from '@/lib/ui/money';

const OPERATIONS = [
  { type: 'labour', label: 'Labour' },
  { type: 'material', label: 'Material' },
  { type: 'machinery', label: 'Machinery' },
  { type: 'expense', label: 'Expense' },
  { type: 'incident', label: 'Incident' },
] as const;

/** Every kind of entry: how many today and in all, and what was spent on it. */
export function TodayList({
  siteId,
  initialSummary,
  className = '',
}: {
  siteId: string;
  initialSummary: SiteOperationSummary;
  className?: string;
}) {
  const today = useLocalToday();
  const { data } = useApiQuery<SiteOperationSummary>(
    needsLocalSummary(today, new Date()) ? `/api/sites/${siteId}/operation-summary?date=${today}` : null,
  );
  const summary = data ?? initialSummary;

  return (
    <section className={`grid gap-card ${className}`}>
      <SectionHeading>Today</SectionHeading>
      <ul className="grid gap-row">
        {OPERATIONS.map(({ type, label }) => {
          const { totalCount, todayCount, todaySpend, totalSpend } = summary[type];
          return (
            <li key={type}>
              <ListRow
                href={`/app/sites/${siteId}/operations/${type}`}
                leading={<TypeIcon type={type} />}
                title={label}
                subtitle={`${todayCount.toLocaleString('en-IN')} today, ${totalCount.toLocaleString('en-IN')} in all`}
                // Incidents have no cost, so they show how many.
                value={todaySpend === null ? todayCount || 'None' : <Amount>{formatRupees(todaySpend)}</Amount>}
                status={
                  totalSpend !== null && (
                    <span className="num text-sm text-ink-muted">
                      <Amount mask="₹ **">{shortRupees(totalSpend)}</Amount> in all
                    </span>
                  )
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
