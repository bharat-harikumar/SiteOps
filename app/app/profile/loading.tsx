import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <>
      <PageHeading title="Profile" subtitle="Your account" />
      <div role="status" aria-busy="true" aria-label="Loading your profile" className="cols cols-even">
        <div>
          <Skeleton className="h-23" />
          <Skeleton className="h-108" />
        </div>
        <div>
          <Skeleton className="h-27" />
          <Skeleton className="h-17" />
          <Skeleton className="h-17" />
        </div>
      </div>
    </>
  );
}
