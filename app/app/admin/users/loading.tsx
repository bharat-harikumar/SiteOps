import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <>
      <PageHeading title="Users" subtitle="Accounts and access" />
      <div role="status" aria-busy="true" aria-label="Loading accounts" className="cols">
        <div className="lg:order-2">
          <Skeleton className="h-22" />
          <Skeleton className="h-12.5" />
        </div>
        <div>
          <Skeleton className="h-12.5" />
          <Skeleton className="h-13" />
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-17" />
          ))}
        </div>
      </div>
    </>
  );
}
