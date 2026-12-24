"use client";

import { Amount } from "@/components/ui/Amount";
import { Tile } from "@/components/ui/Surface";
import type { SiteOperationSummary } from "@/lib/db/queries/entries";
import { useApiQuery } from "@/lib/http/useApiQuery";
import { formatRupees } from "@/lib/ui/money";
import { useLocalToday } from "@/lib/ui/useLocalToday";

const TYPES = [
  { key: "labour", label: "Labour" },
  { key: "material", label: "Material" },
  { key: "machinery", label: "Machinery" },
  { key: "expense", label: "Expense" },
] as const;

/** What this site has logged today, so nobody logs the same thing twice. Left out if it cannot load. */
export function LoggedToday({ siteId }: { siteId: string }) {
  const today = useLocalToday();
  const { data } = useApiQuery<SiteOperationSummary>(today && `/api/sites/${siteId}/operation-summary?date=${today}`);
  if (!data) return null;
  const logged = TYPES.map((type) => ({ ...type, spend: data[type.key].todaySpend ?? 0, count: data[type.key].todayCount })).filter(
    (type) => type.count > 0,
  );
  return (
    <Tile>
      <p className="text-sm opacity-85">Logged here today</p>
      <p className="num mb-3 mt-2 text-[2.125rem] font-medium leading-none tracking-tight">
        <Amount>{formatRupees(logged.reduce((sum, type) => sum + type.spend, 0))}</Amount>
      </p>
      {logged.length === 0 && <p className="text-sm opacity-85">Nothing yet</p>}
      {logged.map((type) => (
        <p key={type.key} className="flex items-baseline justify-between gap-3 py-1.25">
          {type.label}
          <span className="num font-medium">
            <Amount>{formatRupees(type.spend)}</Amount>
          </span>
        </p>
      ))}
    </Tile>
  );
}
