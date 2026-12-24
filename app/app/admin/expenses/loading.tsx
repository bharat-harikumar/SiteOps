import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <>
      <PageHeading title="Expenses" subtitle="All sites" />
      <div role="status" aria-busy="true" aria-label="Loading expenses" className="cols">
        <div>
          <Skeleton className="h-19" />
          <Skeleton className="h-22" />
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-17" />
          ))}
        </div>
      </div>
    </>
  );
}
