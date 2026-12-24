"use client";

import { ErrorNotice, Skeleton } from "@/components/ui/page-primitives";
import { Tile } from "@/components/ui/Surface";
import { useToolDashboard } from "@/lib/client/tools";

/** Everything the company owns, and how much of it is out at sites. */
export function ToolDashboardStrip() {
  const { data: result, isLoading, mutate } = useToolDashboard();
  if (!result && isLoading) return <Skeleton className="h-41" />;
  if (!result?.ok) return <ErrorNotice message="The totals didn't load." onRetry={() => void mutate()} />;

  const { totalQuantity, deployed, free } = result.data;
  const share = totalQuantity > 0 ? (deployed / totalQuantity) * 100 : 0;
  return (
    <Tile>
      <p className="num text-[2.75rem] font-medium leading-none tracking-tight">{totalQuantity.toLocaleString("en-IN")}</p>
      <h2 className="mb-4.5 mt-1.75 text-sm opacity-85">Items in total</h2>
      <div className="track h-3.5 overflow-hidden rounded-[5px]" aria-hidden="true">
        <div className="h-full bg-(--mark)" style={{ width: `${share}%` }} />
      </div>
      <p className="mt-3 flex items-baseline justify-between gap-3">
        <span>
          <b className="num text-xl font-medium text-(--mark)">{deployed.toLocaleString("en-IN")}</b> at sites
        </span>
        <span>
          <b className="num text-xl font-medium">{free.toLocaleString("en-IN")}</b> in godown
        </span>
      </p>
    </Tile>
  );
}
