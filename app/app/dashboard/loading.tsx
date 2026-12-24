import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

// The same blocks at the same sizes as the loaded page, so nothing jumps.
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading sites" className="cols">
      <PageHeading title="Sites" subtitle={"\u00a0"} />
      <div>
        <Skeleton className="h-55" />
        <Skeleton className="h-41" />
        <Skeleton className="h-13" />
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
      <div>
        <Skeleton className="h-29" />
      </div>
    </div>
  );
}
