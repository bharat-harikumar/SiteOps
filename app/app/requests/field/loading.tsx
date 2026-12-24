import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading field requests" className="cols">
      <PageHeading title="Field requests" subtitle="New fields for the forms" />
      <div>
        <Skeleton className="h-41" />
        <Skeleton className="h-41" />
      </div>
      <div>
        <Skeleton className="h-100" />
      </div>
    </div>
  );
}
