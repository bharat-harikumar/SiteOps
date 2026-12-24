import { DataExportPanel } from "@/components/data-export/DataExportPanel";
import { PageHeading } from "@/components/ui/page-primitives";

// Admin-only via the /app/admin layout guard (resource:manage_all -> 404 otherwise).
export default function AdminDataPage() {
  return (
    <>
      <PageHeading title="Data export" subtitle="Spreadsheets and backups" />
      <DataExportPanel />
    </>
  );
}
