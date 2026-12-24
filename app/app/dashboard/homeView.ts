import type { CapsuleItem } from "@/components/ui/marks/CapsuleBars";
import type { DailySpend } from "@/lib/db/queries/dailySpend";
import type { SiteOperationSummary } from "@/lib/db/queries/entries";
import { parseDateValue } from "@/lib/ui/localDate";

/** The week of spend as chart columns. */
export function spendColumns(days: DailySpend["days"], todayLocal: string): Omit<CapsuleItem, "display">[] {
  return days.map(({ date, spend }) => {
    const current = date === todayLocal;
    return {
      key: date,
      label: current ? "Today" : parseDateValue(date).toLocaleDateString("en-GB", { weekday: "short" }),
      value: spend,
      current,
    };
  });
}

/** The three facts on the latest site's pass. */
export function passFacts(
  summary: SiteOperationSummary,
  budget: string | null,
): { entriesToday: number; spentToday: number; budgetUsed: number | null } {
  const parts = Object.values(summary);
  const total = (pick: (part: (typeof parts)[number]) => number | null) =>
    parts.reduce((sum, part) => sum + (pick(part) ?? 0), 0);
  const limit = Number(budget);
  return {
    entriesToday: total((part) => part.todayCount),
    spentToday: total((part) => part.todaySpend),
    budgetUsed: limit > 0 ? (total((part) => part.totalSpend) / limit) * 100 : null,
  };
}
