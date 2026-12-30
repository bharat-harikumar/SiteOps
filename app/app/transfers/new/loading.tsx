import { PageLoading } from "@/components/ui/PageLoading";

// An admin answers transfers here and a supervisor asks for one: two shapes. The
// shell marks an admin's pages, so the right one shows without waiting for data.
export default function Loading() {
  return (
    <>
      <div className="hidden in-data-privacy-scope:block">
        <PageLoading
          label="Loading transfers"
          title="Transfers"
          subtitle="Between sites"
          className="grid max-w-2xl gap-row"
          main={["h-41", "h-41"]}
        />
      </div>
      <div className="in-data-privacy-scope:hidden">
        <PageLoading
          label="Loading transfer form"
          title="Transfer"
          subtitle="Move stock or people"
          main={["h-62", "h-108"]}
          aside={["h-34", "h-14"]}
        />
      </div>
    </>
  );
}
