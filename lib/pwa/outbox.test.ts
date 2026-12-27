import { describe, expect, it, vi } from "vitest";

import { isKeepable, isQueuedReply, KEEP_FOR_MS, QUEUED_REPLY, sendOutbox, type KeptWrite, type Notice, type OutboxStore } from "./outbox";

const NOW = 1_800_000_000_000;
const write = (id: string, userId = "anil", minutesAgo = 5): KeptWrite => ({
  id,
  userId,
  path: "/api/entries/labour",
  body: JSON.stringify({ date: "2026-12-24" }),
  savedAt: NOW - minutesAgo * 60_000,
});

function memory(writes: KeptWrite[]) {
  const kept = new Map(writes.map((item) => [item.id, item]));
  const notices = new Map<string, Notice>();
  const store: OutboxStore = {
    writes: async () => [...kept.values()],
    keep: async (item) => void kept.set(item.id, item),
    drop: async (id) => void kept.delete(id),
    notices: async () => [...notices.values()],
    addNotice: async (notice) => void notices.set(notice.id, notice),
    dropNotice: async (id) => void notices.delete(id),
  };
  return { store, kept, notices };
}

const run = (store: OutboxStore, statuses: Record<string, number | "offline">, user: string | null = "anil") => {
  const sent: string[] = [];
  const send = async (item: KeptWrite) => {
    sent.push(item.id);
    const status = statuses[item.id] ?? 201;
    if (status === "offline") throw new TypeError("Failed to fetch");
    return { status, message: status === 400 ? "Work stage is not in the list" : null };
  };
  return { sent, done: sendOutbox({ store, whoIsSignedIn: async () => user, send, now: () => NOW }) };
};

describe("sendOutbox", () => {
  it("sends oldest first and lets go of what the server saved", async () => {
    const { store, kept } = memory([write("new", "anil", 1), write("old", "anil", 9)]);
    const { sent, done } = run(store, {});
    expect(await done).toBe(2);
    expect(sent).toEqual(["old", "new"]);
    expect(kept.size).toBe(0);
  });

  it("never sends what somebody else saved, and keeps it for them", async () => {
    const { store, kept } = memory([write("a", "anil"), write("b", "ravi")]);
    const { sent, done } = run(store, {}, "ravi");
    await done;
    expect(sent).toEqual(["b"]);
    expect([...kept.keys()]).toEqual(["a"]);
  });

  it("sends nothing when nobody is signed in, or it cannot tell", async () => {
    const { store, kept } = memory([write("a")]);
    const { sent, done } = run(store, {}, null);
    expect(await done).toBe(0);
    expect(sent).toEqual([]);
    expect(kept.size).toBe(1);
  });

  it("does not ask the server anything when there is nothing to send", async () => {
    const whoIsSignedIn = vi.fn();
    await sendOutbox({ store: memory([]).store, whoIsSignedIn, send: vi.fn() });
    expect(whoIsSignedIn).not.toHaveBeenCalled();
  });

  it.each(["offline", 401, 429] as const)("stops at %s and keeps the rest", async (status) => {
    const { store, kept } = memory([write("a", "anil", 3), write("b", "anil", 2)]);
    const { sent, done } = run(store, { a: status });
    expect(await done).toBe(0);
    expect(sent).toEqual(["a"]);
    expect(kept.size).toBe(2);
  });

  it("lets one entry the server fails on wait, without holding up the others", async () => {
    const { store, kept } = memory([write("a", "anil", 3), write("b", "anil", 2)]);
    expect(await run(store, { a: 500 }).done).toBe(1);
    expect([...kept.keys()]).toEqual(["a"]);
  });

  it("tells the person when the server refuses an entry, and does not send it again", async () => {
    const { store, kept, notices } = memory([write("a", "anil", 3), write("b", "anil", 2)]);
    expect(await run(store, { a: 400 }).done).toBe(1);
    expect(kept.size).toBe(0);
    expect(notices.get("a")).toMatchObject({ userId: "anil", message: expect.stringContaining("Work stage is not in the list") });
  });

  it("says so when an entry has waited too long, instead of dropping it quietly", async () => {
    const { store, kept, notices } = memory([{ ...write("a"), savedAt: NOW - KEEP_FOR_MS }]);
    const { sent, done } = run(store, {});
    await done;
    expect(sent).toEqual([]);
    expect(kept.size).toBe(0);
    expect(notices.get("a")?.message).toContain("30 days");
  });

  it("keeps an entry if the phone stops before the server answers", async () => {
    const { store, kept } = memory([write("a")]);
    void sendOutbox({ store, whoIsSignedIn: async () => "anil", send: () => new Promise(() => {}), now: () => NOW });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(kept.size).toBe(1);
  });
});

it.each([
  ["POST", "/api/entries/labour", true],
  ["POST", "/api/transfers", true],
  ["PATCH", "/api/entries/1", false],
  ["DELETE", "/api/entries/1", false],
  ["POST", "/api/sites/1/tools", false],
  ["POST", "/api/transfers/1", false],
  ["POST", "/api/sites/s1/stage-finished", true],
  ["PUT", "/api/sites/s1/stage-list", false],
  ["POST", "/api/sites/s1/restore", false],
  ["POST", "/api/sites/s1/x/stage-finished", false],
])("%s %s is kept: %s", (method, path, kept) => {
  expect(isKeepable(method, path)).toBe(kept);
});

it("knows a kept save from one the server made", () => {
  expect(isQueuedReply(QUEUED_REPLY.data)).toBe(true);
  for (const data of [null, undefined, {}, { transferId: "1" }]) expect(isQueuedReply(data)).toBe(false);
});
