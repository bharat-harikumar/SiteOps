'use client';

import { useEffect, useState } from 'react';

import { useLastData } from '@/components/catalog/useLastData';
import { Amount } from '@/components/ui/Amount';
import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { Field } from '@/components/ui/Field';
import { ListRow } from '@/components/ui/ListRow';
import { Select } from '@/components/ui/Select';
import { Tile } from '@/components/ui/Surface';
import { TypeIcon } from '@/components/ui/TypeIcon';
import { EmptyState, ErrorNotice, PageHeading, SectionHeading, Skeleton } from '@/components/ui/page-primitives';
import type { ClientResult } from '@/lib/http/client';
import { useApiResult } from '@/lib/http/useApiQuery';
import { parseDateValue } from '@/lib/ui/localDate';
import { formatRupees } from '@/lib/ui/money';

type Site = {
  // `siteId` is the uuid every /api/sites/{id}/… route matches on; `id` is the
  // numeric identity column.
  id: number;
  siteId: string;
  name: string;
  location: string;
  status: string;
  budget: string | null;
};

type ExpenseEntry = {
  id: string;
  date: string;
  description: string;
  amount: string;
  category: string;
  createdAt: string;
};

const day = (value: string) =>
  parseDateValue(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function AdminExpensesPageClient({ initialSites }: { initialSites: Site[] }) {
  const [siteId, setSiteId] = useState<string>(initialSites[0]?.siteId ?? '');
  // Seeded from the server render so the site picker is filled in the first paint.
  const { data: sitesResult, mutate: reloadSites } = useApiResult<Site[]>('/api/sites', {
    fallbackData: { ok: true, data: initialSites, status: 200 } as ClientResult<Site[]>,
  });
  // Null key = nothing fetched until a site is chosen. Cached per site.
  const { data: expensesResult, mutate: reloadExpenses } = useApiResult<ExpenseEntry[]>(
    siteId ? `/api/sites/${siteId}/entries?type=expense` : null,
  );

  // Default to the first site once the list arrives.
  useEffect(() => {
    if (!siteId && sitesResult?.ok && sitesResult.data[0]?.siteId) {
      setSiteId(sitesResult.data[0].siteId);
    }
  }, [siteId, sitesResult]);

  const sites = useLastData(sitesResult) ?? initialSites;
  const expenses = useLastData(expensesResult, siteId);
  const total = (expenses ?? []).reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const failed = [sitesResult, expensesResult].find((result) => result && !result.ok);

  const banner =
    failed && !failed.ok && failed.kind === 'endpoint_unavailable' ? (
      <ApiUnavailableBanner endpoint={failed.endpoint} method={failed.method} />
    ) : failed ? (
      <ErrorNotice
        message="Could not load the expenses."
        onRetry={() => {
          void reloadSites();
          void reloadExpenses();
        }}
      />
    ) : null;

  return (
    <>
      <PageHeading title="Expenses" subtitle="One site at a time" />
      <div className="cols">
        {/* First in the page so a phone reads: site, total, entries. */}
        <div className="lg:order-2">
          {sites.length > 0 && (
            <Field id="expense-site" label="Site">
              <Select
                id="expense-site"
                value={siteId}
                onChange={setSiteId}
                label="Site"
                options={sites.map((site) => ({ value: site.siteId, label: site.name }))}
              />
            </Field>
          )}
          {expenses && (
            <Tile>
              <p className="mb-2 text-sm opacity-85">Total spent</p>
              <p className="num text-[2.75rem] font-medium leading-none tracking-tight">
                <Amount>{formatRupees(total)}</Amount>
              </p>
              <p className="mt-2 text-sm">{expenses.length === 1 ? '1 expense shown' : `${expenses.length} expenses shown`}</p>
            </Tile>
          )}
        </div>

        <div>
          {banner}
          {sites.length === 0 ? (
            <EmptyState title="No sites yet" hint="Expenses show here once a site has some" />
          ) : expenses ? (
            <>
              <SectionHeading>Expense entries</SectionHeading>
              {expenses.length === 0 ? (
                <EmptyState title="No expenses for this site" />
              ) : (
                <ul className="grid gap-row">
                  {expenses.map((entry) => (
                    <li key={entry.id}>
                      <ListRow
                        leading={<TypeIcon type="expense" />}
                        title={entry.description}
                        subtitle={`${entry.category}, ${day(entry.date)}`}
                        value={<Amount>{formatRupees(Number(entry.amount))}</Amount>}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : !expensesResult ? (
            <div role="status" aria-busy="true" aria-label="Loading expenses" className="grid gap-row">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-17" />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
