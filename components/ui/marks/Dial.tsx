import type { ReactNode } from "react";

import { clampPercent } from "@/lib/ui/scale";

/**
 * A ring that fills with a percentage. `value` is the figure in the middle and
 * may pass 100%; the ring stops at full. `label` is the whole thing in words.
 */
export function Dial({
  percent,
  label,
  value,
  caption,
  className = "",
}: {
  percent: number;
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  className?: string;
}) {
  const filled = clampPercent(percent);
  return (
    <div role="img" aria-label={label} className={`dial @container relative aspect-square w-full ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="45" className="stroke-well" />
        {filled > 0 && (
          <circle
            cx="50"
            cy="50"
            r="45"
            pathLength={100}
            strokeDasharray={`${filled} 100`}
            strokeLinecap="round"
            className="stroke-(--mark)"
          />
        )}
      </svg>
      <div className="raised absolute inset-[14%] grid place-content-center justify-items-center gap-1 rounded-full text-center">
        <span className="num text-[clamp(1.375rem,24cqi,2.5rem)] font-semibold leading-none tracking-tight">{value}</span>
        {caption && <span className="text-xs text-ink-muted">{caption}</span>}
      </div>
    </div>
  );
}
