import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading expenses"
      title="Expenses"
      subtitle="All sites"
      main={["h-19", "h-22", "h-17", "h-17", "h-17"]}
      aside={[]}
    />
  );
}
