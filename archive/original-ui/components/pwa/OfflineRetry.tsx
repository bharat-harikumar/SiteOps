"use client";

import { useEffect } from "react";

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
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="btn-primary mt-6 min-h-11 px-6 text-sm"
    >
      Try again
    </button>
  );
}
