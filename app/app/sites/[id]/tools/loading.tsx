import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading tools" className="cols">
      <PageHeading title="Tools" subtitle={"\u00a0"} />
      <div>
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-31 max-lg:order-1" />
        ))}
      </div>
      <div>
        <Skeleton className="h-24" />
        <Skeleton className="h-13" />
      </div>
    </div>
  );
}
