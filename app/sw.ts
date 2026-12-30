/// <reference lib="webworker" />

import { defaultCache } from "@serwist/next/worker";
import {
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  Serwist,
  type NetworkFirstOptions,
  type PrecacheEntry,
  type StrategyHandler,
} from "serwist";

import { NAVIGATION_DEADLINE_MS, withDeadline } from "../lib/pwa/deadline";
import {
  isKeepable,
  OUTBOX_COUNT,
  OUTBOX_DISMISS,
  OUTBOX_SEND,
  OUTBOX_STATE,
  QUEUED_REPLY,
  SAVE_DEADLINE_MS,
  sendOutbox,
  type KeptWrite,
  type OutboxState,
} from "../lib/pwa/outbox";
import { outboxStore } from "../lib/pwa/outboxStore";
import { IDEMPOTENCY_HEADER } from "../lib/http/idempotencyKey";
import { isLiveToolPath } from "../lib/pwa/toolRequests";
import {
  ANONYMOUS_USER,
  API_CACHE,
  PAGE_CACHE,
  RETIRED_PAGE_CACHE,
  clearUserData,
  dropKeptAnswers,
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

// Entries and transfers saved without signal. The rules are in lib/pwa/outbox.ts.
const SYNC_TAG = "siteops-outbox";

async function outboxState(sent = 0): Promise<OutboxState> {
  const [userId, writes, notices] = await Promise.all([getUserId(), outboxStore.writes(), outboxStore.notices()]);
  const mine = (item: { userId: string }) => item.userId === userId;
  return {
    type: OUTBOX_STATE,
    waiting: writes.filter(mine).length,
    sent,
    notices: notices.filter(mine).map(({ id, message }) => ({ id, message })),
  };
}

async function tellPages(sent = 0) {
  const state = await outboxState(sent);
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  clients.forEach((client) => client.postMessage(state));
}

// Asked of the server each time: this worker's own memory can lag a sign-in,
// and an entry must only ever be sent as the person who made it.
async function whoIsSignedIn(): Promise<string | null> {
  try {
    const response = await fetch("/api/users/me", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const id = (await response.json())?.data?.user?.id;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

async function postKept(write: KeptWrite) {
  const response = await fetch(write.path, {
    method: "POST",
    headers: { "content-type": "application/json", [IDEMPOTENCY_HEADER]: write.id },
    body: write.body,
    signal: AbortSignal.timeout(SAVE_DEADLINE_MS),
  });
  const reply = await response.json().catch(() => null);
  const message = reply?.error?.message;
  return { status: response.status, message: typeof message === "string" ? message : null };
}

// One run at a time: opening the app, the "online" event and the browser's own
// sync can all ask at once.
let sending: Promise<void> | null = null;
function sendKept(): Promise<void> {
  sending ??= sendOutbox({ store: outboxStore, whoIsSignedIn, send: postKept })
    .then(async (sent) => {
      if (sent > 0) await dropKeptAnswers();
      await tellPages(sent);
    })
    .finally(() => {
      sending = null;
    });
  return sending;
}

// Saves go to the server. One that cannot get there is kept on the phone, and
// the page is told so, if it can be sent later without doubling (it has a key)
// and we know whose it is. Otherwise the page shows its usual error.
async function saveOrKeep({ request }: { request: Request }): Promise<Response> {
  const copy = request.clone();
  try {
    return await fetch(request, { signal: AbortSignal.timeout(SAVE_DEADLINE_MS) });
  } catch (error) {
    const id = copy.headers.get(IDEMPOTENCY_HEADER);
    const userId = await getUserId();
    if (!id || userId === ANONYMOUS_USER) throw error;
    await outboxStore.keep({ id, userId, path: new URL(copy.url).pathname, body: await copy.text(), savedAt: Date.now() });
    // Not on every browser; SyncStatus covers the rest.
    const { sync } = self.registration as ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } };
    await sync?.register(SYNC_TAG).catch(() => {});
    await tellPages();
    return Response.json(QUEUED_REPLY, { status: 202 });
  }
}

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
      // `method` is needed: without it a rule only ever sees GET requests.
      method: "POST",
      matcher: ({ request, sameOrigin, url }) => sameOrigin && isKeepable(request.method, url.pathname),
      handler: saveOrKeep,
    },
    {
      // Cache GET /api/* responses, excluding admin and live data — those must
      // always reflect current server state for security and freshness.
      // Network first: the page already shows its last figures from memory, so a
      // kept answer here would only make its refresh bring back old ones. The
      // copy is for no signal, or a server slower than 3 seconds.
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.method === "GET" &&
        url.pathname.startsWith("/api/") &&
        !url.pathname.startsWith("/api/admin") &&
        !url.pathname.startsWith("/api/admin/live-feed"),
      handler: new NetworkFirst({
        cacheName: API_CACHE,
        networkTimeoutSeconds: 3,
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

type PageMessage = { type?: string; userId?: string | null; id?: string };

self.addEventListener("message", (event) => {
  const data = event.data as PageMessage | undefined;
  switch (data?.type) {
    case "AUTH_CHANGED":
      // Someone coming back to this phone may have entries waiting on it.
      event.waitUntil(switchUser(data.userId ?? ANONYMOUS_USER).then(() => (data.userId ? sendKept() : tellPages())));
      break;
    case OUTBOX_SEND:
      event.waitUntil(sendKept());
      break;
    case OUTBOX_COUNT:
      event.waitUntil(outboxState().then((state) => event.ports[0]?.postMessage(state)));
      break;
    case OUTBOX_DISMISS:
      if (data.id) event.waitUntil(outboxStore.dropNotice(data.id));
      break;
  }
});

self.addEventListener("sync", (event) => {
  const { tag } = event as ExtendableEvent & { tag: string };
  if (tag !== SYNC_TAG) return;
  (event as ExtendableEvent).waitUntil(
    sendKept().then(async () => {
      // Failing asks the browser to try again later.
      if ((await outboxState()).waiting > 0) throw new Error("Entries are still waiting");
    }),
  );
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
