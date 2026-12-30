"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The page's names can be older than its list, which refreshes itself. When a
 * request points at a site or unit made since, load the page's data once more.
 */
export function useNewNames(names: Record<string, string>, ids: (string | null)[]) {
  const router = useRouter();
  const asked = useRef(false);
  const missing = ids.some((id) => id && !(id in names));
  useEffect(() => {
    if (!missing || asked.current) return;
    asked.current = true;
    router.refresh();
  }, [missing, router]);
}
