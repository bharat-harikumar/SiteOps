import { MapPin } from "lucide-react";
import type { ReactNode } from "react";

/** Which site an entry is for. It stays in sight above the form while the page scrolls. */
export function SiteBar({ site, action }: { site: { name: string; location?: string | null } | null; action?: ReactNode }) {
  return (
    // The strip behind it hides what scrolls past its round corners.
    <div className="sticky top-(--header-h) z-20 -mx-5 -mt-2 mb-1 bg-page px-5 pb-2.5 pt-2 lg:mx-0 lg:px-0">
      <div className="solid flex min-h-17 items-center gap-3.25 rounded-card px-card py-2.75">
        <MapPin className="size-6 shrink-0" strokeWidth={1.9} aria-hidden />
        <p className="min-w-0 flex-1">
          <span className="block text-sm leading-tight">{site ? "Reporting from" : "No site selected"}</span>
          {site && (
            <span className="line-clamp-2 text-xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">{site.name}</span>
          )}
        </p>
        {action}
      </div>
    </div>
  );
}
