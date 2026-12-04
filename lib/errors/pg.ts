// Reading Postgres errors raised through drizzle-orm. No app imports, so any
// module can use it without an import cycle.

export interface PgError extends Error {
  code?: string;
  // postgres.js names it constraint_name; `constraint` kept for other drivers.
  constraint_name?: string;
  constraint?: string;
}

// drizzle-orm >= 0.44 wraps every driver error in DrizzleQueryError and keeps the
// Postgres error (with `code` / `constraint`) on `.cause`. Read from there when
// present; fall back to the error itself for raw driver errors.
export function pgErrorOf(error: unknown): PgError | null {
  if (!error || typeof error !== "object") return null;
  const cause = (error as { cause?: unknown }).cause;
  if (cause && typeof cause === "object" && typeof (cause as PgError).code === "string") {
    return cause as PgError;
  }
  return error as PgError;
}

export function constraintOf(err: PgError): string | undefined {
  return err.constraint_name ?? err.constraint;
}

// True when `error` (raw or Drizzle-wrapped) is a unique violation on `constraint`.
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const err = pgErrorOf(error);
  return err?.code === "23505" && constraintOf(err) === constraint;
}
