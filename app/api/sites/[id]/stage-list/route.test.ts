import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CatalogChangedError } from "@/lib/catalog/lockCatalogMembers";

const { mockWritable, mockSave, mockInvalidate } = vi.hoisted(() => ({
  mockWritable: vi.fn(),
  mockSave: vi.fn(),
  mockInvalidate: vi.fn(),
}));

vi.mock("@/lib/auth/siteWritable", () => ({ assertSiteWritable: mockWritable }));
vi.mock("@/lib/db/queries/siteStages", () => ({ saveStageList: mockSave }));
vi.mock("@/lib/cache/invalidate", () => ({ invalidateSiteCache: mockInvalidate }));
vi.mock("@/lib/db/guard", () => ({ withWriteTimeouts: (fn: (tx: string) => unknown) => fn("tx") }));

import { PUT } from "./route";

const put = (body: unknown) =>
  PUT(
    new NextRequest("http://localhost/api/sites/s1/stage-list", {
      method: "PUT",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: "s1" }) },
  );
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const plastering = { stage: "Plastering", finishedOn: null };

describe("PUT /api/sites/:id/stage-list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWritable.mockResolvedValue({ ok: true, session: { user: { id: "u1" } } });
    mockSave.mockResolvedValue(undefined);
  });

  it.each([401, 403, 404])("passes a %i through without saving", async (status) => {
    mockWritable.mockResolvedValue({ ok: false, response: new Response(null, { status }) });
    expect((await put({ stages: [plastering] })).status).toBe(status);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves the list as the caller and forgets the cached site", async () => {
    const stages = [{ stage: " Basement ", finishedOn: "2026-08-31" }, plastering];
    expect((await put({ stages })).status).toBe(200);
    expect(mockSave).toHaveBeenCalledWith("tx", {
      siteId: "s1",
      userId: "u1",
      stages: [{ stage: "Basement", finishedOn: "2026-08-31" }, plastering],
      noStages: false,
    });
    expect(mockInvalidate).toHaveBeenCalledWith("s1", expect.any(String));
  });

  it("settles a site as having no stages", async () => {
    expect((await put({ stages: [], noStages: true })).status).toBe(200);
    expect(mockSave).toHaveBeenCalledWith("tx", expect.objectContaining({ stages: [], noStages: true }));
  });

  it.each([
    ["no stages together with some", { stages: [plastering], noStages: true }],
    ["the same stage twice", { stages: [plastering, { stage: "Plastering ", finishedOn: day(0) }] }],
    ["the catch-all stage", { stages: [{ stage: "Other", finishedOn: null }] }],
    ["a blank name", { stages: [{ stage: "  ", finishedOn: null }] }],
    ["a name that is too long", { stages: [{ stage: "x".repeat(101), finishedOn: null }] }],
    ["a day that does not exist", { stages: [{ stage: "A", finishedOn: "2026-02-30" }] }],
    ["a finish in the future", { stages: [{ stage: "A", finishedOn: day(3) }] }],
    ["too many stages", { stages: Array.from({ length: 201 }, (_, n) => ({ stage: `S${n}`, finishedOn: null })) }],
    ["no list", {}],
  ])("refuses %s", async (_name, body) => {
    expect((await put(body)).status).toBe(400);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("answers 409 when a stage was just renamed or removed", async () => {
    mockSave.mockRejectedValue(new CatalogChangedError("Work Stage", "Plastering"));
    expect((await put({ stages: [plastering] })).status).toBe(409);
    expect(mockInvalidate).not.toHaveBeenCalled();
  });
});
