import { CloudOff } from "lucide-react";
import type { Metadata } from "next";

import { OfflineRetry } from "@/components/pwa/OfflineRetry";
import { IconTile } from "@/components/ui/Surface";

export const metadata: Metadata = {
  title: "Offline — SiteOps",
};

// Branded fallback served by the service worker when a navigation request can't
// reach the network (or gets no answer within NAVIGATION_DEADLINE_MS) and the
// route isn't cached (PWA2). Registered as the
// serwist navigation fallback in app/sw.ts.
export default function OfflinePage() {
  return (
    <main className="safe-area-top safe-area-bottom grid min-h-dvh place-items-center px-5">
      <div className="raised flex w-full max-w-sm flex-col items-center rounded-card px-6 py-9 text-center">
        <IconTile icon={CloudOff} />
        <h1 className="mt-5 text-title font-medium tracking-tight text-ink">Can&apos;t reach SiteOps</h1>
        <p className="mt-2 text-ink-muted">
          You&apos;re offline or the connection is too slow right now. Pages you opened recently may still
          work. This one retries by itself when you&apos;re back online.
        </p>
        <OfflineRetry />
      </div>
    </main>
  );
}
