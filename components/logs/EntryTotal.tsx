import { Tile } from "@/components/ui/Surface";
import { formatRupees } from "@/lib/ui/money";

/** What the entry comes to, as it is being filled in. */
export function EntryTotal({
  total,
  lines,
  overtime,
}: {
  total: number;
  lines: { label: string; amount: number }[];
  /** Paid on top; saved apart from the total. */
  overtime?: number;
}) {
  return (
    <Tile>
      <div aria-live="polite" aria-atomic="true">
        <p className="text-sm opacity-85">Entry total</p>
        <p className="num mt-2 text-[2.75rem] font-medium leading-none tracking-tight [overflow-wrap:anywhere]">{formatRupees(total)}</p>
      </div>
      {(lines.length > 0 || overtime) && (
        <div className="mt-3.5">
          {lines.map((line) => (
            <Line key={line.label} {...line} />
          ))}
          {overtime ? <Line label="Overtime, on top" amount={overtime} /> : null}
        </div>
      )}
    </Tile>
  );
}

function Line({ label, amount }: { label: string; amount: number }) {
  return (
    <p className="flex items-baseline justify-between gap-3 py-1.25">
      {label}
      <span className="num font-medium">{formatRupees(amount)}</span>
    </p>
  );
}
