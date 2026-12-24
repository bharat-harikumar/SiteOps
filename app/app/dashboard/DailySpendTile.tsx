'use client';

import { RotateCw } from 'lucide-react';

import { Amount } from '@/components/ui/Amount';
import { Button } from '@/components/ui/Button';
import { Tile } from '@/components/ui/Surface';
import { CapsuleBars } from '@/components/ui/marks/CapsuleBars';
import type { DailySpend } from '@/lib/db/queries/dailySpend';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { useLocalToday } from '@/lib/ui/useLocalToday';
import { compactRupees, formatRupees } from '@/lib/ui/money';

import { spendColumns } from './homeView';

/** Today's spend across every active site, and the week behind it. */
export function DailySpendTile() {
  const today = useLocalToday();
  const { data, error, mutate, isValidating } = useApiQuery<DailySpend>(
    today && `/api/dashboard/daily-spend?to=${today}`,
  );
  const columns = data && today ? spendColumns(data.days, today) : null;

  return (
    // One height for loading, failed and loaded, so the page below never moves.
    <Tile className="flex min-h-54 flex-col">
      {columns ? (
        <>
          <p className="num text-[2.375rem] font-semibold leading-none tracking-tight">
            <Amount>{formatRupees(columns.at(-1)?.value ?? 0)}</Amount>
          </p>
          <h2 className="mt-2 text-sm opacity-85">Spent today, all sites</h2>
          <div className="mt-auto pt-4" data-amount-chart="">
            <CapsuleBars
              label="Spent per day, last 7 days"
              showValues
              items={columns.map((column) => ({
                ...column,
                display: <Amount mask="••">{compactRupees(column.value)}</Amount>,
              }))}
            />
          </div>
        </>
      ) : error ? (
        <div className="my-auto text-center">
          <h2 className="font-semibold">Spend not available</h2>
          <p className="mb-4 mt-1 text-sm opacity-85">Check your connection and try again.</p>
          <Button variant="raised" size="sm" icon={RotateCw} loading={isValidating} onClick={() => void mutate()}>
            Try again
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm opacity-85">
          Loading today&apos;s spend…
        </p>
      )}
    </Tile>
  );
}
