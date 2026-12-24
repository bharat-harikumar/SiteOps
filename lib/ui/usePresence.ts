"use client";

import { useEffect, useState } from "react";

/**
 * Keeps something mounted for `exitMs` after it closes, so it can animate out.
 * A timer decides, never `transitionend`: that event may not fire, and would
 * leave an invisible sheet blocking the page.
 */
export function usePresence(open: boolean, exitMs: number): { mounted: boolean; state: "open" | "closing" } {
  const [gone, setGone] = useState(!open);
  if (open && gone) setGone(false);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setGone(true), exitMs);
    return () => clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted: open || !gone, state: open ? "open" : "closing" };
}
