// Entries and transfers saved without signal: what is kept, and when it is
// sent. Used by the service worker (app/sw.ts) and, for the types and message
// names, by the page. No browser or framework imports, so it can be tested.

import { classifyReplayStatus, describeRejectedWrite, isStageFinishedPath } from "./replayOutcome";

/** The page itself gives up after 30 seconds (REQUEST_TIMEOUT_MS). */
export const SAVE_DEADLINE_MS = 25_000;
export const KEEP_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/** The idempotency key is the id: the same save kept twice is one entry, and one the server did get is not repeated. */
export type KeptWrite = { id: string; userId: string; path: string; body: string; savedAt: number };
export type Notice = { id: string; userId: string; message: string };

export type OutboxStore = {
  writes(): Promise<KeptWrite[]>;
  keep(write: KeptWrite): Promise<void>;
  drop(id: string): Promise<void>;
  notices(): Promise<Notice[]>;
  addNotice(notice: Notice): Promise<void>;
  dropNotice(id: string): Promise<void>;
};

/** Page to worker. */
export const OUTBOX_SEND = "OUTBOX_SEND";
export const OUTBOX_COUNT = "OUTBOX_COUNT";
export const OUTBOX_DISMISS = "OUTBOX_DISMISS";
/** Worker to page. */
export const OUTBOX_STATE = "OUTBOX_STATE";
export type OutboxState = { type: typeof OUTBOX_STATE; waiting: number; sent: number; notices: { id: string; message: string }[] };

/** What the worker answers in the server's place for a save it kept. */
export const QUEUED_REPLY = { success: true, data: { queued: true } } as const;
export function isQueuedReply(data: unknown): boolean {
  return typeof data === "object" && data !== null && (data as { queued?: unknown }).queued === true;
}

/** New entries, transfers and finished stages only. Edits and deletes are never kept: by the time they are sent, the entry may have changed. */
export function isKeepable(method: string, path: string): boolean {
  return method === "POST" && (path.startsWith("/api/entries/") || path === "/api/transfers" || isStageFinishedPath(path));
}

/** Whose turn it is: only what this person saved, oldest first. */
export function planReplay(writes: KeptWrite[], userId: string, now: number) {
  const mine = writes.filter((write) => write.userId === userId).sort((a, b) => a.savedAt - b.savedAt);
  return {
    send: mine.filter((write) => now - write.savedAt < KEEP_FOR_MS),
    tooOld: mine.filter((write) => now - write.savedAt >= KEEP_FOR_MS),
  };
}

function describe(write: KeptWrite, reason: string | null): string {
  let body: unknown = null;
  try {
    body = JSON.parse(write.body);
  } catch {
    /* The message still names what kind of entry it was. */
  }
  return describeRejectedWrite({ pathname: write.path, body, serverMessage: reason });
}

/**
 * Sends what the signed-in person saved on this phone. An entry leaves the phone
 * only once the server has answered for it, so a phone that stops halfway loses
 * nothing. Returns how many were saved.
 */
export async function sendOutbox({
  store,
  whoIsSignedIn,
  send,
  now = Date.now,
}: {
  store: OutboxStore;
  /** Asked of the server: the worker's own memory can lag a sign-in. Null when unknown. */
  whoIsSignedIn: () => Promise<string | null>;
  send: (write: KeptWrite) => Promise<{ status: number; message: string | null }>;
  now?: () => number;
}): Promise<number> {
  const writes = await store.writes();
  if (writes.length === 0) return 0;
  const userId = await whoIsSignedIn();
  if (!userId) return 0;

  const plan = planReplay(writes, userId, now());
  for (const write of plan.tooOld) {
    await store.addNotice({ id: write.id, userId, message: describe(write, "it waited more than 30 days for signal") });
    await store.drop(write.id);
  }

  let saved = 0;
  for (const write of plan.send) {
    let reply: Awaited<ReturnType<typeof send>>;
    try {
      reply = await send(write);
    } catch {
      break; // No signal again. The rest would fail the same way.
    }
    const outcome = classifyReplayStatus(reply.status);
    if (outcome === "synced") {
      await store.drop(write.id);
      saved += 1;
    } else if (outcome === "rejected") {
      // It can never be saved as it is, so say so before letting go of it.
      await store.addNotice({ id: write.id, userId, message: describe(write, reply.message) });
      await store.drop(write.id);
    } else if (reply.status === 401 || reply.status === 429) {
      break; // Signed out, or asked to slow down: that goes for the rest too.
    }
  }
  return saved;
}
