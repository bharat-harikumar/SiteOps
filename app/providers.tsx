"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { SWRConfig } from "swr";
import "sonner/dist/styles.css";

import { reportWebVitals } from "@/lib/analytics/webVitals";
import { ConfirmHost } from "@/lib/ui/confirm";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { SyncStatus } from "@/components/pwa/SyncStatus";
import { AuthCacheBridge } from "@/components/app-shell/AuthCacheBridge";
import { useTheme } from "@/lib/ui/useTheme";

// Lazy-load and init PostHog after window load so analytics never blocks first paint.
function deferredInitPostHog() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!key || !host) return;
  void import("posthog-js").then(({ default: posthog }) => {
    if (posthog.__loaded) return;
    posthog.init(key, {
      api_host: host,
      capture_pageview: false,
      autocapture: false,
      person_profiles: "identified_only",
    });
  });
}

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    reportWebVitals();
    if (document.readyState === "complete") {
      deferredInitPostHog();
      return;
    }
    const onLoad = () => deferredInitPostHog();
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);

  const { theme } = useTheme();

  return (
    // Client data cache (P2): dedupe in-flight requests, revalidate on focus,
    // and don't auto-retry on error (the API codes drive user-facing copy).
    <SWRConfig
      value={{
        revalidateOnFocus: true,
        dedupingInterval: 2000,
        shouldRetryOnError: false,
      }}
    >
      <AuthCacheBridge />
      {children}
      <ConfirmHost />
      <InstallPrompt />
      <SyncStatus />
      {/* Over the menu on phones, in the corner on larger screens. */}
      <Toaster
        theme={theme}
        position="bottom-right"
        offset={{ bottom: 24, right: 28 }}
        mobileOffset={{ bottom: "calc(env(safe-area-inset-bottom) + 112px)", left: 20, right: 20 }}
      />
    </SWRConfig>
  );
}
