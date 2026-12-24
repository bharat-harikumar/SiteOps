import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireSiteAccess, mockDailySpend } = vi.hoisted(() => ({
  mockRequireSiteAccess: vi.fn(),
  mockDailySpend: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({ requireSiteAccess: mockRequireSiteAccess }));
vi.mock("@/lib/db/guard", () => ({ withStatementTimeout: (fn: (tx: unknown) => unknown) => fn("tx") }));
vi.mock("@/lib/db/queries/dailySpend", () => ({ dailySpend: mockDailySpend }));

import { GET } from "./route";

const user = { id: "u1", role: "Supervisor" };
const get = (query: string) => GET(new NextRequest(`http://localhost/api/dashboard/daily-spend${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireSiteAccess.mockResolvedValue({ session: { user } });
  mockDailySpend.mockResolvedValue({ days: [] });
});

describe("GET /api/dashboard/daily-spend", () => {
  it("refuses a visitor who is not signed in, without a query", async () => {
    mockRequireSiteAccess.mockResolvedValue({ error: "UNAUTHORIZED", status: 401 });
    expect((await get("?to=2026-12-24")).status).toBe(401);
    expect(mockDailySpend).not.toHaveBeenCalled();
  });

  it.each(["", "?to=", "?to=2026-02-30", "?to=24-12-2026", "?to=2026-1-2", "?to=0000-00-00", "?to=2026-12-24';drop table sites--"])(
    "rejects %j without a query",
    async (query) => {
      expect((await get(query)).status).toBe(400);
      expect(mockDailySpend).not.toHaveBeenCalled();
    },
  );

  it("asks for the signed-in user's own week and returns it", async () => {
    const week = { days: [{ date: "2026-12-24", spend: 5 }] };
    mockDailySpend.mockResolvedValue(week);
    const response = await get("?to=2026-12-24");
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual(week);
    expect(mockDailySpend).toHaveBeenCalledWith("tx", user, "2026-12-24");
  });
});
