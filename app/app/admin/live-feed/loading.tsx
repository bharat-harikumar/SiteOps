import { PageHeading, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading live feed" className="grid gap-row">
      <PageHeading title="Live feed" subtitle="As it happens" />
      {[0, 1, 2, 3].map((row) => (
        <Skeleton key={row} className="h-17" />
      ))}
    </div>
  );
}
