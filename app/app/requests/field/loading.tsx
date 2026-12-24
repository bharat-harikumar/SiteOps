import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading field requests"
      title="Field requests"
      subtitle="New fields for the forms"
      main={["h-41", "h-41"]}
      aside={["h-100"]}
    />
  );
}
