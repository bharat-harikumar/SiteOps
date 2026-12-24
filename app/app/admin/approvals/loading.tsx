import { PageStack, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <PageStack>
      <Skeleton className="h-20" />
      <div className="grid gap-card lg:grid-cols-2 lg:items-start">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-44" />
        ))}
      </div>
    </PageStack>
  );
}
