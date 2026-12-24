import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading tools"
      title="Tools"
      subtitle="All company tools"
      main={["h-12.5", "h-7", "h-31", "h-31", "h-31"]}
      aside={["h-24", "h-13"]}
    />
  );
}
