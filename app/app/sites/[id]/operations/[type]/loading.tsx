import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading entries" className="mx-auto grid max-w-3xl gap-card">
      <PageHeading title="Entries" subtitle={"\u00a0"} />
      <Skeleton className="h-13" />
      <Skeleton className="h-13" />
      {[0, 1, 2, 3, 4].map((row) => (
        <Skeleton key={row} className="h-17" />
      ))}
    </div>
  );
}
