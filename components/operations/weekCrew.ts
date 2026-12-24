import type { LabourEntryRow } from "@/lib/types/entry";
import { parseDateValue, toDateValue } from "@/lib/ui/localDate";

export const CREW_ROW_LIMIT = 200; // The entries endpoint returns no more than this.

type CrewRow = Pick<LabourEntryRow, "date" | "peopleCount" | "masonCount" | "helperCount">;

/** The seven days ending today: how many people were logged on each. */
export function weekCrew(
  rows: CrewRow[],
  todayLocal: string,
): { items: { date: string; people: number }[]; capped: boolean } {
  const items = weekDates(todayLocal).map((date) => ({ date, people: 0 }));
  for (const row of rows) {
    const day = items.find((item) => item.date === row.date); // Both are yyyy-mm-dd text.
    if (day) day.people += (row.masonCount ?? 0) + (row.helperCount ?? 0) || row.peopleCount;
  }
  return { items, capped: rows.length >= CREW_ROW_LIMIT };
}

export function weekDates(todayLocal: string): string[] {
  const today = parseDateValue(todayLocal);
  return Array.from({ length: 7 }, (_, index) =>
    toDateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index)),
  );
}

/** The server counts "today" in UTC, which is still yesterday in India until 5:30 am. */
export function needsLocalSummary(todayLocal: string | null, now: Date): boolean {
  return todayLocal !== null && todayLocal !== now.toISOString().slice(0, 10);
}
