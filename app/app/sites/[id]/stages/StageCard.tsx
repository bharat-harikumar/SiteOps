import { ChevronRight } from "lucide-react";

import { formatCurrency } from "@/components/operations/entryFormat";
import { Amount } from "@/components/ui/Amount";
import { ProgressBar } from "@/components/ui/marks/ProgressBar";
import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import type { StageCompositionRow, StageEntryType } from "@/lib/db/queries/stageSummary";

const TYPE_LABELS: Record<StageEntryType, string> = {
  material: "Material",
  labour: "Labour",
  machinery: "Machinery",
  expense: "Expense",
};

const TYPE_ORDER: StageEntryType[] = ["material", "labour", "machinery", "expense"];

// One split-labour role line under a labour composition row. Rendered only when
// the role has heads on it — a stage where every entry used the ordinary
// people_count × wage path shows no sub-lines at all.
function ManpowerLine({
  role,
  count,
  salary,
}: {
  role: "Mason" | "Helper";
  count: number | null;
  salary: number | null;
}) {
  if (!count) return null;
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        • {role} · {count} {count === 1 ? "Person" : "People"}
      </span>
      <span className="num shrink-0">
        <Amount>{formatCurrency(salary ?? 0)}</Amount>
      </span>
    </div>
  );
}

function span(row: StageSummaryRow) {
  if (!row.firstDate) return "No dated entries";
  return row.firstDate === row.lastDate
    ? row.firstDate
    : `${row.firstDate} → ${row.lastDate}`;
}

/** One stage: its total and share, and on tap what it was spent on. */
export function StageCard({
  row,
  budget,
  tracked,
  open,
  loading,
  detail,
  onToggle,
}: {
  row: StageSummaryRow;
  budget: number | null;
  /** All stages together: the bar shows this stage's share of it. */
  tracked: number;
  open: boolean;
  loading: boolean;
  detail: StageCompositionRow[] | undefined;
  onToggle: () => void;
}) {
  const stage = row.kind === "stage";
  return (
    <li className={`rounded-card ${stage ? "raised-sm" : "border border-dashed border-field-line"}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="grid w-full gap-3 rounded-card p-card text-left">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 flex-1">
            <span className={`block font-semibold [overflow-wrap:anywhere] ${stage ? "text-ink" : "text-ink-muted"}`}>
              {row.label}
            </span>
            <span className="mt-1 block text-sm text-ink-muted">
              {/* Derived from entry dates — stages have no tracked start/end. */}
              {span(row)} · {row.entryCount.toLocaleString("en-IN")}{" "}
              {row.entryCount === 1 ? "entry" : "entries"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="grid justify-items-end gap-1 text-right">
              <span className="num text-lg font-semibold leading-none text-ink">
                <Amount>{formatCurrency(row.total)}</Amount>
              </span>
              {budget ? (
                <span className="text-xs text-ink-muted">
                  <Amount mask="**%">{`${((row.total / budget) * 100).toFixed(1)}%`}</Amount> of budget
                </span>
              ) : null}
            </span>
            <ChevronRight
              className={`size-5 text-ink-muted transition-transform duration-[120ms] ${open ? "rotate-90" : ""}`}
              strokeWidth={1.7}
              aria-hidden
            />
          </span>
        </span>

        {row.total > 0 && (
          <span className="block" data-amount-chart="">
            <ProgressBar percent={(row.total / tracked) * 100} label={`${row.label}: share of tracked spend`} />
          </span>
        )}

        <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
          {TYPE_ORDER.filter((t) => row.byType[t] > 0).map((t) => (
            <span key={t}>
              {TYPE_LABELS[t]} <Amount>{formatCurrency(row.byType[t])}</Amount>
            </span>
          ))}
        </span>
      </button>

      {open && (
        <div className="grid gap-2 border-t border-line p-card text-sm">
          {loading && <p className="text-ink-muted">Loading…</p>}
          {!loading && !detail && <p className="text-danger">Could not load the breakdown. Tap to retry.</p>}
          {detail?.length === 0 && <p className="text-ink-muted">No material or labour entries in this stage</p>}
          {detail?.map((d) => (
            <div key={`${d.entryType}-${d.name}`} className="grid gap-0.5">
              <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 font-medium text-ink [overflow-wrap:anywhere]">
                  {d.name}
                  <span className="font-normal text-ink-muted">
                    {d.quantity != null && d.unit ? ` · ${d.quantity} ${d.unit}` : ""}
                    {d.headCount ? ` · ${d.headCount} heads` : ""}
                  </span>
                </span>
                <span className="num shrink-0 font-semibold text-ink">
                  <Amount>{formatCurrency(d.spend)}</Amount>
                </span>
              </div>

              {d.masonCount || d.helperCount ? (
                <div className="grid gap-0.5 pl-4 text-ink-muted">
                  <ManpowerLine role="Mason" count={d.masonCount} salary={d.masonSalary} />
                  <ManpowerLine role="Helper" count={d.helperCount} salary={d.helperSalary} />
                </div>
              ) : null}

              {d.otSpend ? (
                <div className="flex items-baseline justify-between gap-4 pl-4 text-ink-muted">
                  <span>• Overtime (included)</span>
                  <span className="num shrink-0">
                    <Amount>{formatCurrency(d.otSpend)}</Amount>
                  </span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
