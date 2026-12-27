"use client";

import { useDeferredValue, useMemo, useState } from "react";

import EntryLogList from "@/components/operations/EntryLogList";
import { ListSummary } from "@/components/operations/ListSummary";
import ManpowerProgress from "@/components/operations/ManpowerProgress";
import { buildGroupedRows, buildMaterialQuantityTotals, entryMatchesSearch } from "@/components/operations/categoryView";
import { DATES, sortField, stageField } from "@/components/operations/entryFilters";
import { type Entry, formatQuantityTotals } from "@/components/operations/entryFormat";
import { FilterBar } from "@/components/ui/FilterBar";
import { SearchInput } from "@/components/ui/SearchInput";
import { PageHeading } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/db/queries/entries";
import type { LabourProgress } from "@/lib/db/queries/labourTargets";
import { useNavRouter } from "@/lib/nav/useNavRouter";
import { activeFilters, filterQuery } from "@/lib/ui/filters";

type Filters = {
  from: string;
  to: string;
  workStage: string;
  sort: string;
};

/** Every entry of one work type, material, machine or expense category. */
export default function CategoryDetailPageClient({
  site,
  siteId,
  type,
  category,
  initialEntries,
  initialFilters: filters,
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
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search); // Typing stays quick on a long list.

  const shown = useMemo(
    () => initialEntries.filter((entry) => entryMatchesSearch(entry, type, query)),
    [initialEntries, type, query],
  );
  const { totalSpend } = useMemo(() => buildGroupedRows(shown, type, filters.sort), [shown, type, filters.sort]);
  const quantity = useMemo(
    () => (type === "material" ? formatQuantityTotals(buildMaterialQuantityTotals(shown)) : null),
    [shown, type],
  );

  const fields = [DATES, stageField(workStages), sortField("newest")];
  const base = `/app/sites/${siteId}/operations/${type}/${encodeURIComponent(category)}`;

  const list = (
    <>
      <FilterBar
        fields={fields}
        values={filters}
        onApply={(next) => {
          const params = filterQuery(fields, next);
          router.replace(params ? `${base}?${params}` : base);
        }}
      />
      {initialEntries.length > 5 && (
        <SearchInput label="Search remarks and amounts" placeholder="Search remarks or amount" value={search} onChange={setSearch} />
      )}
      <ListSummary count={shown.length} spend={totalSpend} extra={quantity} limited filtered={Boolean(query.trim()) || activeFilters(fields.slice(0, -1), filters, null).length > 0} />
      <EntryLogList
        type={type}
        entries={shown}
        sort={filters.sort}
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
