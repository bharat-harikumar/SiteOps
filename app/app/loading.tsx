import { PageLoading } from "@/components/ui/PageLoading";

// Shown while any page without its own loading view is on its way.
export default function Loading() {
  return (
    <PageLoading
      label="Loading"
      main={["h-41", "h-17", "h-17", "h-17"]}
      aside={["h-41"]}
    />
  );
}
