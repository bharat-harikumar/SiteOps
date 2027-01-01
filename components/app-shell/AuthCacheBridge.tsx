"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSWRConfig } from "swr";

import { isToolDataKey } from "@/lib/client/tools";
import { startAuthCacheBridge } from "@/lib/pwa/authCacheBridge";
import { clearUserData } from "@/lib/pwa/userCaches";
import { clearDrafts } from "@/lib/ui/draft";

/**
 * Loads the sign-in library after the page is ready, but without waiting for a
 * quiet moment: until it runs, the service worker does not know who is here.
 */
export function AuthCacheBridge() {
  const { mutate } = useSWRConfig();
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    let stop: (() => void) | undefined;
    const clearCaches = () => {
      clearDrafts();
      void clearUserData().catch(() => {});
    };

    import("@/lib/auth/browserClient")
      .then(({ getSupabaseBrowserClient }) => {
        if (stopped) return;
        stop = startAuthCacheBridge(getSupabaseBrowserClient().auth, {
          postUser: (userId) => navigator.serviceWorker?.controller?.postMessage({ type: "AUTH_CHANGED", userId }),
          clearCaches,
          forgetPages: () => {
            void mutate(() => true, undefined, { revalidate: false });
            router.refresh(); // Also empties the router's kept pages.
          },
          resetTools: () =>
            // Mutation timestamps also discard in-flight reads from the old account.
            void mutate((key) => isToolDataKey(key) || key === "/api/sites", undefined, { revalidate: true }),
        });
      })
      // Nobody can say whose data is cached, so keep none. Offline is not such
      // a case: the file is there or the page would not be.
      .catch(() => navigator.onLine && clearCaches());

    return () => {
      stopped = true;
      stop?.();
    };
  }, [mutate, router]);

  return null;
}
