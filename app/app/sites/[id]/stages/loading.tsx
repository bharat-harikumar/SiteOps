import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading work stages" className="cols">
      <PageHeading title="Work stages" subtitle={"\u00a0"} />
      <div className="max-lg:order-2">
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-25 max-lg:order-2" />
        ))}
      </div>
      <div>
        <Skeleton className="h-39" />
        <Skeleton className="h-34" />
      </div>
    </div>
  );
}
