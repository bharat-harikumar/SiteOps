import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading types" className="cols">
      <PageHeading title="New log" subtitle="What are you logging?" />
      <div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
      <div>
        <Skeleton className="h-41" />
      </div>
    </div>
  );
}
