"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";

import EntryLogList from "@/components/operations/EntryLogList";
import { FilterBar } from "@/components/operations/FilterBar";
import { SortField, StageField } from "@/components/operations/FilterFields";
import { ListSummary } from "@/components/operations/ListSummary";
import ManpowerProgress from "@/components/operations/ManpowerProgress";
import { buildGroupedRows, buildMaterialQuantityTotals, entryMatchesSearch } from "@/components/operations/categoryView";
import { type Entry, formatQuantityTotals } from "@/components/operations/entryFormat";
import { countActiveFilters } from "@/components/operations/filterCount";
import { TextInput } from "@/components/ui/Field";
import { PageHeading } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/db/queries/entries";
import type { LabourProgress } from "@/lib/db/queries/labourTargets";
import { useNavRouter } from "@/lib/nav/useNavRouter";

type Filters = {
  from: string;
  to: string;
  workStage: string;
  sort: string;
};

const NO_FILTERS: Filters = { from: "", to: "", workStage: "", sort: "newest" };

/** Every entry of one work type, material, machine or expense category. */
export default function CategoryDetailPageClient({
  site,
  siteId,
  type,
  category,
  initialEntries,
  initialFilters,
  highlightId = null,
  manpower = null,
  workStages,
}: {
  site: { name: string };
  siteId: string;
  type: EntryType;
  category: string;
  initialEntries: Entry[];
  initialFilters: Filters;
  highlightId?: string | null;
  // Set only for labour categories.
  manpower?: LabourProgress | null;
  // Active admin-managed "Work Stage" names, in catalog order.
  workStages: string[];
}) {
  const router = useNavRouter();
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search); // Typing stays quick on a long list.

  const shown = useMemo(
    () => initialEntries.filter((entry) => entryMatchesSearch(entry, type, query)),
    [initialEntries, type, query],
  );
  const { totalSpend } = useMemo(() => buildGroupedRows(shown, type, initialFilters.sort), [shown, type, initialFilters.sort]);
  const quantity = useMemo(
    () => (type === "material" ? formatQuantityTotals(buildMaterialQuantityTotals(shown)) : null),
    [shown, type],
  );

  function open(next: Filters) {
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.workStage) params.set("workStage", next.workStage);
    if (next.sort !== "newest") params.set("sort", next.sort);
    const base = `/app/sites/${siteId}/operations/${type}/${encodeURIComponent(category)}`;
    router.replace(params.size ? `${base}?${params}` : base);
  }
  const set = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));

  const list = (
    <>
      <FilterBar
        applied={initialFilters}
        range={filters}
        onRange={set}
        activeCount={countActiveFilters({ ...initialFilters, from: "", to: "" })}
        onApply={() => open(filters)}
        onClear={() => {
          setFilters(NO_FILTERS);
          open(NO_FILTERS);
        }}
        onDismiss={() => setFilters(initialFilters)}
      >
        <StageField value={filters.workStage} onChange={(workStage) => set({ workStage })} stages={workStages} />
        <SortField value={filters.sort} onChange={(sort) => set({ sort })} withSpend />
      </FilterBar>
      {initialEntries.length > 5 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-3.75 size-5 text-ink-muted" strokeWidth={1.7} aria-hidden />
          <TextInput
            type="search"
            enterKeyHint="search"
            aria-label="Search remarks and amounts"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search remarks or amount"
            className="pl-11.5"
          />
        </div>
      )}
      <ListSummary count={shown.length} spend={totalSpend} extra={quantity} limited />
      <EntryLogList
        type={type}
        entries={shown}
        sort={initialFilters.sort}
        highlightId={highlightId}
        onDeleted={() => router.refresh()}
      />
    </>
  );

  return (
    <>
      <PageHeading title={category} subtitle={site.name} />
      {manpower ? (
        <div className="cols cols-aside">
          <div>
            <ManpowerProgress siteId={siteId} workType={category} initial={manpower} />
          </div>
          <div>{list}</div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl gap-card">{list}</div>
      )}
    </>
  );
}
