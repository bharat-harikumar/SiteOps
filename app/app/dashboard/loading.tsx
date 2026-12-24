import { Skeleton } from "@/components/ui/page-primitives";

// The same blocks at the same sizes as the loaded page, so nothing jumps.
export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading sites"
      className="grid gap-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start lg:gap-5"
    >
      <div className="grid gap-card">
        <Skeleton className="h-54" />
        <Skeleton className="h-44" />
      </div>
      <div className="grid gap-3">
        <Skeleton className="h-11 w-40" />
        <Skeleton className="h-13" />
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
    </div>
  );
}
