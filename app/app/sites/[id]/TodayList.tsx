'use client';

import { Layers, LayoutGrid } from 'lucide-react';

import { sumSpendTypeSummary } from '@/components/operations/allOperationsView';
import { needsLocalSummary } from '@/components/operations/weekCrew';
import { SiteToolsCard } from '@/components/tools/SiteToolsCard';
import { Amount } from '@/components/ui/Amount';
import { ListRow } from '@/components/ui/ListRow';
import { IconTile } from '@/components/ui/Surface';
import { TypeIcon } from '@/components/ui/TypeIcon';
import type { SiteOperationSummary } from '@/lib/db/queries/entries';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { useLocalToday } from '@/lib/ui/useLocalToday';
import { compactRupees, formatRupees } from '@/lib/ui/money';

const OPERATIONS = [
  { type: 'labour', label: 'Labour' },
  { type: 'material', label: 'Material' },
  { type: 'machinery', label: 'Machinery' },
  { type: 'expense', label: 'Expense' },
  { type: 'incident', label: 'Incident' },
] as const;

const entries = (count: number) => `${count.toLocaleString('en-IN')} ${count === 1 ? 'entry' : 'entries'}`;

/** Today's figures per operation, then the site's other pages. */
export function TodayList({ siteId, initialSummary }: { siteId: string; initialSummary: SiteOperationSummary }) {
  const today = useLocalToday();
  const { data } = useApiQuery<SiteOperationSummary>(
    needsLocalSummary(today, new Date()) ? `/api/sites/${siteId}/operation-summary?date=${today}` : null,
  );
  const summary = data ?? initialSummary;
  const all = sumSpendTypeSummary(summary);
  const base = `/app/sites/${siteId}`;

  return (
    <div className="grid gap-card">
      <section className="grid gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">Today</h2>
        <ul className="grid gap-2.5">
          {OPERATIONS.map(({ type, label }) => {
            const part = summary[type];
            return (
              <li key={type}>
                <ListRow
                  href={`${base}/operations/${type}`}
                  leading={<TypeIcon type={type} />}
                  title={label}
                  subtitle={
                    <>
                      {part.todayCount} today · {entries(part.totalCount)} all-time
                      {part.totalOtSpend ? (
                        <span className="block">
                          incl. OT <Amount mask="₹ **">₹{compactRupees(part.totalOtSpend)}</Amount>
                        </span>
                      ) : null}
                    </>
                  }
                  value={part.todaySpend === null ? null : <Amount>{formatRupees(part.todaySpend)}</Amount>}
                  status={
                    part.totalSpend === null ? null : (
                      <span className="text-xs text-ink-muted">
                        <Amount mask="₹ **">₹{compactRupees(part.totalSpend)}</Amount> in all
                      </span>
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="grid gap-2.5">
        <h2 className="text-lg font-semibold tracking-tight">Whole site</h2>
        <ListRow
          href={`${base}/operations/all`}
          leading={<IconTile icon={LayoutGrid} />}
          title="All Operations"
          subtitle={entries(all.totalCount)}
          value={<Amount mask="₹ **">₹{compactRupees(all.totalSpend)}</Amount>}
        />
        <ListRow
          href={`${base}/stages`}
          leading={<IconTile icon={Layers} />}
          title="Work Stages"
          subtitle="What each phase cost"
        />
        <SiteToolsCard siteId={siteId} />
      </section>
    </div>
  );
}
