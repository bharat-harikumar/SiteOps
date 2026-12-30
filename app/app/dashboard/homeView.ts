import type { CapsuleItem } from "@/components/ui/marks/CapsuleBars";
import type { DailySpend } from "@/lib/db/queries/dailySpend";
import type { SiteOperationSummary } from "@/lib/db/queries/entries";
import { parseDateValue } from "@/lib/ui/localDate";

/** The last five days of spend as chart columns. */
export function spendColumns(days: DailySpend["days"], todayLocal: string): Omit<CapsuleItem, "display">[] {
  return days.slice(-5).map(({ date, spend }) => {
    const current = date === todayLocal;
    return {
      key: date,
      label: current ? "Today" : parseDateValue(date).toLocaleDateString("en-GB", { weekday: "short" }),
      value: spend,
      current,
    };
  });
}

/** The rows under the pass. The site on the pass is left out, unless someone filters or searches for it. */
export function listedSites<T extends { id: string }>(sites: T[], latestId: string | undefined, narrowed: boolean): T[] {
  return narrowed ? sites : sites.filter((site) => site.id !== latestId);
}

/** How much of the budget is spent, in percent. Null when no budget is set. */
export function budgetUsed(summary: SiteOperationSummary, budget: string | null): number | null {
  const limit = Number(budget);
  if (!(limit > 0)) return null;
  const spent = Object.values(summary).reduce((sum, part) => sum + (part.totalSpend ?? 0), 0);
  return Math.round((spent / limit) * 100);
}
