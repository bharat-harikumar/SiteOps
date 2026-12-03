import { describe, expect, it } from "vitest";

import { createIdempotencyKeys, newIdempotencyKey } from "@/lib/http/idempotencyKey";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("newIdempotencyKey", () => {
  it("returns a v4 UUID", () => {
    expect(newIdempotencyKey()).toMatch(V4);
  });

  it("falls back to getRandomValues when randomUUID is unavailable (old WebViews)", () => {
    // Shadow the prototype method with an own property; deleting it restores it.
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      const key = newIdempotencyKey();
      expect(key).toMatch(V4);
      expect(newIdempotencyKey()).not.toBe(key);
    } finally {
      // @ts-expect-error restore the platform function
      delete crypto.randomUUID;
    }
  });
});

describe("createIdempotencyKeys", () => {
  it("reuses the key when the same body is retried", () => {
    const keys = createIdempotencyKeys();
    expect(keys.keyFor('{"a":1}')).toBe(keys.keyFor('{"a":1}'));
  });

  it("gives an edited body a new key", () => {
    const keys = createIdempotencyKeys();
    expect(keys.keyFor('{"a":1}')).not.toBe(keys.keyFor('{"a":2}'));
  });

  it("starts fresh after clear() (next submission is a new save)", () => {
    const keys = createIdempotencyKeys();
    const first = keys.keyFor('{"a":1}');
    keys.clear();
    expect(keys.keyFor('{"a":1}')).not.toBe(first);
  });
});
