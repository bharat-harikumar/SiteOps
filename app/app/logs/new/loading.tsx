import { PageStack, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <PageStack>
      <Skeleton className="h-24" />
      <Skeleton className="h-16" />
      <div className="grid gap-2.5 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    </PageStack>
  );
}
