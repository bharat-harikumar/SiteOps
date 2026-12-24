import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading live feed"
      title="Live feed"
      subtitle="As it happens"
      main={["h-17", "h-17", "h-17", "h-17"]}
    />
  );
}
