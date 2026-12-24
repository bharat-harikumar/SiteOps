import { BarChart3, Database, ListTree, Radio, ReceiptIndianRupee, Users } from "lucide-react";

import { ListRow } from "@/components/ui/ListRow";
import { IconTile } from "@/components/ui/Surface";
import { SectionHeading } from "@/components/ui/page-primitives";

const PAGES = [
  { href: "/app/admin/users", icon: Users, title: "Users", subtitle: "Accounts and roles" },
  { href: "/app/admin/catalog", icon: ListTree, title: "Catalog", subtitle: "Types and units" },
  { href: "/app/admin/expenses", icon: ReceiptIndianRupee, title: "Expenses", subtitle: "All sites" },
  { href: "/app/admin/analytics", icon: BarChart3, title: "Analytics", subtitle: "Entries and activity" },
  { href: "/app/admin/live-feed", icon: Radio, title: "Live feed", subtitle: "As it happens" },
  { href: "/app/admin/data", icon: Database, title: "Data export", subtitle: "Spreadsheets and backups" },
];

/** The way to every other admin page. */
export function AdminMenu() {
  return (
    <nav aria-label="Admin" className="grid gap-card">
      <SectionHeading>Admin</SectionHeading>
      <ul className="grid gap-row">
        {PAGES.map(({ icon, ...page }) => (
          <li key={page.href}>
            <ListRow {...page} leading={<IconTile icon={icon} />} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
