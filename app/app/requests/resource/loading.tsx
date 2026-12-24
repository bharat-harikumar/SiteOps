import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading requests" className="cols">
      <PageHeading title="Requests" subtitle="Ask the office for resources" />
      <div>
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
      <div>
        <Skeleton className="h-100" />
      </div>
    </div>
  );
}
