import type { ReactNode } from "react";

import { clampPercent } from "@/lib/ui/scale";

const CAP = 4.3; // Percent of the ring that one line width covers.

/**
 * A ring that fills with a percentage. `value` is the figure in the middle and
 * may pass 100%; the ring stops at full. `label` is the whole thing in words.
 */
export function Dial({
  percent,
  label,
  title,
  value,
  caption,
  className = "",
}: {
  percent: number;
  label: string;
  /** What the figure is, in a word above it. */
  title?: string;
  value: ReactNode;
  caption?: ReactNode;
  className?: string;
}) {
  const filled = clampPercent(percent);
  // The round ends stick out past the line, so it starts and stops that much short.
  const arc = filled === 100 ? 100 : Math.max(0.1, filled - CAP);
  return (
    <div role="img" aria-label={label} className={`dial sunken @container relative aspect-square w-full rounded-full ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        {filled > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            pathLength={100}
            strokeDasharray={`${arc} 100`}
            transform={filled === 100 ? undefined : `rotate(${CAP * 1.8} 50 50)`}
            strokeLinecap="round"
            className="stroke-(--mark)"
          />
        )}
      </svg>
      <div className="dial-hub absolute inset-[14%] grid place-content-center justify-items-center gap-1.5 rounded-full text-center">
        {title && <span className="text-sm text-ink-muted">{title}</span>}
        <span className="num text-[clamp(1.375rem,23cqi,3.75rem)] font-medium leading-none tracking-tight">{value}</span>
        {caption && <span className="line-clamp-2 px-3 text-sm text-ink-muted">{caption}</span>}
      </div>
    </div>
  );
}
