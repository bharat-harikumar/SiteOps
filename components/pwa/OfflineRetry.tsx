"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/Button";

// The offline page is also shown when the connection is only too slow
// (app/sw.ts stops waiting after NAVIGATION_DEADLINE_MS). Reloading retries the
// page the user was opening: the worker serves /~offline under that page's URL.
export function OfflineRetry() {
  useEffect(() => {
    const retry = () => window.location.reload();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  return (
    <Button className="mt-6 w-full" onClick={() => window.location.reload()}>
      Try again
    </Button>
  );
}
