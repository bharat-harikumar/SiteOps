import { displayUnitName } from "@/lib/catalog/units";
import {
  type Entry, type EntryType,
  compareNewestFirst, entrySpend, entryDate, entryId, gridCategoryKey,
} from "./entryFormat";

export type CategorySummary = {
  key: string;
  count: number;
  totalSpend: number;
  lastActivity: string;
};

export function buildCategorySummaries(entries: Entry[], type: EntryType, sort = "highest_spend"): CategorySummary[] {
  const map = new Map<string, CategorySummary>();
  for (const entry of entries) {
    const key = gridCategoryKey(entry, type);
    const date = entryDate(entry, type) || "";
    const prev = map.get(key) ?? { key, count: 0, totalSpend: 0, lastActivity: "" };
    prev.count += 1;
    prev.totalSpend += entrySpend(entry, type);
    if (date > prev.lastActivity) prev.lastActivity = date;
    map.set(key, prev);
  }
  const flip = sort === "oldest" || sort === "lowest_spend" ? -1 : 1;
  const bySpend = sort === "highest_spend" || sort === "lowest_spend";
  return [...map.values()].sort(
    (a, b) =>
      flip * (bySpend ? b.totalSpend - a.totalSpend : b.lastActivity.localeCompare(a.lastActivity)) || a.key.localeCompare(b.key),
  );
}

export function entryMatchesSearch(entry: Entry, type: EntryType, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    entry.remarks, entry.description,
    entry.amount, entry.cost, entry.totalCost,
    entry.salaryAmount, entry.masonSalaryAmount, entry.helperSalaryAmount, entry.peopleCount,
  ]
    .filter((v) => v != null)
    .map((v) => String(v).toLowerCase())
    .join(" ");
  return haystack.includes(q);
}

export type GroupedRow = {
  entries: Entry[];
  primary: Entry;
  total: number;
  editable: boolean;
};
export type GroupedDate = { date: string; rows: GroupedRow[] };

export function buildGroupedRows(
  entries: Entry[],
  type: EntryType,
  sort: string,
): { groupedRows: GroupedDate[]; runningTotals: Map<string, number>; totalSpend: number; visibleLogCount: number } {
  const totalSpend = entries.reduce((sum, e) => sum + entrySpend(e, type), 0);

  // Every spend type now shows independent cards (post consolidation-fix).
  const byDate = new Map<string, Entry[]>();
  for (const entry of entries) {
    const dateKey = entryDate(entry, type) || "Unknown";
    byDate.set(dateKey, [...(byDate.get(dateKey) ?? []), entry]);
  }
  let groupedRows: GroupedDate[] = [...byDate.entries()].map(([date, dateEntries]) => {
    // Latest entry on top within a day; "oldest" flips the whole list.
    const sorted = [...dateEntries].sort((a, b) =>
      sort === "oldest" ? compareNewestFirst(b, a) : compareNewestFirst(a, b),
    );
    return {
      date,
      rows: sorted.map((entry) => ({
        entries: [entry], primary: entry, total: entrySpend(entry, type), editable: true,
      })),
    };
  });

  groupedRows.sort((left, right) => {
    if (sort === "highest_spend" || sort === "lowest_spend") {
      const lt = left.rows.reduce((s, r) => s + r.total, 0);
      const rt = right.rows.reduce((s, r) => s + r.total, 0);
      return sort === "highest_spend" ? rt - lt : lt - rt;
    }
    const lt = new Date(left.date).getTime();
    const rt = new Date(right.date).getTime();
    return sort === "oldest" ? lt - rt : rt - lt;
  });

  const chronological = [...groupedRows].sort(
    (l, r) => new Date(l.date).getTime() - new Date(r.date).getTime(),
  );
  const runningTotals = new Map<string, number>();
  const runningByCategory = new Map<string, number>();
  for (const group of chronological) {
    // Running totals accumulate oldest → newest regardless of display order.
    const oldestFirst = [...group.rows].sort((a, b) => compareNewestFirst(b.primary, a.primary));
    for (const row of oldestFirst) {
      const categoryKey = gridCategoryKey(row.primary, type);
      const id = entryId(row.primary, type);
      const key = id ? String(id) : `${group.date}|${categoryKey}`;
      const next = (runningByCategory.get(categoryKey) ?? 0) + row.total;
      runningByCategory.set(categoryKey, next);
      runningTotals.set(key, next);
    }
  }
  const visibleLogCount = groupedRows.reduce((s, g) => s + g.rows.length, 0);
  return { groupedRows, runningTotals, totalSpend, visibleLogCount };
}

export function entrySuccessDestination(entry: Entry, type: EntryType, siteId: string): string {
  if (!siteId) return "/app/dashboard";
  const id = entryId(entry, type);
  const category = gridCategoryKey(entry, type);
  const base = `/app/sites/${siteId}/operations/${type}/${encodeURIComponent(category)}`;
  return id ? `${base}?highlight=${id}` : base;
}

export type QuantityTotal = { unit: string | null; total: number };

// Total quantity per unit for the visible material entries. Units are never
// added together, so each keeps its own total; entries without a unit form their
// own group rather than hiding everyone else's numbers.
export function buildMaterialQuantityTotals(entries: Entry[]): QuantityTotal[] {
  const groups = new Map<string, { labels: Set<string>; total: number }>();

  for (const entry of entries) {
    const qty = Number(entry.quantity ?? NaN);
    if (entry.quantity === "" || !Number.isFinite(qty) || qty < 0) continue;

    const raw = typeof entry.unit === "string" ? entry.unit.trim() : "";
    const label = raw ? displayUnitName(raw) : "";
    const key = label.toLowerCase();
    const group = groups.get(key) ?? { labels: new Set<string>(), total: 0 };
    if (label) group.labels.add(label);
    group.total += qty;
    groups.set(key, group);
  }

  return [...groups.values()]
    .map((group) => ({
      // Smallest spelling wins so "Bag"/"BAG" label the same whatever the row order.
      unit: group.labels.size ? [...group.labels].sort()[0] : null,
      total: Math.round((group.total + Number.EPSILON) * 100) / 100,
    }))
    .sort((a, b) => b.total - a.total || String(a.unit).localeCompare(String(b.unit)));
}

// Header text for one split-labour role: "13", or "13 / 60 (22%)" against a
// target. A zero target has no meaningful percent, so it is left off.
export function formatDeployed(deployed: number, target: number | null): string {
  if (target == null) return String(deployed);
  if (target === 0) return `${deployed} / 0`;
  return `${deployed} / ${target} (${Math.round((deployed / target) * 100)}%)`;
}
