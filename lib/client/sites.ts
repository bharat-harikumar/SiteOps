"use client";

import { useLastData } from "@/components/catalog/useLastData";
import { useApiResult } from "@/lib/http/useApiQuery";

export type SiteOption = { siteId: string; name: string; location: string };

/** The sites this person may use: the page's own list at once, then the newest. */
export function useSites(initial: SiteOption[]) {
  const { data: result, isValidating, mutate } = useApiResult<SiteOption[]>("/api/sites", { fallbackData: { ok: true, data: initial } });
  return {
    sites: useLastData(result) ?? initial,
    /** Still asking, so a site missing from the list may only be too new for it. */
    asking: isValidating,
    problem: result && !result.ok ? result : undefined,
    retry: () => void mutate(),
  };
}
