import { Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading site" className="cols cols-even">
      <div>
        <Skeleton className="h-125" />
      </div>
      <div>
        <Skeleton className="h-7 w-24" />
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-17" />
        ))}
      </div>
    </div>
  );
}
