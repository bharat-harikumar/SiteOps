import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading types"
      title="New log"
      subtitle="What are you logging?"
      main={["h-17", "h-17", "h-17", "h-17", "h-17", "h-17"]}
      aside={["h-41"]}
    />
  );
}
