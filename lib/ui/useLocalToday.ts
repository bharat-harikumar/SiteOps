"use client";

import { useSyncExternalStore } from "react";

import { toDateValue } from "./localDate";

// An app left open overnight moves to the new day when it is next looked at.
function subscribe(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

/** Today here, as yyyy-mm-dd. Null while rendering on the server, whose day may differ. */
export function useLocalToday(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => toDateValue(new Date()),
    () => null,
  );
}
