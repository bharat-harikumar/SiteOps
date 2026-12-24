import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading the form"
      title="Edit entry"
      main={["h-46", "h-56"]}
      aside={["h-32", "h-32"]}
    />
  );
}
