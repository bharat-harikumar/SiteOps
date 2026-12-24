import { clampPercent } from "@/lib/ui/scale";

export function ProgressBar({ percent, label }: { percent: number | null | undefined; label: string }) {
  return (
    <div role="img" aria-label={label} className="sunken h-2.25 overflow-hidden rounded-full">
      <div className="h-full rounded-full bg-(--mark)" style={{ width: `${clampPercent(percent)}%` }} />
    </div>
  );
}
