"use client";

import { useState, type ReactNode } from "react";

import { WhereItWent } from "@/components/operations/WhereItWent";
import { Amount } from "@/components/ui/Amount";
import { Button } from "@/components/ui/Button";
import { Card, Tile } from "@/components/ui/Surface";
import { ProgressBar } from "@/components/ui/marks/ProgressBar";
import { TapeScale } from "@/components/ui/marks/TapeScale";
import { EmptyState, PageHeading, SectionHeading } from "@/components/ui/page-primitives";
import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import { countStages, progressOf, type SiteStages } from "@/lib/stages/progress";
import { formatRupees } from "@/lib/ui/money";

import { ChooseStagesSheet } from "./ChooseStagesSheet";
import { StageCard } from "./StageCard";
import { AddToList, StageStatus } from "./StageStatus";
import { costByType } from "./stageView";

export default function StageSummaryClient({
  siteId,
  siteName,
  siteStatus,
  budget,
  rows,
  stages,
}: {
  siteId: string;
  siteName: string;
  siteStatus: string;
  budget: number | null;
  rows: StageSummaryRow[];
  stages: SiteStages;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  const { listed } = stages;
  const rowOf = new Map(rows.filter((row) => row.kind === "stage").map((row) => [row.label, row]));
  const isListed = new Set(listed.map((item) => item.stage));
  const canList = new Set(stages.choices.map((choice) => choice.stage));
  const extra = rows.filter((row) => row.kind === "stage" && !isListed.has(row.label));
  const untagged = rows.filter((row) => row.kind !== "stage");

  const card = (row: StageSummaryRow, status?: ReactNode) => (
    <StageCard
      key={row.key}
      siteId={siteId}
      row={row}
      budget={budget}
      open={openKey === row.key}
      onToggle={() => setOpenKey(openKey === row.key ? null : row.key)}
      status={status}
    />
  );

  const tracked = rows.reduce((sum, row) => sum + row.total, 0);
  const used = budget ? Math.round((tracked / budget) * 100) : null;
  const parts = costByType(rows);

  return (
    <>
      <PageHeading title="Work stages" subtitle={siteName} />
      <div className="cols">
        <div>
          <StageProgress stages={stages} siteStatus={siteStatus} onChoose={() => setChoosing(true)} />
          <div className="grid gap-card max-lg:order-2">
            {listed.length > 0 && (
              <ul className="grid gap-card" aria-label="Stages of this job">
                {listed.map((item) => {
                  const row = rowOf.get(item.stage);
                  const status = <StageStatus siteId={siteId} item={item} siteLast={stages.lastDate} />;
                  return row ? (
                    card(row, status)
                  ) : (
                    <li key={item.stage} className="raised rounded-card">
                      <p className="px-card pt-card text-lg font-medium leading-tight tracking-tight [overflow-wrap:anywhere]">{item.stage}</p>
                      {status}
                    </li>
                  );
                })}
              </ul>
            )}
            {listed.length > 0 && extra.length > 0 && <SectionHeading>Also logged, not on the list</SectionHeading>}
            {rows.length === 0 && listed.length === 0 && (
              <EmptyState title="Nothing logged yet" hint="Costs show here once entries are logged for this site" />
            )}
            {extra.length + untagged.length > 0 && (
              <ul className="grid gap-card" aria-label={listed.length > 0 ? "Other costs" : "Costs by stage"}>
                {extra.map((row) =>
                  card(row, listed.length > 0 && canList.has(row.label) && <AddToList siteId={siteId} stage={row.label} listed={listed} />),
                )}
                {untagged.map((row) => card(row))}
              </ul>
            )}
          </div>
        </div>
        <div>
          <Tile>
            <p className="text-sm opacity-85">Total spent</p>
            <p className="num mb-3.5 mt-2 text-[2.375rem] font-medium leading-none tracking-tight [overflow-wrap:anywhere]">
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
            <WhereItWent parts={parts} />
          )}
        </div>
      </div>
      <ChooseStagesSheet open={choosing} onClose={() => setChoosing(false)} siteId={siteId} stages={stages} />
    </>
  );
}

function StageProgress({ stages, siteStatus, onChoose }: { stages: SiteStages; siteStatus: string; onChoose: () => void }) {
  const count = countStages(stages.listed);
  const percent = progressOf(siteStatus, count);
  return (
    // First on a phone too, above what it all cost.
    <Card className="grid gap-3.25 max-lg:-order-1">
      <SectionHeading
        aside={
          <Button variant="link" onClick={onChoose}>
            Choose stages
          </Button>
        }
      >
        {percent === null ? "No stages chosen" : `${percent}% finished`}
      </SectionHeading>
      {percent !== null && <ProgressBar percent={percent} label={`${percent}% of this job is finished`} />}
      <p className="text-sm text-ink-muted">
        {count.total > 0
          ? `${count.finished} of ${count.total} stages finished`
          : "Choose the stages of this job, and the app shows how much is finished."}
      </p>
    </Card>
  );
}
