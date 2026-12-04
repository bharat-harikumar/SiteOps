import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireSiteAccess, mockCheckOwnership, mockFindSite,
  mockInsertLabour, mockAssertCatalog, mockFindByPublicId,
} = vi.hoisted(() => ({
  mockFindByPublicId: vi.fn(),
  mockRequireSiteAccess: vi.fn(),
  mockCheckOwnership: vi.fn(),
  mockFindSite: vi.fn(),
  mockInsertLabour: vi.fn(),
  mockAssertCatalog: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({ requireSiteAccess: mockRequireSiteAccess }));
vi.mock("@/lib/auth/ownership", () => ({ checkOwnership: mockCheckOwnership }));
vi.mock("@/lib/db/client", () => ({
  db: { query: { sites: { findFirst: mockFindSite } } },
}));
vi.mock("@/lib/db/queries/entries", () => ({
  insertLabourEntry: mockInsertLabour,
  findLabourEntryByPublicId: mockFindByPublicId,
  // findMatchingLabourEntry / mergeLabourEntry intentionally absent:
  // if the route still imports them, this mock throws at import → test fails.
}));
vi.mock("@/lib/cache/invalidate", () => ({ invalidateAdminAnalyticsCache: vi.fn() }));
vi.mock("@/lib/services/nonCritical", () => ({ runNonCritical: vi.fn() }));
vi.mock("@/lib/validation/catalogList", () => ({ assertInCatalogList: mockAssertCatalog }));

import { POST } from "./route";

function req(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/entries/labour", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
const base = {
  siteId: "11111111-1111-4111-8111-111111111111",
  date: "2026-07-15",
  workType: "Mason",
  peopleCount: 2,
  wagePerHead: 500,
  workStage: "Basement Level",
};

describe("POST labour — no consolidation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSiteAccess.mockResolvedValue({ session: { user: { id: "u1", role: "supervisor" } } });
    mockAssertCatalog.mockResolvedValue({ ok: true, value: "Mason" });
    mockFindSite.mockResolvedValue({ supervisorId: "u1", archivedAt: null });
    mockCheckOwnership.mockReturnValue(true);
    mockInsertLabour.mockImplementation(async (d: any) => ({ labourEntryId: "l-new", ...d }));
  });

  it("always inserts (never merges) and returns 201", async () => {
    const res = await POST(req(base));
    expect(res.status).toBe(201);
    expect(mockInsertLabour).toHaveBeenCalledTimes(1);
  });

  it("second same site+date+workType entry inserts a second row (201)", async () => {
    await POST(req(base));
    const res = await POST(req(base));
    expect(res.status).toBe(201);
    expect(mockInsertLabour).toHaveBeenCalledTimes(2);
  });

  it("canonicalises and stores workStage when provided", async () => {
    mockAssertCatalog.mockResolvedValue({ ok: true, value: "Basement Level" });
    const res = await POST(req({ ...base, workStage: "basement level" }));
    expect(res.status).toBe(201);
    expect(mockAssertCatalog).toHaveBeenCalledWith("Work Stage", "basement level");
    expect(mockInsertLabour).toHaveBeenCalledWith(
      expect.objectContaining({ workStage: "Basement Level" }),
    );
  });

  it("rejects a create that omits workStage", async () => {
    // Work Stage became mandatory with the phase-costing work. The form is not
    // a security boundary, so the route must reject a direct POST too.
    const { workStage: _omitted, ...withoutStage } = base;
    const res = await POST(req(withoutStage));
    expect(res.status).toBe(400);
    expect(mockInsertLabour).not.toHaveBeenCalled();
  });
});

describe("POST labour — overtime amount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSiteAccess.mockResolvedValue({ session: { user: { id: "u1", role: "supervisor" } } });
    mockAssertCatalog.mockResolvedValue({ ok: true, value: "Basement Level" });
    mockFindSite.mockResolvedValue({ supervisorId: "u1", archivedAt: null });
    mockCheckOwnership.mockReturnValue(true);
    mockInsertLabour.mockImplementation(async (d: any) => ({ labourEntryId: "l-new", ...d }));
  });

  it("stores the OT amount the supervisor typed, as a decimal string", async () => {
    const res = await POST(req({ ...base, otTotalAmount: 1250.5 }));
    expect(res.status).toBe(201);
    expect(mockInsertLabour).toHaveBeenCalledWith(expect.objectContaining({ otTotalAmount: "1250.5" }));
  });

  it("stores null when no OT is sent", async () => {
    await POST(req(base));
    expect(mockInsertLabour).toHaveBeenCalledWith(expect.objectContaining({ otTotalAmount: null }));
  });

  it("never writes the reserved people/hours/rate columns, even when sent", async () => {
    await POST(req({ ...base, otTotalAmount: 400, otPeopleCount: 2, otHours: 2, otRate: 100 }));
    const inserted = mockInsertLabour.mock.calls[0][0];
    expect(inserted).not.toHaveProperty("otPeopleCount");
    expect(inserted).not.toHaveProperty("otHours");
    expect(inserted).not.toHaveProperty("otRate");
  });

  it("rejects an over-cap OT amount with a 400 instead of reaching the database", async () => {
    const res = await POST(req({ ...base, otTotalAmount: 10_000_000 }));
    expect(res.status).toBe(400);
    expect(mockInsertLabour).not.toHaveBeenCalled();
  });
});

describe("POST labour — Idempotency-Key (no duplicate on retry)", () => {
  const KEY = "3f0c8a52-6a0e-4c1b-9a59-2b7c1d8e4f10";

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSiteAccess.mockResolvedValue({ session: { user: { id: "u1", role: "supervisor" } } });
    mockAssertCatalog.mockResolvedValue({ ok: true, value: "Basement Level" });
    mockFindSite.mockResolvedValue({ supervisorId: "u1", archivedAt: null });
    mockCheckOwnership.mockReturnValue(true);
  });

  it("saves the row under the key", async () => {
    mockInsertLabour.mockImplementation(async (d: any) => ({ ...d, createdBy: "u1" }));
    const res = await POST(req(base, { "Idempotency-Key": KEY }));
    expect(res.status).toBe(201);
    expect(mockInsertLabour).toHaveBeenCalledWith(expect.objectContaining({ labourEntryId: KEY }));
  });

  it("returns the first save's row when the same key is retried", async () => {
    const saved = { labourEntryId: KEY, createdBy: "u1", peopleCount: 2 };
    mockInsertLabour.mockRejectedValue(
      Object.assign(new Error("dup"), { code: "23505", constraint_name: "labour_entries_labour_entry_id_unique" }),
    );
    mockFindByPublicId.mockResolvedValue(saved);
    const res = await POST(req(base, { "Idempotency-Key": KEY }));
    expect(res.status).toBe(201);
    expect((await res.json()).data).toEqual(saved);
  });

  it("rejects a malformed key before writing anything", async () => {
    const res = await POST(req(base, { "Idempotency-Key": "nope" }));
    expect(res.status).toBe(400);
    expect(mockInsertLabour).not.toHaveBeenCalled();
  });
});

