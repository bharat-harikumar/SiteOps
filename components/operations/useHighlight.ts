"use client";

import { useEffect, useState } from "react";

/**
 * Arriving from search with ?highlight=<id>: scrolls to that entry and marks it
 * for about two seconds. The address is then cleaned, so a reload does not do it again.
 */
export function useHighlight(highlightId: string | null): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!highlightId) return;
    setOn(true);
    const scroll = window.setTimeout(() => {
      document.querySelector("[data-highlight-target]")?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 150);
    const off = window.setTimeout(() => setOn(false), 2400);
    const params = new URLSearchParams(window.location.search);
    params.delete("highlight");
    params.delete("date");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
    return () => {
      window.clearTimeout(scroll);
      window.clearTimeout(off);
    };
  }, [highlightId]);
  return on;
}
