import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading entries"
      title="Operations"
      className="mx-auto grid max-w-3xl gap-card"
      main={["h-13", "h-13", "h-17", "h-17", "h-17", "h-17", "h-17"]}
    />
  );
}
