import { CatalogAdminTabs } from "@/components/catalog/CatalogAdminTabs";
import { PageHeading } from "@/components/ui/page-primitives";

// Admin-only via the /app/admin layout guard (resource:manage_all -> 404 otherwise).
export default function AdminCatalogPage() {
  return (
    <>
      <PageHeading title="Catalog" subtitle="Types and units" />
      <CatalogAdminTabs />
    </>
  );
}
