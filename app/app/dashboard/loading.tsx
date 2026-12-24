import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading sites"
      title="Sites"
      main={["h-56.25", "h-41", "h-13", "h-17", "h-17", "h-17", "h-17"]}
      aside={["h-29"]}
    />
  );
}
