import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading your profile"
      title="Profile"
      subtitle="Your account"
      className="cols cols-even"
      main={["h-23", "h-108"]}
      aside={["h-27", "h-17", "h-17"]}
    />
  );
}
