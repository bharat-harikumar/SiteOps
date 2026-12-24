import type { ReactNode } from "react";

import { Amount } from "@/components/ui/Amount";
import { formatRupees } from "@/lib/ui/money";

const LIMIT = 200; // The pages load no more than this at once.

/** How many entries are shown and what they come to. */
export function ListSummary({ count, spend, extra, limited = false }: { count: number; spend: number | null; extra?: ReactNode; limited?: boolean }) {
  return (
    <div className="text-sm text-ink-muted">
      <p className="flex items-baseline justify-between gap-3">
        <span>
          {count.toLocaleString("en-IN")} {count === 1 ? "entry" : "entries"}
          {extra && <>, {extra}</>}
        </span>
        {spend !== null && (
          <span className="num">
            <Amount>{formatRupees(spend)}</Amount> in all
          </span>
        )}
      </p>
      {limited && count >= LIMIT && <p className="mt-1">These are the latest {LIMIT}. Pick dates to see older ones.</p>}
    </div>
  );
}
