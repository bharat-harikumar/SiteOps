import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <>
      <PageHeading title="Analytics" subtitle="All sites" />
      <div role="status" aria-busy="true" aria-label="Loading analytics" className="cols">
        <div>
          <Skeleton className="h-13" />
          <Skeleton className="h-25" />
          <Skeleton className="h-78" />
        </div>
        <div>
          <Skeleton className="h-21" />
          <Skeleton className="h-19" />
        </div>
      </div>
    </>
  );
}
