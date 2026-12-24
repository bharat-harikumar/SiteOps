import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading accounts"
      title="Users"
      subtitle="Accounts and access"
      main={["h-12.5 max-lg:order-1", "h-13 max-lg:order-1", "h-17 max-lg:order-1", "h-17 max-lg:order-1", "h-17 max-lg:order-1", "h-17 max-lg:order-1", "h-17 max-lg:order-1"]}
      aside={["h-22", "h-12.5"]}
    />
  );
}
