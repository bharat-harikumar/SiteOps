import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/client", () => ({ db: { execute } }));
vi.mock("@/lib/cache/getOrSetJson", () => ({
  getOrSetJson: async (_id: string, _key: string, _ttl: number, load: () => Promise<unknown>) => ({ value: await load() }),
}));

import { getAdminAnalytics } from "./adminAnalytics";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T09:30:00.000Z") });
  execute.mockResolvedValue([
    { siteCount: "5", labourCount: "182", materialCount: "121", machineryCount: "38", expenseCount: "70", incidentCount: "4", requestsCount: "21" },
  ]);
});
afterEach(() => vi.useRealTimers());

describe("getAdminAnalytics", () => {
  // The driver rejects a Date inside raw SQL, which broke the whole page.
  it.each([
    ["7d", "2026-12-17T09:30:00.000Z"],
    ["30d", "2026-11-24T09:30:00.000Z"],
    ["90d", "2026-09-25T09:30:00.000Z"],
  ] as const)("%s sends the driver text dates, one per count", async (period, since) => {
    await getAdminAnalytics("req", period);
    const { params } = new PgDialect().sqlToQuery(execute.mock.lastCall![0] as SQL);
    expect(params).toEqual(Array(6).fill(since));
  });

  it("turns the database's text counts into numbers", async () => {
    expect(await getAdminAnalytics("req", "30d")).toEqual({
      period: "30d",
      sites: 5,
      entries: { labour: 182, material: 121, machinery: 38, expense: 70, incident: 4 },
      resourceRequests: 21,
    });
  });
});
