import type { ReactNode } from "react";
import { MapPin } from "lucide-react";

import { ListRow } from "@/components/ui/ListRow";
import { IconTile } from "@/components/ui/Surface";

// "Reporting from <site>" — shown on both steps of the log flow (category
// picker and entry form) so users always know which site they're logging for.
// No hooks: renders from server and client components alike.
export function ReportingFromCard({
  site,
  action,
}: {
  site: { name: string } | null;
  action: ReactNode;
}) {
  return (
    <ListRow
      leading={<IconTile icon={MapPin} />}
      title={site?.name ?? "No site selected"}
      subtitle="Reporting from"
      actions={<div className="pr-2">{action}</div>}
    />
  );
}
