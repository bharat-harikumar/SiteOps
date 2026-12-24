"use client";

import { useState } from "react";

import { Amount } from "@/components/ui/Amount";
import { Card, Tile } from "@/components/ui/Surface";
import { StackBar, StackKey } from "@/components/ui/marks/StackBar";
import { TapeScale } from "@/components/ui/marks/TapeScale";
import { EmptyState, PageHeading, SectionHeading } from "@/components/ui/page-primitives";
import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import { formatRupees, shortRupees } from "@/lib/ui/money";

import { StageCard } from "./StageCard";
import { costByType } from "./stageView";

export default function StageSummaryClient({
  siteId,
  siteName,
  budget,
  rows,
}: {
  siteId: string;
  siteName: string;
  budget: number | null;
  rows: StageSummaryRow[];
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);

  const tracked = rows.reduce((sum, row) => sum + row.total, 0);
  const used = budget ? Math.round((tracked / budget) * 100) : null;
  const parts = costByType(rows);

  return (
    <>
      <PageHeading title="Work stages" subtitle={siteName} />
      <div className="cols">
        <ul className="grid! gap-card max-lg:order-2">
          {rows.length === 0 && (
            <li>
              <EmptyState title="Nothing logged yet" hint="Costs show here once entries are logged for this site" />
            </li>
          )}
          {rows.map((row) => (
            <StageCard
              key={row.key}
              siteId={siteId}
              row={row}
              budget={budget}
              open={openKey === row.key}
              onToggle={() => setOpenKey(openKey === row.key ? null : row.key)}
            />
          ))}
        </ul>
        <div>
          <Tile>
            <p className="text-sm opacity-85">Tracked so far</p>
            <p className="num mb-3.5 mt-2 text-[2.375rem] font-medium leading-none tracking-tight">
              <Amount>{formatRupees(tracked)}</Amount>
            </p>
            {used !== null && budget ? (
              <>
                <div data-amount-chart="">
                  <TapeScale fine percent={used} label={`${used}% of the budget`} />
                </div>
                <p className="mt-2.5 text-sm opacity-85">
                  <Amount mask="**%">{`${used}%`}</Amount> of the <Amount>{formatRupees(budget)}</Amount> budget
                </p>
              </>
            ) : (
              <p className="text-sm opacity-85">No budget set</p>
            )}
          </Tile>
          {tracked > 0 && (
            <Card className="grid gap-3.5">
              <SectionHeading>Where it went</SectionHeading>
              <div data-amount-chart="">
                <StackBar label="Labour, material, machinery and expense, as shares of the total" parts={parts} />
              </div>
              <StackKey parts={parts.map((part) => ({ ...part, display: <Amount mask="₹ **">{shortRupees(part.value)}</Amount> }))} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
