import { Amount } from "@/components/ui/Amount";
import { StackBar, StackKey } from "@/components/ui/marks/StackBar";
import { ErrorNotice } from "@/components/ui/page-primitives";
import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import type { StageCompositionRow } from "@/lib/db/queries/stageSummary";
import { useApiQuery } from "@/lib/http/useApiQuery";
import { formatRupees, shortRupees } from "@/lib/ui/money";
import { useLocalToday } from "@/lib/ui/useLocalToday";
import type { ReactNode } from "react";

import { COST_TYPES, stageSpan, workDone } from "./stageView";

/** One stage: its total and what it went on. A tap opens every work and material in it. */
export function StageCard({
  siteId,
  row,
  budget,
  open,
  onToggle,
  status,
}: {
  siteId: string;
  row: StageSummaryRow;
  budget: number | null;
  open: boolean;
  onToggle: () => void;
  /** Where the stage stands, with its own button. */
  status?: ReactNode;
}) {
  const today = useLocalToday();
  const { data, error, mutate } = useApiQuery<{ rows?: StageCompositionRow[] }>(
    open ? `/api/sites/${siteId}/stages/${encodeURIComponent(row.key)}` : null,
  );
  const parts = COST_TYPES.map((type) => ({ ...type, value: row.byType[type.key] }));

  return (
    <li className="raised overflow-hidden rounded-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-1 gap-3.5 rounded-card p-card text-left -outline-offset-2"
      >
        <span className="flex flex-wrap items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-lg font-medium leading-tight tracking-tight [overflow-wrap:anywhere]">{row.label}</span>
            <span className="mt-0.75 block text-sm text-ink-muted">
              {stageSpan(row.firstDate, row.lastDate, today)}, {row.entryCount.toLocaleString("en-IN")}{" "}
              {row.entryCount === 1 ? "entry" : "entries"}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="num block text-xl font-medium leading-none tracking-tight">
              <Amount>{formatRupees(row.total)}</Amount>
            </span>
            {budget ? (
              <span className="mt-1.25 block text-sm text-ink-muted">
                <Amount mask="**%">{`${((row.total / budget) * 100).toFixed(1)}%`}</Amount> of budget
              </span>
            ) : null}
          </span>
        </span>
        {row.total > 0 && (
          <span className="block" data-amount-chart="">
            <StackBar slim label={`${row.label}: labour, material, machinery and expense`} parts={parts} />
          </span>
        )}
      </button>
      {status}

      {open && (
        <div className="border-t border-line px-card pb-card pt-3.5">
          <StackKey parts={parts.map((part) => ({ ...part, display: <Amount mask="₹ **">{shortRupees(part.value)}</Amount> }))} />
          <div className="mt-3.5 grid gap-2.5">
            {error ? (
              <ErrorNotice message="The details didn't load." onRetry={() => void mutate()} />
            ) : !data ? (
              <p role="status" className="text-sm text-ink-muted">Loading details…</p>
            ) : (
              data.rows?.map((item) => (
                <div key={`${item.entryType}-${item.name}`} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="block font-semibold leading-tight">{item.name}</span>
                    <span className="block text-sm text-ink-muted">
                      {workDone(item)}
                      {item.otSpend ? (
                        <>
                          , <Amount>{formatRupees(item.otSpend)}</Amount> overtime included
                        </>
                      ) : null}
                    </span>
                  </span>
                  <span className="num shrink-0 font-medium">
                    <Amount>{formatRupees(item.spend)}</Amount>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </li>
  );
}
