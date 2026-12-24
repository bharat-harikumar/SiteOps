import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading approvals"
      title="Approvals"
      main={["h-13", "h-41"]}
      aside={["h-17", "h-17", "h-17", "h-17", "h-17", "h-17"]}
    />
  );
}
