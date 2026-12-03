import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, it } from "vitest";

import { CatalogChangedError } from "@/lib/catalog/lockCatalogMembers";
import { handleDbError, isUniqueViolation, pgErrorOf } from "@/lib/errors/db";

describe("handleDbError", () => {
  it("turns a numeric overflow into a 400 instead of an unhandled 500", async () => {
    const res = handleDbError({ code: "22003", message: "numeric field overflow" }, "req_1");
    expect(res?.status).toBe(400);
    expect((await res!.json()).error.message).toBe("Value is too large");
  });

  it("leaves unknown errors for the caller to rethrow", () => {
    expect(handleDbError({ code: "XX000" }, "req_1")).toBeNull();
  });

  it("turns a CatalogChangedError into a 409 asking the user to pick the item again", async () => {
    const res = handleDbError(new CatalogChangedError("Work Stage", "Lintel Level"), "req_1");
    expect(res?.status).toBe(409);
    expect((await res!.json()).error.message).toMatch(/Work Stage "Lintel Level" was just renamed or removed/);
  });

  // drizzle-orm >= 0.44 wraps every driver error in DrizzleQueryError and keeps
  // the Postgres error on `.cause` (verified against the live DB). The mapping
  // must read the code from there, or every friendly message silently became a 500.
  it("reads the Postgres code from a DrizzleQueryError's cause", async () => {
    const wrapped = new DrizzleQueryError("insert ...", [], Object.assign(new Error("fk"), {
      code: "23503",
      constraint_name: "labour_entries_site_id_fk", // postgres.js field name
    }));
    const res = handleDbError(wrapped, "req_1");
    expect(res?.status).toBe(409);
    expect((await res!.json()).error.message).toBe("Site not found");
  });

  it.each([
    ["57014", "statement timeout"],
    ["55P03", "lock timeout"],
  ])("turns a %s (%s) into a retryable 503", async (code) => {
    const wrapped = new DrizzleQueryError("insert ...", [], Object.assign(new Error("x"), { code }));
    const res = handleDbError(wrapped, "req_1");
    expect(res?.status).toBe(503);
    expect((await res!.json()).error.code).toBe("SERVICE_UNAVAILABLE");
  });

  it("pgErrorOf returns the raw error when it is not wrapped", () => {
    const raw = { code: "23505" };
    expect(pgErrorOf(raw)).toBe(raw);
    expect(pgErrorOf(null)).toBeNull();
  });

  it("isUniqueViolation matches a wrapped postgres.js unique violation by constraint", () => {
    const wrapped = new DrizzleQueryError("insert ...", [], Object.assign(new Error("dup"), {
      code: "23505",
      constraint_name: "tools_code_unique",
    }));
    expect(isUniqueViolation(wrapped, "tools_code_unique")).toBe(true);
    expect(isUniqueViolation(wrapped, "other_unique")).toBe(false);
    expect(isUniqueViolation(new Error("boom"), "tools_code_unique")).toBe(false);
  });
});
