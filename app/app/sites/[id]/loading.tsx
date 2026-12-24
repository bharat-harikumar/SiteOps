import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading site"
      className="cols cols-even"
      main={["h-125"]}
      aside={["h-7 w-24", "h-17", "h-17", "h-17", "h-17", "h-17"]}
    />
  );
}
