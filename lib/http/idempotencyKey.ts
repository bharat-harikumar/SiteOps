// Shared by the browser (forms) and the server (lib/http/idempotency.ts). No
// React or Next imports, so either side can use it.

export const IDEMPOTENCY_HEADER = "Idempotency-Key";

// RFC 4122 v4 UUID. crypto.randomUUID needs a secure context and Safari 15.4+ /
// Chrome 92+; older WebViews fall back to getRandomValues (same randomness).
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// One key per distinct submission. Retrying the SAME body (after a timeout or a
// lost response) reuses its key, so the server returns the row it already
// saved instead of creating a second one. A changed body is a new submission
// and gets a new key. Clear after a confirmed save.
export function createIdempotencyKeys() {
  const keys = new Map<string, string>();
  return {
    keyFor(body: string): string {
      let key = keys.get(body);
      if (!key) {
        key = newIdempotencyKey();
        keys.set(body, key);
      }
      return key;
    },
    clear() {
      keys.clear();
    },
  };
}

export type IdempotencyKeys = ReturnType<typeof createIdempotencyKeys>;

/** When a phone without signal kept this save, in ms. Only the service worker sends it, on a late one. */
export const KEPT_AT_HEADER = "X-Kept-At";
