import { useState } from "react";

import { createIdempotencyKeys } from "@/lib/http/idempotencyKey";

import { toDateValue } from "./localDate";

type Kept = { day: string; value: unknown; idemKeys: ReturnType<typeof createIdempotencyKeys> };

// In memory only: nothing half-typed is written to the phone.
const drafts = new Map<string, Kept>();

/** Forget every unfinished form, when someone else may be next on this phone. */
export const clearDrafts = () => drafts.clear();

/**
 * What was typed into a form and never sent, so a stray tap on the menu or a
 * back swipe loses nothing. It lasts for the day: an installed app stays open
 * overnight, and yesterday's date must not slip into today's entry. The
 * Idempotency-Keys stay with it, so sending again cannot save twice.
 * @param key null for a form that keeps nothing
 */
export function openDraft<T>(key: string | null, today = toDateValue(new Date())) {
  const found = key === null ? undefined : drafts.get(key);
  const kept = found?.day === today ? found : undefined;
  const idemKeys = kept?.idemKeys ?? createIdempotencyKeys();
  return {
    value: (kept?.value ?? null) as T | null,
    idemKeys,
    save(value: T) {
      if (key !== null) drafts.set(key, { day: today, value, idemKeys });
    },
    /** Once it is sent, or no longer wanted. */
    clear() {
      idemKeys.clear();
      if (key !== null) drafts.delete(key);
    },
  };
}

export type Draft<T> = ReturnType<typeof openDraft<T>>;

/** openDraft for the life of one form. */
export function useDraft<T>(key: string | null): Draft<T> {
  const [draft] = useState(() => openDraft<T>(key));
  return draft;
}
