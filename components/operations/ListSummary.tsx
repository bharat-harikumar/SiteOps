import type { ReactNode } from "react";

import { Amount } from "@/components/ui/Amount";
import { Tile } from "@/components/ui/Surface";
import { formatRupees } from "@/lib/ui/money";

const LIMIT = 200; // The pages load no more than this at once.

/** What the entries shown come to, as the figure that leads the list, and how many there are. */
export function ListSummary({
  count,
  spend,
  extra,
  limited = false,
  partial = false,
  filtered = false,
}: {
  count: number;
  spend: number | null;
  extra?: ReactNode;
  limited?: boolean;
  /** Older entries are not loaded yet, so this is not the whole total. */
  partial?: boolean;
  filtered?: boolean;
}) {
  const cut = limited && count >= LIMIT;
  const entries = `${count.toLocaleString("en-IN")} ${count === 1 ? "entry" : "entries"}`;
  const note = cut && <p className="mt-1.5 text-sm">These are the latest {LIMIT}. Pick dates to see older ones.</p>;
  if (spend === null) {
    return (
      <div className="text-sm text-ink-muted">
        <p>{entries}</p>
        {note}
      </div>
    );
  }
  return (
    <Tile>
      <p className="text-sm opacity-85">{cut || partial ? "Total of the entries below" : "Total spent"}
        {filtered && ", filtered"}</p>
      <p className="num mt-1.5 text-[2.125rem] font-medium leading-none tracking-tight [overflow-wrap:anywhere]">
        <Amount>{formatRupees(spend)}</Amount>
      </p>
      <p className="mt-2 text-sm opacity-85">
        {entries}
        {extra && <>, {extra}</>}
      </p>
      {note}
    </Tile>
  );
}
