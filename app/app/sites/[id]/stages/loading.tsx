import { PageStack, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <PageStack>
      <Skeleton className="h-11 w-36" />
      <Skeleton className="h-16 w-48" />
      <div className="grid gap-card lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-start">
        <Skeleton className="h-24" />
        <div className="grid gap-2.5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      </div>
    </PageStack>
  );
}
