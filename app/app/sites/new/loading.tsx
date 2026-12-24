import { PageLoading } from "@/components/ui/PageLoading";

export default function Loading() {
  return (
    <PageLoading
      label="Loading the form"
      title="New site"
      subtitle="You can change all of this later"
      className="mx-auto max-w-xl"
      main={["h-108"]}
    />
  );
}
