import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading work stages"
      title="Work stages"
      main={["h-25 max-lg:order-1", "h-25 max-lg:order-1", "h-25 max-lg:order-1", "h-25 max-lg:order-1"]}
      aside={["h-39", "h-34"]}
    />
  );
}
