import { WifiOff } from "lucide-react";

/** Something the server does not answer right now. `endpoint` and `method` are for whoever reads the page source, not the person. */
export function ApiUnavailableBanner({ endpoint, method, message }: { endpoint?: string; method?: string; message?: string }) {
  return (
    <div
      role="status"
      data-endpoint={endpoint && `${method ?? "GET"} ${endpoint}`}
      className="flex items-center gap-3 rounded-card bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
    >
      <WifiOff className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
      {message ?? "This part of SiteOps can't be reached right now. Try again in a minute."}
    </div>
  );
}
