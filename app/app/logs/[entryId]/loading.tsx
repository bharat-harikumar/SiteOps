import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading the form" className="cols">
      <PageHeading title="Edit entry" subtitle={"\u00a0"} />
      <div>
        <Skeleton className="h-46" />
        <Skeleton className="h-56" />
      </div>
      <div>
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}
