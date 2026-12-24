import type { ReactNode } from "react";

import { clampPercent } from "@/lib/ui/scale";

export type CapsuleItem = { key: string; label: string; value: number; display: ReactNode; current?: boolean };

/**
 * Columns side by side, one per day. A list rather than a picture, so each
 * figure can be read out, and `display` can hide a rupee amount. `slim` columns
 * sit on the dark tile with a line between days; `wide` ones on a card.
 */
export function CapsuleBars({ items, label, look = "slim" }: { items: CapsuleItem[]; label: string; look?: "slim" | "wide" }) {
  const max = Math.max(0, ...items.map((item) => item.value));
  const fill = (item: CapsuleItem) => ({ height: `${max > 0 ? clampPercent((item.value / max) * 100) : 0}%` });

  if (look === "wide") {
    return (
      <ul aria-label={label} className="flex items-end gap-2.25 text-[0.84375rem] text-ink-muted">
        {items.map((item) => (
          <li key={item.key} className={`grid min-w-0 flex-1 justify-items-center gap-1.75 ${item.current ? "font-semibold text-ink" : ""}`}>
            <span className="num">{item.display}</span>
            <span className="sunken flex h-26 w-full max-w-8.5 items-end overflow-hidden rounded-[10px]" aria-hidden="true">
              <span className={`w-full rounded-[10px] bg-(--mark) ${item.current ? "" : "opacity-50"}`} style={fill(item)} />
            </span>
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul aria-label={label} className="flex divide-x divide-current/20 text-center text-sm">
      {items.map((item) => (
        <li key={item.key} className="grid min-w-0 flex-1 justify-items-center gap-2.25">
          <span>{item.label}</span>
          <span className="track flex h-13.5 w-3 items-end overflow-hidden rounded-full" aria-hidden="true">
            <span className="w-full rounded-full bg-(--mark)" style={fill(item)} />
          </span>
          <span className="num font-medium">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}
