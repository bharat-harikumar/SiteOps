"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { EntryDays, type Day } from "@/components/operations/EntryDays";
import { ListSummary } from "@/components/operations/ListSummary";
import {
  boundaryIdsFor,
  canLoadMore,
  deriveOperationsView,
  mergeLoadedRows,
  type AllOperationsSort,
} from "@/components/operations/allOperationsView";
import { confirmEntryDelete } from "@/components/operations/confirmEntryDelete";
import {
  buildCombinedRows,
  SPEND_TYPES,
  typeLabel,
  type CombinedRow,
  type EntryType,
  type SpendType,
} from "@/components/operations/entryFormat";
import { DATES, KINDS, sortField, stageField } from "@/components/operations/entryFilters";
import { WhereItWent } from "@/components/operations/WhereItWent";
import { Button } from "@/components/ui/Button";
import { FilterBar } from "@/components/ui/FilterBar";
import { EmptyState, PageHeading } from "@/components/ui/page-primitives";
import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { useNavRouter } from "@/lib/nav/useNavRouter";
import { activeFilters, filterQuery } from "@/lib/ui/filters";
import { notifyError } from "@/lib/ui/toast";

// Matches the per-type limit the server page requests; a short page therefore
// means that type is exhausted.
const PAGE_SIZE = 200;

type Site = { name: string };

type Filters = {
  from: string;
  to: string;
  sort: AllOperationsSort;
  workStage: string;
  /** Empty means all. */
  types: SpendType[];
};

type Props = {
  site: Site;
  siteId: string;
  initialRows: CombinedRow[];
  initialFilters: Filters;
  capped: SpendType[];
  highlightId?: string | null;
  // Active admin-managed "Work Stage" names, in catalog order.
  workStages: string[];
};

export default function AllOperationsPageClient({
  site,
  siteId,
  initialRows,
  initialFilters: filters,
  capped,
  highlightId = null,
  workStages,
}: Props) {
  const router = useNavRouter();
  const enabledTypes = useMemo(() => new Set<SpendType>(filters.types.length > 0 ? filters.types : SPEND_TYPES), [filters.types]);
  const fields = [DATES, KINDS, stageField(workStages), sortField("newest")];
  const values = { ...filters, types: filters.types.join(",") };
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Local working copy of the SSR rows so delete can remove a row instantly
  // (optimistic) and roll back on error, and so "Load more" can append. Re-synced
  // whenever the server sends a fresh list (filter navigation).
  const [rows, setRows] = useState(initialRows);
  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  // `capped` starts as the server's per-type cap report and shrinks as pages are
  // loaded: a type that returns a short page has nothing left, so its banner
  // (and its share of "Load more") goes away.
  const [cappedTypes, setCappedTypes] = useState<SpendType[]>(capped);
  useEffect(() => {
    setCappedTypes(capped);
  }, [capped]);
  const [loadingMore, setLoadingMore] = useState(false);

  const { grandTotal, visibleLogCount, groupedRows } = useMemo(
    () => deriveOperationsView(rows, enabledTypes, filters.sort),
    [rows, enabledTypes, filters.sort],
  );

  async function handleDelete(row: { id: string; type: EntryType }) {
    if (!(await confirmEntryDelete())) return;

    setDeletingId(row.id);
    const prevRows = rows;
    setRows((current) => current.filter((item) => item.id !== row.id || item.type !== row.type));
    const res = await requestJson<null>(`/api/entries/${row.id}?type=${row.type}`, { method: "DELETE" });
    setDeletingId(null);

    if (!res.ok) {
      setRows(prevRows);
      notifyError(res);
      return;
    }

    toast.success("Entry deleted");
    void refreshHome();
    // No router.refresh(): grandTotal / visibleLogCount / groupedRows are all
    // derived client-side from `rows`, which the optimistic update above has
    // already corrected. Refreshing re-ran the full five-table SSR fetch for
    // nothing. `capped` (the 200-row banner) is server-derived and may be one
    // row stale until the next navigation — accepted; it is advisory only.
  }

  // Keyset "load more": one request per still-capped type, continuing from the
  // last row already loaded for it. The server re-applies the site scope and the
  // same filters, so this only ever extends the current view.
  async function handleLoadMore() {
    const boundaries = boundaryIdsFor(rows, cappedTypes);
    const types = Object.keys(boundaries) as SpendType[];
    if (types.length === 0) return;

    setLoadingMore(true);
    const params = (type: SpendType) => {
      const qs = new URLSearchParams({ type, sort: filters.sort, limit: String(PAGE_SIZE) });
      qs.set("after", String(boundaries[type]));
      if (filters.from) qs.set("from", filters.from);
      if (filters.to) qs.set("to", filters.to);
      if (filters.workStage) qs.set("workStage", filters.workStage);
      return qs.toString();
    };

    const results = await Promise.all(
      types.map(async (type) => ({
        type,
        res: await requestJson<Record<string, unknown>[]>(`/api/sites/${siteId}/entries?${params(type)}`),
      })),
    );
    setLoadingMore(false);

    const failed = results.find((result) => !result.res.ok);
    if (failed && !failed.res.ok) {
      notifyError(failed.res);
      return;
    }

    const grouped = { labour: [], material: [], machinery: [], expense: [] } as Record<
      SpendType,
      Record<string, unknown>[]
    >;
    const exhausted: SpendType[] = [];
    for (const { type, res } of results) {
      const page = res.ok ? (res.data ?? []) : [];
      grouped[type] = page;
      if (page.length < PAGE_SIZE) exhausted.push(type);
    }

    setRows((current) => mergeLoadedRows(current, buildCombinedRows(grouped)));
    setCappedTypes((current) => current.filter((type) => !exhausted.includes(type)));
  }

  const days: Day[] = groupedRows.map(({ date, rows: dayRows, dayTotal }) => ({ date, total: dayTotal, rows: dayRows }));
  const parts = SPEND_TYPES.map((type) => ({
    key: type,
    label: typeLabel[type],
    value: rows.filter((row) => row.type === type && enabledTypes.has(type)).reduce((sum, row) => sum + row.spend, 0),
  }));
  const capNames = cappedTypes.map((type) => typeLabel[type].toLowerCase()).join(", ");

  return (
    <>
      <PageHeading title="All operations" subtitle={site.name} />
      <div className="cols cols-aside">
        <div>
          {grandTotal > 0 && (
            <WhereItWent parts={parts} />
          )}
        </div>

        <div>
          <FilterBar
            fields={fields}
            values={values}
            onApply={(next) => {
              const params = filterQuery(fields, next);
              router.replace(`/app/sites/${siteId}/operations/all${params && `?${params}`}`);
            }}
          />

          <ListSummary count={visibleLogCount} spend={grandTotal} partial={cappedTypes.length > 0} filtered={activeFilters(fields.slice(0, -1), values, null).length > 0} />

          {days.length === 0 ? (
            <EmptyState title="Nothing here" hint="No entries match. Try other dates, or clear the filters" />
          ) : (
            <EntryDays
              days={days}
              showType
              highlightId={highlightId}
              deletingId={deletingId}
              onDelete={(row) => void handleDelete(row)}
            />
          )}

          {cappedTypes.length > 0 &&
            (canLoadMore(filters.sort, cappedTypes) ? (
              <Button variant="raised" loading={loadingMore} onClick={() => void handleLoadMore()}>
                Load older entries
              </Button>
            ) : (
              // Spend sorts order the page after the limit, so paging past the cap
              // would give a list that is only sorted within each page.
              <p className="text-sm text-ink-muted">
                Only the latest {PAGE_SIZE} are shown for {capNames}. Pick dates, or order by date, to see more.
              </p>
            ))}
        </div>
      </div>
    </>
  );
}
