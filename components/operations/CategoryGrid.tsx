"use client";

import { Amount } from "@/components/ui/Amount";
import { ListRow } from "@/components/ui/ListRow";
import { TypeIcon } from "@/components/ui/TypeIcon";
import { EmptyState } from "@/components/ui/page-primitives";
import { dayName } from "@/lib/ui/localDate";
import { formatRupees } from "@/lib/ui/money";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { buildCategorySummaries } from "./categoryView";
import type { Entry, EntryType } from "./entryFormat";

/** Entries added up per work, material or machine; each opens its own list. */
export default function CategoryGrid({
  entries,
  type,
  siteId,
  sort,
  query,
}: {
  entries: Entry[];
  type: EntryType;
  siteId: string;
  sort: string;
  /** The filters in force, passed on to the list that opens. */
  query: string;
}) {
  const today = useLocalToday();
  const summaries = buildCategorySummaries(entries, type, sort);
  if (summaries.length === 0) return <EmptyState title="Nothing here" hint="No entries match. Try other dates, or clear the filters" />;

  return (
    <ul className="grid gap-row">
      {summaries.map((summary) => (
        <li key={summary.key}>
          <ListRow
            href={`/app/sites/${siteId}/operations/${type}/${encodeURIComponent(summary.key)}${query && `?${query}`}`}
            leading={<TypeIcon type={type} />}
            title={summary.key}
            subtitle={[
              `${summary.count.toLocaleString("en-IN")} ${summary.count === 1 ? "entry" : "entries"}`,
              summary.lastActivity && `last ${dayName(summary.lastActivity, today).replace(/^[TY]/, (letter) => letter.toLowerCase())}`,
            ]
              .filter(Boolean)
              .join(", ")}
            value={<Amount>{formatRupees(summary.totalSpend)}</Amount>}
          />
        </li>
      ))}
    </ul>
  );
}
