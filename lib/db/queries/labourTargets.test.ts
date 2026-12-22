import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({ db: {} }));

import { getLabourProgress } from "./labourTargets";

const executorReturning = (rows: unknown) => ({ execute: vi.fn().mockResolvedValue(rows) });

describe("getLabourProgress", () => {
  it("maps driver strings to numbers and keeps a missing target as null", async () => {
    const exec = executorReturning([{ workers: "13", helpers: "7", worker_target: 60, helper_target: null }]);
    await expect(getLabourProgress("s1", "Plastering", exec)).resolves.toEqual({
      workers: 13, helpers: 7, workerTarget: 60, helperTarget: null,
    });
    expect(exec.execute).toHaveBeenCalledTimes(1);
  });

  it("reads rows wrapped in { rows } and falls back to zeros when nothing comes back", async () => {
    await expect(getLabourProgress("s1", "Plastering", executorReturning({ rows: [] }))).resolves.toEqual({
      workers: 0, helpers: 0, workerTarget: null, helperTarget: null,
    });
  });

  const sqlFor = async (workType: string) => {
    const exec = executorReturning([]);
    await getLabourProgress("s1", workType, exec);
    return new PgDialect().sqlToQuery(exec.execute.mock.calls[0][0]).sql;
  };

  it("counts masons and helpers for a split work type", async () => {
    const sql = await sqlFor("Plastering");
    expect(sql).toContain("sum(mason_count)");
    expect(sql).toContain("sum(helper_count)");
    expect(sql).not.toContain("sum(people_count)");
  });

  it("counts people for every other work type", async () => {
    const sql = await sqlFor("Shuttering");
    expect(sql).toContain("sum(people_count)");
    expect(sql).not.toContain("sum(mason_count)");
    expect(sql).not.toContain("sum(helper_count)");
  });
});
