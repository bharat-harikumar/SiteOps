import { PageStack, Skeleton } from "@/components/ui/page-primitives";

export default function Loading() {
  return (
    <PageStack>
      <Skeleton className="h-16" />
      <div className="grid gap-card lg:grid-cols-2 lg:items-start">
        <Skeleton className="h-112" />
        <div className="grid gap-2.5">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
    </PageStack>
  );
}
