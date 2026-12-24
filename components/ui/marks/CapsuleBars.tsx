import type { ReactNode } from "react";

import { clampPercent } from "@/lib/ui/scale";

export type CapsuleItem = { key: string; label: string; value: number; display: ReactNode; current?: boolean };

/**
 * Columns side by side, one per day or per item. A list rather than a picture,
 * so each figure can be read out, and `display` can hide a rupee amount.
 */
export function CapsuleBars({
  items,
  label,
  max = Math.max(0, ...items.map((item) => item.value)),
  showValues = false,
}: {
  items: CapsuleItem[];
  label: string;
  max?: number;
  showValues?: boolean;
}) {
  return (
    <ul aria-label={label} className="flex text-center text-xs">
      {items.map((item) => (
        <li key={item.key} className={`grid min-w-0 flex-1 justify-items-center gap-2 ${item.current ? "font-semibold" : ""}`}>
          <span className="track flex h-14 w-3 items-end overflow-hidden rounded-full" aria-hidden="true">
            <span
              className={`w-full rounded-full bg-(--mark) ${item.current ? "" : "opacity-65"}`}
              style={{ height: `${max > 0 ? clampPercent((item.value / max) * 100) : 0}%` }}
            />
          </span>
          <span className={showValues ? "num" : "sr-only"}>{item.display}</span>
          <span className={item.current ? "" : "opacity-85"}>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
