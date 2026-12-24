export type { EntryType } from "@/lib/types/entry";
import { clientDescriptorFor } from "@/lib/entryTypes/client";
import type { EntryType } from "@/lib/types/entry";

export type Entry = Record<string, any>;

// The 4 cost-bearing operation types shown in the combined "All Operations"
// view. Incident carries no spend and is excluded from this expense ledger.
export type SpendType = Exclude<EntryType, "incident">;

export const SPEND_TYPES: readonly SpendType[] = ["labour", "material", "machinery", "expense"];

export type CombinedRow = {
  type: SpendType;
  id: string;
  date: string;
  spend: number;
  entry: Entry;
};

// Flattens the per-type arrays returned by getEntriesBySite(..., "all", ...)
// into one chronological-ready list. Reuses entryId/entryDate/entrySpend so
// the combined view's numbers stay identical to the per-type pages.
export function buildCombinedRows(grouped: Record<SpendType, Entry[]>): CombinedRow[] {
  const rows: CombinedRow[] = [];
  for (const type of SPEND_TYPES) {
    for (const entry of grouped[type]) {
      rows.push({
        type,
        id: String(entryId(entry, type)),
        date: entryDate(entry, type),
        spend: entrySpend(entry, type),
        entry,
      });
    }
  }
  return rows;
}

// Spend types whose returned list hit the per-type cap — used to show the
// "narrow your date range" advisory notice (E7). A type with exactly `cap`
// rows in range is a known, acceptable false positive (advisory only).
export function computeCappedTypes(grouped: Record<SpendType, Entry[]>, cap: number): SpendType[] {
  return SPEND_TYPES.filter((type) => grouped[type].length === cap);
}

// E3: an inverted date range (from > to) would otherwise dead-end on an empty
// result (dateWhere builds gte(from) AND lte(to)). Swap so the user still
// sees data; the caller surfaces `swapped` as an "adjusted range" notice.
export function swapDateRangeIfInverted(from: string, to: string): { from: string; to: string; swapped: boolean } {
  if (from && to && from > to) {
    return { from: to, to: from, swapped: true };
  }
  return { from, to, swapped: false };
}

// Sort choices for the operation filters. Incident has no spend, so it takes
// only the first two.
export const SPEND_SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "highest_spend", label: "Highest spend" },
  { value: "lowest_spend", label: "Lowest spend" },
];

export const typeLabel: Record<EntryType, string> = {
  labour: clientDescriptorFor("labour").label,
  material: clientDescriptorFor("material").label,
  machinery: clientDescriptorFor("machinery").label,
  expense: clientDescriptorFor("expense").label,
  incident: clientDescriptorFor("incident").label,
};

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatQuantityTotals(
  totals: ReadonlyArray<{ unit: string | null; total: number }>,
  maxShown = 3,
): string | null {
  if (totals.length === 0) return null;
  const mixed = totals.length > 1;
  const parts = totals.slice(0, maxShown).map(({ unit, total }) =>
    `${total.toFixed(2)}${unit ? ` ${unit}` : mixed ? " (no unit)" : ""}`,
  );
  const hidden = totals.length - maxShown;
  return parts.join(" · ") + (hidden > 0 ? ` +${hidden} more` : "");
}

export function entryId(entry: Entry, type: EntryType) {
  return entry[clientDescriptorFor(type).idField];
}

export function entryDate(entry: Entry, type: EntryType) {
  const d = clientDescriptorFor(type);
  const raw = String(entry[d.dateField] ?? "");
  // Incidents carry a full timestamp; the other four carry a plain YYYY-MM-DD
  // date column. Only the timestamp needs slicing.
  return d.dateField === "createdAt" ? raw.slice(0, 10) : raw;
}

// Newest first: createdAt desc, then numeric identity id desc so same-instant
// rows still order deterministically. A missing createdAt sorts as oldest.
export function compareNewestFirst(a: Entry, b: Entry): number {
  const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  if (at !== bt) return bt - at;
  return Number(b.id ?? 0) - Number(a.id ?? 0);
}

export function entrySpend(entry: Entry, type: EntryType) {
  return clientDescriptorFor(type).spendOf(entry);
}

// Grid-grouping key for the category-first operation view. Material groups by
// materialType alone — work-stage is a filter inside the category detail page,
// not part of the grid identity.
export function gridCategoryKey(entry: Entry, type: EntryType): string {
  const d = clientDescriptorFor(type);
  return String(entry[d.categoryField] ?? d.categoryFallback);
}

const counted = (value: unknown, one: string, many = `${one}s`) => {
  const count = Number(value ?? 0);
  return count > 0 ? `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}` : null;
};
const joined = (parts: unknown[]) => parts.filter(Boolean).join(", ");

/** What a row in a list says: the work, and how much of it. */
export function entryLine(entry: Entry, type: EntryType): { title: string; subtitle: string } {
  switch (type) {
    case "labour": {
      const crew = joined([counted(entry.masonCount, "mason"), counted(entry.helperCount, "helper")]);
      return { title: entry.workType ?? "Labour", subtitle: crew || (counted(entry.peopleCount, "person", "people") ?? "No people") };
    }
    case "material":
      return {
        title: entry.materialType ?? "Material",
        subtitle: [Number(entry.quantity ?? 0).toLocaleString("en-IN"), entry.unit].filter(Boolean).join(" "),
      };
    case "machinery":
      return {
        title: entry.equipmentType ?? "Machinery",
        subtitle: joined([counted(entry.count, "machine"), counted(entry.hoursActive, "hour")]),
      };
    case "expense":
      return { title: entry.description ?? "Expense", subtitle: entry.category ?? "Misc" };
    case "incident":
      return { title: entry.incidentType ?? "Incident", subtitle: joined([entry.severity ?? "Low", entry.description]) };
  }
}
