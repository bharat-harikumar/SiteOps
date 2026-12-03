import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, it, vi } from "vitest";

import { handleDbError } from "@/lib/errors/db";
import {
  IdempotencyKeyReusedError,
  insertOnce,
  readIdempotencyKey,
} from "@/lib/http/idempotency";

const KEY = "3f0c8a52-6a0e-4c1b-9a59-2b7c1d8e4f10";

function req(key?: string) {
  return new Request("http://localhost/api/entries/labour", {
    method: "POST",
    headers: key === undefined ? {} : { "Idempotency-Key": key },
  });
}

const uniqueViolation = (constraint: string) =>
  new DrizzleQueryError("insert ...", [], Object.assign(new Error("dup"), {
    code: "23505",
    constraint_name: constraint,
  }));

describe("readIdempotencyKey", () => {
  it("is optional: no header means no key (Android client, older pages)", () => {
    expect(readIdempotencyKey(req(), "req_1")).toEqual({ ok: true, key: null });
  });

  it("accepts a UUID and lower-cases it", () => {
    expect(readIdempotencyKey(req(KEY.toUpperCase()), "req_1")).toEqual({ ok: true, key: KEY });
  });

  it.each(["", "abc", "not-a-uuid-at-all-0000000000000000", `${KEY}x`, "00000000-0000-0000-0000-000000000000"])(
    "rejects a malformed key %j with a 400",
    async (bad) => {
      const out = readIdempotencyKey(req(bad), "req_1");
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.response.status).toBe(400);
        expect((await out.response.json()).error.code).toBe("VALIDATION_ERROR");
      }
    },
  );
});

describe("insertOnce", () => {
  const row = { id: KEY, createdBy: "u1" };
  const base = {
    constraint: "labour_entries_labour_entry_id_unique",
    ownerOf: (r: typeof row) => r.createdBy,
    ownerId: "u1",
  };

  it("inserts with the database default id when there is no key", async () => {
    const insert = vi.fn().mockResolvedValue(row);
    const findExisting = vi.fn();
    await expect(insertOnce({ ...base, key: null, insert, findExisting })).resolves.toEqual({ row, created: true });
    expect(insert).toHaveBeenCalledWith(undefined);
    expect(findExisting).not.toHaveBeenCalled();
  });

  it("uses the key as the new row's public id", async () => {
    const insert = vi.fn().mockResolvedValue(row);
    await expect(insertOnce({ ...base, key: KEY, insert, findExisting: vi.fn() })).resolves.toEqual({ row, created: true });
    expect(insert).toHaveBeenCalledWith(KEY);
  });

  it("returns the row already saved under the key on a retry (no duplicate)", async () => {
    const insert = vi.fn().mockRejectedValue(uniqueViolation(base.constraint));
    const findExisting = vi.fn().mockResolvedValue(row);
    // created: false tells the route to skip side effects (admin notifications).
    await expect(insertOnce({ ...base, key: KEY, insert, findExisting })).resolves.toEqual({ row, created: false });
    expect(findExisting).toHaveBeenCalledWith(KEY);
  });

  it("refuses a key that belongs to another user's row (no data leak)", async () => {
    const insert = vi.fn().mockRejectedValue(uniqueViolation(base.constraint));
    const findExisting = vi.fn().mockResolvedValue({ id: KEY, createdBy: "someone-else" });
    const err = await insertOnce({ ...base, key: KEY, insert, findExisting }).catch((e) => e);
    expect(err).toBeInstanceOf(IdempotencyKeyReusedError);
    const res = handleDbError(err, "req_1");
    expect(res?.status).toBe(409);
    expect(JSON.stringify(await res!.json())).not.toContain("someone-else");
  });

  it("rethrows any other database error untouched", async () => {
    const other = uniqueViolation("some_other_unique");
    const insert = vi.fn().mockRejectedValue(other);
    await expect(insertOnce({ ...base, key: KEY, insert, findExisting: vi.fn() })).rejects.toBe(other);
  });

  it("rethrows the original error if the conflicting row vanished meanwhile", async () => {
    const dup = uniqueViolation(base.constraint);
    const insert = vi.fn().mockRejectedValue(dup);
    const findExisting = vi.fn().mockResolvedValue(undefined);
    await expect(insertOnce({ ...base, key: KEY, insert, findExisting })).rejects.toBe(dup);
  });
});
