import { mutate } from "swr";

import type { SiteOption } from "@/lib/client/sites";
import { requestJson } from "@/lib/http/client";

// What Home shows, and the site list beside it. Kept in memory between visits.
const HOME_KEY = /^\/api\/(dashboard(\/daily-spend\?.*)?|sites\/[^/]+\/operation-summary\?.*)$/;
const SITES_KEY = "/api/sites";

async function answer<T>(key: string) {
  const result = await requestJson<T>(key);
  if (!result.ok) throw new Error(result.message);
  return result;
}

/**
 * Call after saving an entry or a site. Home opens from memory, so without this
 * it would show the figures from before the save for a moment. Never fails: if
 * the server cannot be reached, the last figures stay.
 */
export async function refreshHome(): Promise<void> {
  const held: string[] = [];
  // The one way SWR lists what it holds; matching nothing changes nothing.
  void mutate((key) => {
    if (typeof key === "string" && (key === SITES_KEY || HOME_KEY.test(key))) held.push(key);
    return false;
  });
  await Promise.all(
    held.map((key) =>
      // The site list is kept with its envelope (useApiResult), the rest without (useApiQuery).
      mutate(key, key === SITES_KEY ? answer<SiteOption[]>(key) : answer(key).then(({ data }) => data), {
        revalidate: false,
        throwOnError: false,
      }),
    ),
  );
}
