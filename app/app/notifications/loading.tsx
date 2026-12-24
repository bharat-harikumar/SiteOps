import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading alerts"
      title="Alerts"
      main={["h-28", "h-28", "h-28", "h-28"]}
    />
  );
}
