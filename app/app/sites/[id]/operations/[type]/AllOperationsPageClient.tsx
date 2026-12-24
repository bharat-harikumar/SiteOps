"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { EntryDays, type Day } from "@/components/operations/EntryDays";
import { FilterBar } from "@/components/operations/FilterBar";
import { SortField } from "@/components/operations/FilterFields";
import { ListSummary } from "@/components/operations/ListSummary";
import {
  boundaryIdsFor,
  buildApplyFiltersUrl,
  canApplyFilters,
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
import { countActiveFilters } from "@/components/operations/filterCount";
import { Amount } from "@/components/ui/Amount";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { StackBar, StackKey } from "@/components/ui/marks/StackBar";
import { EmptyState, PageHeading, SectionHeading } from "@/components/ui/page-primitives";
import { requestJson } from "@/lib/http/client";
import { useNavRouter } from "@/lib/nav/useNavRouter";
import { shortRupees } from "@/lib/ui/money";
import { notifyError } from "@/lib/ui/toast";

// Matches the per-type limit the server page requests; a short page therefore
// means that type is exhausted.
const PAGE_SIZE = 200;

type Site = { name: string };

type Filters = {
  from: string;
  to: string;
  sort: AllOperationsSort;
  types: SpendType[];
  adjustedRange: boolean;
};

type Props = {
  site: Site;
  siteId: string;
  initialRows: CombinedRow[];
  initialFilters: Filters;
  capped: SpendType[];
  highlightId?: string | null;
};

export default function AllOperationsPageClient({
  site,
  siteId,
  initialRows,
  initialFilters,
  capped,
  highlightId = null,
}: Props) {
  const router = useNavRouter();
  const [filters, setFilters] = useState({
    from: initialFilters.from,
    to: initialFilters.to,
    sort: initialFilters.sort,
  });
  const startTypes = () => new Set<SpendType>(initialFilters.types.length > 0 ? initialFilters.types : SPEND_TYPES);
  const [enabledTypes, setEnabledTypes] = useState(startTypes);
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

  function toggleType(type: SpendType) {
    setEnabledTypes((current) => {
      const next = new Set(current);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }

  function clearFilters() {
    setFilters({ from: "", to: "", sort: "newest" });
    setEnabledTypes(new Set(SPEND_TYPES));
    router.replace(`/app/sites/${siteId}/operations/all`);
  }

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
  const appliedTypes = initialFilters.types.length > 0 && initialFilters.types.length < SPEND_TYPES.length ? 1 : 0;
  const capNames = cappedTypes.map((type) => typeLabel[type].toLowerCase()).join(", ");

  return (
    <>
      <PageHeading title="All entries" subtitle={site.name} />
      <div className="cols cols-aside">
        <div>
          {grandTotal > 0 && (
            <Card className="grid gap-3.5">
              <SectionHeading>Where it went</SectionHeading>
              <div data-amount-chart="">
                <StackBar label="Labour, material, machinery and expense, as shares of the total" parts={parts} />
              </div>
              <StackKey parts={parts.map((part) => ({ ...part, display: <Amount mask="₹ **">{shortRupees(part.value)}</Amount> }))} />
            </Card>
          )}
        </div>

        <div>
          <FilterBar
            applied={initialFilters}
            range={filters}
            onRange={(range) => setFilters((state) => ({ ...state, ...range }))}
            activeCount={countActiveFilters({ from: "", to: "", sort: initialFilters.sort }, appliedTypes)}
            canApply={canApplyFilters(enabledTypes)}
            onApply={() => router.replace(buildApplyFiltersUrl(siteId, filters, enabledTypes))}
            onClear={clearFilters}
            onDismiss={() => {
              setFilters({ from: initialFilters.from, to: initialFilters.to, sort: initialFilters.sort });
              setEnabledTypes(startTypes());
            }}
          >
            <div className="grid gap-1.75" role="group" aria-label="Kinds of entry">
              <p className="text-sm text-ink-muted" aria-hidden="true">
                Kinds of entry
              </p>
              <div className="flex flex-wrap gap-2.25">
                {SPEND_TYPES.map((type) => {
                  const on = enabledTypes.has(type);
                  return (
                    <Button key={type} size="sm" variant={on ? "solid" : "raised"} aria-pressed={on} onClick={() => toggleType(type)}>
                      {typeLabel[type]}
                    </Button>
                  );
                })}
              </div>
              {!canApplyFilters(enabledTypes) && (
                <p role="alert" className="text-sm font-medium text-danger">
                  Choose at least one kind
                </p>
              )}
            </div>
            <SortField value={filters.sort} onChange={(sort) => setFilters((state) => ({ ...state, sort: sort as AllOperationsSort }))} withSpend />
          </FilterBar>

          {initialFilters.adjustedRange && (
            <p role="status" className="rounded-card bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
              The first date was after the last, so they were swapped.
            </p>
          )}

          <ListSummary count={visibleLogCount} spend={grandTotal} />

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
