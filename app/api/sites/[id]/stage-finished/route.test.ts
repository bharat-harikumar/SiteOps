import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockWritable, mockSet, mockCount } = vi.hoisted(() => ({ mockWritable: vi.fn(), mockSet: vi.fn(), mockCount: vi.fn() }));

vi.mock("@/lib/auth/siteWritable", () => ({ assertSiteWritable: mockWritable }));
vi.mock("@/lib/db/queries/siteStages", () => ({ setStageFinished: mockSet, countStagesBySite: mockCount }));
vi.mock("@/lib/db/guard", () => ({ withWriteTimeouts: (fn: (tx: string) => unknown) => fn("tx") }));

import { POST } from "./route";

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("http://localhost/api/sites/s1/stage-finished", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
    }),
    { params: Promise.resolve({ id: "s1" }) },
  );
const finished = { stage: "Plastering", finishedOn: "2026-12-03" };
const may = (role: string, status = "In Progress") => ({ ok: true, session: { user: { id: "u1", role } }, site: { status } });

describe("POST /api/sites/:id/stage-finished", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWritable.mockResolvedValue(may("Admin"));
    mockSet.mockResolvedValue("saved");
    mockCount.mockResolvedValue(new Map([["s1", { finished: 2, total: 4 }]]));
  });

  it.each([401, 403, 404])("passes a %i through without saving", async (status) => {
    mockWritable.mockResolvedValue({ ok: false, response: new Response(null, { status }) });
    expect((await post(finished)).status).toBe(status);
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("saves as the caller, with no kept time for an ordinary tap", async () => {
    const response = await post(finished);
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ saved: true, offerCompleted: false });
    expect(mockSet).toHaveBeenCalledWith("tx", { siteId: "s1", userId: "u1", ...finished, keptAt: null });
  });

  it("opens a stage again", async () => {
    await post({ stage: "Plastering", finishedOn: null });
    expect(mockSet).toHaveBeenCalledWith("tx", expect.objectContaining({ finishedOn: null }));
  });

  it("passes on when a phone without signal kept it", async () => {
    mockSet.mockResolvedValue("ignored");
    const response = await post(finished, { "X-Kept-At": "1798000000000" });
    expect(mockSet).toHaveBeenCalledWith("tx", expect.objectContaining({ keptAt: new Date(1_798_000_000_000) }));
    expect(response.status).toBe(200);
    expect((await response.json()).data.saved).toBe(false);
  });

  it.each(["soon", "-1", "1e400"])("refuses a kept time of %s", async (keptAt) => {
    expect((await post(finished, { "X-Kept-At": keptAt })).status).toBe(400);
  });

  it("names the stage when it is not on the list", async () => {
    mockSet.mockResolvedValue("not_listed");
    const response = await post(finished);
    expect(response.status).toBe(409);
    expect((await response.json()).error.message).toBe('"Plastering" is not on this site\'s stage list');
  });

  it.each([
    ["an admin", "Admin", "In Progress", finished, true],
    ["a supervisor", "Supervisor", "In Progress", finished, false],
    ["a site already completed", "Admin", "Completed", finished, false],
  ] as const)("offers to complete the site once all is finished: %s", async (_name, role, status, body, offered) => {
    mockWritable.mockResolvedValue(may(role, status));
    mockCount.mockResolvedValue(new Map([["s1", { finished: 4, total: 4 }]]));
    expect((await (await post(body)).json()).data.offerCompleted).toBe(offered);
  });

  it.each([
    ["no finish date", { stage: "Plastering" }],
    ["a blank stage", { stage: " ", finishedOn: null }],
    ["a finish in the future", { stage: "Plastering", finishedOn: "2999-01-01" }],
  ])("refuses %s", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
    expect(mockSet).not.toHaveBeenCalled();
  });
});
