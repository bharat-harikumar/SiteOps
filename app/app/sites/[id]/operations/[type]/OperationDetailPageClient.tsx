"use client";

import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import CategoryGrid from "@/components/operations/CategoryGrid";
import EntryLogList from "@/components/operations/EntryLogList";
import { ListSummary } from "@/components/operations/ListSummary";
import { PeopleThisWeek } from "@/components/operations/PeopleThisWeek";
import { buildGroupedRows } from "@/components/operations/categoryView";
import { DATES, oneOf, sortField, stageField } from "@/components/operations/entryFilters";
import { type Entry, typeLabel } from "@/components/operations/entryFormat";
import { Amount } from "@/components/ui/Amount";
import { FilterBar } from "@/components/ui/FilterBar";
import { Segmented } from "@/components/ui/Segmented";
import { Card } from "@/components/ui/Surface";
import { ProgressBar } from "@/components/ui/marks/ProgressBar";
import { PageHeading, SectionHeading } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/db/queries/entries";
import { useNavRouter } from "@/lib/nav/useNavRouter";
import { activeFilters, filterQuery, type FilterValues } from "@/lib/ui/filters";
import { shortRupees } from "@/lib/ui/money";

type Filters = {
  from: string;
  to: string;
  category: string;
  workStage: string;
  sort: string;
};
type View = "days" | "types";

const KIND: Record<EntryType, string> = {
  labour: "work",
  material: "material",
  machinery: "machine",
  expense: "kind",
  incident: "kind",
};
const ONE_KIND: Record<EntryType, string> = {
  labour: "Type of work",
  material: "Material",
  machinery: "Machine",
  expense: "Kind of expense",
  incident: "Kind of incident",
};
// Added up, the costliest come first; day by day, the latest.
export const startSort = (view: View) => (view === "types" ? "highest_spend" : "newest");

export default function OperationDetailPageClient({
  site,
  siteId,
  type,
  initialEntries: entries,
  initialFilters: filters,
  categoryOptions,
  workStages,
  highlightId = null,
  initialView,
}: {
  site: { name: string };
  siteId: string;
  type: EntryType;
  initialEntries: Entry[];
  initialFilters: Filters;
  categoryOptions: string[];
  // Active admin-managed "Work Stage" names, in catalog order.
  workStages: string[];
  highlightId?: string | null;
  initialView: View;
}) {
  const router = useNavRouter();
  const pathname = usePathname();
  const [view, setView] = useState<View>(initialView);
  const hasCost = type !== "incident";

  const inside = [DATES, ...(hasCost ? [stageField(workStages)] : [])]; // What still applies one level down.
  const fieldsOf = (shown: View) => [...inside, oneOf("category", ONE_KIND[type], categoryOptions, "All"), sortField(startSort(shown), hasCost)];
  const fields = fieldsOf(view);

  function open(next: FilterValues, nextView: View) {
    const params = new URLSearchParams(filterQuery(fieldsOf(nextView), next));
    if (nextView === "days" && hasCost) params.set("view", "days");
    router.replace(params.size ? `${pathname}?${params}` : pathname);
  }

  const { totalSpend } = useMemo(
    () => buildGroupedRows(entries, type, filters.sort),
    [entries, type, filters.sort],
  );

  const list = (
    <>
      {hasCost && (
        <Segmented<View>
          label="Show entries"
          value={view}
          onChange={(next) => {
            setView(next);
            // An order nobody chose follows the view.
            open(filters.sort === startSort(view) ? { ...filters, sort: startSort(next) } : filters, next);
          }}
          options={[
            { value: "types", label: `By ${KIND[type]}` },
            { value: "days", label: "By day" },
          ]}
        />
      )}
      <FilterBar fields={fields} values={filters} onApply={(next) => open(next, view)} />
      <ListSummary count={entries.length} spend={hasCost ? totalSpend : null} limited filtered={activeFilters(fields.slice(0, -1), filters, null).length > 0} />
      {hasCost && view === "types" ? (
        <CategoryGrid entries={entries} type={type} siteId={siteId} sort={filters.sort} query={filterQuery(inside, filters)} />
      ) : (
        <EntryLogList
          type={type}
          entries={entries}
          sort={filters.sort}
          highlightId={highlightId}
          onDeleted={() => router.refresh()}
        />
      )}
    </>
  );

  // Labour and material have something to show beside the list; the rest is one column.
  const beside =
    type === "labour" ? (
      <PeopleThisWeek siteId={siteId} siteName={site.name} className="max-lg:order-last" />
    ) : type === "material" ? (
      <StageCostCard entries={entries} stages={workStages} />
    ) : null;

  return (
    <>
      <PageHeading title={typeLabel[type]} subtitle={site.name} />
      {beside ? (
        <div className="cols cols-aside">
          <div>{beside}</div>
          <div>{list}</div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl gap-card">{list}</div>
      )}
    </>
  );
}

/** What the materials shown cost per work stage. */
function StageCostCard({ entries, stages }: { entries: Entry[]; stages: string[] }) {
  const costs = stages
    .map((stage) => ({
      stage,
      total: entries.filter((entry) => entry.workStage === stage).reduce((sum, entry) => sum + Number(entry.cost ?? 0), 0),
    }))
    .filter((item) => item.total > 0);
  if (costs.length === 0) return null;
  const most = Math.max(...costs.map((item) => item.total));
  return (
    <Card className="grid gap-3.25 max-lg:order-last">
      <SectionHeading>Cost by work stage</SectionHeading>
      {costs.map(({ stage, total }) => (
        <div key={stage}>
          <p className="mb-1.75 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">{stage}</span>
            <span className="num font-medium">
              <Amount>{shortRupees(total)}</Amount>
            </span>
          </p>
          <div data-amount-chart="">
            <ProgressBar percent={(total / most) * 100} label={`${stage}, next to the costliest stage`} />
          </div>
        </div>
      ))}
    </Card>
  );
}
