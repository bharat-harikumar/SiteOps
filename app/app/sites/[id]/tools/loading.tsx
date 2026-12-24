import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading tools"
      title="Tools"
      main={["h-31 max-lg:order-1", "h-31 max-lg:order-1", "h-31 max-lg:order-1"]}
      aside={["h-24", "h-13"]}
    />
  );
}
