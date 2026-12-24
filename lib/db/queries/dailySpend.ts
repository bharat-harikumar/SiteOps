import { and, between, eq, inArray, isNull, sql } from "drizzle-orm";

import type { Tx } from "@/lib/db/guard";
import { labourSpendSumExpr } from "@/lib/db/queries/labourSpendSql";
import { expenseEntries, labourEntries, machineryEntries, materialEntries, sites } from "@/lib/db/schema";

export type DailySpend = { days: { date: string; spend: number }[] };

const DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Spend per day across every active site the user may see: the seven days
 * ending at `to` (yyyy-mm-dd), oldest first, 0 where nothing was logged. A
 * day's figure is the same sum the site page shows for that day.
 */
export async function dailySpend(
  executor: Pick<Tx, "select">,
  user: { id: string; role: string },
  to: string,
): Promise<DailySpend> {
  // Plain calendar dates, so UTC on both ends keeps every step exactly a day.
  const last = Date.parse(`${to}T00:00:00Z`);
  const dates = Array.from({ length: DAYS }, (_, index) =>
    new Date(last - (DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10),
  );

  // The same rule as Home's site list (lib/services/dashboard.ts).
  const visibleSites = executor
    .select({ siteId: sites.siteId })
    .from(sites)
    .where(
      and(
        isNull(sites.archivedAt),
        eq(sites.isDeleted, false),
        user.role === "Admin" ? undefined : eq(sites.supervisorId, user.id),
      ),
    );

  const perDay = <T extends typeof labourEntries | typeof materialEntries | typeof machineryEntries | typeof expenseEntries>(
    table: T,
    sum: ReturnType<typeof sql>,
  ) =>
    executor
      .select({ date: sql<string>`${table.date}::text`, spend: sql<string>`coalesce(${sum}, 0)` })
      .from(table as typeof labourEntries)
      .where(and(inArray(table.siteId, visibleSites), between(table.date, dates[0], to)))
      .groupBy(table.date);

  const rows = await perDay(labourEntries, labourSpendSumExpr)
    .unionAll(perDay(materialEntries, sql`sum(coalesce(cost,0))`))
    .unionAll(perDay(machineryEntries, sql`sum(coalesce(total_cost,0))`))
    .unionAll(perDay(expenseEntries, sql`sum(coalesce(amount,0))`));

  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.date, (totals.get(row.date) ?? 0) + Number(row.spend));
  return { days: dates.map((date) => ({ date, spend: totals.get(date) ?? 0 })) };
}
