import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading analytics"
      title="Analytics"
      subtitle="All sites"
      main={["h-13", "h-25", "h-78"]}
      aside={["h-21", "h-19"]}
    />
  );
}
