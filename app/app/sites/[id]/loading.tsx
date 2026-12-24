import { Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading site" className="grid gap-card lg:grid-cols-2 lg:items-start lg:gap-5">
      <Skeleton className="h-148" />
      <div className="grid gap-2.5">
        <Skeleton className="h-7 w-24" />
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
    </div>
  );
}
