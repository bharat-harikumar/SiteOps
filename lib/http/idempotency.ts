// Duplicate-save protection for create endpoints.
//
// The client sends `Idempotency-Key: <uuid>` on a create and REUSES it when it
// retries the same submission (after a timeout, or when the service worker
// replays a queued offline write). The key becomes the new row's public id, so
// the table's existing UNIQUE constraint on that column makes a second insert
// impossible: the retry hits 23505 and gets back the row the first attempt
// saved. Atomic by construction, no extra table. The header is optional, so
// clients that don't send it (the Android app, pages loaded before this
// shipped) keep today's behaviour.
import { NextResponse } from "next/server";

import { ERROR_CODES } from "@/lib/errors/codes";
import { isUniqueViolation } from "@/lib/errors/pg";
import { errorResponse } from "@/lib/errors/response";
import { IDEMPOTENCY_HEADER } from "@/lib/http/idempotencyKey";

// RFC 9562 UUID (versions 1-8, RFC variant). Rejects the nil UUID.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function readIdempotencyKey(
  request: Request,
  requestId: string,
): { ok: true; key: string | null } | { ok: false; response: NextResponse } {
  const raw = request.headers.get(IDEMPOTENCY_HEADER);
  if (raw === null) return { ok: true, key: null };
  const key = raw.trim().toLowerCase();
  if (!UUID_RE.test(key)) {
    return {
      ok: false,
      response: errorResponse(
        ERROR_CODES.VALIDATION_ERROR,
        "Idempotency-Key must be a UUID",
        400,
        undefined,
        requestId,
      ),
    };
  }
  return { ok: true, key };
}

// The key matches a row someone else created. Never return that row.
export class IdempotencyKeyReusedError extends Error {
  constructor() {
    super("This request id was already used. Please submit again.");
    this.name = "IdempotencyKeyReusedError";
  }
}

export async function insertOnce<Row>(opts: {
  key: string | null;
  // The UNIQUE constraint on the public id column the key is written to.
  constraint: string;
  insert: (id: string | undefined) => Promise<Row>;
  findExisting: (id: string) => Promise<Row | undefined>;
  ownerOf: (row: Row) => string;
  ownerId: string;
}): Promise<{ row: Row; created: boolean }> {
  // `created: false` means a retry got the earlier row back: callers must skip
  // side effects (admin notifications) the first attempt already ran.
  const { key } = opts;
  if (!key) return { row: await opts.insert(undefined), created: true };
  try {
    return { row: await opts.insert(key), created: true };
  } catch (error) {
    if (!isUniqueViolation(error, opts.constraint)) throw error;
    const existing = await opts.findExisting(key);
    if (!existing) throw error;
    if (opts.ownerOf(existing) !== opts.ownerId) throw new IdempotencyKeyReusedError();
    return { row: existing, created: false };
  }
}
