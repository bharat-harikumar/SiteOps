import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading approvals" className="cols">
      <PageHeading title="Approvals" subtitle={"\u00a0"} />
      <div>
        <Skeleton className="h-13" />
        <Skeleton className="h-41" />
      </div>
      <div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
    </div>
  );
}
