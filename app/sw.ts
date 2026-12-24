/// <reference lib="webworker" />

import { defaultCache } from "@serwist/next/worker";
import {
  BackgroundSyncQueue,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
  type NetworkFirstOptions,
  type PrecacheEntry,
  type StrategyHandler,
} from "serwist";

import { NAVIGATION_DEADLINE_MS, withDeadline } from "../lib/pwa/deadline";
import {
  classifyReplayStatus,
  describeRejectedWrite,
} from "../lib/pwa/replayOutcome";
import { isLiveToolPath } from "../lib/pwa/toolRequests";
import {
  ANONYMOUS_USER,
  API_CACHE,
  PAGE_CACHE,
  RETIRED_PAGE_CACHE,
  clearUserData,
} from "../lib/pwa/userCaches";

declare global {
  interface WorkerGlobalScope {
    __SW_MANIFEST: Array<PrecacheEntry | string>;
  }
}

declare const self: ServiceWorkerGlobalScope;

// NetworkFirst waits on the network for ever when nothing is cached (its
// networkTimeoutSeconds only switches to a cached copy if one exists). On a
// stalled connection that kept the installed app on its splash screen. This
// variant stops waiting after `deadlineMs`: it serves a cached copy if there is
// one, otherwise fails, so the fallback plugin serves the /~offline page (which
// offers Try again). The network fetch keeps running and still refreshes the
// cache for the next attempt.
class NetworkFirstWithDeadline extends NetworkFirst {
  private readonly deadlineMs: number;

  constructor(deadlineMs: number, options?: NetworkFirstOptions) {
    super(options);
    this.deadlineMs = deadlineMs;
  }

  async _handle(request: Request, handler: StrategyHandler): Promise<Response> {
    const response = await withDeadline(
      super._handle(request, handler),
      this.deadlineMs,
      () => handler.cacheMatch(request),
    );
    if (!response) throw new Error(`No response within ${this.deadlineMs}ms`);
    return response;
  }
}

// The signed-in user the caches belong to. Persisted, because the browser
// stops idle workers: an in-memory value reset to "anon" on every restart, so
// API answers cached right after a restart went under the wrong key, and a
// restart could not tell a real user switch from the same user coming back.
const USER_META_CACHE = "siteops-meta-v1";
const USER_META_KEY = "/__siteops/current-user";

let currentUserId: Promise<string> | null = null;

async function loadUserId(): Promise<string> {
  const cache = await caches.open(USER_META_CACHE);
  const stored = await cache.match(USER_META_KEY);
  return stored ? await stored.text() : ANONYMOUS_USER;
}

function getUserId(): Promise<string> {
  currentUserId ??= loadUserId().catch(() => ANONYMOUS_USER);
  return currentUserId;
}

// A different user (or sign-out) must never see the previous user's pages, RSC
// payloads or API answers on a shared phone, online or offline. Runs one at a
// time: a quick sign-out + sign-in must not interleave its read and write.
let switching: Promise<void> = Promise.resolve();

function switchUser(nextUserId: string): Promise<void> {
  currentUserId = Promise.resolve(nextUserId);
  switching = switching.then(() => applyUserSwitch(nextUserId)).catch(() => {});
  return switching;
}

async function applyUserSwitch(nextUserId: string) {
  const cache = await caches.open(USER_META_CACHE);
  const stored = await cache.match(USER_META_KEY);
  const previous = stored ? await stored.text() : null; // null: unknown owner
  if (previous === nextUserId) return;
  await clearUserData();
  await cache.put(USER_META_KEY, new Response(nextUserId));
}

// PWA4 — offline write outbox. Field workers on bad signal expect a log or
// transfer submitted offline to send once they reconnect. Failed POSTs to the
// entry/transfer endpoints are queued and replayed on the next `sync` event (or
// SW startup as a fallback). Clients are notified so the UI can reflect the
// pending → synced transition.
async function notifyClients(message: Record<string, unknown>) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  clients.forEach((client) => client.postMessage(message));
}

// Reads what the server said and what we sent, for the "not saved" message.
// Both reads are best-effort: the message must still go out if either fails.
async function rejectionNotice(request: Request, response: Response) {
  const [body, reply] = await Promise.all([
    request
      .clone()
      .json()
      .catch(() => null),
    response.json().catch(() => null),
  ]);
  const serverMessage =
    typeof reply?.error?.message === "string" ? reply.error.message : null;
  return describeRejectedWrite({
    pathname: new URL(request.url).pathname,
    body,
    serverMessage,
  });
}

const writeSyncQueue = new BackgroundSyncQueue("siteops-write-sync", {
  maxRetentionTime: 24 * 60, // retry for up to 24h, then drop
  onSync: async ({ queue }) => {
    let rejected = 0;
    let entry: Awaited<ReturnType<typeof queue.shiftRequest>>;
    while ((entry = await queue.shiftRequest())) {
      let response: Response;
      try {
        response = await fetch(entry.request.clone());
      } catch (error) {
        // Put it back at the front and rethrow so the browser retries later.
        await queue.unshiftRequest(entry);
        throw error;
      }

      const outcome = classifyReplayStatus(response.status);
      if (outcome === "retry") {
        // Server down, rate limited or signed out: the entry may still save later.
        await queue.unshiftRequest(entry);
        throw new Error(
          `Replay of ${entry.request.url} returned ${response.status}`,
        );
      }
      if (outcome === "rejected") {
        // The server read it and refused it (stale Work Stage, archived site…).
        // Retrying can never work, so drop it from the queue — but tell the user,
        // never report it as synced.
        rejected += 1;
        await notifyClients({
          type: "BG_SYNC_REJECTED",
          url: entry.request.url,
          message: await rejectionNotice(entry.request, response),
        });
        continue;
      }
      await notifyClients({ type: "BG_SYNC_REPLAYED", url: entry.request.url });
    }
    if (rejected === 0) await notifyClients({ type: "BG_SYNC_DRAINED" });
  },
});

const isQueueableWrite = (url: URL, method: string) =>
  method === "POST" &&
  (url.pathname.startsWith("/api/entries") ||
    url.pathname === "/api/transfers");

const userScopedCachePlugin = {
  cacheKeyWillBeUsed: async ({ request }: { request: Request }) => {
    const url = new URL(request.url);
    url.searchParams.set("_u", await getUserId());
    return new Request(url.toString(), request);
  },
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin && request.method === "GET" && isLiveToolPath(url.pathname),
      handler: new NetworkOnly(),
    },
    {
      // PWA4 — entry/transfer writes go network-first; on failure (offline) they
      // are queued for background sync and replayed later instead of being lost.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin && isQueueableWrite(url, request.method),
      handler: new NetworkOnly({
        plugins: [
          {
            fetchDidFail: async ({ request }) => {
              await writeSyncQueue.pushRequest({ request });
              await notifyClients({ type: "BG_SYNC_QUEUED", url: request.url });
            },
          },
        ],
      }),
    },
    {
      // Cache GET /api/* responses, excluding admin and live data — those must
      // always reflect current server state for security and freshness.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.method === "GET" &&
        url.pathname.startsWith("/api/") &&
        !url.pathname.startsWith("/api/admin") &&
        !url.pathname.startsWith("/api/admin/live-feed"),
      handler: new StaleWhileRevalidate({
        cacheName: API_CACHE,
        plugins: [
          userScopedCachePlugin,
          new ExpirationPlugin({
            maxEntries: 200,
            maxAgeSeconds: 300,
          }),
        ],
      }),
    },
    {
      // Admin answers (users, exports, audit) are never kept on the device.
      // Without this they fell through to defaultCache's 24h "apis" cache.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.method === "GET" &&
        url.pathname.startsWith("/api/admin"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkFirstWithDeadline(NAVIGATION_DEADLINE_MS, {
        cacheName: PAGE_CACHE,
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 40,
            maxAgeSeconds: 60 * 60 * 24,
          }),
        ],
      }),
    },
    // Client-side navigations fetch RSC payloads. Same rules and cache names as
    // defaultCache's two RSC entries (which these shadow), plus the deadline,
    // so a stalled link cannot leave a screen on its loading skeleton for ever.
    {
      matcher: ({ request, url: { pathname }, sameOrigin }) =>
        request.headers.get("RSC") === "1" &&
        request.headers.get("Next-Router-Prefetch") === "1" &&
        sameOrigin &&
        !pathname.startsWith("/api/"),
      handler: new NetworkFirstWithDeadline(NAVIGATION_DEADLINE_MS, {
        cacheName: "pages-rsc-prefetch",
        plugins: [new ExpirationPlugin({ maxEntries: 32, maxAgeSeconds: 24 * 60 * 60 })],
      }),
    },
    {
      matcher: ({ request, url: { pathname }, sameOrigin }) =>
        request.headers.get("RSC") === "1" &&
        sameOrigin &&
        !pathname.startsWith("/api/"),
      handler: new NetworkFirstWithDeadline(NAVIGATION_DEADLINE_MS, {
        cacheName: "pages-rsc",
        plugins: [new ExpirationPlugin({ maxEntries: 32, maxAgeSeconds: 24 * 60 * 60 })],
      }),
    },
    ...defaultCache,
  ],
  // Offline navigation that misses the network AND the page cache lands on the
  // branded offline screen instead of the browser error page (PWA2).
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

// Pages kept by the version before a redesign link to styles that are gone, and
// would open bare. A worker updates only while online, so the next visits
// refill the new cache. Queued writes live elsewhere and are not touched.
async function retireOldPages() {
  if (!(await caches.has(RETIRED_PAGE_CACHE))) return;
  await Promise.all(
    [RETIRED_PAGE_CACHE, "pages", "pages-rsc", "pages-rsc-prefetch"].map((name) =>
      caches.delete(name),
    ),
  );
}

// Retire inventory persisted by older workers. The live rule also covers RSC
// page requests, so an old stock/permission response cannot become a fallback.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await retireOldPages();
      for (const name of [API_CACHE, PAGE_CACHE]) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        await Promise.all(
          keys
            .filter((key) => isLiveToolPath(new URL(key.url).pathname))
            .map((key) => cache.delete(key)),
        );
      }
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data as
    | { type?: string; userId?: string | null }
    | undefined;
  if (!data || data.type !== "AUTH_CHANGED") return;

  event.waitUntil(switchUser(data.userId ?? ANONYMOUS_USER));
});

// PWA6 — show pushes sent by lib/push/webPush.ts and route clicks to the link.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload: { title?: string; body?: string; url?: string; tag?: string };
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "SiteOps", body: event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(payload.title ?? "SiteOps", {
      body: payload.body ?? "",
      tag: payload.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url ?? "/app/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url ??
    "/app/notifications";
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // Focus an existing tab if one is already open, else open a new one.
      const existing = allClients.find((client) => "focus" in client);
      if (existing) {
        await existing.focus();
        existing.postMessage({ type: "PUSH_NAVIGATE", url: targetUrl });
        return;
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

serwist.addEventListeners();
