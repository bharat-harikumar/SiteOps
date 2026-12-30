"use client";

import { useApiResult } from "@/lib/http/useApiQuery";

export type SiteOption = { siteId: string; name: string; location: string };

/** The sites this person may use: the page's own list at once, then the newest. */
export function useSites(initial: SiteOption[]): SiteOption[] {
  const { data } = useApiResult<SiteOption[]>("/api/sites", { fallbackData: { ok: true, data: initial } });
  return data?.ok ? data.data : initial;
}
