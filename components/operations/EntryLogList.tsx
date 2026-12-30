"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/db/queries/entries";
import { refreshHome } from "@/lib/client/home";
import { requestJson } from "@/lib/http/client";
import { notifyError } from "@/lib/ui/toast";

import { buildGroupedRows } from "./categoryView";
import { confirmEntryDelete } from "./confirmEntryDelete";
import { EntryDays, type Day, type DayRow } from "./EntryDays";
import { type Entry, entryId, gridCategoryKey } from "./entryFormat";

/** The entries of one kind, by day. */
export default function EntryLogList({
  type,
  entries: entriesProp,
  sort,
  highlightId = null,
  onDeleted,
}: {
  type: EntryType;
  entries: Entry[];
  sort: string;
  highlightId?: string | null;
  onDeleted?: () => void;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Local working copy so delete can remove a row instantly (optimistic)
  // and roll back on error. Re-synced whenever the caller sends a fresh list.
  const [entries, setEntries] = useState(entriesProp);
  useEffect(() => {
    setEntries(entriesProp);
  }, [entriesProp]);

  const days = useMemo<Day[]>(() => {
    const { groupedRows, runningTotals } = buildGroupedRows(entries, type, sort);
    return groupedRows.map(({ date, rows }) => ({
      date,
      total: rows.reduce((sum, row) => sum + row.total, 0),
      rows: rows.map((row) => {
        const id = String(entryId(row.primary, type) ?? `${date}|${gridCategoryKey(row.primary, type)}`);
        return { id, type, entry: row.primary, spend: row.total, soFar: type === "incident" ? undefined : runningTotals.get(id) };
      }),
    }));
  }, [entries, type, sort]);

  async function handleDelete(row: DayRow) {
    if (!(await confirmEntryDelete())) return;
    setDeletingId(row.id);
    // Optimistic: drop the row now, restore it if the server rejects.
    const prevEntries = entries;
    setEntries((current) => current.filter((item) => entryId(item, type) !== row.id));
    const res = await requestJson<null>(`/api/entries/${row.id}?type=${type}`, { method: "DELETE" });
    setDeletingId(null);
    if (!res.ok) {
      setEntries(prevEntries);
      notifyError(res);
      return;
    }
    toast.success("Entry deleted");
    void refreshHome();
    onDeleted?.();
  }

  if (days.length === 0) return <EmptyState title="Nothing here" hint="No entries match. Try other dates, or clear the filters" />;
  return <EntryDays days={days} highlightId={highlightId} deletingId={deletingId} onDelete={(row) => void handleDelete(row)} />;
}
