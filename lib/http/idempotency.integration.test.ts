import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";

import { db } from "@/lib/db/client";
import {
  findLabourEntryByPublicId,
  insertLabourEntry,
} from "@/lib/db/queries/entries";
import { labourEntries, sites, userProfiles } from "@/lib/db/schema";
import { describeDb } from "@/lib/db/testing";
import { IdempotencyKeyReusedError, insertOnce } from "@/lib/http/idempotency";

// Real Postgres, committed rows, separate pooled connections: proves the
// UNIQUE public-id constraint is what stops the duplicate, including when two
// identical requests race (a timed-out save + its retry / service-worker replay).
describeDb("insertOnce against the real labour_entries constraint", () => {
  const userId = randomUUID();
  const otherUserId = randomUUID();
  let siteId = "";

  beforeAll(async () => {
    await db.insert(userProfiles).values([
      { userId, role: "Supervisor" },
      { userId: otherUserId, role: "Supervisor" },
    ]);
    const [site] = await db
      .insert(sites)
      .values({ name: `Idem ${userId.slice(0, 8)}`, location: "Test", supervisorId: userId, createdByUserId: userId, updatedByUserId: userId })
      .returning({ siteId: sites.siteId });
    siteId = site.siteId;
  });

  afterAll(async () => {
    await db.delete(labourEntries).where(eq(labourEntries.siteId, siteId));
    await db.delete(sites).where(eq(sites.siteId, siteId));
    await db.delete(userProfiles).where(eq(userProfiles.userId, userId));
    await db.delete(userProfiles).where(eq(userProfiles.userId, otherUserId));
  });

  const save = (key: string, owner = userId) =>
    insertOnce({
      key,
      constraint: "labour_entries_labour_entry_id_unique",
      findExisting: findLabourEntryByPublicId,
      ownerOf: (row) => row.createdBy,
      ownerId: owner,
      insert: (labourEntryId) =>
        insertLabourEntry({
          labourEntryId,
          siteId,
          date: "2026-12-01",
          workType: "Mason",
          peopleCount: 2,
          wagePerHead: "500",
          remarks: null,
          workStage: null,
          createdBy: owner,
        }),
    });

  const countFor = async (key: string) =>
    (await db.select().from(labourEntries).where(eq(labourEntries.labourEntryId, key))).length;

  it("a retry with the same key returns the first row and writes nothing new", async () => {
    const key = randomUUID();
    const first = await save(key);
    const retry = await save(key);
    expect(first.created).toBe(true);
    expect(retry.created).toBe(false);
    expect(retry.row.id).toBe(first.row.id);
    expect(await countFor(key)).toBe(1);
  });

  it("two identical requests in flight at once still save exactly one row", async () => {
    const key = randomUUID();
    const [a, b] = await Promise.all([save(key), save(key)]);
    expect(a.row.id).toBe(b.row.id);
    expect([a.created, b.created].sort()).toEqual([false, true]);
    expect(await countFor(key)).toBe(1);
  });

  it("another user's key is refused, not answered with their row", async () => {
    const key = randomUUID();
    await save(key);
    await expect(save(key, otherUserId)).rejects.toBeInstanceOf(IdempotencyKeyReusedError);
    expect(await countFor(key)).toBe(1);
  });
});
