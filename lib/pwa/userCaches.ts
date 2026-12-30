// Which Cache Storage caches hold one signed-in user's data. Shared by the
// service worker (app/sw.ts: cleared when a different user signs in) and the
// page (app/providers.tsx: cleared on sign-out). No imports, worker-safe.

export const API_CACHE = "siteops-api-v1";
// Raise the version when old pages must not open after an update, and move the
// previous name to RETIRED_PAGE_CACHE.
export const PAGE_CACHE = "siteops-pages-v2";
export const RETIRED_PAGE_CACHE = "siteops-pages-v1";

// Our own caches plus the @serwist/next defaultCache ones that can hold a
// rendered page, an RSC payload or an API answer for whoever was signed in.
// Static assets (JS, CSS, fonts, images) are the same for everyone and stay.
export const USER_DATA_CACHES: readonly string[] = [
  API_CACHE,
  PAGE_CACHE,
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "apis",
  "others",
  "next-data",
];

// Our own two by any version, not only today's: if a release is rolled back, the
// older code must still clear what the newer one stored.
export function isUserDataCache(name: string): boolean {
  return USER_DATA_CACHES.includes(name) || /^siteops-(pages|api)-v\d+$/.test(name);
}

export async function clearUserData(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(names.filter(isUserDataCache).map((name) => caches.delete(name)));
}

/**
 * After a save, the answers kept for a weak signal are from before it. The next
 * read then waits for the server instead of bringing the old figures back.
 */
export async function dropKeptAnswers(): Promise<void> {
  // Absent on http and in some private windows, where nothing is kept either.
  if (typeof caches === "undefined") return;
  await caches.delete(API_CACHE).catch(() => {});
}

export const ANONYMOUS_USER = "anon";
