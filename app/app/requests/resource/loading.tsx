import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading requests"
      title="Requests"
      subtitle="Ask the office for resources"
      main={["h-17", "h-17", "h-17"]}
      aside={["h-100"]}
    />
  );
}
