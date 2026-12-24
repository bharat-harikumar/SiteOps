import type { ReactNode } from "react";
import { MapPin } from "lucide-react";

import { Card, IconTile } from "@/components/ui/Surface";

// "Reporting from <site>" — shown on both steps of the log flow (category
// picker and entry form) so users always know which site they're logging for.
// No hooks: renders from server and client components alike.
export function ReportingFromCard({
  site,
  action,
}: {
  site: { name: string; location: string } | null;
  action: ReactNode;
}) {
  return (
    <Card className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <IconTile icon={MapPin} />
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-xs font-medium text-ink-muted">Reporting From</p>
          {site ? (
            <>
              <p className="font-semibold text-ink">{site.name}</p>
              <p className="text-sm text-ink-muted">{site.location}</p>
            </>
          ) : (
            <p className="font-semibold text-ink">No site selected</p>
          )}
        </div>
      </div>
      {action}
    </Card>
  );
}
