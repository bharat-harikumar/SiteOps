import type { StageSummaryRow } from "@/lib/catalog/stageSummaryView";
import type { StageCompositionRow, StageEntryType } from "@/lib/db/queries/stageSummary";
import { parseDateValue } from "@/lib/ui/localDate";

export const COST_TYPES: { key: StageEntryType; label: string }[] = [
  { key: "labour", label: "Labour" },
  { key: "material", label: "Material" },
  { key: "machinery", label: "Machinery" },
  { key: "expense", label: "Expense" },
];

/** "2 Nov to today", "14 Sep to 31 Oct" or one day. From entry dates: stages have no tracked start or end. */
export function stageSpan(first: string | null, last: string | null, today: string | null): string {
  if (!first || !last) return "No dates";
  const thisYear = (today ?? last).slice(0, 4);
  const day = (value: string) => {
    if (value === today) return "today";
    const date = parseDateValue(value);
    // en-US only for the month: British English writes "Sept".
    const text = `${date.getDate()} ${date.toLocaleDateString("en-US", { month: "short" })}`;
    return value.startsWith(thisYear) ? text : `${text} ${date.getFullYear()}`;
  };
  const text = first === last ? day(first) : `${day(first)} to ${day(last)}`;
  return text[0].toUpperCase() + text.slice(1);
}

/** "42 masons, 71 helpers" or "420 bags". */
export function workDone(row: StageCompositionRow): string {
  const count = (value: number | null, one: string, many = `${one}s`) =>
    value ? `${value.toLocaleString("en-IN")} ${value === 1 ? one : many}` : null;
  const crew = [count(row.masonCount, "mason"), count(row.helperCount, "helper")].filter(Boolean);
  const people = crew.length ? crew.join(", ") : count(row.headCount, "person", "people");
  const amount = row.quantity != null && row.unit ? `${row.quantity.toLocaleString("en-IN")} ${row.unit}` : null;
  return people ?? amount ?? `${row.entryCount} ${row.entryCount === 1 ? "entry" : "entries"}`;
}

/** All stages together, by kind of cost. */
export function costByType(rows: Pick<StageSummaryRow, "byType">[]) {
  return COST_TYPES.map(({ key, label }) => ({ key, label, value: rows.reduce((sum, row) => sum + row.byType[key], 0) }));
}
