'use client';

import { useState } from 'react';

import { useLastData } from '@/components/catalog/useLastData';
import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { Segmented } from '@/components/ui/Segmented';
import { Card, Tile } from '@/components/ui/Surface';
import { TypeIcon } from '@/components/ui/TypeIcon';
import { ProgressBar } from '@/components/ui/marks/ProgressBar';
import { ErrorNotice, PageHeading, Skeleton } from '@/components/ui/page-primitives';
import type { ClientResult } from '@/lib/http/client';
import { useApiResult } from '@/lib/http/useApiQuery';

type Period = '7d' | '30d' | '90d';

type AnalyticsResponse = {
  period: Period;
  sites: number;
  entries: {
    labour: number;
    material: number;
    machinery: number;
    expense: number;
    incident: number;
  };
  resourceRequests: number;
};

const DAYS: Record<Period, number> = { '7d': 7, '30d': 30, '90d': 90 };
const PERIODS = (Object.keys(DAYS) as Period[]).map((value) => ({ value, label: `${DAYS[value]} days` }));
const TYPES = [
  ['labour', 'Labour'],
  ['material', 'Material'],
  ['machinery', 'Machinery'],
  ['expense', 'Expense'],
  ['incident', 'Incident'],
] as const;

export function AdminAnalyticsPageClient({
  initialPeriod,
  initialAnalytics,
}: {
  initialPeriod: Period;
  initialAnalytics?: AnalyticsResponse;
}) {
  const [period, setPeriod] = useState<Period>(initialPeriod);
  // Keyed by period: each window is cached and revalidated on its own. The
  // server render seeds the first one, so numbers are in the first paint.
  const { data: result, mutate } = useApiResult<AnalyticsResponse>(`/api/admin/analytics?period=${period}`, {
    fallbackData:
      period === initialPeriod && initialAnalytics
        ? ({ ok: true, data: initialAnalytics, status: 200 } as ClientResult<AnalyticsResponse>)
        : undefined,
  });
  const data = useLastData(result, period);
  const total = data ? TYPES.reduce((sum, [key]) => sum + data.entries[key], 0) : 0;
  const largest = data ? Math.max(1, ...TYPES.map(([key]) => data.entries[key])) : 1;

  return (
    <>
      <PageHeading title="Analytics" subtitle="All sites" />
      <div className="cols">
        <div>
          <Segmented<Period> label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
            <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
          ) : null}
          {result && !result.ok && result.kind !== 'endpoint_unavailable' ? (
            <ErrorNotice message="Could not load the numbers." onRetry={() => void mutate()} />
          ) : null}

          {data ? (
            <>
              <Tile>
                <p className="num text-[3.25rem] font-medium leading-none tracking-tight">{total.toLocaleString('en-IN')}</p>
                <p className="mt-2 text-sm">Entries logged in the last {DAYS[period]} days</p>
              </Tile>
              <Card className="grid gap-3.75">
                <h2 className="text-lg font-medium leading-tight tracking-tight">By type</h2>
                {total === 0 ? (
                  <p className="text-sm text-ink-muted">No entries in this period</p>
                ) : (
                  <ul className="grid gap-3.75">
                    {TYPES.map(([key, label]) => (
                      <li key={key} className="flex items-center gap-3">
                        <TypeIcon type={key} />
                        <div className="min-w-0 flex-1">
                          <div className="mb-1.75 flex items-center justify-between gap-3">
                            <span>{label}</span>
                            <span className="num text-lg font-medium leading-none">{data.entries[key].toLocaleString('en-IN')}</span>
                          </div>
                          <ProgressBar percent={(data.entries[key] / largest) * 100} label={`${label}: ${data.entries[key]} entries`} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          ) : !result ? (
            <div role="status" aria-busy="true" aria-label="Loading analytics" className="grid gap-card">
              <Skeleton className="h-25" />
              <Skeleton className="h-78" />
            </div>
          ) : null}
        </div>

        <div>
          {data ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    [data.sites, data.sites === 1 ? 'Site' : 'Sites'],
                    [data.resourceRequests, data.resourceRequests === 1 ? 'Resource request' : 'Resource requests'],
                  ] as const
                ).map(([value, label]) => (
                  <Card key={label}>
                    <p className="num text-[2.125rem] font-medium leading-none">{value.toLocaleString('en-IN')}</p>
                    <p className="mt-1.75 text-sm text-ink-muted">{label}</p>
                  </Card>
                ))}
              </div>
              <Card>
                <h2 className="text-lg font-medium leading-tight tracking-tight">{(total / DAYS[period]).toFixed(1)} entries a day</h2>
                <p className="mt-1 text-sm text-ink-muted">Average across all sites</p>
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
