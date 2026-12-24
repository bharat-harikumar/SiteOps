"use client";

import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import CategoryGrid from "@/components/operations/CategoryGrid";
import EntryLogList from "@/components/operations/EntryLogList";
import { FilterBar } from "@/components/operations/FilterBar";
import { SortField, StageField } from "@/components/operations/FilterFields";
import { ListSummary } from "@/components/operations/ListSummary";
import { PeopleThisWeek } from "@/components/operations/PeopleThisWeek";
import { buildGroupedRows } from "@/components/operations/categoryView";
import { type Entry, typeLabel } from "@/components/operations/entryFormat";
import { countActiveFilters } from "@/components/operations/filterCount";
import { Amount } from "@/components/ui/Amount";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/ui/Surface";
import { ProgressBar } from "@/components/ui/marks/ProgressBar";
import { PageHeading, SectionHeading } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/db/queries/entries";
import { useNavRouter } from "@/lib/nav/useNavRouter";
import { shortRupees } from "@/lib/ui/money";

type Filters = {
  from: string;
  to: string;
  category: string;
  workStage: string;
  sort: string;
};
type View = "days" | "types";

const NO_FILTERS: Filters = { from: "", to: "", category: "", workStage: "", sort: "newest" };
const KIND: Record<EntryType, string> = {
  labour: "work",
  material: "material",
  machinery: "machine",
  expense: "kind",
  incident: "kind",
};

export default function OperationDetailPageClient({
  site,
  siteId,
  type,
  initialEntries: entries,
  initialFilters,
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
  const [filters, setFilters] = useState(initialFilters);
  const [view, setView] = useState<View>(initialView);
  const hasCost = type !== "incident";

  function open(next: Filters, nextView: View) {
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.category) params.set("category", next.category);
    if (next.workStage) params.set("workStage", next.workStage);
    if (next.sort !== "newest") params.set("sort", next.sort);
    if (nextView === "types") params.set("view", "types");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  const { totalSpend } = useMemo(
    () => buildGroupedRows(entries, type, initialFilters.sort),
    [entries, type, initialFilters.sort],
  );
  const set = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));

  const list = (
    <>
      {hasCost && (
        <Segmented<View>
          label="Show entries"
          value={view}
          onChange={(next) => {
            setView(next);
            open(initialFilters, next);
          }}
          options={[
            { value: "days", label: "By day" },
            { value: "types", label: `By ${KIND[type]}` },
          ]}
        />
      )}
      <FilterBar
        applied={initialFilters}
        range={filters}
        onRange={set}
        activeCount={countActiveFilters({ ...initialFilters, from: "", to: "" }, initialFilters.category ? 1 : 0)}
        onApply={() => open(filters, view)}
        onClear={() => {
          setFilters(NO_FILTERS);
          open(NO_FILTERS, view);
        }}
        onDismiss={() => setFilters(initialFilters)}
      >
        <Field id="filter-category" label={`Only one ${KIND[type]}`}>
          <Select
            id="filter-category"
            value={filters.category}
            onChange={(category) => set({ category })}
            options={[
              { value: "", label: "All" },
              ...Array.from(new Set(filters.category ? [filters.category, ...categoryOptions] : categoryOptions)).map((option) => ({
                value: option,
                label: option,
              })),
            ]}
          />
        </Field>
        {hasCost && <StageField value={filters.workStage} onChange={(workStage) => set({ workStage })} stages={workStages} />}
        <SortField value={filters.sort} onChange={(sort) => set({ sort })} withSpend={hasCost} />
      </FilterBar>
      <ListSummary count={entries.length} spend={hasCost ? totalSpend : null} limited />
      {hasCost && view === "types" ? (
        <CategoryGrid entries={entries} type={type} siteId={siteId} />
      ) : (
        <EntryLogList
          type={type}
          entries={entries}
          sort={initialFilters.sort}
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
